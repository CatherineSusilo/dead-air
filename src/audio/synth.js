// Small building blocks for the code-made sounds.
import { audio } from './engine.js';

export function tone(dest, { freq, type = 'sine', at = 0, dur = 0.4, gain = 0.2, attack = 0.01, glide = null }) {
  const c = audio.ctx;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function hiss(dest, { at = 0, dur = 0.3, gain = 0.2, type = 'bandpass', freq = 1000, q = 1, attack = 0.005, glide = null }) {
  const c = audio.ctx;
  const t = c.currentTime + at;
  const s = audio.noise(true);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (glide) f.frequency.linearRampToValueAtTime(glide, t + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 2);
  s.stop(t + dur + 0.05);
}

// a looping noise bed whose level can be ridden
export function bed(dest, { type = 'lowpass', freq = 500, q = 0.7, gain = 0.05 }) {
  const c = audio.ctx;
  const s = audio.noise(true);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = gain;
  s.connect(f).connect(g).connect(dest);
  s.start();
  return {
    gain: g.gain,
    set(v, tc = 0.5) { g.gain.setTargetAtTime(v, c.currentTime, tc); },
    stop() { try { s.stop(); } catch { /* already stopped */ } },
  };
}
