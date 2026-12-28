// Spoken lines. Plays public/audio/voice/<id>.mp3 through the channel it comes
// from (phone, monitor, wall...). Until a file exists it plays a soft, wordless
// murmur of the right length, so timing and captions already work.
import { audio } from './engine.js';
import { playPhrase } from './song.js';
import { tone, hiss } from './synth.js';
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
export async function line(id, { pan = 0, gain = 1, rate = 1, quiet = false, monitor = null } = {}) {
  const L = LINES[id];
  if (!L) throw new Error(`unknown line ${id}`);
  let dur = estimate(L.text);
  let buf = null;
  if (audio.ctx && audio.has('voice', id)) buf = await audio.buffer(audio.file('voice', id));
  if (buf) dur = buf.duration / rate + 0.2;
  if (audio.ctx) {
    stopVoice();
    const out = audio.ctx.createGain();
    out.gain.value = gain;
    out.connect(audio.panned(pan, channel(L.fx)));
    // he is also in the baby monitor: the same words, through its dropouts and speaker
    if (monitor) { const tap = audio.ctx.createGain(); tap.gain.value = 1.2; out.connect(tap).connect(monitor); }
    current = out;
    if (buf) audio.play(buf, out, { rate });
    else if (L.sung) dur = playPhrase(id === 'verse2a' ? 3 : 5, { dest: out, gain: 0.2, hoarse: 0.4 }) + 0.4;
    else dur = Math.max(dur, murmur(L.who, L.text, out));
  }
  if (!quiet) listeners.forEach((fn) => fn(VOICES[L.who].name, L.text, dur));
  return dur;
}

