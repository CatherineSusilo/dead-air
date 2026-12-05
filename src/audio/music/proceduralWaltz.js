// An original ballroom waltz, written for this game as note data and rendered
// once into three stems: backing, a string melody and an organ melody (the
// false station sometimes swaps them).

export const BPM = 90;
export const BEATS = 3;
export const BAR_SECONDS = (60 / BPM) * BEATS;

const CHORDS = {
  F: [41, 57, 60, 65], Dm: [38, 57, 62, 65], Gm: [43, 58, 62, 67], C7: [36, 58, 60, 64],
  A7: [45, 55, 61, 64], F7: [41, 57, 63, 65], Bb: [46, 58, 62, 65], Bbm: [46, 58, 61, 65],
};

// 16 bars: [chord, [midi, beats]...]
export const SCORE = [
  ['F', [72, 2], [69, 1]],
  ['F', [65, 1], [69, 1], [72, 1]],
  ['Dm', [74, 2], [69, 1]],
  ['Dm', [65, 3]],
  ['Gm', [67, 1], [70, 1], [74, 1]],
  ['C7', [76, 2], [72, 1]],
  ['F', [69, 1.5], [67, 0.5], [65, 1]],
  ['C7', [67, 3]],
  ['F', [72, 2], [77, 1]],
  ['A7', [76, 1], [73, 1], [69, 1]],
  ['Dm', [74, 2], [77, 1]],
  ['F7', [75, 2], [72, 1]],
  ['Bb', [74, 1], [77, 1], [70, 1]],
  ['Bbm', [73, 2], [70, 1]],
  ['C7', [72, 1.5], [69, 0.5], [70, 0.5], [67, 0.5]],
  ['F', [65, 3]],
];

export const BARS = SCORE.length;
const TAIL = 1.5;
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const beat = 60 / BPM;

function voice(ctx, out, { type, freq, at, dur, peak, attack = 0.01, release = 0.1, detune = 0, vibrato = 0 }) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  if (vibrato) {
    const lfo = ctx.createOscillator(), depth = ctx.createGain();
    lfo.frequency.value = 5.2;
    depth.gain.setValueAtTime(0, at);
    depth.gain.linearRampToValueAtTime(vibrato, at + Math.min(dur, 0.5));
    lfo.connect(depth).connect(o.detune);
    lfo.start(at); lfo.stop(at + dur + release);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  g.gain.setTargetAtTime(peak * 0.7, at + attack, dur * 0.5);
  g.gain.setTargetAtTime(0, at + dur, release / 3);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + dur + release * 2);
}

function pan(ctx, dest, value) {
  const p = ctx.createStereoPanner();
  p.pan.value = value;
  p.connect(dest);
  return p;
}

function lowpass(ctx, dest, freq, q = 0.5) {
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = freq; f.Q.value = q;
  f.connect(dest);
  return f;
}

function backing(ctx) {
  const bass = lowpass(ctx, ctx.destination, 600);
  const keys = lowpass(ctx, pan(ctx, ctx.destination, -0.25), 2200);
  const pad = lowpass(ctx, pan(ctx, ctx.destination, 0.2), 1100);
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate);
  const d = noise.getChannelData(0);
  let seed = 7;
  for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823 - 1; }
  const brushOut = pan(ctx, ctx.destination, 0.35);

  SCORE.forEach(([name], bar) => {
    const [root, ...tones] = CHORDS[name];
    const t0 = bar * BAR_SECONDS;
    voice(ctx, bass, { type: 'triangle', freq: hz(root), at: t0, dur: beat * 0.85, peak: 0.34, release: 0.25 });
    voice(ctx, bass, { type: 'sine', freq: hz(root), at: t0, dur: beat * 0.85, peak: 0.2, release: 0.25 });
    for (const b of [1, 2]) {
      tones.forEach((m, i) => voice(ctx, keys, {
        type: 'triangle', freq: hz(m), at: t0 + b * beat + i * 0.008, dur: beat * 0.42, peak: 0.085, release: 0.18,
      }));
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t0 + b * beat);
      g.gain.linearRampToValueAtTime(0.045, t0 + b * beat + 0.03);
      g.gain.setTargetAtTime(0, t0 + b * beat + 0.04, 0.05);
      src.connect(hp).connect(g).connect(brushOut);
      src.start(t0 + b * beat);
    }
    for (const m of tones) {
      for (const detune of [-7, 8]) {
        voice(ctx, pad, { type: 'sawtooth', freq: hz(m), detune, at: t0, dur: BAR_SECONDS, peak: 0.017, attack: 0.45, release: 0.5 });
      }
    }
  });
}

function melody(ctx, organ) {
  const out = organ
    ? lowpass(ctx, ctx.destination, 3800)
    : lowpass(ctx, pan(ctx, ctx.destination, 0.05), 2600, 0.8);
  SCORE.forEach(([, ...notes], bar) => {
    let at = bar * BAR_SECONDS;
    for (const [m, beats] of notes) {
      const dur = beats * beat * 0.94;
      if (organ) {
        [[1, 0.12], [2, 0.07], [3, 0.045], [4, 0.03]].forEach(([k, peak]) =>
          voice(ctx, out, { type: 'sine', freq: hz(m) * k, at, dur, peak, attack: 0.006, release: 0.04 }));
      } else {
        for (const detune of [-6, 6]) {
          voice(ctx, out, { type: 'sawtooth', freq: hz(m), detune, at, dur, peak: 0.075, attack: 0.09, release: 0.22, vibrato: 14 });
        }
        voice(ctx, out, { type: 'sine', freq: hz(m), at, dur, peak: 0.07, attack: 0.07, release: 0.22 });
      }
      at += beats * beat;
    }
  });
}

// fold the ringing tail back onto the start so the loop has no seam
function fold(ctx, rendered, length) {
  const out = ctx.createBuffer(rendered.numberOfChannels, length, rendered.sampleRate);
  for (let c = 0; c < rendered.numberOfChannels; c++) {
    const src = rendered.getChannelData(c), dst = out.getChannelData(c);
    dst.set(src.subarray(0, length));
    for (let i = length; i < src.length; i++) dst[i - length] += src[i];
  }
  return out;
}

async function renderStem(sampleRate, paint) {
  const length = Math.round(BARS * BAR_SECONDS * sampleRate);
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Offline(2, length + Math.round(TAIL * sampleRate), sampleRate);
  paint(ctx);
  return fold(ctx, await ctx.startRendering(), length);
}

export async function renderWaltz(sampleRate = 44100) {
  const [back, strings, organ] = await Promise.all([
    renderStem(sampleRate, backing),
    renderStem(sampleRate, (c) => melody(c, false)),
    renderStem(sampleRate, (c) => melody(c, true)),
  ]);
  return { name: 'procedural', stems: { backing: back, melody: strings, organ }, barSeconds: BAR_SECONDS, beats: BEATS, bars: BARS };
}
