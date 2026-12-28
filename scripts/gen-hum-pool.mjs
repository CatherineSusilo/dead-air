// The lullaby hummed, really hummed, in the cast voices — and on the notes.
// A voice asked to hum a tune by text-to-speech hums beautifully and tone
// deaf; a voice converted from a synthetic tone holds the notes and sounds
// like talking. So: let each voice hum freely ("Mmm. Mm. Mmm."), cut that into
// its separate hummed syllables, and lay one syllable on each note of the
// tune — nudged onto the note (keeping some of its own lilt) and stretched or
// squeezed to the beat with TD-PSOLA. The timbre, breath and "m" of every note
// are a real hum; only the pitch and timing are the tune's.
//
//   node scripts/gen-hum-pool.mjs pool [who]    free hums -> previews/humpool/   (costs credits)
//   node scripts/gen-hum-pool.mjs build [who]   syllables -> public/audio/music/hum_<who>_<item>.mp3
// Phrase files keep 0.35 s of room before the first note and the notes on
// the beat of src/story/lullaby.js, so song.js can cut and detune them.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PHRASES, BEAT, FREQ } from '../src/story/lullaby.js';
import { RATE, HOP, wav, decode, yin, psolaStretch } from './hum-dsp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const MAIN = '/Users/catherinesusilo/dead-air/';   // voices.json lives in the main checkout's previews/
const DIR = `${ROOT}previews/humpool`;
const PAD = 0.35;
const step = process.argv[2];
const ONLY = (process.argv[3] ?? '').split(',').filter((x) => x && !x.startsWith('--'));
const FORCE = process.argv.includes('--force');

// who, how they hum, which octave of the tune suits their voice
const SINGERS = {
  dad:   { shift: -12, mood: 'hums softly' },   // a longer direction gets read out loud in his voice
  dad40: { shift: -24, mood: 'humming a slow gentle lullaby, low and warm, mouth closed' },
  you:   { shift: -24, mood: 'humming a slow lullaby very softly, mouth closed, a little unsure' },
};
const TEXTS = [
  'Mmm. Mm. Mmm. Mm. Mmmm. [breath] Mmm. Mm. Mmmm. Mmm. [breath] Mm. Mmm. Mm. Mmmm.',
  'Mm. Mmm. Mm. Mmm. Mmmm. [breath] Mm. Mm. Mmm. Mmmmm. [breath] Mmm. Mm. Mmm. Mmm.',
  'Mmm. Mmm. Mm. Mm. Mmmmm. [breath] Mmm. Mm. Mm. Mmmm. [breath] Mm. Mmm. Mmm. Mmmm.',
];
// what to build: phrase lists; [phrase, notes] stops partway (he gives up)
const ITEMS = {
  dad:   { p0: [[0]], p1: [[1]], p2: [[2]], p3: [[3]], p4: [[4]], p5: [[5]], run0x: [[0, 3]], run01: [[0], [1]], run012: [[0], [1], [2]], run01x: [[0], [1], [2, 2]], song: [[0], [1], [2], [3], [4], [5]] },
  dad40: { p0: [[0]], p1: [[1]], p2: [[2]] },
  you:   { p0: [[0]], p1: [[1]], p2: [[2]], p3: [[3]], p4: [[4]], p5: [[5]] },
};
// his frail old voice gives fewer clean notes per take: more takes
const takes = (w) => (w === 'dad' ? 7 : TEXTS.length);
const PICKS = { 'dad40:p2': 3, 'you:p2': 1, 'you:p5': 2 };
const who = () => Object.keys(SINGERS).filter((w) => !ONLY.length || ONLY.includes(w));
const rng = (seed) => {
  seed = (Math.abs(seed * 2654435761) % 2147483646) + 1;
  const next = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) next();   // close seeds start far apart
  return next;
};

