// The recorded lullaby, rebuilt on the real notes of src/story/lullaby.js.
// Dad's voice is the ElevenLabs hum laid on the tune (gen-hum-pool.mjs, item
// "song"); behind him a music box, felt piano, pad and bass play the same
// phrases on the same bars. Then the ffmpeg wear ladder, as before.
//   node scripts/gen-lullaby.mjs     -> public/audio/music/lullaby_stage1-6, record_take, flashback_take
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PHRASES, CHORDS, BASS, BEAT, FREQ } from '../src/story/lullaby.js';
import { RATE, wav, decode } from './hum-dsp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = `${ROOT}public/audio/music`;
const TMP = `${ROOT}previews/music`;
mkdirSync(TMP, { recursive: true });
const PAD = 0.35, BAR = 3 * BEAT;

const voice = decode(`${OUT}/hum_dad_song.mp3`);
const len = voice.length;
const mk = () => new Float32Array(len);
const box = mk(), piano = mk(), pad = mk(), bass = mk();

// sum of sines with an exponential decay and a short attack, added into a stem
function note(buf, t0, f, dur, g, parts, { atk = 0.004, decay = 3, rel = 0.05 } = {}) {
  const a = Math.floor(t0 * RATE), n = Math.floor(dur * RATE);
  for (let i = 0; i < n && a + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / atk, (n - i) / (rel * RATE)) * Math.exp(-t * decay);
    let s = 0;
    for (const [m, w] of parts) s += w * Math.sin(2 * Math.PI * f * m * t);
    buf[a + i] += g * env * s;
  }
}

let t = PAD;
PHRASES.forEach((ph, i) => {
  const start = t;
  const dur = ph.reduce((s, [, d]) => s + d, 0) * BEAT;
  for (const [n, d] of ph) {
    const f = FREQ[n];
    note(box, t, f * 2, 1.4, 0.16, [[1, 1], [2.76, 0.12]], { decay: 3.2 });          // the teeth
    note(piano, t, f, d * BEAT + 0.5, 0.12, [[1, 1], [2, 0.3], [3, 0.08]], { atk: 0.008, decay: 1.6, rel: 0.3 });
    t += d * BEAT;
  }
  // pad swells over the bars of the phrase, bass on the downbeat
  const bars = Math.ceil(dur / BAR - 1e-6) * BAR;
  for (const n of CHORDS[i]) note(pad, start, FREQ[n] / 2, bars + 0.4, 0.045, [[1, 1], [2, 0.2]], { atk: 1.0, decay: 0, rel: 1.2 });
  note(bass, start, FREQ[BASS[i]], 1.8, 0.16, [[1, 1], [2, 0.15]], { atk: 0.02, decay: 1.4 });
  t = PAD + Math.ceil((t - PAD) / BAR - 1e-6) * BAR;
});

const w = (name, ...stems) => {
  const x = mk();
  for (const [s, g] of stems) for (let i = 0; i < len; i++) x[i] += s[i] * g;
  const f = `${TMP}/${name}.wav`;
  writeFileSync(f, wav(x));
  return f;
};
// the instruments, played on a cheap tape: a little wow, rolled-off top
const tape = (src, out, extra = '') => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-af', `lowpass=f=6500,vibrato=f=0.7:d=0.05${extra}`, out]);
tape(w('lull_back', [box, 1], [piano, 0.8], [pad, 1], [bass, 0.9]), `${TMP}/lull_back.mp3`);
const voiceWav = w('lull_voice', [voice, 1]);
const back = `${TMP}/lull_back.mp3`;

// voice forward, the music behind him: the song from the record
const mix = (name, vb, bb) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', voiceWav, '-i', back, '-filter_complex',
  `[0:a]volume=${vb}[v];[1:a]volume=${bb}[b];[v][b]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.9[o]`, '-map', '[o]', name]);
mix(`${TMP}/lull_take.mp3`, 1.5, 0.55);
mix(`${OUT}/flashback_take.mp3`, 1.1, 1.0);   // the age-8 memory: the room's instruments up

// wear ladder: the pitch stays true, the corruption grows around it
const LADDER = [
  { lp: 8500, vf: 3, vd: 0.12, noise: 0.005, vol: 0.95 }, { lp: 6000, vf: 3.5, vd: 0.22, noise: 0.015, vol: 0.9 },
  { lp: 4200, vf: 4, vd: 0.3, noise: 0.035, crush: 14, vol: 0.85 }, { lp: 3000, vf: 4.5, vd: 0.4, noise: 0.04, crush: 11, clip: true, vol: 0.75 },
  { lp: 1900, vf: 5, vd: 0.5, noise: 0.07, crush: 9, clip: true, vol: 0.7 }, { lp: 1900, vf: 5, vd: 0.5, noise: 0.07, crush: 9, clip: true, vol: 0.7 },
];
const dur = len / RATE;
LADDER.forEach((s, k) => {
  const chain = [`lowpass=f=${s.lp}`, `vibrato=f=${s.vf}:d=${s.vd}`, s.crush && `acrusher=bits=${s.crush}:mode=log:aa=0.6`, s.clip && 'asoftclip=type=tanh', `volume=${s.vol}`].filter(Boolean).join(',');
  const fc = `[0:a]${chain}[v];anoisesrc=d=${dur}:c=pink:r=${RATE}:a=${s.noise},lowpass=f=${Math.min(6000, s.lp * 2)}[n];[v][n]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.85[out]`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${TMP}/lull_take.mp3`, '-filter_complex', fc, '-map', '[out]', `${OUT}/lullaby_stage${k + 1}.mp3`]);
});
// Mum's record: the same song, a little less polished
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${TMP}/lull_take.mp3`, '-af', 'highpass=f=120,lowpass=f=5200,volume=1.1', `${OUT}/record_take.mp3`]);
console.log('done', dur.toFixed(1), 's');
