// Props and the Caller as 3D models, with Meshy text-to-3d.
//   npm run meshy -- --dry-run
//   npm run meshy [-- --only=valve] [--no-texture]
//   npm run meshy -- --resume=valve:<task id>     fetch a task already paid for
// Output: public/models/<id>.glb. Each one replaces a stand-in built in code
// (see src/scene/models.js); without the file the stand-in stays.
//
// Uses the one-call request (docs.meshy.ai/en/api/text-to-3d, read 2026-12-04);
// the older preview-then-refine flow is deprecated and the "lowpoly" mode is
// retired, so low face counts come from the Smart Topology model.

import { options, pending, requireKey, save, logUsage } from './lib/gen.mjs';

const MODEL = 'meshy-t2.5';
const TEXTURE = 'meshy-n1';
const CREDITS = { textured: 15, bare: 5 }; // per model, same page
const API = 'https://api.meshy.ai/openapi/v2';
const LOOK = 'Low poly, worn 1950s radio station equipment, muted colors, single object, no base, no text.';

const MODELS = [
  { id: 'caller',   polys: 6000, t: 'A thin seated mannequin in a worn dark suit and tie with a round antique loudspeaker instead of a head, hands resting forward, no face.' },
  { id: 'cassette1', polys: 1500, t: 'An audio cassette tape with a faded cream paper label and two reel hubs.' },
  { id: 'cassette2', polys: 1500, t: 'An audio cassette tape with a faded red striped label and two reel hubs.' },
  { id: 'cassette3', polys: 1500, t: 'An audio cassette tape with a scratched green label and two reel hubs.' },
  { id: 'deck',     polys: 4000, t: 'A vintage open reel tape recorder body with a flat top panel and knobs, no reels.' },
  { id: 'mic',      polys: 3000, t: 'A vintage broadcast ribbon microphone on a short desk stand.' },
  { id: 'vent',     polys: 2000, t: 'A rectangular steel ventilation grille with horizontal slats and corner screws, flat.' },
  { id: 'rack',     polys: 4000, t: 'A long narrow wooden tray for holding a row of cassette tapes, empty.' },
  { id: 'vulamp',   polys: 2000, t: 'A desk lamp shaped like a round analog volume meter with a glass face.' },
  { id: 'speaker',  polys: 2000, t: 'A small wall mounted talkback loudspeaker in a metal box with a round grille.' },
  { id: 'valve',    polys: 1500, t: 'A red cast iron pipe valve wheel with spokes.' },
];

const opts = options();
const textured = !opts.flags['no-texture'];
const resume = typeof opts.flags.resume === 'string' ? opts.flags.resume.split(':') : null;
if (resume) opts.only = new Set([resume[0]]);
const todo = pending(MODELS.map((m) => ({ ...m, file: `public/models/${m.id}.glb` })), opts);
const cost = todo.length * (textured ? CREDITS.textured : CREDITS.bare);
console.log(`\n${todo.length} models with ${MODEL}${textured ? ` + ${TEXTURE} textures` : ', untextured'}: ${resume ? 'already paid' : `${cost} credits`}.`);
if (opts.dryRun) {
  for (const m of todo) console.log(`  ${m.id.padEnd(9)} ${m.polys} faces  ${m.t} ${LOOK}`);
  process.exit(0);
}
if (!todo.length) process.exit(0);
const key = requireKey('MESHY_API_KEY');

const sleep = (s) => new Promise((r) => setTimeout(r, s * 1000));
async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 300)}`);
  return { body: JSON.parse(text), wait: Number(res.headers.get('retry-after')) || 5 };
}

function request(m) {
  const body = {
    prompt: `${m.t} ${LOOK}`, ai_model: MODEL, target_polycount: m.polys, should_texture: textured, target_formats: ['glb'],
  };
  if (textured) body.texture_model = TEXTURE;
  return body;
}

// A create call that fails may still have been charged, so it is never retried
// here: check the task list on meshy.ai before running again.
async function create(m) {
  const { body } = await api('/text-to-3d', { method: 'POST', body: JSON.stringify(request(m)) });
  return body.id || body.result;
}

async function finished(id) {
  const until = Date.now() + 20 * 60 * 1000;
  while (Date.now() < until) {
    const { body, wait } = await api(`/tasks/${id}`);
    if (body.status === 'SUCCEEDED') return body;
    if (body.status === 'FAILED' || body.status === 'CANCELED') throw new Error(`task ${body.status}: ${body.task_error?.message || ''}`);
    process.stdout.write(`  ${body.status.toLowerCase()} ${body.progress ?? 0}%\r`);
    await sleep(Math.min(30, wait));
  }
  throw new Error('still running after 20 minutes');
}

// Shrinks textures if @gltf-transform happens to be installed; never required.
async function shrink(bytes) {
  try {
    const { NodeIO } = await import('@gltf-transform/core');
    const { textureCompress, dedup, prune, weld } = await import('@gltf-transform/functions');
    const sharp = (await import('sharp')).default;
    const io = new NodeIO();
    const doc = await io.readBinary(bytes);
    await doc.transform(dedup(), weld(), prune(), textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [256, 256] }));
    return Buffer.from(await io.writeBinary(doc));
  } catch {
    return bytes;
  }
}

let failed = 0;
for (const m of todo) {
  let task = resume?.[1];
  try {
    task ||= await create(m);
    console.log(`task   ${m.id} ${task}`);
    const done = await finished(task);
    const url = done.output?.model_urls?.glb || done.model_urls?.glb;
    if (!url) throw new Error('no glb in the result');
    const res = await fetch(url);
    if (!res.ok) throw new Error(`download ${res.status}`);
    const size = await save(m.file, await shrink(Buffer.from(await res.arrayBuffer())));
    logUsage({ tool: 'Meshy text-to-3d', model: textured ? `${MODEL} + ${TEXTURE}` : MODEL, prompt: `${m.polys} faces: ${m.t} ${LOOK}`, taskId: task, file: m.file, usedIn: `replaces the built-in ${m.id}` });
    console.log(`wrote  ${m.file} (${(size / 1e6).toFixed(2)} MB)${size > 8e5 ? '  large: consider smaller textures' : ''}`);
  } catch (e) {
    failed++;
    console.error(`FAIL   ${m.id}: ${e.message}${task ? `\n       resume with --resume=${m.id}:${task}` : ''}`);
    if (/^40[12]/.test(e.message)) break; // bad key or no credits: the rest would fail the same way
  }
}
process.exit(failed ? 1 : 0);
