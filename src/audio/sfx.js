// Procedural touch sounds. Each plays from a world position (or the player bus when pos is null).
// No loud stings: every shot is short and sits near the level of the room.
import { audio, db } from './engine.js';
import { playTouch } from './files.js';

function out(node, pos, bus = 'effects') {
  const dest = audio.bus[bus] ?? audio.bus.player;
  if (pos) { const p = audio.spatial(pos); node.connect(p); p.connect(dest); } else node.connect(dest);
}

function shot({ pos = null, bus = 'player', delay = 0, dur = 0.2, gain = 0.3, noise = true, filter = ['lowpass', 1000, 1], freq = null, sweep = null, attack = 0.005, curve = 3 }) {
  const c = audio.ctx, t = c.currentTime + delay;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let head;
  if (noise) { head = audio.noiseSource(false); head.start(t, Math.random()); head.stop(t + dur + 0.05); }
  else { head = c.createOscillator(); head.frequency.setValueAtTime(freq, t); if (sweep) head.frequency.exponentialRampToValueAtTime(sweep, t + dur); head.start(t); head.stop(t + dur + 0.05); }
  const f = c.createBiquadFilter(); f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = filter[2];
  head.connect(f).connect(g);
  out(g, pos, bus);
}

// pencil: a few scratchy strokes
export function pencil(pos = null, strokes = 3) {
  if (playTouch('pencil', (src) => out(src, pos, 'player'))) return;
  for (let i = 0; i < strokes; i++) shot({ pos, delay: i * 0.07, dur: 0.07, gain: 0.16, filter: ['bandpass', 2600 + i * 500, 1.4], attack: 0.012 });
}
// low cardboard thump from the object's position
export function thump(pos) {
  if (playTouch('thump', (src) => out(src, pos, 'player'))) return;
  shot({ pos, noise: false, freq: 95, sweep: 48, dur: 0.18, gain: 0.55, filter: ['lowpass', 400, 0.7] });
  shot({ pos, dur: 0.06, gain: 0.25, filter: ['lowpass', 700, 0.8] });
}
// dry page tick from IT's direction
export function tick(pos) {
  if (playTouch('page_tick', (src) => out(src, pos, 'it'))) return;
  shot({ pos, bus: 'it', dur: 0.012, gain: 0.5, filter: ['highpass', 3200, 0.8], attack: 0.001 });
  shot({ pos, bus: 'it', noise: false, freq: 1900, sweep: 1500, dur: 0.02, gain: 0.12, filter: ['bandpass', 1900, 3], attack: 0.001 });
}
export function rustle(pos = null) {
  if (playTouch('rustle', (src) => out(src, pos, 'player'))) return;
  for (let i = 0; i < 4; i++) shot({ pos, delay: i * 0.05, dur: 0.09, gain: 0.14, filter: ['bandpass', 4200, 0.9], attack: 0.02 });
}
// lino footstep (a soft thud); surface is picked by whether FLOOR is real
export function footstep(pos = null) {
  shot({ pos, dur: 0.15, gain: 0.5, filter: ['lowpass', 170, 1.2], attack: 0.012 });
  shot({ pos, dur: 0.05, gain: 0.08, filter: ['bandpass', 1800, 1], attack: 0.004 });
}
// IT with nothing passed yet: bare wet paper
export function wetPaperStep(pos) {
  if (playTouch('wet_paper_step', (src) => out(src, pos, 'it'))) return;
  shot({ pos, bus: 'it', dur: 0.2, gain: 0.8, filter: ['bandpass', 700, 0.7], attack: 0.02 });
  shot({ pos, bus: 'it', dur: 0.07, gain: 0.7, filter: ['lowpass', 200, 1], attack: 0.006 });
}
// rescued things answer your step a beat late and lower
export function echoStep(delay = 0.22) { shot({ delay, dur: 0.18, gain: 0.3, filter: ['lowpass', 110, 1.2], attack: 0.015 }); }
export function tap() { shot({ bus: 'ui', dur: 0.03, gain: 0.25, filter: ['bandpass', 1500, 2], attack: 0.002 }); }
export function scribble() { for (let i = 0; i < 5; i++) shot({ bus: 'ui', delay: i * 0.04, dur: 0.05, gain: 0.14, filter: ['bandpass', 3000, 1.5], attack: 0.01 }); }
export function crateLid(pos) { if (playTouch('crate_lid', (src) => out(src, pos, 'player'))) return; shot({ pos, dur: 0.22, gain: 0.45, filter: ['lowpass', 500, 1], attack: 0.006 }); shot({ pos, dur: 0.08, gain: 0.2, filter: ['bandpass', 1200, 1.2], delay: 0.04 }); }
export function clunk(pos) { shot({ pos, noise: false, freq: 140, sweep: 60, dur: 0.14, gain: 0.5, filter: ['lowpass', 500, 1] }); shot({ pos, dur: 0.02, gain: 0.3, filter: ['bandpass', 2400, 2], attack: 0.001 }); }
export function silenceCut() { /* handled by the mix: room tone cuts */ }

// slow breath loop for low buffer; returns a handle with gain
export function breath() {
  const c = audio.ctx, n = audio.noiseSource(true);
  const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
  const g = c.createGain(); g.gain.value = 0;
  const lfo = c.createOscillator(); lfo.frequency.value = 0.22; const lg = c.createGain(); lg.gain.value = 0.5;
  const am = c.createGain(); am.gain.value = 0.5; lfo.connect(lg).connect(am.gain);
  n.connect(f).connect(am).connect(g); g.connect(audio.bus.player);
  n.start(); lfo.start();
  return { gain: g.gain };
}
export { db };