async function pool() {
  const KEY = readFileSync(`${ROOT}.env.local`, 'utf8').match(/ELEVENLABS_API_KEY=(.*)/)[1].trim();
  const voices = JSON.parse(readFileSync(`${MAIN}previews/voices.json`, 'utf8'));
  mkdirSync(DIR, { recursive: true });
  for (const w of who()) for (let n = 0; n < takes(w); n++) {
    const file = `${DIR}/${w}_${n}.mp3`;
    if (existsSync(file) && !FORCE) continue;
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voices[w].voice_id}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: `[${SINGERS[w].mood}] ${TEXTS[n % TEXTS.length]}`, model_id: 'eleven_v3', voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.35, use_speaker_boost: true } }),
    });
    if (!r.ok) { console.error(w, n, r.status, (await r.text()).slice(0, 200)); continue; }
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    console.log(`${w} hum ${n}`);
  }
}

// the hummed syllables in one free take: voiced stretches between the
// breaths, steady enough to be one note each
function syllables(file) {
  const x = decode(file);
  const f0 = yin(x, 55, 320);
  const db = [];
  for (let k = 0; k < f0.length; k++) {
    let e = 0; const st = Math.floor(k * HOP * RATE);
    for (let j = 0; j < 441 && st + j < x.length; j++) e += x[st + j] ** 2;
    db.push(10 * Math.log10(e / 441 + 1e-12));
  }
  const top = Math.max(...db);
  const on = db.map((d, k) => d > top - 26 && f0[k] > 0);
  const out = [];
  for (let k = 0; k < on.length;) {
    if (!on[k]) { k++; continue; }
    let j = k;
    while (j < on.length && (on[j] || on.slice(j, j + 6).some(Boolean) && on.slice(j, j + 6).filter(Boolean).length > 3)) j++;
    const a = k * HOP, b = j * HOP;
    k = j + 1;
    if (b - a < 0.18) continue;
    const ps = Array.from(f0.slice(Math.floor((a + (b - a) * 0.15) / HOP), Math.floor((a + (b - a) * 0.85) / HOP))).filter(Boolean).sort((p, q) => p - q);
    if (ps.length < 8) continue;
    const med = ps[ps.length >> 1], iqr = 12 * Math.log2(ps[Math.floor(ps.length * 0.8)] / ps[Math.floor(ps.length * 0.2)]);
    if (iqr > 2.5) continue;   // a slide, not a note
    const s0 = Math.max(0, Math.floor((a - 0.015) * RATE)), s1 = Math.min(x.length, Math.floor((b + 0.04) * RATE));
    const sx = x.slice(s0, s1);
    const sf = yin(sx, 55, 320);
    out.push({ x: sx, f0: sf, med, len: sx.length / RATE, file, voiced: sf.filter(Boolean).length / Math.max(1, sf.length - 8) });
  }
  return out;
}

