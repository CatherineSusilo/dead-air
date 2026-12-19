// The Reader: every successful sort is read out under the breath, tired and flat.
// When IT passes a line, a second voice reads that line 0.4 s later from IT's direction.
// Only line names, never sentences. Procedural formant murmur until the generated voices exist.
import { audio, db } from './engine.js';
import { peek, slug } from './files.js';

const FORMANTS = [[730, 1090], [530, 1840], [270, 2290], [570, 840], [300, 870]];
const syllables = (name) => Math.max(1, (name.toLowerCase().match(/[aeiouy]+/g) ?? []).length);
const lastSaid = new Map();
export const readerSettings = { voice1: true, voice2: true, muted: false };

export function say(name, { voice = 1, pos = null, delay = 0, force = false } = {}) {
  if (!audio.ctx || (!force && (readerSettings.muted || !readerSettings[`voice${voice}`]))) return;
  const c = audio.ctx;
  if (voice === 1) { // sorted again within 20 s: the Reader skips it, only the pencil plays
    const now = c.currentTime;
    if (now - (lastSaid.get(name) ?? -99) < 20) return;
    lastSaid.set(name, now);
  }
  const t0 = c.currentTime + delay;
  const pitch = (voice === 1 ? 104 : 128) * (1 + (Math.random() - 0.5) * 0.06); // +-3%
  const level = (voice === 1 ? 0.22 : 0.55) * db((Math.random() - 0.5) * 4);      // +-2 dB
  const dest = c.createGain(); dest.gain.value = level;
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = voice === 1 ? 2600 : 3400;
  dest.connect(lp);
  if (pos) { const p = audio.spatial(pos); lp.connect(p); p.connect(audio.bus.reader); } else lp.connect(audio.bus.reader);
  const file = peek(`reader${voice}_${slug(name.toLowerCase())}`);
  if (file) { // a generated reading replaces the murmur
    const src = c.createBufferSource(); src.buffer = file; src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.06; src.connect(dest); src.start(t0); return;
  }
  const n = syllables(name);
  for (let i = 0; i < n; i++) {
    const t = t0 + i * 0.17, [f1, f2] = FORMANTS[(name.charCodeAt(i % name.length) + i) % FORMANTS.length];
    const osc = c.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(pitch * 1.04, t); osc.frequency.linearRampToValueAtTime(pitch * 0.94, t + 0.15); // flat, falling
    const noise = audio.noiseSource(false), ng = c.createGain(); ng.gain.value = 0.35; noise.connect(ng);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(1, t + 0.03); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    for (const [f, q, g] of [[f1, 7, 1], [f2, 9, 0.55]]) {
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
      const pg = c.createGain(); pg.gain.value = g;
      osc.connect(bp); ng.connect(bp); bp.connect(pg).connect(env);
    }
    env.connect(dest);
    osc.start(t); osc.stop(t + 0.18); noise.start(t, Math.random()); noise.stop(t + 0.18);
  }
}
