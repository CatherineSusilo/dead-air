// Boot and loop only.
import * as THREE from 'three';
import { FEEL, RENDER } from './config.js';
import { applySort, canSort } from './core/list.js';
import { byId } from './levels/index.js';
import { buildWorld } from './world/builder.js';
import { renderFrame, renderSimple, setInternalResolution } from './render/ordered.js';
import { modelSheet } from './ui/debug.js';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
document.body.prepend(renderer.domElement);
const fit = () => renderer.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, false);
renderer.domElement.style.cssText = 'width:100vw;height:100vh';
addEventListener('resize', fit); fit();

const cam = new THREE.PerspectiveCamera(FEEL.fov, RENDER.width / RENDER.height, 0.05, 40);
cam.rotation.order = 'YXZ';
let sheet = null, world = null, level = null;
const history = [];

function load(id) {
  level = byId[id] ?? byId.f1;
  world = buildWorld(level);
  history.length = 0;
  cam.position.set(...level.start.pos);
  cam.rotation.set(0, level.start.yaw, 0);
  for (const s of (q.get('sink') ?? '').split(',').filter(Boolean)) sort('sink', s);
}

function sort(op, id) {
  if (!canSort(world.state, op, id, {}).ok) return;
  history.push(structuredClone(world.state));
  world.setState(applySort(world.state, op, id).state);
}

if (q.has('models')) setInternalResolution(960, 720);
if (q.has('models')) sheet = modelSheet(q.get('only'));
else load(q.get('flat') ?? 'f1');

// M2 stand-ins until the controller: click to look around, Q/E/Z sort the wardrobe, undo.
renderer.domElement.addEventListener('click', () => renderer.domElement.requestPointerLock?.());
addEventListener('mousemove', (e) => {
  if (document.pointerLockElement !== renderer.domElement) return;
  cam.rotation.y -= e.movementX * 0.0022;
  cam.rotation.x = Math.max(-1.3, Math.min(1.3, cam.rotation.x - e.movementY * 0.0022));
});
addEventListener('keydown', (e) => {
  if (!world) return;
  if (e.code === 'KeyQ') sort('sink', q.get('target') ?? 'WARDROBE');
  if (e.code === 'KeyE') sort('raise', q.get('target') ?? 'WARDROBE');
  if (e.code === 'KeyZ' && history.length) world.setState(history.pop());
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const t = clock.elapsedTime;
  clock.getDelta();
  if (sheet) renderSimple(renderer, sheet.scene, sheet.cam);
  else { world.update(t); renderFrame(renderer, world.scene, cam, world, null); }
});
window.__lotl = { get world() { return world; }, cam, sort, THREE };
