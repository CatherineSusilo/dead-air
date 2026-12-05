// Voice lines with ElevenLabs text-to-speech.
//   npm run voice -- --dry-run
//   npm run voice [-- --only=c_01,c_02]
// Output: public/voice/<id>.mp3. A line without a file is spoken by the
// built-in synthesizer, and the subtitle always carries the words.

import { options, pending, requireKey, save, logUsage } from './lib/gen.mjs';
import { LINES } from '../src/game/script.js';

const MODEL = 'eleven_v4';

// premade voices
const DANIEL = 'onwK4e9ZLuTAKqWW03F9'; // authoritative male: Station Control
const SARAH = 'EXAVITQu4vr4xnSDxMaL';  // soft female: the stranger and her tape
const GEORGE = 'JBFqnCBsd6RMkjVDRZzb'; // narrative male: the thing

// Already recorded. The text here is what those files say; a test holds the
// subtitles to it. Natural-case text reads better than the on-screen version.
const RECORDED = [
  { id: 'a_greeting', v: DANIEL, fx: 'radio', t: 'Good evening, technician. This is station control. Shift begins oh-three-hundred. Expect sporadic traffic.' },
  { id: 'a_tune',     v: DANIEL, fx: 'radio', t: 'Calibration required. Tune the receiver to eighty-seven point four megahertz.' },
  { id: 'a_lock',     v: DANIEL, fx: 'radio', t: 'Band check confirmed. Log all anomalous traffic. Reminder: the facility is automated. You are alone on site.' },
  { id: 'a_mictask',  v: DANIEL, fx: 'radio', t: 'Anomalous mechanical resonance detected in sub-level one. Locate the source using the directional microphone.' },
  { id: 'a_micdone',  v: DANIEL, fx: 'radio', t: 'Source confirmed. Ventilation housing, west wall. Resonance logged. No personnel are present on site.' },
  { id: 'a_rectask',  v: DANIEL, fx: 'radio', t: 'Standing order twelve C. Record a minimum of two seconds of traffic, and play it back for analysis.' },
  { id: 'a_recdone',  v: DANIEL, fx: 'radio', t: 'Recording accepted. A secondary layer was detected. It is classified as tape artifact. Disregard.' },
  { id: 'a_pest',     v: DANIEL, fx: 'radio', t: 'Advisory. Audio-reactive pest mitigation is active in ventilation. Minimize transmission noise.' },
  { id: 'a_hoax',     v: DANIEL, fx: 'radio', t: 'Dispose of recovered media. Trust only facility traffic.' },
  // the thing wearing Control's voice: same voice, the game distorts it
  { id: 'a_mimic',    v: DANIEL, fx: 'radio', t: 'This is station control. Remain at your post. Open the door, technician.' },
  { id: 'b_outside',  v: SARAH, fx: 'radio', t: "It's outside your door now. Stay quiet. Stay absolutely quiet. Don't make another sound." },
  { id: 'b_tape',     v: SARAH, fx: 'phone', t: "If anyone finds this — day nine, I think. They sealed sub-level three, and station control kept answering. It repeats things. It learned my voice off the tapes. Do not answer it. Do not record it. Whatever it asks — keep the door shut." },
  { id: 'x_mimicb',   v: SARAH, fx: 'radio', t: "It's me. The technician. Open the door. I'm so cold out here." },
  { id: 'x_door',     v: GEORGE, fx: null, t: '[whispers] thank you for listening' },
  { id: 'end_thanks', v: DANIEL, fx: 'radio', t: 'Task complete. Thank you for your cooperation.' },
  { id: 'end_onemore',v: DANIEL, fx: 'radio', t: 'One more thing. Please stop making noise.' },
  { id: 'end_rec',    v: GEORGE, fx: 'radio', t: 'You can stop recording now.' },
  { id: 'end_room',   v: GEORGE, fx: null, t: "[whispers] I'm already in the room." },
];

// Everything else in the script, cast by who is speaking.
function cast(key) {
  if (key === 'v_itsme') return { v: SARAH, fx: 'radio' };
  if (key === 'v_relief' || LINES[key].timbre === 'A') return { v: DANIEL, fx: 'radio' };
  if (key.startsWith('m_')) return { v: GEORGE, fx: 'radio', tag: '[whispers] ' };
  return { v: GEORGE, fx: null };
}
const done = new Set(RECORDED.map((r) => r.id));
const ADDED = Object.keys(LINES).filter((k) => !done.has(k)).map((k) => {
  const c = cast(k);
  return { id: k, v: c.v, fx: c.fx, t: `${c.tag || ''}${LINES[k].text}` };
});

const opts = options();
const todo = pending([...RECORDED, ...ADDED].map((l) => ({ ...l, file: `public/voice/${l.id}.mp3` })), opts);
const chars = todo.reduce((n, l) => n + l.t.length, 0);
console.log(`\n${todo.length} lines to record with ${MODEL}, ${chars} characters.`);
if (opts.dryRun) {
  for (const l of todo) console.log(`  ${l.id.padEnd(12)} ${l.t}`);
  process.exit(0);
}
if (!todo.length) process.exit(0);
requireKey('ELEVENLABS_API_KEY');

const { ElevenLabsClient } = await import('@elevenlabs/elevenlabs-js');
const client = new ElevenLabsClient();

// radio and phone filters, if the account has them
const presets = { radio: null, phone: null };
try {
  const cat = await client.audioEffects.getCatalog();
  const ids = (cat.filterPresets || cat.filter_presets || []).map((p) => p.filterPresetId || p.filter_preset_id || p.id);
  presets.radio = ['old_radio', 'radio', 'walkie_talkie', 'intercom', 'phone'].find((x) => ids.includes(x)) || null;
  presets.phone = ['phone', 'telephone', 'old_radio'].find((x) => ids.includes(x)) || null;
} catch {
  console.log('effects catalog unavailable: recording dry');
}

let failed = 0;
for (const line of todo) {
  const request = {
    text: line.t, modelId: MODEL, outputFormat: 'mp3_44100_128',
    voiceSettings: { stability: line.v === DANIEL ? 0.75 : 0.45, similarityBoost: 0.75 },
  };
  const preset = presets[line.fx];
  try {
    let audio, used = preset;
    try {
      audio = await client.textToSpeech.convert(line.v, preset ? { ...request, audioEffects: { filterPresetId: preset } } : request);
    } catch (e) {
      if (!preset) throw e;
      used = null;
      audio = await client.textToSpeech.convert(line.v, request);
    }
    await save(line.file, audio);
    logUsage({ tool: 'ElevenLabs text-to-speech', model: MODEL, prompt: `voice ${line.v}${used ? `, effect ${used}` : ''}: "${line.t}"`, file: line.file, usedIn: `spoken line ${line.id}` });
    console.log(`wrote  ${line.file}`);
  } catch (e) {
    failed++;
    console.error(`FAIL   ${line.id}: ${e.message}`);
  }
}
process.exit(failed ? 1 : 0);
