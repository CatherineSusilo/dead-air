// cue(id): play a committed sound-effect file, or its synthesized stand-in.
import { audio } from './engine.js';
import { tone, hiss } from './synth.js';
import { CUES } from '../story/cues.js';

const steps = (d, times, f = 420, gain = 0.16) =>
  times.forEach((t) => hiss(d, { at: t, dur: 0.22, gain, freq: f, q: 0.8, attack: 0.06 }));
const knocks = (d, times, gain = 0.5, f = 130) => times.forEach((t) => {
  tone(d, { freq: f, at: t, dur: 0.14, gain, attack: 0.002, glide: f * 0.6 });
  hiss(d, { at: t, dur: 0.05, gain: gain * 0.5, freq: 700 });
});
const click = (d, t = 0, gain = 0.3, f = 2200) => hiss(d, { at: t, dur: 0.035, gain, freq: f, q: 2, attack: 0.001 });

const SYNTH = {
  needle: (d) => { knocks(d, [0], 0.4, 90); hiss(d, { at: 0.05, dur: 1.6, gain: 0.06, type: 'highpass', freq: 3000 }); },
  clunk: (d) => { knocks(d, [0], 0.45, 110); click(d, 0.01, 0.4, 1500); },
  tapeStop: (d) => { click(d, 0, 0.4); tone(d, { freq: 160, dur: 0.35, gain: 0.08, glide: 40, type: 'sawtooth' }); },
  erase: (d) => hiss(d, { dur: 1.6, gain: 0.18, freq: 800, glide: 6000, attack: 0.4 }),
  taps: (d) => knocks(d, [0, 0.75], 0.3, 160),
  shuffle: (d) => steps(d, [0, 0.62, 1.24, 1.86, 3.1, 3.72, 4.34]),
  wallSlide: (d) => [0, 1.5, 2.7].forEach((t) => hiss(d, { at: t, dur: 1.1, gain: 0.1, freq: 2600, glide: 1500, q: 0.6, attack: 0.4 })),
  pacing: (d) => {
    steps(d, [0, 0.35, 0.68, 1.9, 2.2, 3.4, 4.1, 4.4], 380, 0.2);
    [0.7, 3.45].forEach((t) => tone(d, { freq: 310, type: 'sawtooth', at: t, dur: 0.45, gain: 0.04, glide: 250, attack: 0.1 }));
  },
  thud: (d) => { tone(d, { freq: 70, dur: 0.5, gain: 0.45, glide: 38, attack: 0.02 }); hiss(d, { dur: 0.35, gain: 0.12, type: 'lowpass', freq: 240, attack: 0.03 }); },
  kettle: (d) => { hiss(d, { dur: 5, gain: 0.09, freq: 500, glide: 2200, attack: 3 }); [0.8, 1.15, 1.4].forEach((t) => tone(d, { freq: 2100, at: t, dur: 0.25, gain: 0.05 })); },
  funeral: (d) => {
    for (let i = 0; i < 26; i++) hiss(d, { at: i * 0.29 + Math.random() * 0.15, dur: 0.3, gain: 0.05, freq: 260 + Math.random() * 380, q: 5, attack: 0.09 });
    hiss(d, { at: 3.1, dur: 0.18, gain: 0.14, freq: 600 }); tone(d, { freq: 1750, at: 5.2, dur: 0.3, gain: 0.05 });
  },
  clockTick: (d) => { for (let i = 0; i < 6; i++) click(d, i, 0.28, i % 2 ? 1700 : 2100); },
  friends: (d) => {
    for (let i = 0; i < 30; i++) hiss(d, { at: i * 0.17 + Math.random() * 0.1, dur: 0.14, gain: 0.07 * (i % 11 < 6 ? 1 : 0.3), freq: 500 + Math.random() * 600, q: 4, attack: 0.03 });
  },
  fridge: (d) => { tone(d, { freq: 98, dur: 5, gain: 0.07, attack: 0.6 }); tone(d, { freq: 196, dur: 5, gain: 0.02, attack: 0.6 }); },
  boxWind: (d) => { for (let i = 0; i < 16; i++) click(d, i * 0.13 + (i % 4) * 0.02, 0.2, 3200); },
  batteryClick: (d) => click(d, 0, 0.35, 3600),
  curtains: (d) => { hiss(d, { dur: 1.7, gain: 0.14, freq: 900, glide: 500, attack: 0.5 }); [0.2, 0.55, 0.9, 1.3].forEach((t) => click(d, t, 0.08, 1100)); },
  lamp: (d) => click(d, 0, 0.35, 1800),
  switchOff: (d) => click(d, 0, 0.35, 1300),
  cloth: (d) => hiss(d, { dur: 1.3, gain: 0.14, type: 'lowpass', freq: 900, glide: 300, attack: 0.25 }),
  radioOff: (d) => { hiss(d, { dur: 0.5, gain: 0.12, freq: 1500, glide: 300 }); click(d, 0.55, 0.35); },
  lid: (d) => { click(d, 0, 0.3, 1600); [0.2, 0.27, 0.36].forEach((t) => click(d, t, 0.12, 3000)); click(d, 0.7, 0.3, 1200); },
  buzzer: (d) => tone(d, { freq: 190, type: 'square', dur: 0.7, gain: 0.09, attack: 0.04 }),
  dialTone: (d) => { tone(d, { freq: 350, dur: 2.2, gain: 0.05, attack: 0.05 }); tone(d, { freq: 440, dur: 2.2, gain: 0.05, attack: 0.05 }); },
  dialling: (d) => { for (let i = 0; i < 14; i++) click(d, i * 0.1 + Math.floor(i / 5) * 0.3, 0.16, 2400); },
  deadNumber: (d) => [950, 1400, 1800].forEach((f, i) => tone(d, { freq: f, at: i * 0.38, dur: 0.34, gain: 0.07 })),
  receiver: (d) => knocks(d, [0, 0.09], 0.25, 220),
  porch: (d) => { steps(d, [0, 0.28, 0.6, 0.9, 1.2, 1.5], 900, 0.18); knocks(d, [2.3, 3.0, 3.7], 0.18, 90); },
  knock: (d) => knocks(d, [0, 0.5, 1.0], 0.5, 120),
  vanDoor: (d) => { hiss(d, { dur: 0.9, gain: 0.14, freq: 500, glide: 900, attack: 0.3 }); knocks(d, [1.7], 0.45, 75); },
  engine: (d) => { tone(d, { freq: 52, type: 'sawtooth', dur: 7, gain: 0.07, attack: 0.5, glide: 80 }); hiss(d, { dur: 7, gain: 0.09, type: 'lowpass', freq: 260, glide: 90, attack: 1 }); },
  birds: (d) => { for (const t of [0.3, 0.55, 2.4, 4.3, 4.5, 4.75, 6.6]) tone(d, { freq: 2600 + Math.random() * 900, at: t, dur: 0.16, gain: 0.035, glide: 3800 }); },
  razor: (d) => { click(d, 0, 0.4, 4500); hiss(d, { at: 0.08, dur: 0.4, gain: 0.07, freq: 3000, glide: 900 }); },
  drawer: (d) => { hiss(d, { dur: 0.6, gain: 0.13, freq: 350, glide: 600, attack: 0.1 }); knocks(d, [0.65], 0.2, 100); },
  marker: (d) => click(d, 0, 0.3, 2700),
  reversed: (d) => { for (let i = 0; i < 6; i++) hiss(d, { at: i * 0.22, dur: 0.24, gain: 0.07, freq: 320 + Math.random() * 300, q: 6, attack: 0.21 }); },
  creak: (d) => tone(d, { freq: 190, type: 'sawtooth', dur: 1.3, gain: 0.045, glide: 270, attack: 0.5 }),
  // stand-ins for the Care Round's four trouble sounds until the files play
  troubleTv: (d) => hiss(d, { dur: 2.2, gain: 0.16, type: 'highpass', freq: 4800, attack: 0.1 }),
  troubleRadio: (d) => { for (let i = 0; i < 10; i++) hiss(d, { at: i * 0.2 + Math.random() * 0.08, dur: 0.22, gain: 0.07, freq: 380 + Math.random() * 420, q: 5, attack: 0.05 }); },
  troubleLight: (d) => { tone(d, { freq: 118, type: 'sawtooth', dur: 2, gain: 0.045, attack: 0.05 }); tone(d, { freq: 237, type: 'square', dur: 2, gain: 0.015, attack: 0.05 }); },
  troubleDraught: (d) => { hiss(d, { dur: 2, gain: 0.12, type: 'lowpass', freq: 380, glide: 160, attack: 0.5 }); [0.3, 0.9, 1.5].forEach((t) => hiss(d, { at: t, dur: 0.04, gain: 0.1, freq: 2400, q: 3 })); },
};

