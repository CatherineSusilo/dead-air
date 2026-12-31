// The lullaby, played from the note list so Answer Keys, the music-box teeth
// and the six wear stages all use exact notes.
import { audio } from './engine.js';
import { tone, hiss } from './synth.js';
import { BEAT, FREQ, PHRASES, CHORDS, BASS, degradePhrase, phraseOrder, phraseSeconds } from '../story/lullaby.js';

export function pianoNote(note, at = 0, dur = 1.2, gain = 0.2, dest = audio.song) {
  const f = FREQ[note];
  if (!f) return;
  tone(dest, { freq: f, type: 'triangle', at, dur: dur + 0.5, gain, attack: 0.006 });
  tone(dest, { freq: f * 2, at, dur: dur * 0.6, gain: gain * 0.25, attack: 0.004 });
  tone(dest, { freq: f * 3.01, at, dur: dur * 0.3, gain: gain * 0.08, attack: 0.003 });
}

export function boxNote(note, at = 0, gain = 0.1, dest = audio.song, cents = 0) {
  const f = FREQ[note] && FREQ[note] * 2 ** (cents / 1200);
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

// The real hums: each phrase hummed on the notes by a cast voice
// (hum_<who>_p<i>, made by scripts/gen-hum-pool.mjs, 0.35 s of room before).
// Loaded once so they can be scheduled to the sample, like the synth was.
const HUMS = new Map();
const PAD = 0.35;
// Dad's runs on the monitor are whole performances (same script):
// one phrase or several, breaths between, sometimes trailing off
export const RUNS = ['run0x', 'run01', 'run012', 'run01x'];
export async function loadHums() {
  const ids = [...['dad', 'dad40', 'you'].flatMap((who) => PHRASES.map((_, i) => `hum_${who}_p${i}`)), ...RUNS.map((r) => `hum_dad_${r}`)];
  await Promise.all(ids.map(async (id) => {
    if (audio.has('music', id)) HUMS.set(id, await audio.buffer(audio.file('music', id)));
  }));
}

// one of Dad's runs, whole. returns seconds, or 0 if it isn't loaded
export function humRun(run, { dest = audio.song, gain = 1 } = {}) {
  const buf = HUMS.get(`hum_dad_${run}`);
  if (!buf || !audio.ctx) return 0;
  audio.play(buf, dest, { gain });
  return buf.duration;
}
export const canHum = (who, i) => !!HUMS.get(`hum_${who}_p${i}`);

// `who` hums `phrases` one after another, `gap` seconds apart. `upTo` cuts the
// last phrase after that many notes; `from` starts the first phrase at that
// note; `flat` = [phrase, note] sings that one note a semitone flat. falls
// back to the synth hum for anything without a file. returns seconds
export function hum(who, phrases, { dest = audio.song, gain = 1, at = 0, gap = 0.3, upTo = Infinity, from = 0, flat = null, rate = 1 } = {}) {
  const c = audio.ctx;
  if (!c) return 0;
  const list = [].concat(phrases);
  let t = at;
  list.forEach((i, n) => {
    const beats = PHRASES[i].map(([, d]) => d * BEAT);
    const first = n === 0 ? from : 0;
    const last = n === list.length - 1 ? Math.min(beats.length, upTo) : beats.length;
    const skip = beats.slice(0, first).reduce((a, b) => a + b, 0);
    const len = beats.slice(first, last).reduce((a, b) => a + b, 0);
    const buf = HUMS.get(`hum_${who}_p${i}`);
    if (buf) {
      const when = c.currentTime + t;
      const src = c.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = c.createGain();
      const cut = last < beats.length;
      g.gain.setValueAtTime(gain, when);
      if (cut) { g.gain.setValueAtTime(gain, when + len / rate - 0.12); g.gain.linearRampToValueAtTime(0, when + len / rate + 0.05); }
      if (flat && flat[0] === i) {
        const on = beats.slice(first, flat[1]).reduce((a, b) => a + b, 0) / rate;
        src.detune.setValueAtTime(0, when + on - 0.04);
        src.detune.linearRampToValueAtTime(-100, when + on + 0.06);
      }
      src.connect(g).connect(dest);
      // a breath of the room before the voice, the tail after
      src.start(Math.max(c.currentTime, when - 0.08), PAD + skip - 0.08, (len + (cut ? 0.1 : PAD)) / rate + 0.08);
    } else {
      playPhrase(i, { at: t, dest, gain: 0.13 * gain, upTo: last, flatAt: flat && flat[0] === i ? flat[1] : -1 });
    }
    t += len / rate + (n < list.length - 1 ? gap : 0);
  });
  return t - at;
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
export function playArrangement({ stage = 1, at = 0, dest = audio.song, level = 1, phrases = phraseOrder(stage), file = `lullaby_stage${stage}`, loop, wrap = false } = {}) {
  if (!audio.ctx) return 0;
  if (audio.has('music', file)) {
    const node = audio.ctx.createGain();
    node.gain.value = level;
    node.connect(dest);
    audio.buffer(audio.file('music', file)).then((b) => {
      if (!b) return;
      // the stages are one take at worsening wear: a new stage picks up where the last one is, and they cross over,
      // so the song carries on getting worse instead of starting again
      const prev = audio.arrangement;
      const live = prev?.gain && audio.arrangementActive();
      const again = loop ?? (live && prev.loop);
      const from = wrap || !live ? 0 : Math.min(audio.now() - prev.since, b.duration - 0.05);
      if (live) {
        prev.gain.gain.cancelScheduledValues(audio.now());
        prev.gain.gain.setTargetAtTime(0, audio.now(), 0.35);
        node.gain.value = 0;
        node.gain.setTargetAtTime(level, audio.now(), 0.35);
      }
      audio.play(b, node, { offset: from });
      audio.setArrangement(node, level, audio.now() + b.duration - from, audio.now() - from);
      audio.arrangement.loop = !!again;
      // a looping take comes round again over its own last second, so it never goes quiet
      clearTimeout(audio._loopT);
      if (again) {
        audio._loopT = setTimeout(() => {
          if (audio.arrangement?.gain === node) playArrangement({ stage, dest, level, file, loop: true, wrap: true });
        }, Math.max(0, (b.duration - from - 1.2) * 1000));
      }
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

// let the running take sink away and stop it looping
export function fadeArrangement(secs = 4) {
  clearTimeout(audio._loopT);
  const a = audio.arrangement;
  if (a?.gain) a.gain.gain.setTargetAtTime(0, audio.now(), secs / 3);
  audio.setArrangement(null, 1, 0);
}
