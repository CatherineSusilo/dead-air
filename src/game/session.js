// The top-level flow: Boot → Title → Headphones → Shift → Death | Win → Results.
// Owns the night, steps it at a fixed rate and hands its events to the views.

import { createFsm } from '../core/fsm.js';
import { createFixedLoop } from '../core/loop.js';
import { EV } from '../core/bus.js';
import { createNight } from '../sim/night.js';
import { CMD } from '../sim/inputs.js';
import { MODES, dailySeed } from '../data/modes.js';
import { THREATS } from '../data/threats.js';
import { CREDITS } from '../data/credits.js';
import { createStore, recordRun } from './save.js';
import { createInput } from './input.js';
import { createCaptionView } from '../presentation/captionView.js';
import { createAudioView } from '../presentation/audioView.js';
import { createSceneView } from '../presentation/sceneView.js';
import { createJumpscare } from '../presentation/jumpscare.js';
import { createHud } from '../ui/hud.js';
import { createOverlay } from '../ui/overlay.js';
import { showTitle, showHeadphones, showPause, showHow, showCustom, showCredits } from '../ui/menus.js';
import { showSettings } from '../ui/settings.js';
import { showResults } from '../ui/results.js';
import { createDebugOverlay } from '../ui/debug.js';
import { createMicInput } from '../audio/micInput.js';
import { audio } from '../audio/engine.js';

