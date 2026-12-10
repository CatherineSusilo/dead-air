// ElevenLabs asset generation for PLAYBACK. Everything is made ahead of time
// and committed; the game never calls the API.
//
//   node scripts/gen-audio.mjs voices    design 3 previews per voice -> previews/
//   node scripts/gen-audio.mjs cast      create voices from previews/picks.json -> previews/voices.json
//   node scripts/gen-audio.mjs lines     TTS every line -> public/audio/voice/<id>.mp3
//   node scripts/gen-audio.mjs sfx       every sound cue -> public/audio/sfx/<id>.mp3
//   node scripts/gen-audio.mjs music     lullaby takes for approval -> previews/music/
//   node scripts/gen-audio.mjs manifest  rebuild public/audio/manifest.json from disk
//
// ELEVENLABS_API_KEY comes from .env.local. Files that already exist are
// skipped, so reruns only fill gaps (add --force to redo).
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { LINES, VOICES } from '../src/story/script.js';
import { CUES } from '../src/story/cues.js';

const ROOT = new URL('..', import.meta.url).pathname;
const API = 'https://api.elevenlabs.io/v1';
const FORCE = process.argv.includes('--force');
const step = process.argv[2];
// optional per-voice redo: node scripts/gen-audio.mjs voices dad,kid8
const ONLY = (process.argv[3] ?? '').split(',').filter(Boolean).filter((x) => !x.startsWith('--'));

for (const line of readFileSync(`${ROOT}.env.local`, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
  if (m) process.env[m[1]] ??= m[2].trim();
}
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) { console.error('ELEVENLABS_API_KEY missing from .env.local'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = JSON.parse(existsSync(`${ROOT}docs/audio-log.json`) ? readFileSync(`${ROOT}docs/audio-log.json`, 'utf8') : '[]');
const note = (entry) => { log.push({ date: new Date().toISOString().slice(0, 10), ...entry }); writeFileSync(`${ROOT}docs/audio-log.json`, JSON.stringify(log, null, 2)); };

async function call(path, body, { as = 'json', tries = 3 } = {}) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(`${API}${path}`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) return as === 'json' ? r.json() : Buffer.from(await r.arrayBuffer());
    const err = await r.text();
    if (r.status === 429 || r.status >= 500) { console.warn(`  ${r.status}, retrying`); await sleep(4000 * (i + 1)); continue; }
    throw new Error(`${path}: ${r.status} ${err.slice(0, 300)}`);
  }
  throw new Error(`${path}: gave up after ${tries} tries`);
}

// one accent family, per the handoff. Kid voices described as youthful adults
// in case Voice Design refuses child descriptions.
const PREVIEW_TEXT = {
  dad: "Is that you, love? Ruth? No. No, you've got her hands, though. It's late, isn't it. I was just... I was humming something. Your mum's tune. The five notes. You remember them. Come and sit a while, if you're not sleeping.",
  dad40: "Right. Five notes. Just five, watch my hand. There you go. Now you. No, not wrong, never wrong. It's yours, your mum's tune, your five notes. We'll do the rest another night. There's a second verse, but it's for later.",
  dad65: "Hello, you've reached this number. We can't come to the phone right now, so do leave a message after the tone and we'll ring you back just as soon as we can. Thank you for calling.",
  mum: "You've reached us. Is it recording? We're out, or ignoring you. Leave something nice. And you, is that the same five notes again? I can hear it from the kitchen. Twenty-five little teeth on that comb, and he sat up all evening with a tuning fork.",
  kid8: "Like this? That's wrong, isn't it. Will you sing the rest? The second verse? Please. I can do the first five notes all by myself, watch.",
  kid11: "Try again. Please. Just once more, it's okay if it stops. I'll sit here on the stairs with you. We don't have to say anything. Please, try again.",
  teen14: "Dad. Can you not? Just, stop. Please. My friends are in the next room, they can hear the humming through the wall. I'm not being mean, it's just embarrassing, okay? Just stop.",
  you: "I'll fix the rug tomorrow. Note to self. Rug. I'm sorry, Dad. Sing it. Finish it. I'm here, I'm right here. I should have answered you hours ago. I was listening to the machine instead of you.",
  dana: "Elm Court, night line, it's Dana. Hi. Is it him, or is it you? That's honest, okay. Keep the lights low and the radio off, sit near the door if he knows your voice. You don't have to say anything clever.",
};
const ACCENT = 'gentle American accent';
// Voice Design refuses child descriptions, so the young voices are designed
// as youthful-sounding adults; the game's labels stay as they are. Dad needs
// warmth, not distance; mum and dana must read clearly female; dad40 deep.
const DESIGN_DESC = {
  dad: 'A man of about eighty, very warm and kind, frail and a little breathy, slow, gently amused at himself',
  dad40: 'A man of about forty, warm low baritone, gentle and playful, the younger self of a kind elderly man',
  dad65: 'A man in his late sixties, steady but worn, warm, slightly formal',
  mum: 'A woman in her mid-thirties, warm, wry, teasing',
  kid8: 'A soft quick adult voice, light but with a slightly deeper, warm tone',
  kid11: 'A low, quiet adult voice, tired and small, trying to be brave',
  teen14: 'A sharp, quick adult voice, embarrassed but not cruel',
  you: 'A warm, tired adult voice, gentle',
  dana: 'A woman in her forties, professional and kind, calm night-shift voice',
};

