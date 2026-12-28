// EXPERIMENT (not wired into the game): the lullaby in dad's voice, made more
// tonally coherent than the shipped one. The shipped hum cycles ten syllables
// from several different takes, so timbre and loudness jump from note to note.
// Here: fresh ElevenLabs takes with high stability, every syllable from ONE
// take, loudness-matched, less of its own pitch wobble kept, legato crossfades,
// and one shared room so the notes sit in the same space. The backing is the
// music box / piano / pad / bass from scripts/gen-lullaby.mjs.
//   node experiments/lullaby-coherent/build.mjs pool    new takes (ElevenLabs credits)
//   node experiments/lullaby-coherent/build.mjs build   -> experiments/lullaby-coherent/lullaby_coherent.mp3
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PHRASES, BEAT, FREQ } from '../../src/story/lullaby.js';
import { RATE, HOP, wav, decode, yin, psolaStretch } from '../../scripts/hum-dsp.mjs';

const ROOT = new URL('../../', import.meta.url).pathname;
const HERE = new URL('./', import.meta.url).pathname;
const TAKES = `${HERE}takes`;
const SHIFT = -12, PAD = 0.35, BAR = 3 * BEAT, KEEP = 0.15;   // KEEP: share of each syllable's own pitch movement
const TEXT = '[humming softly, closed mouth, steady and even] Mmm. Mmm. Mmm. Mmm. Mmm. Mmm. [breath] Mmm. Mmm. Mmm. Mmm. Mmm. Mmm.';
const N = 4;

async function pool() {
  const KEY = readFileSync(`${ROOT}.env.local`, 'utf8').match(/ELEVENLABS_API_KEY=(.*)/)[1].trim();
  const voices = JSON.parse(readFileSync(`${ROOT}previews/voices.json`, 'utf8'));
  mkdirSync(TAKES, { recursive: true });
  for (let n = 0; n < N; n++) {
    const file = `${TAKES}/dad_${n}.mp3`;
    if (existsSync(file)) continue;
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voices.dad.voice_id}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: TEXT, model_id: 'eleven_v3', voice_settings: { stability: 1.0, similarity_boost: 0.8, style: 0.0, use_speaker_boost: true } }),
    });
    if (!r.ok) { console.error(n, r.status, (await r.text()).slice(0, 200)); continue; }
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    console.log('take', n);
  }
}

const rms = (x) => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length) || 1e-9;

function syllables(file) {
  const x = decode(file);
  const f0 = yin(x, 55, 320);
  const db = f0.map((_, k) => { let e = 0; const st = Math.floor(k * HOP * RATE); for (let j = 0; j < 441 && st + j < x.length; j++) e += x[st + j] ** 2; return 10 * Math.log10(e / 441 + 1e-12); });
  const top = Math.max(...db), on = db.map((d, k) => d > top - 24 && f0[k] > 0), out = [];
  for (let k = 0; k < on.length;) {
    if (!on[k]) { k++; continue; }
    let j = k; while (j < on.length && on[j]) j++;
    const a = k * HOP, b = j * HOP; k = j + 1;
    if (b - a < 0.2) continue;
    const ps = Array.from(f0.slice(Math.floor((a + (b - a) * 0.15) / HOP), Math.floor((a + (b - a) * 0.85) / HOP))).filter(Boolean).sort((p, q) => p - q);
    if (ps.length < 8) continue;
    const med = ps[ps.length >> 1];
    if (12 * Math.log2(ps[Math.floor(ps.length * 0.8)] / ps[Math.floor(ps.length * 0.2)]) > 2) continue;   // a slide, not a note
    const sx = x.slice(Math.max(0, Math.floor((a - 0.015) * RATE)), Math.min(x.length, Math.floor((b + 0.04) * RATE)));
    const g = 0.2 / rms(sx);   // every syllable the same loudness
    out.push({ x: sx.map((v) => v * g), f0: yin(sx, 55, 320), med, len: sx.length / RATE });
  }
  return out;
}

function build() {
  // one take only: the one with the most clean syllables. a single take is one voice state
  const takes = Array.from({ length: N }, (_, n) => `${TAKES}/dad_${n}.mp3`).filter(existsSync).map((f) => ({ f, s: syllables(f) }));
  if (!takes.length) { console.error('no takes, run pool'); process.exit(1); }
  const best = takes.sort((a, b) => b.s.length - a.s.length)[0];
  const syl = best.s;
  console.log(`using ${best.f} with ${syl.length} syllables`);
  const notes = []; let t = PAD;
  PHRASES.forEach((ph, i) => {
    const start = t;
    ph.forEach(([n, d], k) => { notes.push({ f: FREQ[n] * 2 ** (SHIFT / 12), t, d: d * BEAT, last: k === ph.length - 1 }); t += d * BEAT; });
    t = PAD + Math.ceil((t - PAD) / BAR - 1e-6) * BAR;
  });
  const out = new Float32Array(Math.ceil((t + 0.6) * RATE));
  let next = 0;
  for (const nt of notes) {
    const s = syl[next++ % syl.length];
    const sung = nt.last ? nt.d * 0.95 + 0.15 : nt.d + 0.03;   // legato: each note runs into the next
    const stretch = Math.max(0.55, Math.min(2.6, sung / s.len));
    const len = Math.floor(s.len * stretch * RATE);
    const y = psolaStretch(s.x, s.f0, (_, i) => { const p = s.f0[Math.min(s.f0.length - 1, Math.round(i / RATE / HOP))]; return p ? nt.f * (p / s.med) ** KEEP : 0; }, stretch, len);
    const at = Math.floor(nt.t * RATE), fi = Math.floor(0.03 * RATE), fo = Math.floor((nt.last ? 0.25 : 0.04) * RATE);
    for (let i = 0; i < len && at + i < out.length; i++) out[at + i] += y[i] * Math.min(1, i / fi, (len - i) / fo);
  }
  const peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), 0) || 1;
  writeFileSync(`${HERE}voice.wav`, wav(out.map((v) => (v / peak) * 0.8)));
  // one shared room for every note, then under the backing
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${HERE}voice.wav`, '-af', 'highpass=f=70,lowpass=f=3200,aecho=0.8:0.6:60|110:0.25|0.12', `${HERE}voice.mp3`]);
  const back = `${ROOT}previews/music/lull_back.mp3`;
  if (!existsSync(back)) { console.error('run scripts/gen-lullaby.mjs first for the backing'); process.exit(1); }
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${HERE}voice.mp3`, '-i', back, '-filter_complex', '[0:a]volume=1.5[v];[1:a]volume=0.55[b];[v][b]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.9[o]', '-map', '[o]', `${HERE}lullaby_coherent.mp3`]);
  console.log('wrote experiments/lullaby-coherent/lullaby_coherent.mp3');
}

await { pool, build }[process.argv[2]]?.() ?? console.error('usage: pool | build');
