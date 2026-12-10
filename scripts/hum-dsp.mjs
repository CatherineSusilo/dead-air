// Shared sound tools for the hum scripts: WAV out, decode in, YIN pitch
// tracking and TD-PSOLA pitch and time shifting. Mono, 44.1 kHz.
import { execFileSync } from 'node:child_process';

export const RATE = 44100;
export function wav(samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36);
  b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return b;
}
export const decode = (file) => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
};

export const HOP = 0.005;

// YIN pitch every HOP seconds: Hz, or 0 where unvoiced
export function yin(x, lo = 60, hi = 500) {
  const n = Math.floor(0.03 * RATE), maxL = Math.ceil(RATE / lo), minL = Math.floor(RATE / hi);
  const out = new Float32Array(Math.max(0, Math.floor((x.length - n - maxL) / (HOP * RATE))));
  const d = new Float32Array(maxL + 2);
  for (let fr = 0; fr < out.length; fr++) {
    const st = Math.floor(fr * HOP * RATE);
    let e = 0; for (let k = 0; k < n; k++) e += x[st + k] ** 2;
    if (e / n < 2e-5) continue;
    let run = 0, lag = 0;
    for (let L = 1; L <= maxL + 1; L++) {
      let s = 0; for (let k = 0; k < n; k++) { const q = x[st + k] - x[st + k + L]; s += q * q; }
      run += s; d[L] = (s * L) / (run || 1);
    }
    for (let L = minL; L < maxL; L++) if (d[L] < 0.2 && d[L] <= d[L + 1]) { lag = L; break; }
    if (!lag) continue;
    const a = d[lag - 1], b = d[lag], c = d[lag + 1];
    out[fr] = RATE / (lag + (a - c) / (2 * (a - 2 * b + c) || 1));
  }
  // octave slips: a frame far from its neighbours' median takes the median
  return out.map((f, k) => {
    const m = Array.from(out.slice(Math.max(0, k - 6), k + 7)).filter(Boolean).sort((p, q) => p - q);
    const c = m[m.length >> 1];
    return f && c && Math.abs(12 * Math.log2(f / c)) < 3 ? f : (f ? c : 0);
  });
}

// TD-PSOLA that can also stretch time: output sample s is built from the take
// near input sample s / stretch, at the pitch wantAt(s) (Hz; 0 keeps the
// take's own). returns outLen samples
export function psolaStretch(x, f0, wantAt, stretch, outLen) {
  const pitchAt = (i) => f0[Math.min(f0.length - 1, Math.max(0, Math.round(i / RATE / HOP)))] || 0;
  const marks = [];
  for (let i = 0; i < x.length;) {
    const f = pitchAt(i);
    if (!f) { marks.push({ i, p: Math.round(0.005 * RATE) }); i += Math.round(0.005 * RATE); continue; }
    const P = RATE / f;
    let best = i;
    for (let j = Math.round(i - P * 0.3); j < i + P * 0.3; j++) if (j >= 0 && j < x.length && Math.abs(x[j]) > Math.abs(x[best] ?? 0)) best = j;
    marks.push({ i: best, p: Math.round(P), voiced: true });
    i = Math.max(i + 1, Math.round(best + P));
  }
  const out = new Float32Array(outLen), norm = new Float32Array(outLen);
  let m = 0;
  for (let s = 0; s < outLen;) {
    const src = s / stretch;
    while (m < marks.length - 1 && Math.abs(marks[m + 1].i - src) <= Math.abs(marks[m].i - src)) m++;
    const g = marks[m], half = g.p;
    for (let k = -half; k <= half; k++) {
      const a = g.i + k, b = s + k;
      if (a < 0 || a >= x.length || b < 0 || b >= outLen) continue;
      const w = 0.5 + 0.5 * Math.cos((Math.PI * k) / (half + 1));
      out[b] += x[a] * w; norm[b] += w;
    }
    const want = g.voiced ? wantAt(s, g.i) : 0;
    s += Math.max(1, want ? Math.round(RATE / want) : g.p);
  }
  for (let i = 0; i < outLen; i++) if (norm[i] > 1) out[i] /= norm[i];
  return out;
}
