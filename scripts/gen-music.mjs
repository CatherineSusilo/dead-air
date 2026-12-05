// Ballroom loops with ElevenLabs Music: three waltzes and one foxtrot.
//   npm run music -- --dry-run
//   npm run music [-- --only=waltz1]
// Output: public/audio/music/<id>.mp3 and <id>.json with the bar grid the
// looper cuts on. Without them the game plays its own synthesized waltz.
//
// The grid is written from the tempo we ASK for. The model may not hold it
// exactly: listen, and correct the grid for free with
//   npm run music -- --retime=waltz1 --bpm=88.5 --offset=0.35
// (offset: seconds from the start of the file to the first downbeat).

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, options, pending, requireKey, save, logUsage } from './lib/gen.mjs';

const MODEL = 'music_v2_5';
const STYLE = 'Original composition. 1930s British ballroom dance orchestra, instrumental, warm and wistful, no vocals, no percussion fills, no tempo changes, no intro and no ending: the dance simply continues from the first downbeat to the last.';
const TRACKS = [
  { id: 'waltz1', bpm: 90, beats: 3, bars: 32, t: 'Slow waltz in F major led by muted violins, clarinet answer, soft piano and tuba.' },
  { id: 'waltz2', bpm: 84, beats: 3, bars: 32, t: 'Gentle waltz in D minor led by a solo violin over pizzicato bass and brushed piano.' },
  { id: 'waltz3', bpm: 96, beats: 3, bars: 32, t: 'Lilting waltz in B flat major led by saxophones and muted trumpet with accordion.' },
  { id: 'foxtrot1', bpm: 112, beats: 4, bars: 32, t: 'Relaxed foxtrot in E flat major led by muted brass and clarinet over banjo and string bass.' },
];
const barSeconds = (t) => (60 / t.bpm) * t.beats;
const meta = (t, offset = 0) => `${JSON.stringify({ bpm: t.bpm, beats: t.beats, bars: t.bars, barSeconds: +barSeconds(t).toFixed(5), offset }, null, 2)}\n`;
const prompt = (t) => `${t.t} ${t.beats}/4 time at exactly ${t.bpm} BPM. ${STYLE}`;

const opts = options();

if (opts.flags.retime) {
  const t = TRACKS.find((x) => x.id === opts.flags.retime);
  if (!t) { console.error(`unknown track ${opts.flags.retime}`); process.exit(1); }
  const file = `public/audio/music/${t.id}.json`;
  let old = {};
  try { old = JSON.parse(readFileSync(join(ROOT, file), 'utf8')); } catch { /* first grid */ }
  const bpm = Number(opts.flags.bpm || old.bpm || t.bpm);
  const offset = Number(opts.flags.offset ?? old.offset ?? 0);
  if (!(bpm > 30 && bpm < 240 && offset >= 0)) { console.error('need --bpm between 30 and 240 and --offset of 0 or more'); process.exit(1); }
  await save(file, meta({ ...t, bpm }, offset));
  console.log(`wrote  ${file} (${bpm} BPM, offset ${offset} s)`);
  process.exit(0);
}

const todo = pending(TRACKS.map((t) => ({ ...t, file: `public/audio/music/${t.id}.mp3` })), opts);
// two spare bars so an offset can be trimmed without losing the loop
const length = (t) => Math.round((t.bars + 2) * barSeconds(t) * 1000);
console.log(`\n${todo.length} tracks to compose with ${MODEL}, ${(todo.reduce((n, t) => n + length(t), 0) / 60000).toFixed(1)} minutes of music.`);
if (opts.dryRun) {
  for (const t of todo) console.log(`  ${t.id.padEnd(9)} ${(length(t) / 1000).toFixed(0)} s  ${prompt(t)}`);
  process.exit(0);
}
if (!todo.length) process.exit(0);
requireKey('ELEVENLABS_API_KEY');

const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
const client = new ElevenLabsClient();
let failed = 0;
for (const t of todo) {
  try {
    const audio = await client.music.compose({
      prompt: prompt(t), musicLengthMs: length(t), modelId: MODEL, forceInstrumental: true, outputFormat: 'mp3_44100_128',
    });
    await save(t.file, audio);
    await save(t.file.replace(/mp3$/, 'json'), meta(t));
    logUsage({ tool: 'ElevenLabs Music', model: MODEL, prompt: prompt(t), file: t.file, usedIn: 'the night\'s record' });
    console.log(`wrote  ${t.file}`);
  } catch (e) {
    failed++;
    console.error(`FAIL   ${t.id}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