// A recorded line being taped over. It drags slower and lower, distorts and
// stutters out under the erase head, a reversed ghost of it rises underneath,
// then everything stops dead and the tape screams: what screams depends on
// what the tape is. Her laugh, slowed to something that is not a laugh. His
// "hello" stuck and falling apart. Dana's number chopped into grains, faster
// and faster. Resolves with its length.
export async function eraseLine(id, secs = 4.4, kind = 'mum') {
  const c = audio.ctx;
  if (!c || !audio.has('voice', id)) return 0;
  const buf = await audio.buffer(audio.file('voice', id));
  const t = c.currentTime + 0.02;
  const scareAt = secs * 0.72;
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -12; comp.ratio.value = 10; comp.attack.value = 0.002; comp.release.value = 0.25;
  comp.connect(audio.voice);
  const shape = c.createWaveShaper();
  shape.curve = Float32Array.from({ length: 1024 }, (_, i) => { const x = i / 512 - 1; return (41 * x) / (1 + 40 * Math.abs(x)); });
  const crush = (src, drive = 6, lpHz = 3000) => {
    const d = c.createGain(); d.gain.value = drive;
    const sh = c.createWaveShaper(); sh.curve = shape.curve;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = lpHz;
    src.connect(d).connect(sh).connect(lp);
    return lp;
  };
  // the line itself, dragged under the head
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.setValueAtTime(1, t);
  src.playbackRate.exponentialRampToValueAtTime(0.3, t + secs);
  const wow = c.createOscillator(), wowDepth = c.createGain();
  wow.frequency.value = 5.5;
  wowDepth.gain.setValueAtTime(15, t);
  wowDepth.gain.linearRampToValueAtTime(110, t + secs);
  wow.connect(wowDepth).connect(src.detune);
  const drive = c.createGain();
  drive.gain.setValueAtTime(1.2, t);
  drive.gain.linearRampToValueAtTime(8, t + secs);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3400, t);
  lp.frequency.exponentialRampToValueAtTime(320, t + secs);
  const chop = c.createGain();
  chop.gain.setValueAtTime(1, t);
  for (let x = 0.7; x < scareAt - 0.4; x += 0.05 + Math.random() * 0.12) chop.gain.setValueAtTime(Math.random() < (x / secs) * 0.75 ? 0 : 1, t + x);
  const out = c.createGain();
  // loud, then a dead hush just before the scare
  out.gain.setValueAtTime(1.1, t);
  out.gain.linearRampToValueAtTime(0.8, t + scareAt - 0.5);
  out.gain.setValueAtTime(0, t + scareAt - 0.38);
  src.connect(drive).connect(shape).connect(lp).connect(chop).connect(out).connect(audio.panned(0.45, channel('phone')));
  src.start(t, Math.min(0.4, buf.duration * 0.1));
  src.stop(t + scareAt - 0.3);
  wow.start(t); wow.stop(t + scareAt);
  // a backwards ghost of the same words climbing in beneath it, on the other side
  const rev = c.createBuffer(1, buf.length, buf.sampleRate);
  rev.copyToChannel(Float32Array.from(buf.getChannelData(0)).reverse(), 0);
  const ghost = c.createBufferSource();
  ghost.buffer = rev; ghost.playbackRate.value = 0.62;
  const gg = c.createGain();
  gg.gain.setValueAtTime(0, t + 0.4);
  gg.gain.linearRampToValueAtTime(0.55, t + scareAt - 0.5);
  gg.gain.setValueAtTime(0, t + scareAt - 0.38);
  const gl = c.createBiquadFilter(); gl.type = 'lowpass'; gl.frequency.value = 1500;
  ghost.connect(gl).connect(gg).connect(audio.panned(-0.6, comp));
  ghost.start(t + 0.4, Math.max(0, rev.duration - 6)); ghost.stop(t + scareAt);
  // the erase head: a rising wail and grit
  tone(comp, { freq: 140, type: 'sawtooth', at: 0.02, dur: scareAt - 0.4, gain: 0.07, attack: scareAt * 0.6, glide: 900 });
  hiss(comp, { at: 0.02, dur: scareAt - 0.4, gain: 0.22, freq: 900, glide: 6500, attack: scareAt * 0.7 });
  // ---- the scare: silence, then everything at once ----
  const at = 0.02 + scareAt;
  const grain = (off, len, rate, gain, when, back = false, pan = 0) => {
    const b = c.createBufferSource();
    b.buffer = back ? rev : buf; b.playbackRate.value = rate;
    const g = c.createGain();
    const lo = c.currentTime + when;
    g.gain.setValueAtTime(0.0001, lo); g.gain.linearRampToValueAtTime(gain, lo + 0.006); g.gain.setValueAtTime(gain, lo + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, lo + len);
    b.connect(g);
    crush(g, 4, 3600).connect(audio.panned(pan, comp));
    const o = back ? Math.max(0, buf.duration - off - len * rate) : off;
    b.start(lo, o, len * rate + 0.05);
  };
  const L = (x) => Math.min(x, buf.duration - 0.3);
  tone(comp, { freq: 52, at, dur: 1.4, gain: 1.0, attack: 0.004, glide: 26 });                    // the hit
  hiss(comp, { at, dur: 0.7, gain: 0.7, freq: 2200, q: 0.4, attack: 0.002, glide: 500 });
  tone(comp, { freq: 1900, type: 'sawtooth', at, dur: 0.9, gain: 0.18, attack: 0.003, glide: 380 });  // the screech
  tone(comp, { freq: 2010, type: 'sawtooth', at, dur: 0.9, gain: 0.14, attack: 0.003, glide: 420 });
  if (kind === 'mum') {
    // her laugh, slowed to something with too many teeth in it, forwards and back
    grain(L(0.9), 1.5, 0.4, 1.1, at + 0.02, false, -0.3);
    grain(L(0.9), 1.5, 0.5, 0.9, at + 0.08, true, 0.4);
  } else if (kind === 'his') {
    // his "hello", stuck, each try lower than the last
    [0.95, 0.85, 0.72, 0.6, 0.5, 0.4, 0.3].forEach((r, i) => grain(0.12, 0.26, r, 1.2, at + 0.02 + i * 0.16, false, i % 2 ? 0.5 : -0.5));
  } else {
    // Dana's number, chopped to grains, faster and faster
    for (let i = 0; i < 18; i++) grain(Math.random() * L(buf.duration - 0.2), 0.09, 1.3 - i * 0.04, 1.0, at + 0.02 + i * (0.075 - i * 0.002), i % 3 === 0, Math.random() * 1.4 - 0.7);
  }
  // after: nothing but a ringing high in the ear, and the tape still turning
  tone(comp, { freq: 3100, at: at + 0.9, dur: 2.2, gain: 0.05, attack: 0.3 });
  hiss(comp, { at: at + 0.9, dur: 1.6, gain: 0.05, type: 'highpass', freq: 5000, attack: 0.5 });
  return at + 3.0;
}
