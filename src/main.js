// Boot and loop only.
import * as THREE from 'three';
import { FEEL, RENDER, bus } from './config.js';
import { canSort, isHunting, isReal } from './core/list.js';
import { byId, levels } from './levels/index.js';
import { buildWorld } from './world/builder.js';
import { renderFrame, renderSimple, setInternalResolution } from './render/ordered.js';
import { bindInput, input } from './player/input.js';
import { createController } from './player/controller.js';
import { createFlat } from './play/flat.js';
import { createFinale } from './play/finale.js';
import { lookCandidate, createTargeter } from './play/targeting.js';
import { createHints } from './play/hints.js';
import { createIt } from './it/it.js';
import { smear, sideOf } from './ui/smear.js';
import { createClipboard } from './ui/clipboard.js';
import { showMenu, hideMenu } from './ui/menu.js';
import { showEnding } from './ui/ending.js';
import { showCredits } from './ui/credits.js';
import { showSettings, defaults, apply } from './ui/settings.js';
import { modelSheet, createDebugHud } from './ui/debug.js';
import { audio } from './audio/engine.js';
import { readerSettings } from './audio/reader.js';
import { createMix } from './audio/mix.js';
import * as sfx from './audio/sfx.js';
import { preloadLevel } from './audio/files.js';
import * as store from './save.js';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
const canvas = renderer.domElement;
document.body.prepend(canvas);
const fit = () => renderer.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, false);
canvas.style.cssText = 'width:100vw;height:100vh';
addEventListener('resize', fit); fit();
bindInput(canvas);

const cam = new THREE.PerspectiveCamera(FEEL.fov, RENDER.width / RENDER.height, 0.05, 40);
const hands = new THREE.Scene();
const fade = document.getElementById('fade'), ink = document.getElementById('ink');
const hud = q.has('debug') ? createDebugHud(renderer) : null;
const targeter = createTargeter(), hints = createHints();
let G = null, mode = 'title', sheet = null, tClock = 0, sel = 0, clipUp = false, leaveHeld = 0;
let huntHint = null, ending = false, controlsT = 0, wasRaised = false, lastHint = null;
const reticleEl = document.getElementById('reticle'), controlsEl = document.getElementById('controls'), promptEl = document.getElementById('prompt');
const RAISED = '<b>scroll</b>: choose a line &nbsp; <b>Q</b>: sink it &nbsp; <b>E</b>: raise it &nbsp; (lines above <b>you</b> are real, lines below are not)';
const CONTROLS = '<b>WASD</b> move &nbsp; <b>mouse</b> look &nbsp; <b>Q</b> sink the thing you look at &nbsp; <b>E</b> raise it &nbsp; <b>click</b> pick up / put down &nbsp; <b>hold Tab</b> big clipboard &nbsp; <b>Z</b> undo &nbsp; <b>R</b> restart<br>goal: carry the <b>circled</b> things back to the crate';

// ---- settings and progress (storage may throw: save.js copes) ----
let settings = { ...defaults(), ...store.load().settings };
const applyAll = () => apply(settings, { cam, hints });
applyAll();
const flicker = () => settings.flicker;

async function startFlat(id) {
  if (G) { G.clip.dispose(); G.mix.dispose(); G.it.dispose(); G.fin.dispose(); audio.reset(); } else audio.start();
  applyAll(); readerSettings.muted = false;
  controlsT = 40; huntHint = null; ending = false; clipUp = false; leaveHeld = 0; ink.style.opacity = 0; hints.forget();
  const level = byId[id] ?? byId.f1;
  await preloadLevel(level); // generated audio, if any (a no-op when none is listed)
  for (const o of [...hands.children]) hands.remove(o);
  const world = buildWorld(level);
  const player = createController(cam);
  const flat = createFlat({ level, world, player, cam });
  const clip = createClipboard(level); hands.add(clip.rig);
  const mix = createMix({ level, world, flat, cam });
  const it = createIt({ level, world, flat, player });
  const fin = createFinale({ level, flat, player });
  G = { level, world, player, flat, clip, mix, it, fin, cam };
  for (const s of (q.get('sink') ?? '').split(',').filter(Boolean)) flat.request('sink', s);
  hideMenu(); canvas.requestPointerLock?.(); clip.setVisible(true);
  mode = 'play';
  // black, a pencil sound, fade in at the door
  fade.style.transition = 'none'; fade.style.opacity = 1; void fade.offsetWidth;
  fade.style.transition = 'opacity 2.2s ease-out'; fade.style.opacity = 0;
  sfx.pencil(null, 4);
}