function build() {
  const log = JSON.parse(readFileSync(`${ROOT}docs/audio-log.json`, 'utf8'));
  for (const w of who()) {
    const all = Array.from({ length: takes(w) }, (_, n) => (existsSync(`${DIR}/${w}_${n}.mp3`) ? syllables(`${DIR}/${w}_${n}.mp3`) : [])).flat();
    // keep the notes near where this voice hums: one far off has to be
    // pushed so far it groans or squeaks
    const mid = all.map((s) => s.med).sort((a, b) => a - b)[all.length >> 1];
    const syl = all.filter((s) => Math.abs(12 * Math.log2(s.med / mid)) < 3.5 && s.voiced > 0.8);
    if (syl.length < 6) { console.log(`${w}: only ${syl.length} syllables, run pool`); continue; }
    const med = syl.map((s) => 12 * Math.log2(s.med / 440) + 69).sort((a, b) => a - b)[syl.length >> 1];
    console.log(`${w}: ${syl.length} syllables, hums around midi ${med.toFixed(1)}`);
    for (const [item, phrases] of Object.entries(ITEMS[w])) {
      if (process.env.ITEMS && !process.env.ITEMS.split(',').includes(`${w}:${item}`)) continue;
      // PICK="dad40:p2=3" rebuilds that one from other syllables; PICKS are
      // the ones that came out growled or spoken until they were re-picked
      const pick = Number(process.env.PICK?.split(',').find((x) => x.startsWith(`${w}:${item}=`))?.split('=')[1] ?? PICKS[`${w}:${item}`] ?? 0);
      const rand = rng([...(w + item)].reduce((a, c) => a * 31 + c.charCodeAt(0), 11) + pick * 7919);
      // lay out the notes: on the beat for single phrases, breaths between in runs
      const notes = [];
      let t = PAD;
      phrases.forEach(([p, upTo], k) => {
        const list = PHRASES[p].slice(0, upTo ?? PHRASES[p].length);
        list.forEach(([n, d], i) => {
          notes.push({ f: FREQ[n] * 2 ** (SINGERS[w].shift / 12), t, d: d * BEAT, last: i === list.length - 1, cut: upTo !== undefined && i === list.length - 1 });
          t += d * BEAT;
        });
        if (k < phrases.length - 1) t = item === 'song' ? PAD + Math.ceil((t - PAD) / (3 * BEAT) - 1e-6) * 3 * BEAT : t + 0.9 + rand() * 0.5;   // song: each phrase starts on a bar
      });
      const total = t + 0.6;
      const out = new Float32Array(Math.ceil(total * RATE));
      let next = Math.floor(rand() * syl.length);
      const offs = [];
      for (const nt of notes) {
        const s = syl[next++ % syl.length];
        // how long it is sung: most of the beat, the phrase end held and let go
        const sung = nt.last ? nt.d * (nt.cut ? 0.7 : 0.95) + 0.15 : nt.d * 0.86;
        const stretch = Math.max(0.55, Math.min(2.4, sung / s.len));
        const len = Math.floor(s.len * stretch * RATE);
        // onto the note, keeping 40% of the syllable's own rise and fall
        const y = psolaStretch(s.x, s.f0, (_, i) => {
          const p = s.f0[Math.min(s.f0.length - 1, Math.round(i / RATE / HOP))];
          return p ? nt.f * (p / s.med) ** 0.4 : 0;
        }, stretch, len);
        const at = Math.floor(nt.t * RATE) - Math.floor(0.015 * RATE);
        const fadeOut = Math.floor((nt.last ? 0.25 : 0.05) * RATE);
        for (let i = 0; i < len && at + i < out.length; i++) {
          if (at + i < 0) continue;
          out[at + i] += y[i] * Math.min(1, i / (0.012 * RATE), (len - i) / fadeOut) * (nt.cut ? 0.8 : 1);
        }
      }
      const peak = out.reduce((p, v) => Math.max(p, Math.abs(v)), 0) || 1;
      for (let i = 0; i < out.length; i++) out[i] = (out[i] / peak) * 0.8;
      // how close each note came out, measured off the result
      const f0 = yin(out, 55, 320);
      for (const nt of notes) {
        const ps = []; for (let a = nt.t + nt.d * 0.2; a < nt.t + nt.d * 0.6; a += HOP) { const p = f0[Math.round(a / HOP)]; if (p) ps.push(p); }
        ps.sort((a, b) => a - b);
        offs.push(ps.length > 3 ? (12 * Math.log2(ps[ps.length >> 1] / nt.f)).toFixed(1) : '?');
      }
      const tmp = `${DIR}/built_${w}_${item}.wav`;
      writeFileSync(tmp, wav(out));
      execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', tmp, '-af', 'highpass=f=55', '-b:a', '128k', `${ROOT}public/audio/music/hum_${w}_${item}.mp3`]);
      console.log(`  ${item}: ${offs.join(' ')}`);
      log.push({ date: new Date().toISOString().slice(0, 10), tool: 'elevenlabs tts eleven_v3 free hums, cut into syllables and laid on the tune with TD-PSOLA (scripts/gen-hum-pool.mjs)', file: `music/hum_${w}_${item}.mp3`, voice: w, from: JSON.stringify(phrases) });
    }
  }
  writeFileSync(`${ROOT}docs/audio-log.json`, JSON.stringify(log, null, 2));
}

const run = { pool, build }[step];
if (!run) { console.error('usage: pool [who] | build [who]'); process.exit(1); }
await run();
