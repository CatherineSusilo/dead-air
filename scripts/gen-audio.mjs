// Build-time audio generation with ElevenLabs. Never runs in the browser; the key comes from the environment.
//   node scripts/gen-audio.mjs --dry-run            count characters and seconds, spend nothing
//   node scripts/gen-audio.mjs --batch 1            readers; 2 hero loops; 3 touch sounds; 4 the rest
//   node scripts/gen-audio.mjs --only f2_FRIDGE     one shot
// Files that already exist are skipped. Each file is logged in public/audio/manifest.json (the award proof).
// The game is complete without any of this: generated files only replace procedural ones by id.
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync, unlinkSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname, OUT = join(root, 'public/audio'), MANIFEST = join(OUT, 'manifest.json');
const args = process.argv.slice(2), has = (f) => args.includes(f), val = (f) => args[args.indexOf(f) + 1];
const dry = has('--dry-run'), only = has('--only') ? val('--only') : null, batch = has('--batch') ? +val('--batch') : null;

const shots = JSON.parse(readFileSync(join(root, 'scripts/audio-shots.json'), 'utf8'));
const slug = (s) => s.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
mkdirSync(OUT, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : { files: [] };

// the plan: every shot, in the order that makes stopping early still give the best set
const plan = [];
for (const r of ['reader1', 'reader2']) {
  for (const line of shots.readers.lines) {
    if (r === 'reader1' && line === 'you') continue;   // the second reader says "you"
    plan.push({ id: `${r}_${slug(line)}`, batch: 1, kind: 'tts', who: r, text: line });
  }
}
plan.push(...shots.sfx.map((s) => ({ ...s })));
const todo = plan.filter((p) => (!only || p.id === only) && (!batch || p.batch === batch) && !existsSync(join(OUT, `${p.id}.mp3`)));

if (dry) {
  const by = {};
  for (const p of todo) {
    const b = (by[p.batch] ??= { shots: 0, chars: 0, seconds: 0 });
    b.shots++; b.chars += p.kind === 'tts' ? p.text.length : 0; b.seconds += p.kind === 'sfx' ? p.duration : 0;
  }
  console.log('DRY RUN: nothing is sent, nothing is spent.\n');
  console.table(by);
  const chosen = ['reader1', 'reader2'].map((r) => `${r}: ${shots.voices[r].chosen ?? 'NOT CHOSEN (audition 3 candidates and let a human pick)'}`);
  console.log(chosen.join('\n'));
  console.log(`\n${todo.length} files to make, ${todo.filter((p) => p.kind === 'tts').reduce((n, p) => n + p.text.length, 0)} characters of speech, ` +
    `${todo.filter((p) => p.kind === 'sfx').reduce((n, p) => n + p.duration, 0).toFixed(0)} s of sound effects (credits depend on the plan).`);
  process.exit(0);
}

if (!process.env.ELEVENLABS_API_KEY) { console.error('Set ELEVENLABS_API_KEY in the environment (never in the repo).'); process.exit(1); }
if (todo.some((p) => p.kind === 'tts') && !(shots.voices.reader1.chosen && shots.voices.reader2.chosen)) {
  console.error('Readers need chosen voices in scripts/audio-shots.json first. Run --batch 2 or 3 meanwhile, or pick voices.'); process.exit(1);
}
const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });
const bytes = async (stream) => { const out = []; for await (const c of stream) out.push(c); return Buffer.concat(out); };

// trim, loudness-match, mono, 64 kbps: needs ffmpeg; without it the raw file is kept and a warning printed
function finish(path) {
  const tmp = path + '.tmp.mp3';
  const r = spawnSync('ffmpeg', ['-y', '-i', path, '-af', 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-23:TP=-3', '-ac', '1', '-b:a', '64k', tmp]);
  if (r.status === 0) { unlinkSync(path); renameSync(tmp, path); return true; }
  console.warn('  ffmpeg not available: kept the raw file, not trimmed or loudness-matched'); return false;
}

for (const p of todo) {
  const path = join(OUT, `${p.id}.mp3`);
  process.stdout.write(`${p.id} ... `);
  let meta;
  if (p.kind === 'tts') {
    const voice = shots.voices[p.who].chosen;
    writeFileSync(path, await bytes(await client.textToSpeech.convert(voice, { text: p.text, modelId: shots.speechModel, outputFormat: shots.outputFormat, voiceSettings: shots.readers.style })));
    meta = { text: p.text, model: shots.speechModel, voice };
  } else {
    writeFileSync(path, await bytes(await client.textToSoundEffects.convert({ text: p.prompt, durationSeconds: p.duration, loop: p.loop, promptInfluence: 0.5, modelId: shots.sfxModel, outputFormat: shots.outputFormat })));
    meta = { prompt: p.prompt, model: shots.sfxModel, loop: p.loop };
  }
  finish(path);
  manifest.files.push({ id: p.id, ...meta, date: new Date().toISOString().slice(0, 10), plan: process.env.ELEVENLABS_PLAN ?? 'UNKNOWN: human to fill', licence: 'TODO(human): confirm the plan allows this competition entry', used: true });
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1) + '\n');
  console.log('ok');
}