const listeners = [];
export const onCaption = (fn) => listeners.push(fn);

// returns seconds the cue lasts
export function cue(id, { pan = 0, gain = 1, caption = true, muffle = null } = {}) {
  const meta = CUES[id];
  if (!meta) throw new Error(`unknown cue ${id}`);
  if (caption) listeners.forEach((fn) => fn(meta.caption, meta.sec));
  if (!audio.ctx) return meta.sec;
  const g = audio.ctx.createGain();
  g.gain.value = gain;
  let out = audio.panned(pan, audio.room);
  if (muffle) {
    const f = audio.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = muffle;
    f.connect(out);
    out = f;
  }
  g.connect(out);
  if (audio.has('sfx', id)) {
    audio.buffer(audio.file('sfx', id)).then((buf) => (buf ? audio.play(buf, g) : SYNTH[id]?.(g)));
  } else {
    SYNTH[id]?.(g);
  }
  return meta.sec;
}

// your own heartbeat, felt more than heard: a low lub-dub straight into the
// ears (no room on it). to(bpm, secs) speeds it up over time; stop() ends it
// cleanly after the beat in hand
export function heartbeat(bpm = 100, { gain = 0.16 } = {}) {
  const c = audio.ctx;
  if (!c) return { to() {}, stop() {} };
  const out = c.createGain();
  out.gain.value = gain;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 160;
  out.connect(lp).connect(audio.master);
  const thump = (at, f, level) => {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f, at);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, at + 0.12);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(level, at + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
    o.connect(g).connect(out);
    o.start(at); o.stop(at + 0.2);
  };
  let rate = bpm, from = bpm, goal = bpm, t0 = c.currentTime, span = 0, next = c.currentTime + 0.05, live = true;
  const tick = setInterval(() => {
    const now = c.currentTime;
    rate = span ? from + (goal - from) * Math.min(1, (now - t0) / span) : goal;
    while (live && next < now + 0.15) {
      const beat = 60 / rate;
      // a panicked heart: the dub crowds the lub, and each one comes a hair uneven
      thump(next, 52, 1);
      thump(next + beat * 0.3, 68, 0.6);
      next += beat * (1 + (Math.random() - 0.5) * 0.04);
    }
  }, 50);
  return {
    to(bpm, secs = 3) { from = rate; goal = bpm; t0 = c.currentTime; span = secs; },
    stop() { live = false; clearInterval(tick); out.gain.setTargetAtTime(0, c.currentTime + 0.25, 0.08); },
  };
}
