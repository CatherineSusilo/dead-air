// Renderer, room, and the loop. The game itself lives in game/session.js.

import * as THREE from 'three';
import './ui/styles.css';
import { buildRoom } from './scene/room.js';
import { buildStudio } from './scene/studio.js';
import { buildLighting } from './scene/lighting.js';
import { buildDust } from './scene/dust.js';
import { makeHandheld } from './scene/handheld.js';
import { collectReferences, mergeStatic } from './scene/merge.js';
import { setupPostFX } from './postfx/horror.js';
import { createSession } from './game/session.js';
import { audio } from './audio/engine.js';
import { assetsIn } from './util/assets.js';

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(1);
renderer.info.autoReset = false;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030304);
scene.fog = new THREE.FogExp2(0x030304, 0.06);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.05, 30);
camera.position.set(0.1, 1.32, 1.55);
camera.rotation.order = 'YXZ';
camera.lookAt(0.3, 0.95, -2.15);

const { refs, interactables, hotspots } = buildRoom(scene);
const studio = buildStudio(scene, refs);
// before the lights go in: from here on the static set is a handful of meshes
mergeStatic(scene, collectReferences(refs, studio, hotspots));
const lighting = buildLighting(scene);
const dust = buildDust(scene);
const postfx = setupPostFX(renderer, scene, camera);
scene.add(camera);
const handheld = makeHandheld(camera);

const session = createSession({
  scene, camera, canvas: renderer.domElement, refs, studio, interactables, hotspots,
  lighting, postfx, handheld, dust,
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  postfx.resize(innerWidth, innerHeight);
});

// build every shader up front, hidden pieces included, so nothing stalls mid-shift
function warmUp() {
  const hidden = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  renderer.compile(scene, camera);
  postfx.composer.render();
  for (const o of hidden) o.visible = false;
}
warmUp();
// generated models, if any were made; fetched in the background
const models = assetsIn('models/').length
  ? import('./scene/models.js').then((m) => m.loadModels({ refs, studio, interactables })).then((done) => { warmUp(); return done; })
  : Promise.resolve([]);

const clock = new THREE.Clock();
const stats = { calls: 0, triangles: 0, fps: 0, frames: 0, time: 0 };

function tick() {
  requestAnimationFrame(tick);
  const raw = clock.getDelta();
  stats.frames++; stats.time += raw;
  if (stats.time >= 1) { stats.fps = stats.frames / stats.time; stats.frames = 0; stats.time = 0; }
  session.frame(Math.min(raw, 0.25));
  renderer.info.reset();
  postfx.composer.render();
  stats.calls = renderer.info.render.calls;
  stats.triangles = renderer.info.render.triangles;
  window.__da?.afterRender?.();
}
tick();

// debug and automation handle, also the trailer's control surface
window.__da = {
  session, models, audio, camera, refs, studio, scene, renderer, stats,
  get night() { return session.night; },
  get sim() { return session.night?.s; },
  get seed() { return session.night?.s.seed; },
  state: () => session.state,
  start: (options) => session.start(options),
  setStage: (n) => session.night?.debug.setStage(n),
  setFidelity: (f) => session.night?.debug.setFidelity(f),
  spawn: (id) => session.night?.debug.spawn(id),
  duel: () => session.night?.debug.duel(),
  win: () => session.night?.debug.win(),
  die: (cause) => session.night?.debug.die(cause),
  skip: (seconds) => session.skip(seconds),
  look: (yaw, pitch) => session.look(yaw, pitch),
};

const { params } = session;
if (params.trailer !== undefined || params.capture === '1') {
  import('./capture/capture.js').then((m) => m.run({ trailer: params.trailer !== undefined }));
}
