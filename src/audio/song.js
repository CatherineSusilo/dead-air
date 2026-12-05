// The lullaby, played from the note list so Answer Keys, the music-box teeth
// and the six wear stages all use exact notes.
import { audio } from './engine.js';
import { tone, hiss } from './synth.js';
import { BEAT, FREQ, PHRASES, CHORDS, BASS, degradePhrase, phraseOrder } from '../story/lullaby.js';

export function pianoNote(note, at = 0, dur = 1.2, gain = 0.2, dest = audio.song) {
  const f = FREQ[note];
  if (!f) return;
  tone(dest, { freq: f, type: 'triangle', at, dur: dur + 0.5, gain, attack: 0.006 });
  tone(dest, { freq: f * 2, at, dur: dur * 0.6, gain: gain * 0.25, attack: 0.004 });
  tone(dest, { freq: f * 3.01, at, dur: dur * 0.3, gain: gain * 0.08, attack: 0.003 });
}

export function boxNote(note, at = 0, gain = 0.1, dest = audio.song) {
  const f = FREQ[note];
  if (!f) return;
  tone(dest, { freq: f * 2, at, dur: 1.1, gain, attack: 0.002 });
  tone(dest, { freq: f * 5.4, at, dur: 0.25, gain: gain * 0.22, attack: 0.001 });
}

// a closed-mouth hum: sawtooth through two soft formants, slow vibrato
export function humNote(note, at = 0, dur = 0.9, { gain = 0.13, dest = audio.song, low = true, hoarse = 0, detune = 0 } = {}) {
  const c = audio.ctx;
  const f = FREQ[note] / (low ? 2 : 1);
  if (!f) return;
  const t = c.currentTime + at;
  const o = c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f * 0.985, t);
  o.frequency.linearRampToValueAtTime(f, t + 0.12);
  o.detune.value = detune;
  const vib = c.createOscillator();
  vib.frequency.value = 4.6;
  const depth = c.createGain();
  depth.gain.value = f * 0.008;
  vib.connect(depth).connect(o.frequency);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = low ? 620 : 900;
  const nasal = c.createBiquadFilter();
  nasal.type = 'peaking';
  nasal.frequency.value = 280;
  nasal.Q.value = 3;
  nasal.gain.value = 9;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.14);
  g.gain.setValueAtTime(gain, t + Math.max(0.15, dur - 0.18));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.1);
  o.connect(lp).connect(nasal).connect(g).connect(dest);
  o.start(t); vib.start(t);
  o.stop(t + dur + 0.2); vib.stop(t + dur + 0.2);
  if (hoarse > 0) hiss(dest, { at, dur, gain: gain * hoarse * 0.5, freq: 900, q: 1.5, attack: 0.15 });
}

// one phrase on one voice. returns seconds
export function playPhrase(i, { voice = 'hum', stage = 1, at = 0, gain, dest, low = true, hoarse = 0, flatAt = -1, upTo = Infinity } = {}) {
  const notes = stage > 1 ? degradePhrase(i, stage) : PHRASES[i].map(([n, d]) => ({ n, d }));
  let t = at;
  notes.slice(0, upTo).forEach(({ n, d }, k) => {
    const dur = d * BEAT;
    if (n && audio.ctx) {
      if (voice === 'hum') humNote(n, t, dur * 0.95, { gain: gain ?? 0.13, dest, low, hoarse, detune: k === flatAt ? -100 : 0 });
      else if (voice === 'piano') pianoNote(n, t, dur, gain ?? 0.2, dest);
      else boxNote(n, t, gain ?? 0.1, dest);
    }
    t += dur;
  });
  return t - at;
}

// the recorded lullaby at a wear stage: dad's voice on tape when a file exists
// (lullaby_stage1-6, or a named take like record_take), else synth stems
export function playArrangement({ stage = 1, at = 0, dest = audio.song, level = 1, phrases = phraseOrder(stage), file = `lullaby_stage${stage}` } = {}) {
  if (!audio.ctx) return 0;
  if (audio.has('music', file)) {
    const node = audio.ctx.createGain();
    node.gain.value = level;
    node.connect(dest);
    audio.buffer(audio.file('music', file)).then((b) => {
      if (!b) return;
      audio.play(b, node, {});
      audio.setArrangement(node, level, audio.now() + b.duration);
    });
    return 20;
  }
  if (stage >= 6) {
    tone(dest, { freq: 65.4, dur: 9, gain: 0.07 * level, attack: 2, type: 'sawtooth' });
    audio.setArrangement(null, level, audio.now() + 9);
    return 9;
  }
  let t = at;
  for (const i of phrases) {
    const len = PHRASES[i].reduce((s, [, d]) => s + d, 0) * BEAT;
    playPhrase(i, { voice: 'box', stage, at: t, dest, gain: 0.07 * level });
    if (stage <= 4) playPhrase(i, { voice: 'hum', stage, at: t, dest, gain: 0.08 * level });
    if (stage <= 2) playPhrase(i, { voice: 'piano', stage, at: t, dest, gain: 0.07 * level });
    if (stage <= 1) CHORDS[i].forEach((n) => tone(dest, { freq: FREQ[n], type: 'sine', at: t, dur: len, gain: 0.035 * level, attack: 1.2 }));
    if (stage <= 2) tone(dest, { freq: FREQ[BASS[i]], at: t, dur: len, gain: 0.09 * level, attack: 0.3 });
    t += len + 0.35;
  }
  audio.setArrangement(null, level, audio.now() + t - at);
  return t - at;
}