// ---- cards ----
const ids = levels.map((l) => l.id);
const settingsRoot = () => document.getElementById('settings');
function openSettings(back) {
  showSettings(settingsRoot(), settings, (s) => { settings = s; applyAll(); store.save({ settings }); }, back);
}
function titleCard() {
  mode = 'title'; reticleEl.style.display = 'none'; if (G) { audio.resume(); G.clip.setVisible(false); }
  const saved = store.load(), next = store.nextToPlay(ids);
  showMenu('LAST ON THE LIST', ['headphones recommended', 'about 15 minutes', 'WASD move · mouse look · Q sink · E raise · click pick up · Tab clipboard'], [
    ['START', () => startFlat(q.get('flat') ?? 'f1')],
    ...(saved.cleared.length && next ? [['CONTINUE', () => startFlat(next)]] : []),
    ['FLATS', flatsCard],
    ['SETTINGS', () => openSettings(titleCard)],
  ]);
}
// every flat and the finale are open from the first launch
function flatsCard() {
  const saved = store.load();
  showMenu('flats', ['all open'], [
    ...levels.map((l) => [`${saved.cleared.includes(l.id) ? '✓ ' : ''}${l.title}`, () => startFlat(l.id)]),
    ['BACK', titleCard],
  ]);
}
function resume() { audio.resume(); hideMenu(); canvas.requestPointerLock?.(); mode = 'play'; }
function pauseCard() {
  mode = 'pause'; audio.pause(); reticleEl.style.display = 'none';
  showMenu('listed', ['Esc'], [
    ['RESUME', resume],
    ['RESTART THIS FLAT', () => { G.flat.restart(); hints.forget(); resume(); }],
    ['SETTINGS', () => openSettings(pauseCard)],
    ['TITLE', () => { audio.resume(); titleCard(); }],
  ]);
}
document.addEventListener('pointerlockchange', () => { if (mode === 'play' && document.pointerLockElement !== canvas) pauseCard(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseCard(); });

const nextFlat = (id) => levels[levels.findIndex((l) => l.id === id) + 1];
function advance(id) { const n = nextFlat(id); n ? startFlat(n.id) : titleCard(); }

bus.on('win', () => setTimeout(() => {
  if (mode !== 'play') return;
  document.exitPointerLock?.(); mode = 'won';
  const id = G.level.id, next = nextFlat(id); store.markCleared(id);
  showMenu(`${G.level.title}: cleared`, [`${G.flat.sorts} sort${G.flat.sorts === 1 ? '' : 's'}, ${Math.round(G.flat.time)} s`],
    [...(next ? [[`NEXT: ${next.title}`, () => startFlat(next.id)]] : []), ['AGAIN', () => startFlat(id)], ['TITLE', titleCard]]);
}, 1600));

bus.on('it:surface', () => { huntHint = { id: 'IT', glyph: 'sink', pulse: true }; }); // pulse its line and the Q glyph
bus.on('hunt:end', () => { huntHint = null; });
bus.on('caught-restore', () => { huntHint = null; hints.forget(); });
bus.on('sort:climb', ({ passed }) => { // an ink smear on the screen edge IT is on
  if (G && passed) smear(sideOf(cam, new THREE.Vector3(G.level.itAnchor[0], 0, G.level.itAnchor[2])), 500);
});
// caught: ink overpaints the screen for 0.6 s, then the snapshot from before the sort that started the hunt comes back
bus.on('caught', () => {
  ink.style.transition = 'opacity .5s ease-in'; ink.style.opacity = 1;
  setTimeout(() => { G.flat.caughtRestore(); ink.style.transition = 'opacity .3s ease-out'; ink.style.opacity = 0; }, 650);
});

// the finale's two endings, then the credits (the frozen list)
bus.on('ending', ({ kind, between }) => {
  if (ending) return; ending = true; mode = 'ending';
  document.exitPointerLock?.();
  G.mix.endSequence(kind);
  const labels = Object.fromEntries(G.level.lines.map((l) => [l.id, l.label]));
  store.markCleared('finale'); store.markEnding(kind);
  showEnding({ kind, between, labels, clipCanvas: G.clip.canvas, onDone: () => showCredits(() => { audio.reset(); titleCard(); }) });
});

// touch-only devices cannot play this: say so instead of showing a dead game
const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
if (touchOnly) showMenu('LAST ON THE LIST', ['this game needs a desktop browser', 'keyboard and mouse'], []);
else if (q.has('models')) { setInternalResolution(960, 720); sheet = modelSheet(q.get('only'), +(q.get('page') ?? 0)); fade.style.opacity = 0; }
else titleCard(); // ?flat= still needs one click (for audio); the START card does that

const PICK = {
  ok: '<b>click</b>: pick it up', far: 'too far: get closer', sunk: "it's under paper: press <b>E</b> to raise it",
  dark: 'too dark to find it: raise the light', hands: 'your hands are under paper: raise them with <b>E</b>',
  blocked: "you can't get to it yet: sink what's in the way with <b>Q</b>",
};
function promptFor(flat, look, level) {
  if (isHunting(flat.st)) return 'IT is coming: press <b>Q</b> to sink it back under you';
  if (flat.held) return flat.atCrate() ? (isHunting(flat.st) ? 'the crate lid is shut while it is behind you' : '<b>click</b>: put it in the crate') : '<b>click</b>: put it down &nbsp; (take it to the crate)';
  if (!look) { // in the dark nothing can be looked at: say how to get light
    const lamp = level.lines.find((l) => l.kind === 'lamp' && !isReal(flat.st, l.id));
    return !flat.lit() && lamp ? `too dark to see: hold <b>Tab</b>, then press <b>E</b> to raise <b>${lamp.label}</b>` : '';
  }
  const st = flat.pickState(look);
  if (st) return PICK[st];
  const real = isReal(flat.st, look);
  return real ? '<b>Q</b>: sink it under paper' : '<b>E</b>: raise it back';
}
// is IT roughly in front of the camera (inside the view cone)?
function isVisible(camera, p) {
  const f = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3(p.x - camera.position.x, 1 - camera.position.y, p.z - camera.position.z).normalize();
  return f.dot(to) > 0.55;
}

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  if (sheet) { renderSimple(renderer, sheet.scene, sheet.cam); return; }
  if (!G) { hands.updateMatrixWorld(); renderer.setRenderTarget(null); renderer.setClearColor(0, 1); renderer.clear(); return; }
  const { level, world, player, flat, clip, mix, it, fin } = G;
  if (mode === 'play') {
    tClock += dt;
    // the clipboard: hold Tab / right mouse, or toggle it, as set. At the street door it lifts by itself.
    const press = input.hit('Tab') || input.clicked.has(2);
    if (settings.clipboard === 'toggle' && press) clipUp = !clipUp;
    const raised = fin.moment || (settings.clipboard === 'toggle' ? clipUp : input.held('Tab') || input.buttons.has(2));
    const lines = level.lines.filter((l) => l.id !== 'YOU');
    if (raised && !wasRaised) { // opening the clipboard: start on the line the game wants (the hint, or the lamp in a dark room)
      const lamp = level.lines.find((l) => l.kind === 'lamp' && !isReal(flat.st, l.id));
      const want = lastHint?.id ?? (!flat.lit() && lamp ? lamp.id : null), at = lines.findIndex((l) => l.id === want);
      if (at >= 0) sel = at;
    }
    wasRaised = raised;
    if (raised) sel = Math.max(0, Math.min(lines.length - 1, sel + input.wheel));
    const look = targeter.update(dt, lookCandidate(cam, world, level, { lit: flat.lit() }));
    let target = fin.moment ? 'LIST' : raised ? lines[Math.max(0, Math.min(lines.length - 1, sel))].id : look; // only THE LIST at the street door
    if (!target && isHunting(flat.st)) target = 'IT'; // in a chase, Q with nothing aimed at sinks IT: no precise aiming needed
    flat.target = look; flat.raised = raised;
    // the controls stay up until your first sort (or 40 s), and step aside for the big clipboard
    controlsT -= dt;
    controlsEl.innerHTML = raised ? RAISED : CONTROLS;
    controlsEl.style.opacity = raised ? 1 : controlsT > 0 && flat.sorts === 0 ? 1 : 0;
    // what you can do with the thing under the reticle, in plain words
    // the dot: where you are pointing; it lights up when there is something there
    reticleEl.style.display = settings.crosshair && !raised && !fin.moment ? 'block' : 'none';
    reticleEl.classList.toggle('on', !!look || flat.atCrate());
    promptEl.innerHTML = raised || fin.moment ? '' : promptFor(flat, look, level);
    const can = (op, id) => id !== 'YOU' && canSort(flat.st, op, id, { overlaps: flat.overlaps, listOpen: flat.listOpen }).ok;
    if (input.hit('KeyQ')) target ? flat.request('sink', target) : bus.emit('refuse', { op: 'sink', id: null, reason: 'notarget' });
    if (input.hit('KeyE') && !fin.moment) target ? flat.request('raise', target) : bus.emit('refuse', { op: 'raise', id: null, reason: 'notarget' });
    if (input.hit('KeyZ')) flat.undo();
    if (input.hit('KeyR')) { fade.style.transition = 'none'; fade.style.opacity = 1; void fade.offsetWidth; fade.style.transition = 'opacity 0.5s'; fade.style.opacity = 0; flat.restart(); hints.forget(); }

    const boxes = world.colliders();
    if (player.update(dt, boxes) === 'step') bus.emit('step');
    flat.update(dt);
    it.update(dt, boxes); fin.update();
    if (it.state === 'HUNTING' && !isVisible(cam, it.pos)) smear(sideOf(cam, it.pos), 250); // out of sight: the edge tells you where
    world.update(tClock, flicker());
    cam.updateMatrixWorld();
    clip.rig.position.copy(cam.position); clip.rig.quaternion.copy(cam.quaternion);

    // hints: the ladder, on the clipboard. A hunt or a closed menu pauses it.
    const ladder = hints.update(dt, level, flat);
    const hint = fin.moment ? { id: 'LIST', glyph: 'sink', pulse: true } : huntHint ?? ladder;
    lastHint = hint;
    // "leave this flat": hold L for a second once it is offered
    leaveHeld = ladder?.leave && input.held('KeyL') ? leaveHeld + dt : 0;
    if (leaveHeld > 1) { store.markSkipped(level.id); document.exitPointerLock?.(); advance(level.id); }
    clip.update(dt, { st: flat.st, target, hint, raised, delivered: flat.delivered, canSort: can, leave: !!ladder?.leave });
    mix.update(dt);
  }
  hands.updateMatrixWorld();
  renderFrame(renderer, world.scene, cam, world, hands);
  hud?.update(dt, flat);
  input.endFrame();
});
if (q.has('debug')) import('./audio/measure.js').then((m) => { window.__lotl.measure = m.measure; });
window.__lotl = { get G() { return G; }, get hints() { return hints; }, get settings() { return settings; }, cam, THREE, start: startFlat, input };
