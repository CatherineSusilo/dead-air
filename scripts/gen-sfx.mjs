// Sound effects with ElevenLabs text-to-sound.
//   npm run sfx -- --dry-run
//   npm run sfx [-- --only=vent_scrape]
// Output: public/sfx/<id>.mp3. Each one is layered over a synthesized cue that
// already works without it.

import { options, pending, requireKey, save, logUsage } from './lib/gen.mjs';

const MODEL = 'eleven_text_to_sound_v3';
const SFX = [
  { id: 'shriek',        d: 2.2, use: 'death stinger', t: 'monstrous inhuman creature shriek, guttural distorted scream, terrifying horror, sudden loud' },
  { id: 'door_burst',    d: 1.6, use: 'door death', t: 'heavy industrial metal door violently smashed open, loud impact bang, concrete room reverb' },
  { id: 'wall_clank',    d: 2.0, use: 'wall banging', t: 'heavy metallic clanging and banging inside concrete walls, pipes struck hard, industrial' },
  { id: 'growl',         d: 3.0, use: 'preloaded stinger', t: 'low guttural creature growl with wet breathing, menacing, close to microphone' },
  { id: 'boom',          d: 1.5, use: 'death stinger', t: 'deep cinematic sub-bass impact boom, horror stinger, floor-shaking thud' },
  { id: 'vent_scrape',   d: 1.2, use: 'Crawler moving', t: 'fingernails and light claws scraping once along the inside of a thin sheet metal air duct, close, dry, no music' },
  { id: 'grille_rattle', d: 1.0, use: 'Crawler at the grille', t: 'loose metal ventilation grille rattling quickly as something pushes against it, dry, close' },
  { id: 'pipe_knock',    d: 0.5, use: 'Knocker beat', t: 'one single knuckle knock on a hollow steel pipe, clear short ring, quiet room' },
  { id: 'step',          d: 0.6, use: 'Visitor footstep', t: 'one single slow heavy footstep of a hard shoe on a concrete corridor floor, short reverb' },
  { id: 'handle',        d: 2.0, use: 'Visitor at the handle', t: 'someone slowly rattling and testing an old metal door handle from the other side, no voice' },
  { id: 'neck_breath',   d: 2.2, use: 'Breather', t: 'one slow quiet exhale very close to the microphone, then a shaky inhale, no voice, no words' },
  { id: 'drip',          d: 0.8, use: 'ambience at high wear', t: 'a single water drop falling into a shallow puddle in a quiet concrete basement' },
  { id: 'tape_insert',   d: 0.8, use: 'loading a cassette', t: 'cassette tape pushed into an old tape deck and the door clicking shut, mechanical, close' },
  { id: 'bolt',          d: 0.7, use: 'throwing the door bolt', t: 'heavy steel sliding bolt slammed shut on an old metal door, single clack, close, concrete room' },
  { id: 'tape_eject',    d: 0.8, use: 'ejecting a cassette', t: 'old tape deck eject button pressed, spring clunk and cassette popping up, mechanical, close' },
  { id: 'caller_sting',  d: 2.5, use: 'the Caller sits down', t: 'quiet unsettling swell of tape hiss and a low bowed metal tone behind glass, no voice, no melody' },
  { id: 'power_down',    d: 2.4, use: 'battery exhausted', t: 'old broadcast equipment losing power, electrical hum falling in pitch to silence, relay clunk' },
];

const opts = options();
const todo = pending(SFX.map((s) => ({ ...s, file: `public/sfx/${s.id}.mp3` })), opts);
console.log(`\n${todo.length} effects to make with ${MODEL}, ${todo.reduce((n, s) => n + s.d, 0).toFixed(1)} seconds of audio.`);
if (opts.dryRun) {
  for (const s of todo) console.log(`  ${s.id.padEnd(14)} ${String(s.d).padStart(3)} s  ${s.t}`);
  process.exit(0);
}
if (!todo.length) process.exit(0);
requireKey('ELEVENLABS_API_KEY');

const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
const client = new ElevenLabsClient();
let failed = 0;
for (const s of todo) {
  try {
    const audio = await client.textToSoundEffects.convert({
      text: s.t, durationSeconds: s.d, promptInfluence: 0.6, modelId: MODEL, outputFormat: 'mp3_44100_128',
    });
    await save(s.file, audio);
    logUsage({ tool: 'ElevenLabs sound effects', model: MODEL, prompt: `${s.d} s: ${s.t}`, file: s.file, usedIn: s.use });
    console.log(`wrote  ${s.file}`);
  } catch (e) {
    failed++;
    console.error(`FAIL   ${s.id}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