async function voices() {
  const dir = `${ROOT}previews`;
  mkdirSync(dir, { recursive: true });
  const picks = existsSync(`${dir}/picks.json`) ? JSON.parse(readFileSync(`${dir}/picks.json`, 'utf8')) : {};
  for (const [id, v] of Object.entries(VOICES)) {
    const have = readdirSync(dir).filter((f) => f.startsWith(`${id}_`)).length;
    if (have >= 3 && !FORCE && !ONLY.includes(id)) { console.log(`${id}: ${have} previews already`); continue; }
    const desc = DESIGN_DESC[id] ?? v.desc;
    console.log(`${id}: designing "${desc}"`);
    let res;
    try {
      res = await call('/text-to-voice/design', {
        voice_description: `${desc}. ${ACCENT}. Fictional character for a small narrative game.`,
        text: PREVIEW_TEXT[id],
        model_id: 'eleven_ttv_v3',
      });
    } catch (e) { console.warn(`  ${id} blocked: ${e.message.slice(0, 160)}`); continue; }
    res.previews.forEach((p, i) => {
      writeFileSync(`${dir}/${id}_${i}.mp3`, Buffer.from(p.audio_base_64, 'base64'));
      picks[id] ??= { options: [], pick: 0 };
      picks[id].options[i] = { generated_voice_id: p.generated_voice_id, file: `previews/${id}_${i}.mp3` };
      console.log(`  previews/${id}_${i}.mp3  (${p.duration_secs?.toFixed(1)}s) ${p.generated_voice_id}`);
    });
    note({ tool: 'elevenlabs text-to-voice/design', id, desc: v.desc });
    writeFileSync(`${dir}/picks.json`, JSON.stringify(picks, null, 2));
    await sleep(600);
  }
  console.log('\nListen to the files in previews/, then set "pick" per voice in previews/picks.json and run: node scripts/gen-audio.mjs cast');
}

async function cast() {
  const picks = JSON.parse(readFileSync(`${ROOT}previews/picks.json`, 'utf8'));
  const out = existsSync(`${ROOT}previews/voices.json`) ? JSON.parse(readFileSync(`${ROOT}previews/voices.json`, 'utf8')) : {};
  for (const [id, v] of Object.entries(VOICES)) {
    if (out[id]?.voice_id && !FORCE && !ONLY.includes(id)) { console.log(`${id}: already ${out[id].voice_id}`); continue; }
    const p = picks[id]?.options[picks[id].pick ?? 0];
    if (!p) { console.warn(`${id}: no previews, run voices first`); continue; }
    try {
      const res = await call('/text-to-voice', { voice_name: `playback-${id}`, voice_description: `${DESIGN_DESC[id] ?? v.desc}. ${ACCENT}.`, generated_voice_id: p.generated_voice_id });
      out[id] = { voice_id: res.voice_id, generated_voice_id: p.generated_voice_id, file: p.file };
      console.log(`${id}: ${res.voice_id}`);
      note({ tool: 'elevenlabs text-to-voice create', id, voice_id: res.voice_id });
    } catch (e) {
      if (!e.message.includes('already been created')) throw e;
      console.log(`${id}: already cast (${out[id]?.voice_id})`);
    }
    await sleep(400);
  }
  writeFileSync(`${ROOT}previews/voices.json`, JSON.stringify(out, null, 2));
}

