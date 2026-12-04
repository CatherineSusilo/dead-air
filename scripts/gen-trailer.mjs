// Generate the trailer's narration + cinematic sound design with ElevenLabs.
// Run:  npm run trailer:voice   (loads ELEVENLABS_API_KEY from .env.local)
// Output: public/trailer/<id>.mp3 — played by src/trailer.js during capture.
// Files that already exist are skipped (delete them to regenerate).

import { ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import { createWriteStream, mkdirSync, existsSync } from 'node:fs';
import { Readable } from 'node:stream';
import { join } from 'node:path';

const OUT = new URL('../public/trailer/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

// GEORGE — deep narrative voice, the "trailer announcer". Same voice the game
// uses for the thing's whisper, which makes the tag land harder.
const GEORGE = 'JBFqnCBsd6RMkjVDRZzb';

// Trailer VO — sparse, cinematic. Timed against the beats in src/trailer.js.
const LINES = [
  { id: 'n_open',    t: 'Night shift. Meridian Relay Facility, sub-level one. An automated listening station. You are alone on site.' },
  { id: 'n_band',    t: 'Tune the dead band.' },
  { id: 'n_chase',   t: 'Chase the signal through the walls.' },
  { id: 'n_record',  t: 'Record what should not exist.' },
  { id: 'n_hears',   t: 'Every sound you make — it hears.' },
  { id: 'n_voices',  t: 'It learns the voices.' },
  { id: 'n_door',    t: 'And it is asking you to open the door.' },
  { id: 'n_tag',     t: '[whispers] dead air. the more you listen — the closer it gets', whisper: true },
];

// Trailer SFX — layered under the game's own synthesized audio.
const SFX = [
  { id: 's_drone',  t: 'deep dark cinematic horror drone, low sub-bass rumble, unsettling sustained ambience', dur: 12, loop: true },
  { id: 's_riser',  t: 'tense cinematic trailer riser, swelling distorted radio static and dissonant strings building to a hit', dur: 7 },
  { id: 's_boom',   t: 'massive cinematic trailer impact, deep sub drop boom, dramatic movie trailer hit', dur: 3 },
  { id: 's_sting',  t: 'sharp horror sting, metallic screech and dissonant brass blast, jump scare accent', dur: 2 },
  { id: 's_outro',  t: 'cold dark trailer outro hit, heavy sub boom fading into radio static and eerie silence', dur: 6 },
];

const client = new ElevenLabsClient();

async function saveStream(stream, file) {
  await new Promise((res, rej) =>
    Readable.fromWeb(stream).pipe(createWriteStream(file)).on('finish', res).on('error', rej));
}

for (const L of LINES) {
  const file = join(OUT, `${L.id}.mp3`);
  if (existsSync(file)) { console.log(`skip  ${L.id}`); continue; }
  try {
    const stream = await client.textToSpeech.convert(GEORGE, {
      text: L.t,
      modelId: 'eleven_v4',
      outputFormat: 'mp3_44100_128',
      voiceSettings: L.whisper
        ? { stability: 0.2, similarityBoost: 0.6, style: 0.6 }
        : { stability: 0.35, similarityBoost: 0.75, style: 0.35 },
    });
    await saveStream(stream, file);
    console.log(`wrote ${L.id}.mp3`);
  } catch (e) {
    console.error(`FAIL  ${L.id}: ${e.message}`);
  }
}

for (const S of SFX) {
  const file = join(OUT, `${S.id}.mp3`);
  if (existsSync(file)) { console.log(`skip  ${S.id}`); continue; }
  try {
    const stream = await client.textToSoundEffects.convert({
      text: S.t,
      outputFormat: 'mp3_44100_128',
      durationSeconds: S.dur,
      loop: !!S.loop,
      promptInfluence: 0.5,
    });
    await saveStream(stream, file);
    console.log(`wrote ${S.id}.mp3`);
  } catch (e) {
    console.error(`FAIL  ${S.id}: ${e.message}`);
  }
}
console.log('done.');
