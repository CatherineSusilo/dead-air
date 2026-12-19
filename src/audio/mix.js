// The mix by buffer, the flat's room, and the audio side of every game event.
import * as THREE from 'three';
import { bus } from '../config.js';
import { buffer, isHunting, isReal } from '../core/list.js';
import { OUTLINED } from '../world/builder.js';
import { audio } from './engine.js';
import { createVoices } from './lineVoices.js';
import { say, readerSettings } from './reader.js';
import * as sfx from './sfx.js';
import { caption, direction } from './captions.js';

export function createMix({ level, world, flat, cam }) {
  const c = audio.ctx;
  const voices = createVoices(level, world);
  const label = Object.fromEntries(level.lines.map((l) => [l.id, l.label ?? l.id.toLowerCase()]));
  const kind = Object.fromEntries(level.lines.map((l) => [l.id, l.kind]));
  let lastPassed = null, tick = 0;

  // room tone, the 38 Hz hum (with a 76 Hz overtone for laptop speakers), breath, open-shaft wind
  const bed = audio.noiseSource(true), bedLP = c.createBiquadFilter(), bedG = c.createGain();
  bedLP.type = 'lowpass'; bedLP.frequency.value = 6000; bedG.gain.value = 0;
  bed.connect(bedLP).connect(bedG).connect(audio.bus.room); bed.start();
  const hum = c.createOscillator(), hum2 = c.createOscillator(), humG = c.createGain();
  hum.frequency.value = 38; hum2.frequency.value = 76; humG.gain.value = 0;
  const h2 = c.createGain(); h2.gain.value = 0.4; hum.connect(humG); hum2.connect(h2).connect(humG); humG.connect(audio.bus.room); hum.start(); hum2.start();
  const wind = audio.noiseSource(true), windBP = c.createBiquadFilter(), windG = c.createGain();
  windBP.type = 'bandpass'; windBP.frequency.value = 400; windBP.Q.value = 0.5; windG.gain.value = 0;
  wind.connect(windBP).connect(windG).connect(audio.bus.room); wind.start();
  const breath = sfx.breath();
  const set = (p, v, tc = 0.3) => p.setTargetAtTime(v, c.currentTime, tc);

  function mixState() {
    const st = flat.st, b = buffer(st), zero = b === 0; // a hunt is buffer 0 too: only footsteps, breath and pencil
    const tone = 0.05;
    set(bedG.gain, zero ? 0 : (b === 1 ? tone * 0.5 : tone), zero ? 0.7 : 0.3); // 2 s fade at buffer 0
    set(bedLP.frequency, b === 2 ? 1200 : 6000);
    set(humG.gain, zero ? 0 : b === 2 ? 0.05 : b === 1 ? 0.07 : 0);
    set(breath.gain, b <= 1 ? (zero ? 0.06 : 0.035) : 0);
    // buffer 0: every line voice stops, except the one IT last passed (the `it` bus stays)
    for (const n of ['real', 'sunk', 'its']) set(audio.bus[n].gain, zero ? 0 : 1, zero ? 0.5 : 0.3);
    const walls = isReal(st, 'WALLS');
    set(audio.revReturn.gain, walls ? 0.5 : 0); set(windG.gain, walls ? 0 : 0.05);
    voices.update(st, cam, lastPassed);
  }

  const near = (id) => direction(cam, world.centerOf(id));
  const insideSunk = () => {
    const pb = new THREE.Box3(new THREE.Vector3(flat.player.pos.x - 0.3, flat.player.pos.y + 0.1, flat.player.pos.z - 0.3), new THREE.Vector3(flat.player.pos.x + 0.3, flat.player.pos.y + 1.7, flat.player.pos.z + 0.3));
    return level.lines.some((l) => OUTLINED.has(l.kind) && !isReal(flat.st, l.id) && world.boxesOf(l.id).some((b) => b.intersectsBox(pb)));
  };
  const itPos = () => new THREE.Vector3(...level.itAnchor).setY(1.2);

  const subs = [];
  const on = (ev, fn) => { bus.on(ev, fn); subs.push([ev, fn]); };
  on('sort:start', ({ id, op }) => {
    sfx.pencil(); say(label[id] ?? id.toLowerCase(), { voice: 1 });
    caption(`you murmur: "${label[id]}"`, 1800);
  });
  on('sort:apply', ({ id, op }) => {
    const p = world.centerOf(id); sfx.thump(p);
    if (kind[id] === 'lamp' && op === 'raise') sfx.clunk(p);
    caption(op === 'sink' ? `${label[id]} goes under paper, ${near(id)}` : `${label[id]} comes back, ${near(id)}`);
    mixState();
  });
  on('sort:climb', ({ passed }) => {
    const p = itPos(); sfx.tick(p);
    if (passed && passed !== 'YOU') { lastPassed = passed; say(label[passed], { voice: 2, pos: p, delay: 0.4 }); caption(`something reads: "${label[passed]}", ${direction(cam, p)}`, 2200); }
    caption(`a page ticks, ${direction(cam, p)}`);
    mixState();
  });
  // IT: the room cuts for 1 s, a second voice reads "you", then its footsteps are cut from the last voice it passed
  on('it:surface', ({ pos }) => {
    const p = new THREE.Vector3(pos.x, 1.2, pos.z);
    audio.duck(1.0); say('you', { voice: 2, pos: p, delay: 1.05 }); // just after the 1 s cut, so it is heard
    caption('the room goes quiet', 1400); caption(`something reads: "you", ${direction(cam, p)}`, 2200); mixState();
  });
  let steps = 0;
  on('it:hunt', () => { steps = 0; });
  on('it:step', ({ pos }) => {
    const p = new THREE.Vector3(pos.x, 0.1, pos.z), from = lastPassed && level.voices?.[lastPassed];
    if (!(from && voices.grain(lastPassed, p))) sfx.wetPaperStep(p);
    if (steps++ % 4 === 0) caption(`footsteps like ${from ? (from.sound ?? label[lastPassed]) : 'wet paper'}, ${direction(cam, p)}`, 2200);
  });
  on('hunt:end', () => { caption('it goes back under'); mixState(); });
  on('caught', () => caption('ink'));
  on('refuse', ({ op, id, reason }) => {
    const n = label[id] ?? 'that';
    const why = {
      already: op === 'raise' ? `${n} is already above you: it's real` : `${n} is already under paper`,
      untouchable: `you can't touch ${n} yet`, self: 'that line is you', 'list-final': 'the list is final',
      'wont-fit': `${n} won't fit: you're in the way`, nothing: 'nothing to undo',
      far: `${n} is too far: get closer`, sunk: `${n} is under paper: raise it first (E)`, dark: 'too dark to find it: raise the light',
      blocked: `you can't get to ${n} yet: sink what's in the way (Q)`, hands: 'your hands are under paper: raise them (E)',
      notarget: 'nothing under the reticle: look at a thing first, or hold Tab',
      hunt: 'the crate lid is shut while it is behind you', unreachable: "you can't get to the crate from here",
    }[reason] ?? 'not now';
    if (reason === 'wont-fit') sfx.scribble(); else sfx.tap();
    caption(`pencil taps: ${why}`, 2600);
  });
  on('deliver', () => { sfx.crateLid(world.taggedBoxes('crate')[0].getCenter(new THREE.Vector3())); sfx.pencil(); caption('crate lid, pencil crosses a line off'); });
  on('pickup', () => caption('you lift it'));
  for (const ev of ['undo', 'restart', 'fall-restore', 'caught-restore']) on(ev, () => { lastPassed = null; mixState(); });
  on('step', () => {
    if (insideSunk()) { sfx.rustle(); return; }
    if (isReal(flat.st, 'FLOOR') || flat.standingOn()) sfx.footstep();
    const on_ = flat.standingOn(); // rescued things answer your step a beat late and lower
    if (on_ && flat.st.stained.includes(on_)) { sfx.echoStep(); caption(`${label[on_]} answers a beat late, under you`, 1800); }
  });

  // SINK ending: voices stop bottom to top over ~8 s, the Reader falls silent, the other reader says "you", only rain is left.
  // LISTED ending: nothing stops; the voices keep going under the credits.
  function endSequence(kind) {
    if (kind !== 'sink') return;
    voices.silenceInOrder(flat.st.order, 8, 'OUTSIDE');
    readerMuted(true);
    for (const [g] of [[bedG.gain], [humG.gain], [windG.gain], [breath.gain]]) set(g, 0, 3);
    setTimeout(() => { say('you', { voice: 2, force: true }); caption('someone reads: "you"', 3000); }, 8000);
  }
  const readerMuted = (v) => { readerSettings.muted = v; };

  mixState();
  return {
    endSequence,
    dispose() { for (const [ev, fn] of subs) bus.off(ev, fn); },
    update(dt) {
      audio.setListener(cam.position, cam.getWorldDirection(new THREE.Vector3()), cam.up);
      if ((tick += dt) > 0.1) { tick = 0; voices.update(flat.st, cam, lastPassed); }
    },
  };
}