async function speak(id, who, text, voiceId) {
  return call(`/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    text, model_id: 'eleven_v3',
    voice_settings: { stability: Number(process.env.STAB ?? 0.55), similarity_boost: 0.75, style: Number(process.env.STYLE ?? 0.35), use_speaker_boost: true },
  }, { as: 'buffer' });
}

async function lines() {
  const voices = JSON.parse(readFileSync(`${ROOT}previews/voices.json`, 'utf8'));
  const dir = `${ROOT}public/audio/voice`;
  mkdirSync(dir, { recursive: true });
  for (const [id, l] of Object.entries(LINES)) {
    // `lines dana` or `lines dana_msg,mine` redoes just those (with --force)
    if (ONLY.length && !ONLY.includes(id) && !ONLY.includes(l.who)) continue;
    const file = `${dir}/${id}.mp3`;
    if (existsSync(file) && !FORCE) { console.log(`${id}: exists`); continue; }
    const v = voices[l.who];
    if (!v?.voice_id) { console.warn(`${id}: no voice for ${l.who}, run cast first`); continue; }
    console.log(`${id}: ${l.who} — "${l.tts.slice(0, 60)}…"`);
    writeFileSync(file, await speak(id, l.who, l.tts, v.voice_id));
    note({ tool: 'elevenlabs tts eleven_v3', file: `voice/${id}.mp3`, voice: l.who, tts: l.tts });
    await sleep(600);
  }
  manifest();
}

async function sfx() {
  const dir = `${ROOT}public/audio/sfx`;
  mkdirSync(dir, { recursive: true });
  for (const [id, c] of Object.entries(CUES)) {
    const file = `${dir}/${id}.mp3`;
    if (existsSync(file) && !FORCE) { console.log(`${id}: exists`); continue; }
    console.log(`${id}: ${c.sec}s — ${c.prompt.slice(0, 60)}…`);
    const buf = await call('/sound-generation', { text: c.prompt, duration_seconds: c.sec, prompt_influence: 0.35 }, { as: 'buffer' });
    writeFileSync(file, buf);
    note({ tool: 'elevenlabs sound-generation', file: `sfx/${id}.mp3`, sec: c.sec, prompt: c.prompt });
    await sleep(600);
  }
  manifest();
}

const LULLABY = `An old family lullaby recorded on a worn cassette. 3/4 waltz at 66 bpm. A small music box plays a simple five-note melody, joined by soft felt piano and a warm low pad. Tape hiss and wow, no drums, no vocals, gentle and sad, the sound of a house at night.`;
const HUM = `An elderly man softly humming a simple lullaby through a cheap baby monitor speaker, close and warm and a little hoarse. 3/4 waltz at 66 bpm, one slow five-note phrase that repeats with pauses between tries. No instruments, no words, tape hiss, intimate and tired.`;

async function music() {
  const dir = `${ROOT}previews/music`;
  mkdirSync(dir, { recursive: true });
  const takes = [
    ['lullaby_inst', LULLABY, 45000, true],
    ['lullaby_hum', HUM, 30000, false],
    // hum variants and hum-over-arrangement drafts for approval
    ['hum_tired', `An elderly man humming a lullaby very slowly and tiredly through a cheap baby monitor speaker, 3/4 waltz at 56 bpm, long pauses between short phrases, a little hoarse and warm. No instruments, no words, tape hiss, intimate.`, 30000, false],
    ['hum_bright', `An elderly man humming a gentle lullaby through a cheap baby monitor speaker, 3/4 waltz at 66 bpm, steady five-note phrases, warm and a little frail. No instruments, no words, soft tape hiss.`, 30000, false],
    ['hum_with_inst', `An elderly man softly humming a simple lullaby while a small music box and soft felt piano play the same five-note melody quietly beneath him, 3/4 waltz at 66 bpm, warm low pad, tape hiss and wow, gentle and sad, like a family recording.`, 45000, false],
    ['box_only', `A small music box alone playing a simple five-note lullaby melody, 3/4 waltz at 60 bpm, delicate and slightly out of tune, recorded on a worn cassette with hiss, no other instruments, sparse and sad.`, 30000, true],
  ];
  for (const [id, prompt, ms, instrumental] of takes) {
    const file = `${dir}/${id}.mp3`;
    if (existsSync(file) && !FORCE) { console.log(`${id}: exists`); continue; }
    console.log(`${id}: ${ms / 1000}s`);
    const buf = await call('/music', { prompt, music_length_ms: ms, model_id: 'music_v2_5', force_instrumental: instrumental }, { as: 'buffer' });
    writeFileSync(file, buf);
    note({ tool: 'elevenlabs music_v2_5', file: `previews/music/${id}.mp3`, prompt });
    await sleep(600);
  }
  console.log('\nApprove takes in previews/music/, copy the keeper to public/audio/music/lullaby_stage1.mp3 (and hum stems), then run: node scripts/gen-audio.mjs manifest');
}

// The one approved melody lives in hum_with_inst (hum + piano + music box). All
// takes that need it without instruments extract the centered hum from that
// file: mid channel, band-limited to the voice, then a denoiser and a gate to
// drop the pad and piano that bleed between phrases.
const EXTRACT = 'pan=mono|c0=0.5*c0+0.5*c1,highpass=f=200,lowpass=f=2400,afftdn=nr=14:nf=-42,agate=threshold=0.006:attack=15:release=400';
const RECORD_EXTRACT = 'pan=mono|c0=0.5*c0+0.5*c1,highpass=f=160,lowpass=f=2600,afftdn=nr=14:nf=-42,agate=threshold=0.006:attack=15:release=400,volume=1.6';

// ffmpeg wear ladder: the pitch stays true — what grows is the corruption
// around the voice: a pink-noise floor that swallows the room, band limiting,
// bit-crush and soft clipping, until at stage 6 distortion is everywhere and
// the voice is barely under it.
const TONE_DEAF = [
  null,
  { lp: 8500, vf: 3,   vd: 0.12, noise: 0.005, vol: 0.95 },
  { lp: 6000, vf: 3.5, vd: 0.22, noise: 0.015, vol: 0.9 },
  { lp: 4200, vf: 4,   vd: 0.3,  noise: 0.035, crush: 14, vol: 0.85 },
  { lp: 3000, vf: 4.5, vd: 0.4,  noise: 0.04,  crush: 11, clip: true, vol: 0.75 },
  { lp: 1900, vf: 5,   vd: 0.5,  noise: 0.07,  crush: 9,  clip: true, vol: 0.7 },
];
function stages(take = 'hum_with_inst.mp3') {
  const dir = `${ROOT}public/audio/music`;
  mkdirSync(dir, { recursive: true });
  const src = existsSync(`${dir}/${take}`) ? `${dir}/${take}` : `${ROOT}previews/music/${take}`;
  if (!existsSync(src)) { console.error(`no take named ${take} — check previews/music/ or public/audio/music/`); process.exit(1); }
  const probe = (sel) => execSync(`ffprobe -v error -show_entries ${sel} -of csv=p=0 "${src}"`).toString().trim();
  const rate = probe('stream=sample_rate') || '48000';
  const dur = probe('format=duration') || '45';
  const run = (filter, out) => {
    execSync(`ffmpeg -y -loglevel error -i "${src}" -af "${filter}" "${dir}/${out}"`);
    console.log(out);
    note({ tool: 'ffmpeg wear ladder', file: `music/${out}`, from: take, filter });
  };
  run(`${EXTRACT},volume=1.8`, 'lullaby_stage1.mp3');
  for (let i = 2; i <= 6; i++) {
    const s = TONE_DEAF[i - 1];
    const chain = [
      EXTRACT,
      `lowpass=f=${s.lp}`,
      `vibrato=f=${s.vf}:d=${s.vd}`,
      s.crush && `acrusher=level_in=1:level_out=1:bits=${s.crush}:mode=log:aa=0.6`,
      s.clip && 'asoftclip=type=tanh',
      `volume=${s.vol}`,
    ].filter(Boolean).join(',');
    const fc = `[0:a]${chain}[v];anoisesrc=d=${dur}:c=pink:r=${rate}:a=${s.noise},lowpass=f=${Math.min(6000, s.lp * 2)}[n];[v][n]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.85[out]`;
    execSync(`ffmpeg -y -loglevel error -i "${src}" -filter_complex "${fc}" -map "[out]" "${dir}/lullaby_stage${i}.mp3"`);
    console.log(`lullaby_stage${i}.mp3`);
    note({ tool: 'ffmpeg wear ladder', file: `music/lullaby_stage${i}.mp3`, from: take, filter: fc });
  }
  // Mum's record: the same melody, gentler extraction — a little bleed is
  // natural on a home-cut acetate
  run(RECORD_EXTRACT, 'record_take.mp3');
  // the age-8 memory: the song with its instruments — piano, music box, pad
  copyFileSync(src, `${dir}/flashback_take.mp3`);
  console.log('flashback_take.mp3');
  note({ tool: 'approved take', file: 'music/flashback_take.mp3', from: take });
  manifest();
}

// the lullaby hums, in the cast voices: TTS drafts for approval before they
// replace the synthesized hum. eleven_v3 renders [hums] and [sings] tags.
async function humdraft() {
  const voices = JSON.parse(readFileSync(`${ROOT}previews/voices.json`, 'utf8'));
  const dir = `${ROOT}previews/music`;
  mkdirSync(dir, { recursive: true });
  const takes = [
    ['hum_dad', 'dad', '[hums softly] Mmm. [hums a slow, gentle lullaby in three-quarter time] Mmm-hmm-mm, hmm-hmm, mmm-hmm-hmm-mm-mm. [pause] [hums the same phrase again, a little slower and more tired] Mmm-hmm-mm, hmm-hmm, mmm-hmm-hmm-mm-mm.'],
    ['hum_dad40', 'dad40', '[hums a gentle lullaby, warm and low, in three-quarter time] Mmm-hmm-mm, hmm-hmm, mmm-hmm-hmm-mm-mm. [pause] [hums it once more, softer] Mmm-hmm-mm, hmm-hmm, mmm-hmm-hmm-mm-mm.'],
    ['sing_dad', 'dad', '[sings softly, slowly] Leave the door a little open, leave the lamp a little low. [pause] [sings even softer] If you wake and can\'t find me, hum, and I will know.'],
  ];
  for (const [id, who, text] of takes) {
    const file = `${dir}/${id}.mp3`;
    if (existsSync(file) && !FORCE) { console.log(`${id}: exists`); continue; }
    console.log(`${id}: ${who}`);
    writeFileSync(file, await speak(id, who, text, voices[who].voice_id));
    note({ tool: 'elevenlabs tts eleven_v3 (music draft)', file: `previews/music/${id}.mp3`, voice: who, tts: text });
    await sleep(600);
  }
  console.log('\nApprove hums in previews/music/, then place approved files in public/audio/music/ and run: node scripts/gen-audio.mjs manifest');
}

function manifest() {
  const m = { voice: [], sfx: [], music: [] };
  for (const kind of Object.keys(m)) {
    const dir = `${ROOT}public/audio/${kind}`;
    if (existsSync(dir)) m[kind] = readdirSync(dir).filter((f) => !f.startsWith('.')).map((f) => f.replace(/\.mp3$/, '')).sort();
  }
  writeFileSync(`${ROOT}public/audio/manifest.json`, JSON.stringify(m, null, 2));
  console.log(`manifest: ${m.voice.length} voice, ${m.sfx.length} sfx, ${m.music.length} music`);
}

const run = { voices, cast, lines, sfx, music, manifest, stages: () => stages(process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'hum_with_inst.mp3'), humdraft }[step];
if (!run) { console.error('usage: node scripts/gen-audio.mjs voices|cast|lines|sfx|music|stages|humdraft|manifest'); process.exit(1); }
await run();
