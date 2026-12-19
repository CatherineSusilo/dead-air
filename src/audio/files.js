// Generated audio (ElevenLabs, built with scripts/gen-audio.mjs) replaces the procedural sound of the same id.
// Only files listed as used in public/audio/manifest.json are fetched, so a missing set costs nothing and
// logs nothing. The game is complete with zero generated files.
import { audio } from './engine.js';

const cache = new Map();
let used = null;
export const slug = (s) => s.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

async function usedIds() {
  if (!used) {
    try { used = new Set((await (await fetch('./audio/manifest.json')).json()).files.filter((f) => f.used).map((f) => f.id)); }
    catch { used = new Set(); }
  }
  return used;
}

export async function preload(ids) {
  const ok = await usedIds();
  await Promise.all(ids.filter((id) => ok.has(id) && !cache.has(id)).map(async (id) => {
    try { cache.set(id, await audio.ctx.decodeAudioData(await (await fetch(`./audio/${id}.mp3`)).arrayBuffer())); } catch { /* keep the procedural sound */ }
  }));
}

// everything one flat could want: its line voices, both readers' line names, the touch sounds
export function preloadLevel(level) {
  const ids = [];
  for (const l of level.lines) {
    ids.push(`${level.id}_${l.id}`);
    if (l.label) ids.push(`reader1_${slug(l.label.toLowerCase())}`, `reader2_${slug(l.label.toLowerCase())}`);
  }
  ids.push('reader2_you');
  for (const t of ['pencil', 'page_tick', 'thump', 'wet_paper_step', 'rustle', 'crate_lid']) for (let n = 1; n <= 3; n++) ids.push(`touch_${t}_${n}`);
  return preload(ids);
}

export const peek = (id) => cache.get(id) ?? null;

// a touch sound with 3 variations, if generated: returns true when it played one
export function playTouch(name, out) {
  const variants = [1, 2, 3].map((n) => peek(`touch_${name}_${n}`)).filter(Boolean);
  if (!variants.length) return false;
  const src = audio.ctx.createBufferSource(); src.buffer = variants[(Math.random() * variants.length) | 0];
  src.playbackRate.value = 1 + (Math.random() - 0.5) * 0.06;
  out(src); src.start(); return true;
}