const WIN_SECONDS = 11;
const randomSeed = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export function createSession(world) {
  const { camera, canvas, refs, studio, lighting, postfx, handheld } = world;
  const params = Object.fromEntries(new URLSearchParams(location.search));
  let storage = null;
  try { storage = window.localStorage; } catch { /* blocked */ }
  const store = createStore(storage);
  const settings = () => store.data.settings;
  // ?trailer and ?capture=1 script or record the game
  const trailer = params.trailer !== undefined;
  const capture = params.capture === '1';
  if (capture) params.seed ||= 'BROADCAST';
  // the autopilots only load when something asks for one
  let bots = null;
  const botsReady = params.bot || trailer ? import('../sim/bots.js').then((m) => { bots = m; }) : Promise.resolve();
  const ui = document.getElementById('ui');
  const screen = document.getElementById('screen');

  const overlay = createOverlay();
  const captions = createCaptionView({ root: ui, settings });
  const audioView = createAudioView({ captions });
  const sceneView = createSceneView({ ...world, settings });
  const jumpscare = createJumpscare({ camera, refs, studio, lighting, sceneView, handheld, overlay, settings });
  const mic = createMicInput();

  let night = null, bot = null, lastStart = null, result = null, autopilot = true;
  let paused = false, pausedAt = 0, hovered = null, winT = 0, foundTape = false;
  const loop = createFixedLoop({ step });

  const api = {
    get night() { return night; },
    get playing() { return fsm.is('shift') && !paused; },
    get hovered() { return hovered; },
    pause, interact,
    escape() {
      if (!fsm.is('shift')) return;
      // leaving pointer lock with Esc already paused us a moment ago
      if (!paused) pause();
      else if (performance.now() - pausedAt > 350) resume();
    },
    command(c) { if (night && !bot) night.input(c); },
  };
  const hud = createHud({ root: ui, command: (c) => api.command(c) });
  api.hud = hud;
  const input = createInput({ canvas, settings, session: api });
  const debug = createDebugOverlay({ root: ui, session: () => ({ night, state: fsm.state }), enabled: params.debug === '1' });

  function applySettings() {
    const s = settings();
    audio.setVolumes({ master: s.master, music: s.music, sfx: s.sfx, voice: s.voice });
    audio.setMono(s.mono);
    sceneView.setVertexSnap(s.vertexSnap);
    document.body.classList.toggle('calm', s.reducedFlashing);
  }

  const show = (on) => screen.classList.toggle('show', on);
  const menu = (render) => { show(true); render(screen); };

  // ---------- screens ----------
  function title() {
    menu((root) => showTitle(root, {
      store, params,
      onStart: (o) => begin(o),
      onCustom: () => menu((r) => showCustom(r, { start: (config) => begin({ mode: 'custom', custom: config }), back: title })),
      onSettings: () => openSettings(title),
      onHow: () => menu((r) => showHow(r, title)),
      onCredits: () => menu((r) => showCredits(r, { back: title, assets: CREDITS })),
    }));
  }

  function openSettings(back) {
    menu((root) => showSettings(root, {
      store, apply: applySettings, back, mic,
      audioContext: async () => { await audioView.unlock(); return audio.ctx; },
    }));
  }

  // called from a click: the moment audio is allowed to start
  async function begin(options) {
    show(false);
    await Promise.all([audioView.unlock(), botsReady]);
    applySettings();
    if (options.mode === 'custom' || params.bot || trailer || capture || store.data.headphonesDone) return fsm.go('shift', options);
    fsm.go('headphones', options);
  }

  // ---------- the night ----------
  function startNight(options) {
    const mode = MODES[options.mode] ? options.mode : 'short';
    const seed = options.seed || (mode === 'daily' ? dailySeed() : params.seed || randomSeed());
    const kind = trailer ? 'oracle' : bots?.BOTS[params.bot] ? params.bot : null;
    const custom = options.custom || null;
    lastStart = { mode, seed, custom };
    const tutorial = !kind && !capture && (mode === 'short' || mode === 'full') && store.data.shifts === 0;
    night = createNight({
      seed, mode, custom, tutorial,
      difficulty: params.difficulty || settings().difficulty,
      startStage: Number(params.stage) || 1,
      anomalies: audioView.trackName && audioView.trackName !== 'procedural'
        ? THREATS.mimic.anomalies.filter((a) => a !== 'organSwap') : undefined,
    });
    night.s.mic.enabled = settings().realMic && mic.enabled;
    bot = kind && bots ? bots.createBot(kind, seed) : null;
    paused = false; winT = 0; result = null; foundTape = false; autopilot = true;
    refs.trashTape.visible = true;
    input.reset(); sceneView.reset(); captions.clear(); hud.reset(); jumpscare.cancel(); loop.reset();
    audio.setScareLevel(settings().scare === 'full' ? 1 : settings().scare === 'reduced' ? 0.25 : 0.1);
    audioView.begin(night, { tutorial });
    overlay.blackout(false, 1.2);
    hud.show(true);
    show(false);
    if (!bot) input.lock();
  }

  function dispatch(e) {
    audioView.on(e, night);
    sceneView.on(e, night);
    captions.on(e, night);
    hud.on(e, night);
    if (e.type === EV.DUEL_START) { input.release(); if (!bot) input.unlock(); }
    if (e.type === EV.DUEL_END || e.type === EV.MOD) { input.release(); if (!bot && night.s.phase === 'shift') input.lock(); }
    if (e.type === EV.ACTION && e.action === 'burst') input.afterBurst();
  }

  function step(dt) {
    if (!night || !fsm.is('shift')) return;
    if (bot && autopilot) bot.act(night);
    else night.hold(input.held());
    if (night.s.mic.enabled) night.s.mic.over = mic.over();
    night.step(dt);
    for (const e of night.drain()) dispatch(e);
    if (night.s.phase === 'dead') fsm.go('death');
    else if (night.s.phase === 'won') fsm.go('win');
  }

  function finishRun(won) {
    const s = night.s;
    const { score, rank } = night.score();
    const best = bot ? false : recordRun(store.data, { mode: s.mode, score, rank, seed: s.seed, won });
    store.write();
    result = {
      won, score, rank, best, seed: s.seed, mode: s.mode, difficulty: s.difficulty,
      death: s.death, tally: { ...s.tally }, history: s.history.slice(), markers: s.markers.slice(), duration: Math.max(1, s.shift),
    };
  }

  function interact() {
    if (!night) return;
    if (hovered === 'trash' && !foundTape) {
      foundTape = true;
      refs.trashTape.visible = false;
      audioView.voice('b_tape');
      return;
    }
    api.command({ type: CMD.LOCK });
  }

  function pause() {
    if (!fsm.is('shift') || paused || bot) return;
    paused = true;
    pausedAt = performance.now();
    input.release();
    input.unlock();
    night.hold({ tune: 0, rotate: 0, feedback: false, breath: false });
    audio.suspend();
    pauseMenu();
  }
  function pauseMenu() {
    menu((root) => showPause(root, {
      resume,
      restart: () => { audio.resume(); fsm.go('shift', { ...lastStart }); },
      quit: () => { audio.resume(); fsm.go('title'); },
      settings: () => openSettings(pauseMenu),
    }));
  }
  function resume() {
    paused = false;
    audio.resume();
    applySettings();
    night.s.mic.enabled = settings().realMic && mic.enabled;
    show(false);
    loop.reset();
    if (night.s.phase === 'shift') input.lock();
  }

  const stopPlaying = () => { input.release(); input.unlock(); hud.show(false); captions.clear(); };

  const fsm = createFsm({
    boot: { to: ['title'] },
    title: {
      enter() {
        paused = false;
        audioView.stop(); night = null;
        sceneView.reset(); hud.show(false); captions.clear(); overlay.blackout(false, 0.6);
        title();
      },
      to: ['headphones', 'shift'],
    },
    headphones: {
      enter(_, options) {
        menu((root) => showHeadphones(root, {
          ping: (b) => audioView.pingTest(b),
          done: () => { store.data.headphonesDone = true; store.write(); fsm.go('shift', options); },
        }));
      },
      to: ['shift', 'title'],
    },
    shift: { enter(_, options) { startNight(options); }, to: ['death', 'win', 'title', 'shift'] },
    death: {
      enter() {
        finishRun(false);
        stopPlaying();
        audioView.death(night.s.death.cause);
        jumpscare.start(night.s.death.cause);
      },
      update(_, dt) { if (jumpscare.update(dt)) fsm.go('results'); },
      to: ['results', 'title', 'shift'],
    },
    win: {
      enter() {
        finishRun(true);
        stopPlaying();
        winT = 0;
        lighting.revive();
        captions.card('6 AM — THE RECORD PLAYS ON', 7);
        audioView.win();
      },
      update(_, dt) {
        winT += dt;
        audioView.idle(dt);
        if (winT > WIN_SECONDS - 2) overlay.blackout(true, 1.8);
        if (winT >= WIN_SECONDS) fsm.go('results');
      },
      to: ['results', 'title', 'shift'],
    },
    results: {
      enter() {
        input.unlock();
        audioView.quiet();
        overlay.blackout(false, 0.8);
        sceneView.reset();
        menu((root) => showResults(root, result, {
          onRetry: () => fsm.go('shift', { ...lastStart }),
          onNew: () => { params.seed = ''; fsm.go('shift', { mode: lastStart.mode, custom: lastStart.custom }); },
          onMenu: () => fsm.go('title'),
        }));
      },
      to: ['shift', 'title'],
    },
  }, 'boot');

  addEventListener('keydown', (e) => {
    if (debug.enabled || e.code === 'Backquote') debug.key(e.code);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- frame ----------
  const baseYaw = camera.rotation.y;
  const basePitch = camera.rotation.x;
  const view = { yaw: 0, pitch: 0, t: 0, forced: null };

  function frame(dt) {
    view.t += dt;
    if (fsm.is('shift') && !paused) loop.frame(dt);
    else fsm.update(dt);

    const running = fsm.is('shift') && !paused;
    const duel = night?.s.phase === 'duel' || night?.s.phase === 'modpick';
    hovered = running && !duel ? sceneView.pick() : null;
    if (running && night) {
      const type = hovered === 'trash' && foundTape ? null : hovered;
      hud.hover(type);
      sceneView.highlight(type);
      hud.update(night);
      captions.describeCarrier(night);
    } else hud.hover(null);

    // where the head is pointed
    const target = view.forced || (duel && fsm.is('shift') ? { yaw: -0.24, pitch: 0.03 } : input.look);
    const k = Math.min(1, dt * (duel ? 3 : 18));
    view.yaw += (target.yaw - view.yaw) * k;
    view.pitch += (target.pitch - view.pitch) * k;
    const sway = settings().reducedFlashing ? 0 : 1;
    const sh = settings().scare === 'full' ? sceneView.shake : 0;
    camera.rotation.y = baseYaw + view.yaw + Math.sin(view.t * 0.5) * 0.004 * sway + (Math.random() - 0.5) * 0.05 * sh;
    camera.rotation.x = basePitch + view.pitch + Math.sin(view.t * 0.7) * 0.003 * sway + (Math.random() - 0.5) * 0.04 * sh;
    const fov = duel ? 42 : input.dragging === 'tuner' || input.dragging === 'mic' ? 46 : hovered === 'door' ? 42 : hovered ? 54 : 58;
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 6);
    camera.updateProjectionMatrix();

    if (running) { audioView.update(dt, night, camera.rotation.y - baseYaw); captions.update(dt, camera.rotation.y - baseYaw); }
    else if (!paused) captions.update(dt, camera.rotation.y - baseYaw);
    sceneView.update(dt, night, { paused: !running && !fsm.is('death') && !fsm.is('win') });
    debug.update(dt);
    if (hovered === null) sceneView.highlight(null);
  }

  applySettings();
  audioView.prepare();
  fsm.go('title');

  return {
    frame,
    params, store, audioView, captions, sceneView, input, hud, mic,
    get night() { return night; },
    get state() { return fsm.state; },
    get paused() { return paused; },
    get result() { return result; },
    start: (options = {}) => begin({ mode: params.mode || 'short', ...options }),
    pause, resume,
    look(yaw, pitch) { view.forced = yaw === null ? null : { yaw, pitch }; },
    setAutopilot(on) { autopilot = on; },
    // fast-forward the simulation without sound or picture
    skip(seconds) {
      if (!night || !fsm.is('shift')) return;
      for (let i = 0; i < seconds * 60 && fsm.is('shift'); i++) {
        if (bot && autopilot) bot.act(night);
        night.step(1 / 60);
        for (const e of night.drain()) { sceneView.on(e, night); hud.on(e, night); }
        if (night.s.phase === 'dead') fsm.go('death');
        else if (night.s.phase === 'won') fsm.go('win');
      }
    },
  };
}
