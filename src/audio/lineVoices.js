// Every line has a voice; its place on the list decides how you hear it.
// Parameters are retargeted with ramps of 0.3 s or less. A loop is never restarted.
import { audio, db } from './engine.js';
import { voiceParams } from './voiceParams.js';
import { buffer, isHunting } from '../core/list.js';
import { peek } from './files.js';

const RAMP = 0.12; // time constant: settles well inside 0.3 s
const LEN = 4;     // seconds, all loops are exact cycles

// ---- procedural sources (replaced by generated files of the same id when they exist) ----
function make(fn) { const sr = audio.ctx.sampleRate, n = sr * LEN, b = audio.ctx.createBuffer(1, n, sr); fn(b.getChannelData(0), sr, n); return b; }
const rand = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const click = (d, at, sr, amp, f1 = 3300, f2 = 4700, len = 0.006) => {
  for (let i = 0; i < len * sr * 4 && at + i < d.length; i++) {
    const t = i / sr, e = Math.exp(-t / len);
    d[at + i] += amp * e * (Math.sin(2 * Math.PI * f1 * t) + 0.6 * Math.sin(2 * Math.PI * f2 * t));
  }
};
const GEN = {
  // electrical buzz on the flat's root note (110 Hz: integer cycles in 4 s)
  buzz: (root) => make((d, sr, n) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = 0.5 * (Math.sin(2 * Math.PI * root * t) + 0.5 * Math.sin(2 * Math.PI * root * 2 * t) + 0.35 * Math.sin(2 * Math.PI * root * 3 * t) + 0.15 * Math.sin(2 * Math.PI * root * 5 * t)) + 0.02 * (Math.random() - 0.5); } }),
  // wire hangers ticking together
  ticks: () => make((d, sr) => { const r = rand(7); for (let k = 0; k < 9; k++) click(d, Math.floor(r() * (d.length - 2000)), sr, 0.25 + r() * 0.35, 2800 + r() * 1500, 4200 + r() * 1200); }),
  // loose page flutter
  flutter: () => make((d, sr, n) => { const r = rand(11); for (let k = 0; k < 6; k++) { const at = Math.floor(r() * (n - 9000)), len = 4000 + r() * 4000; for (let i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * 0.2 * Math.sin(Math.PI * i / len) ** 2; } }),
  // cloth shifting
  cloth: () => make((d, sr, n) => { let lp = 0; for (let i = 0; i < n; i++) { lp += 0.12 * ((Math.random() * 2 - 1) - lp); d[i] = lp * (0.3 + 0.3 * Math.sin(2 * Math.PI * i / sr * 0.5) ** 2); } }),
  // draught under a door
  // old compressor hum, a little unsteady
  hum: (root) => make((d, sr, n) => { for (let i = 0; i < n; i++) { const t = i / sr; d[i] = 0.5 * (Math.sin(2 * Math.PI * root * t) + 0.45 * Math.sin(2 * Math.PI * root * 2 * t) + 0.2 * Math.sin(2 * Math.PI * root * 3 * t)) * (0.9 + 0.1 * Math.sin(2 * Math.PI * 0.5 * t)); } }),
  // mantel clock: a tick and a lower tock every second
  clock: () => make((d, sr) => { for (let k = 0; k < LEN * 2; k++) click(d, Math.floor(k * 0.5 * sr), sr, k % 2 ? 0.5 : 0.7, k % 2 ? 1500 : 2100, k % 2 ? 2300 : 3100, 0.008); }),
  // cold metal ticking as it cools
  metalTicks: () => make((d, sr) => { const r = rand(23); for (let k = 0; k < 7; k++) click(d, Math.floor(r() * (d.length - 3000)), sr, 0.3 + r() * 0.3, 1200 + r() * 600, 2500, 0.012); }),
  // rattle of rings / springs settling
  rattle: () => make((d, sr) => { const r = rand(31); for (let k = 0; k < 14; k++) click(d, Math.floor(r() * (d.length - 3000)), sr, 0.12 + r() * 0.15, 5200 + r() * 1500, 7000, 0.004); }),
  // old sofa springs settling: low twangs
  springs: () => make((d, sr) => { const r = rand(41); for (let k = 0; k < 6; k++) { const at = Math.floor(r() * (d.length - 14000)), f = 210 + r() * 160; for (let i = 0; i < 12000; i++) { const t = i / sr, e = Math.exp(-t * 14), ph = 2 * Math.PI * (f + 40 * Math.exp(-t * 9)) * t; d[at + i] += 0.3 * e * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.25 * Math.sin(3.01 * ph)); } } }),
  // rain and far traffic from a doorway
  rain: () => make((d, sr, n) => { let a = 0, b = 0, lo = 0; for (let i = 0; i < n; i++) { const x = Math.random() * 2 - 1; a += 0.5 * (x - a); b += 0.02 * (x - b); lo += 0.004 * (x - lo); d[i] = 0.5 * (x - a) * 0.4 + 0.35 * b * (0.7 + 0.3 * Math.sin(2 * Math.PI * i / sr * 0.37)) + 1.4 * lo * (0.6 + 0.4 * Math.sin(2 * Math.PI * i / sr * 0.25)); } }),
  // the neighbour's room tone through a wall
  murmur: (root) => make((d, sr, n) => { let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += 0.05 * ((Math.random() * 2 - 1) - lp); d[i] = 0.35 * Math.sin(2 * Math.PI * root * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 0.25 * t)) + lp * 0.8; } }),
  draught: () => make((d, sr, n) => { let a = 0, b = 0; for (let i = 0; i < n; i++) { const x = Math.random() * 2 - 1; a += 0.03 * (x - a); b += 0.4 * (a - b); d[i] = b * (0.6 + 0.4 * Math.sin(2 * Math.PI * i / sr * 0.25)); } }),
  // cardboard creak
  creak: () => make((d, sr, n) => { for (let i = 0; i < n; i++) { const t = i / sr, env = Math.max(0, Math.sin(2 * Math.PI * t * 0.5)) ** 4; d[i] = env * 0.15 * Math.sin(2 * Math.PI * (320 + 40 * Math.sin(t * 5)) * t) * (0.7 + 0.3 * Math.random()); } }),
};

