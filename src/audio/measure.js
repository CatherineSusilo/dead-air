// Dev tool (?debug=1): renders the real mix graph offline and reports levels per bus.
// window.__lotl.measure(L.G, [['name', listState], ...]) -> rows of peak / rms / spectrum.
import { bus as events } from '../config.js';
import { audio } from './engine.js';
import { createMix } from './mix.js';

const SECS = 5, BUSES = ['real', 'sunk', 'its', 'it', 'player', 'ui', 'reader', 'room'];
const dB = (x) => (x > 1e-9 ? 20 * Math.log10(x) : -180);

function fft(re, im) { // iterative radix-2
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(a * k), wi = Math.sin(a * k), u = i + k, v = i + k + len / 2;
      const xr = re[v] * wr - im[v] * wi, xi = re[v] * wi + im[v] * wr;
      re[v] = re[u] - xr; im[v] = im[u] - xi; re[u] += xr; im[u] += xi;
    }
  }
}

function analyse(buf) {
  const sr = buf.sampleRate, a = buf.getChannelData(0), b = buf.getChannelData(1), n = a.length;
  const m = new Float32Array(n); let peak = 0, sum = 0;
  for (let i = 0; i < n; i++) { m[i] = (a[i] + b[i]) / 2; peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i])); sum += m[i] * m[i]; }
  // loudest 50 ms against the 2 s average before it: the no-sting rule (peak <= avg + 6 dB)
  const w = Math.floor(sr * 0.05); let worst = -180;
  for (let i = Math.floor(sr * 2); i + w < n; i += w) {
    let s = 0, avg = 0; for (let k = 0; k < w; k++) s += m[i + k] ** 2; for (let k = i - 2 * sr; k < i; k++) avg += m[k] ** 2;
    worst = Math.max(worst, dB(Math.sqrt(s / w)) - dB(Math.sqrt(avg / (2 * sr))));
  }
  const N = 16384, re = Float64Array.from(m.slice(sr, sr + N)), im = new Float64Array(N);
  fft(re, im);
  const band = (lo, hi) => { let e = 0; for (let k = Math.floor(lo * N / sr); k < Math.floor(hi * N / sr); k++) e += re[k] ** 2 + im[k] ** 2; return Math.round(dB(Math.sqrt(e) / N)); };
  return { peak: +dB(peak).toFixed(1), rms: +dB(Math.sqrt(sum / n)).toFixed(1), loudest50msVsPrev2s: Math.round(worst), spectrumDb: { '<150': band(20, 150), '150-800': band(150, 800), '800-3k': band(800, 3000), '>3k': band(3000, 16000) } };
}

export async function measure(G, states, evt = { id: 'WARDROBE', op: 'sink', passed: 'CALENDAR' }, extra = null) {
  const rows = [];
  G.mix?.dispose(); // the live mix would otherwise answer the same events on the wrong context
  for (const [name, st] of states) {
    for (const only of ['all', ...BUSES]) {
      const off = new OfflineAudioContext(2, 44100 * SECS, 44100);
      audio.ctx = null; audio.bus = {}; audio.start(off);
      if (only !== 'all') for (const b of BUSES) if (b !== only) audio.bus[b].disconnect();
      G.flat.st = st; G.world.setState(st);
      const mix = createMix({ level: G.level, world: G.world, flat: G.flat, cam: G.cam ?? G.player.cam });
      if (evt) { events.emit('sort:start', { id: evt.id, op: evt.op }); events.emit('sort:apply', { op: evt.op, id: evt.id }); events.emit('sort:climb', { passed: evt.passed, events: [] }); }
      // at(seconds, fn): run fn at that moment of the offline render (so things can happen after the 1 s cut)
      extra?.(events, (sec, fn) => { off.suspend(Math.ceil(sec * 44100 / 128) * 128 / 44100).then(() => { fn(); off.resume(); }); });
      const r = analyse(await off.startRendering());
      mix.dispose(); rows.push({ state: name, bus: only, ...r });
    }
  }
  audio.ctx = null; audio.bus = {};
  return rows;
}
