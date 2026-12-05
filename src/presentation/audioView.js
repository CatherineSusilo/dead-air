// Turns what happens in the night into what you hear.

import { audio } from '../audio/engine.js';
import * as sfx from '../audio/sfx.js';
import { speak, playLine, whisper, cutSpeech } from '../audio/voice.js';
import { renderWaltz } from '../audio/music/proceduralWaltz.js';
import { createDegrader, loadTapeWorklet } from '../audio/music/degrader.js';
import { loadMusicTrack } from '../audio/music/tracks.js';
import { preloadSfx } from '../audio/files.js';
import { createRng } from '../core/rng.js';
import { EV } from '../core/bus.js';
import { THREATS } from '../data/threats.js';
import { NOISE } from '../data/balance.js';
import { LINES, DOOR_LINES, CALLER, UNLOCK_LINES, STAGE_LINES } from '../game/script.js';
import { angleDiff } from '../sim/inputs.js';

const VENT = THREATS.crawler.bearing;
const PIPES = THREATS.knocker.bearing;
const DOOR = THREATS.visitor.bearing;
const BEHIND = THREATS.breather.bearing;
const GLASS = 28;

export function createAudioView({ captions }) {
  let track = null, trackPromise = null, worklet = false, started = false;
  let degrader = null, ambience = null, fizz = null, charge = null, hiss = null;
  let night = null;
  let drip = 0, breath = 0, tier = 0, copyOn = false, whisperT = 0, ducked = false;
  let gen = 0;   // bumps on every new night so late timers stay quiet
  const spoken = new Set();
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  function prepare() {
    trackPromise ||= renderWaltz(44100).then((t) => (track ||= t));
    return trackPromise;
  }

  // needs a user gesture
  async function unlock() {
    audio.start();
    audio.resume();
    if (started) return;
    started = true;
    worklet = await loadTapeWorklet(audio.ctx);
    const generated = await loadMusicTrack();
    if (generated) track = generated;
    else await prepare();
    ambience = sfx.startAmbience();
    preloadSfx();
  }

  async function voice(id, { corrupt = 0, when = 0, gain = 0.9, rate = 1 } = {}) {
    const line = LINES[id];
    if (!line || !audio.ctx) return;
    const mine = gen;
    const onStart = (seconds) => { if (mine === gen) captions.subtitle(line.speaker, line.cls, line.text, seconds); };
    const c = Math.max(corrupt, line.corrupt || 0);
    const len = await playLine(id, { timbre: line.timbre, corrupt: c, when, gain, rate, onStart });
    if (!len && mine === gen) speak(line.text, { timbre: line.timbre, when, gain: gain * 0.85, rate, onStart });
  }
  const once = (id, opts) => { if (!spoken.has(id)) { spoken.add(id); voice(id, opts); } };
  const later = (seconds, fn) => { const mine = gen; setTimeout(() => { if (mine === gen) fn(); }, seconds * 1000); };

  function stopNight() {
    gen++;
    cutSpeech();
    degrader?.cut();
    const old = degrader;
    if (old) setTimeout(() => old.stop(), 200);
    degrader = null;
    fizz?.stop(); fizz = null;
    charge?.stop(); charge = null;
    hiss?.stop(); hiss = null;
    night = null;
  }

  function begin(n, { tutorial = false } = {}) {
    stopNight();
    if (!started) return;
    night = n;
    spoken.clear();
    drip = breath = whisperT = 0;
    tier = 0; copyOn = false; ducked = false;
    degrader = createDegrader(audio.ctx, track, {
      rng: createRng(n.s.seed).fork('music'),
      destination: audio.musicBus, copyDestination: audio.radioBus, worklet,
    });
    degrader.follow(Math.max(1, n.s.stage), n.s.fidelity);
    degrader.level(0.9, 0.8);
    fizz = sfx.staticBed();
    ambience.setLevel(1, 1);
    if (tutorial) voice('s_open', { when: 1 });
  }

  function death(cause) {
    gen++;
    cutSpeech();
    charge?.stop(); charge = null;
    hiss?.stop(); hiss = null;
    fizz?.setLevel(0);
    if (cause === 'deadair') {
      degrader?.cut(0.05);
      ambience?.setLevel(1, 0.2);   // only the room
    } else {
      degrader?.cut(0.02);
      ambience?.setLevel(0.2, 0.05);
    }
  }

  function win() {
    cutSpeech();
    fizz?.setLevel(0);
    // one clean phrase: the song as it was
    degrader?.setAnomaly(null);
    degrader?.copyLevel(0);
    degrader?.muteLeft(false);
    degrader?.level(1, 0.1);
    degrader?.duck(0, 0.1);
    degrader?.flash(9);
    voice('end_thanks', { when: 4 });
  }

  const aimed = (n, bearing) => angleDiff(n.s.azimuth, bearing) <= n.aimWindow();

  function onCue(e, n) {
    switch (e.id) {
      case 'crawl': {
        if (e.pos === 0) break;
        // pointing the mic at the vent brings it closer to your ear
        const db = THREATS.crawler.loudDb[e.pos] + (aimed(n, VENT) ? 5 : 0) - (e.back ? 6 : 0);
        sfx.ventScrape(VENT, db);
        if (e.pos === 3) { sfx.grilleRattle(VENT); later(1.3, () => sfx.grilleRattle(VENT)); later(2.6, () => n.threats.crawler.atFinal() && sfx.grilleRattle(VENT)); }
        break;
      }
      case 'knock': sfx.pipeKnock(PIPES, e.beats, e.fake); break;
      case 'knockQuiet': break;
      case 'perfectKnock': later(0.25, () => sfx.pipeKnock(PIPES, [0], false)); break;
      case 'knockFail': sfx.wallBang(PIPES, 1.5, 0.8); break;
      case 'step': if (e.step > 0) sfx.corridorStep(DOOR, e.step); break;
      case 'visitorVoice': voice(pick(DOOR_LINES), { corrupt: 0.7 }); sfx.doorCreak(DOOR, 0.1); break;
      case 'handleHeld': sfx.slam(DOOR); break;
      case 'visitorLeaves': for (let i = 4; i >= 1; i--) later((4 - i) * 0.8, () => sfx.corridorStep(DOOR, i)); break;
      case 'mimicSpawn':
        degrader.setAnomaly(e.anomaly, n.hasMod('perfectPitch') ? 1.5 : 1);
        copyOn = true;
        sfx.scanSweep();
        break;
      case 'mimicHeard': later(0.6, () => { if (copyOn) voice(pick(['m_01', 'm_02']), { gain: 0.4 }); }); break;
      case 'mimicLocked': sfx.transmitBeep(); break;
      case 'mimicLaugh': whisper('ha ha ha ha ha', { gain: 0.6, rate: 1.4 }); break;
      case 'lockEmpty': sfx.cassette('click'); break;
      case 'mimicHit': sfx.sting(0.8); break;
      case 'mimicGone': copyOn = false; degrader.setAnomaly(null); degrader.copyLevel(0); break;
      case 'duck': ducked = true; degrader.duck(-6, 0.15); ambience.setLevel(0.35, 0.8); sfx.neckBreath(BEHIND, 1.6, 0.5); break;
      case 'hold': breath = 0; break;
      case 'breatherLeaves': ducked = false; degrader.duck(0, 0.8); ambience.setLevel(1, 2); break;
      case 'spareFuse': sfx.boltSound(false); degrader.duck(0, 0.1); break;
      case 'recordFailing': voice('s_deadair'); break;
    }
  }

  function onDuel(e) {
    switch (e.kind) {
      case 'load': sfx.cassette('insert'); later(0.4, () => voice(pick(CALLER.load))); break;
      case 'shot': {
        sfx.cassette('click');
        if (e.live) {
          later(0.15, () => sfx.liveHit());
          if (e.target === 'player') later(0.5, () => { whisper(LINES.c_11.text, { gain: 0.6 }); voice(pick(CALLER.hitPlayer), { when: 0.4 }); });
          else later(0.7, () => voice(pick(CALLER.hitCaller)));
        } else {
          later(0.15, () => sfx.cassette('eject'));
          if (Math.random() < 0.35) later(0.5, () => voice(pick(e.target === 'player' ? CALLER.playerSelf : CALLER.blank)));
        }
        break;
      }
      case 'preview': if (e.side === 'player') { if (e.live) whisper('I remember you', { gain: 0.55 }); else sfx.cassette('click'); } break;
      case 'callIn': if (e.side === 'player') whisper(`tape ${e.position} is ${e.live ? 'live' : 'blank'}`, { gain: 0.6, pan: -0.6 }); break;
      case 'ejected': sfx.cassette('eject'); break;
      case 'turn': if (e.side === 'caller' && Math.random() < 0.4) voice(pick(CALLER.turn)); break;
      case 'skipped': if (e.side === 'caller') voice(pick(CALLER.skipped)); break;
      case 'flipped': case 'halfSpeed': case 'taped': case 'cell': case 'item': case 'stole': sfx.cassette('click'); break;
    }
  }

  function on(e, n) {
    if (!degrader || n !== night) return;
    switch (e.type) {
      case EV.CUE: onCue(e, n); break;
      case EV.TELEGRAPH:
        if (e.kind === 'handle') sfx.handleRattle(DOOR, e.lead);
        if (e.kind === 'taking') voice('m_02', { gain: 0.6 });
        break;
      case EV.UNLOCK: if (UNLOCK_LINES[e.id]) once(UNLOCK_LINES[e.id], { when: 0.5 }); break;
      case EV.STAGE: if (e.stage > e.prev && STAGE_LINES[e.stage]) once(STAGE_LINES[e.stage], { when: 1.5 }); break;
      case EV.REPEL: if (e.threat === 'crawler' && n.s.hour === 0) once('s_crawlerOk', { when: 0.8 }); break;
      case EV.DAMAGE: if (e.cause === 'crawler') sfx.wallBang(VENT, 1.2, 0.9); break;
      case EV.POWER_OUT:
        sfx.powerDown();
        degrader.flash(4);
        voice('s_power', { when: 1.5, corrupt: 0.5 });
        later(5, () => degrader.level(0.35, 3));
        break;
      case EV.ACTION:
        if (e.action === 'knock') sfx.deskKnock();
        else if (e.action === 'bolt') sfx.boltSound(true);
        else if (e.action === 'unbolt') sfx.boltSound(false);
        else if (e.action === 'burst') sfx.feedbackSqueal(n.s.azimuth);
        else if (e.action === 'lamp' || e.action === 'lock') sfx.cassette('click');
        break;
      case EV.TAPE:
        if (e.kind === 'recording') { sfx.cassette('insert'); hiss?.stop(); hiss = sfx.tapeHiss(); }
        else if (e.kind === 'recorded' || e.kind === 'aborted') { sfx.cassette('eject'); hiss?.stop(); hiss = null; }
        else if (e.kind === 'full' || e.kind === 'refused') sfx.phoneBeep();
        else if (e.kind === 'lure') { sfx.metalScratch(n.s.azimuth, 1.2, 0, 1.4); sfx.corridorStep(n.s.azimuth, 4); }
        else if (e.kind === 'played') {
          sfx.cassette('insert');
          if (e.tape.kind === 'clean') degrader.flash(2.5);
          if (e.tape.kind === 'dirty') sfx.scanSweep();
        }
        break;
      case EV.DUEL_START:
        sfx.callerSting();
        degrader.duck(-14, 0.8);
        degrader.setAnomaly(null); degrader.copyLevel(0); copyOn = !!n.threats.mimic.s.active;
        voice('s_duel');
        voice(pick(CALLER.open), { when: 0.6 });
        break;
      case EV.DUEL: onDuel(e); break;
      case EV.DUEL_END:
        degrader.duck(0, 1.5);
        if (copyOn) degrader.setAnomaly(n.threats.mimic.s.active.anomaly, n.hasMod('perfectPitch') ? 1.5 : 1);
        if (e.won) { degrader.flash(4); voice('c_19'); } else { sfx.sting(1); voice('c_13'); }
        break;
    }
  }

  function update(dt, n, yaw) {
    audio.look(yaw);
    if (!degrader || n !== night) return;
    const s = n.s;
    degrader.follow(s.stage, s.fidelity);
    degrader.update(dt);
    degrader.muteLeft(n.threats.crawler.s.mute > 0);

    // the receiver: the song fades into static away from a carrier
    const real = s.phase === 'duel' ? 1 : n.clarity(n.trueFreq());
    const copy = s.phase === 'duel' ? 0 : n.clarity(n.mimicFreq());
    if (!s.powerOut) degrader.level(0.12 + 0.82 * real);
    degrader.copyLevel(copy * 0.95);
    const gap = 1 - Math.max(real, copy);
    fizz.setLevel(s.phase === 'duel' ? 0 : 0.012 + gap * 0.11);
    if (!ducked) degrader.duck(s.phase === 'duel' ? -14 : 0, 0.4);

    // a missed knock leaves a leak
    if (n.threats.knocker.leaks() && (drip -= dt) <= 0) {
      drip = (0.5 + Math.random() * 1.4) / n.threats.knocker.leaks();
      sfx.drip(PIPES);
    }
    if (n.threats.breather.holding() && (breath -= dt) <= 0) {
      breath = 2.3;
      sfx.neckBreath(BEHIND + (Math.random() - 0.5) * 20, 2.1, 1);
    }
    // noise has texture: crossing a tier stirs the building
    const t = NOISE.tiers.filter((v) => s.noise >= v).length;
    if (t > tier) {
      if (t === 1) sfx.metalClang(70, 5, 0, 0.2);
      if (t === 2) sfx.footstepWalk(-100, -30, 4, 4);
      if (t === 3) sfx.knock(-130, 3, 0, 2);
      if (t === 4) whisper('we can hear you', { gain: 0.35, pan: 0.5 });
    }
    tier = t;
    if (n.threats.mimic.s.active?.anomaly === 'whisper' && copy > 0.5 && (whisperT -= dt) <= 0) {
      whisperT = 4;
      whisper('stay here stay with me', { gain: 0.18 * copy });
    }

    const charging = s.held.feedback && s.phase === 'shift' && s.charge > 0;
    if (charging && !charge) charge = sfx.chargeTone();
    if (!charging && charge) { charge.stop(); charge = null; }

    degrader.schedule(audio.ctx.currentTime + 0.18);
  }

  return {
    prepare, unlock, begin, on, update, death, win, voice,
    stop: stopNight,
    get ready() { return started && !!track; },
    get degrader() { return degrader; },
    get trackName() { return track?.name; },
    pingTest: (bearing) => sfx.ping(bearing),
    glass: GLASS,
    quiet() { fizz?.setLevel(0); degrader?.cut(1.2); },
    // keep scheduling the clean phrase after the sim has stopped
    idle(dt) { if (degrader) { degrader.update(dt); degrader.schedule(audio.ctx.currentTime + 0.18); } },
  };
}
