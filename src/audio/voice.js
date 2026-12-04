// Spoken lines. Plays public/audio/voice/<id>.mp3 through the channel it comes
// from (phone, monitor, wall...). Until a file exists it plays a soft, wordless
// murmur of the right length, so timing and captions already work.
import { audio } from './engine.js';
import { playPhrase } from './song.js';
import { LINES, VOICES } from '../story/script.js';

const listeners = [];
export const onLine = (fn) => listeners.push(fn);

const PITCH = { dad: 112, dad40: 120, dad65: 118, mum: 215, kid8: 330, kid11: 300, teen14: 245, you: 175, dana: 200 };

function channel(fx) {
  const c = audio.ctx;
  const input = c.createGain();
  let node = input;
  const filter = (type, f, q = 0.7) => {
    const n = c.createBiquadFilter();
    n.type = type; n.frequency.value = f; n.Q.value = q;
    node.connect(n); node = n;
  };
  if (fx === 'phone') { filter('highpass', 350); filter('lowpass', 3200); }
  if (fx === 'monitor') { filter('highpass', 220); filter('lowpass', 2600); filter('peaking', 1200, 1); }
  if (fx === 'wall') filter('lowpass', 1100);
  if (fx === 'muffled') filter('lowpass', 750);
  node.connect(audio.voice);
  return input;
}

function murmur(who, text, dest) {
  const c = audio.ctx;
  const base = PITCH[who] ?? 160;
  const words = text.split(/\s+/);
  let t = c.currentTime + 0.05;
  for (const w of words) {
    const n = Math.max(1, Math.round(w.length / 3.5));
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.22), t);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 500 + Math.random() * 450;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(f).connect(g).connect(dest);
      o.start(t); o.stop(t + 0.2);
      t += 0.15;
    }
    t += /[.?!]$/.test(w) ? 0.45 : /,$/.test(w) ? 0.22 : 0.07;
  }
  return t - c.currentTime;
}

export const estimate = (text) => 0.9 + text.split(/\s+/).length * 0.36;

let current = null;
export function stopVoice() {
  if (!current) return;
  try { current.disconnect(); } catch { /* gone */ }
  current = null;
}

// play one line. resolves with the number of seconds it will take
export async function line(id, { pan = 0, gain = 1, rate = 1, quiet = false } = {}) {
  const L = LINES[id];
  if (!L) throw new Error(`unknown line ${id}`);
  let dur = estimate(L.text);
  let buf = null;
  if (audio.ctx && audio.has('voice', id)) buf = await audio.buffer(`./audio/voice/${id}.mp3`);
  if (buf) dur = buf.duration / rate + 0.2;
  if (audio.ctx) {
    stopVoice();
    const out = audio.ctx.createGain();
    out.gain.value = gain;
    out.connect(audio.panned(pan, channel(L.fx)));
    current = out;
    if (buf) audio.play(buf, out, { rate });
    else if (L.sung) dur = playPhrase(id === 'verse2a' ? 3 : 5, { dest: out, gain: 0.2, hoarse: 0.4 }) + 0.4;
    else dur = Math.max(dur, murmur(L.who, L.text, out));
  }
  if (!quiet) listeners.forEach((fn) => fn(VOICES[L.who].name, L.text, dur));
  return dur;
}