export function createVoices(level, world) {
  const c = audio.ctx, voices = new Map();
  for (const l of level.lines) {
    const spec = level.voices?.[l.id]; if (!spec) continue;
    const buf = peek(`${level.id}_${l.id}`) ?? GEN[spec.gen](spec.arg); // a generated loop replaces the procedural one
    const rev = c.createBuffer(1, buf.length, buf.sampleRate); // some grains reversed, for ITS
    rev.getChannelData(0).set(buf.getChannelData(0).slice().reverse());

    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.5;
    const trim = c.createGain(); trim.gain.value = spec.gain;
    const lvl = c.createGain(); lvl.gain.value = 0;
    // wobble: a 0.4 Hz detune LFO, only deep when the line is wrong
    const lfo = c.createOscillator(); lfo.frequency.value = 0.4; const lfoDepth = c.createGain(); lfoDepth.gain.value = 0;
    lfo.connect(lfoDepth).connect(src.detune);
    const rsrc = c.createBufferSource(); rsrc.buffer = rev; rsrc.loop = true;
    const rg = c.createGain(); rg.gain.value = 0;
    const rl = c.createOscillator(); rl.frequency.value = 0.31; const rd = c.createGain(); rd.gain.value = 0.5; rl.connect(rd).connect(rg.gain);
    rsrc.connect(rg).connect(lp);
    src.connect(lp); lp.connect(trim).connect(lvl);
    const pan = audio.spatial(world.centerOf(l.id) ?? [0, 1, 0]);
    lvl.connect(pan);
    const to = {};
    for (const b of ['real', 'sunk', 'its']) { to[b] = c.createGain(); to[b].gain.value = 0; pan.connect(to[b]); to[b].connect(audio.bus[b]); }
    const rev_send = c.createGain(); rev_send.gain.value = 0; lvl.connect(rev_send).connect(audio.revIn);
    // 180 ms late wrong copy for rescued lines
    const dly = c.createDelay(0.5); dly.delayTime.value = 0.18; const dlp = c.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 600;
    const ghost = c.createGain(); ghost.gain.value = 0; lvl.connect(dly).connect(dlp).connect(ghost).connect(pan);
    // IT's anchor repeats the last line it passed, faintly
    const itPan = audio.spatial(level.itAnchor); const itSend = c.createGain(); itSend.gain.value = 0;
    lvl.connect(itSend).connect(itPan); itPan.connect(audio.bus.it);
    src.start(); rsrc.start(); lfo.start(); rl.start();
    voices.set(l.id, { spec, buf, src, lp, lvl, lfoDepth, rg, pan, to, rev_send, ghost, itSend, behind: 1 });
  }

  const set = (p, v, tc = RAMP) => p.setTargetAtTime(v, c.currentTime, tc);
  let frozen = false;
  return {
    voices,
    // The end: every line voice stops in list order, bottom to top, over `secs`; `keep` (the rain) stays.
    silenceInOrder(order, secs, keep) {
      frozen = true;
      const ids = order.slice().reverse().filter((id) => voices.has(id) && id !== keep);
      ids.forEach((id, i) => voices.get(id).lvl.gain.setTargetAtTime(0, c.currentTime + (i * secs) / Math.max(1, ids.length), 0.4));
    },
    // One footstep cut from a line's own voice (sofa springs, kettle ticks, curtain rings), played from IT.
    grain(id, pos) {
      const v = voices.get(id); if (!v) return false;
      const t = c.currentTime, src = c.createBufferSource(); src.buffer = v.buf; src.playbackRate.value = 0.8;
      const g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v.spec.gain * 4.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      const p = audio.spatial(pos); src.connect(lp).connect(g).connect(p); p.connect(audio.bus.it);
      src.start(t, Math.random() * (v.buf.duration - 0.4)); src.stop(t + 0.3);
      return true;
    },
    // Retarget every voice from the list. `lastPassed` = the line IT passed last; `cam` for the behind-you filter.
    update(st, cam, lastPassed) {
      if (frozen) return;
      const buf0 = buffer(st) === 0 ? 0 : 1; // buffer 0: only IT's last line and the player remain
      const drift = Math.max(0, 3 - buffer(st)) * 13; // up to 40 cents apart at buffer 0
      for (const [id, v] of voices) {
        const p = voiceParams(st, id); if (!p) continue;
        const layer = p.wrong ? 'its' : p.gainDb < 0 ? 'sunk' : 'real';
        for (const b of ['real', 'sunk', 'its']) set(v.to[b].gain, b === layer ? 1 : 0);
        const pos = world.centerOf(id); audio.place(v.pan, pos);
        // front and back are easily confused: low-pass sounds behind the player
        const fx = -Math.sin(cam.rotation.y), fz = -Math.cos(cam.rotation.y);
        const dx = pos.x - cam.position.x, dz = pos.z - cam.position.z, len = Math.hypot(dx, dz) || 1;
        const behind = (fx * dx + fz * dz) / len < -0.2 ? 2200 : 20000;
        set(v.lp.frequency, Math.min(p.cutoff, behind));
        set(v.lvl.gain, db(p.gainDb) * (buf0 || id === lastPassed ? 1 : 0), 0.3);
        set(v.src.playbackRate, 2 ** (p.semitones / 12));
        set(v.lfoDepth.gain, p.wobbleHz ? 35 : v.spec.tonal ? drift : 0);
        set(v.rg.gain, p.reversed ? 0.5 : 0);
        set(v.rev_send.gain, p.reverb * 0.35);
        set(v.ghost.gain, p.ghostMs ? 0.25 : 0);
        set(v.itSend.gain, id === lastPassed && !isHunting(st) ? 0.5 : 0);
      }
    },
  };
}
