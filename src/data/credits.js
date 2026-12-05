// Shown in game and kept in step with CREDITS.md and docs/ai-usage-log.md.
// The music and model lines follow what is actually in the build.
import { assetsIn } from '../util/assets.js';

const music = assetsIn('audio/music/').some((p) => p.endsWith('.mp3'));
const models = assetsIn('models/').length;

export const CREDITS = [
  'DEAD AIR: THE LAST SET — a Chroma Awards Season 2 entry.',
  'Voices and sound effects: some generated with ElevenLabs, the rest synthesized in your browser.',
  music
    ? 'Music: generated with ElevenLabs Music from original prompts, and degraded live in your browser.'
    : 'Music: an original waltz written for this game and synthesized in your browser.',
  'Inspired by the hauntological tradition of degraded ballroom loops. All music is original; no recordings were sampled.',
  models
    ? `3D models: ${models} generated with Meshy; the room and textures are built in code with Three.js.`
    : 'Room, figures and textures: built in code with Three.js. This build contains no generated 3D models.',
  'Code written with Claude Code.',
];
