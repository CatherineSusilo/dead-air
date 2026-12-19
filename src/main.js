// Boot and loop only.
import * as THREE from 'three';
import { FEEL, RENDER, bus } from './config.js';
import { canSort, isHunting } from './core/list.js';
import { byId, levels } from './levels/index.js';
import { buildWorld } from './world/builder.js';
import { renderFrame, renderSimple, setInternalResolution } from './render/ordered.js';
import { bindInput, input } from './player/input.js';
import { createController } from './player/controller.js';
import { createFlat } from './play/flat.js';
import { lookCandidate, createTargeter } from './play/targeting.js';
import { createHints } from './play/hints.js';
import { createIt } from './it/it.js';
import { smear, sideOf } from './ui/smear.js';
import { createClipboard } from './ui/clipboard.js';
import { showMenu, hideMenu } from './ui/menu.js';
import { modelSheet, createDebugHud } from './ui/debug.js';
import { audio } from './audio/engine.js';
import { createMix } from './audio/mix.js';
import * as sfx from './audio/sfx.js';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
const canvas = renderer.domElement;
document.body.prepend(canvas);
const fit = () => renderer.setSize(innerWidth * devicePixelRatio, innerHeight * devicePixelRatio, false);
canvas.style.cssText = 'width:100vw;height:100vh';
addEventListener('resize', fit); fit();
bindInput(canvas);

const cam = new THREE.PerspectiveCamera(FEEL.fov, RENDER.width / RENDER.height, 0.05, 40);
const hands = new THREE.Scene();
const fade = document.getElementById('fade');
const hud = q.has('debug') ? createDebugHud(renderer) : null;
let G = null, mode = 'title', sheet = null, tClock = 0;
const targeter = createTargeter(), hints = createHints();
let sel = 0; // clipboard wheel selection
let huntHint = null, caught = false;
const ink = document.getElementById('ink');

function startFlat(id) {
  if (G) { G.clip.dispose(); G.mix.dispose(); G.it.dispose(); audio.reset(); } else audio.start();
  huntHint = null; caught = false; ink.style.opacity = 0;
  const level = byId[id] ?? byId.f1;
  for (const o of [...hands.children]) hands.remove(o);
  const world = buildWorld(level);
  const player = createController(cam);
  const flat = createFlat({ level, world, player, cam });
  const clip = createClipboard(level); hands.add(clip.rig);
  const mix = createMix({ level, world, flat, cam });
  const it = createIt({ level, world, flat, player });
  G = { level, world, player, flat, clip, mix, it, cam };
  for (const s of (q.get('sink') ?? '').split(',').filter(Boolean)) flat.request('sink', s);
  hideMenu(); canvas.requestPointerLock?.();
  mode = 'play';
  // black, a pencil sound, fade in at the door
  fade.style.transition = 'none'; fade.style.opacity = 1; void fade.offsetWidth;
  fade.style.transition = 'opacity 2.2s ease-out'; fade.style.opacity = 0;
  sfx.pencil(null, 4);
}

function titleCard() {
  mode = 'title';
  showMenu('LAST ON THE LIST', ['headphones recommended', 'about 15 minutes'], [['START', () => startFlat(q.get('flat') ?? 'f1')]]);
}
function pauseCard() {
  mode = 'pause'; audio.pause();
  showMenu('listed', ['Esc'], [['RESUME', () => { audio.resume(); hideMenu(); canvas.requestPointerLock?.(); mode = 'play'; }], ['RESTART THIS FLAT', () => { G.flat.restart(); audio.resume(); hideMenu(); canvas.requestPointerLock?.(); mode = 'play'; }]]);
}
document.addEventListener('pointerlockchange', () => { if (mode === 'play' && document.pointerLockElement !== canvas) pauseCard(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseCard(); });
const nextFlat = (id) => levels.slice(levels.findIndex((l) => l.id === id) + 1).find((l) => l.geometry.length);
bus.on('win', () => setTimeout(() => {
  if (mode !== 'play') return;
  document.exitPointerLock?.(); mode = 'won';
  const next = nextFlat(G.level.id), id = G.level.id;
  showMenu(`${G.level.title}: cleared`, [`${G.flat.sorts} sort${G.flat.sorts === 1 ? '' : 's'}, ${Math.round(G.flat.time)} s`, next ? '' : 'the next flats arrive with M5'],
    [...(next ? [[`NEXT: ${next.title}`, () => startFlat(next.id)]] : []), ['AGAIN', () => startFlat(id)]]);
}, 1600));
bus.on('it:surface', () => { huntHint = { id: 'IT', glyph: 'sink' }; });   // pulse its line and the Q glyph
bus.on('hunt:end', () => { huntHint = null; });
bus.on('caught-restore', () => { huntHint = null; });
bus.on('sort:climb', ({ passed }) => { // an ink smear on the screen edge IT is on
  if (G && passed) smear(sideOf(cam, new THREE.Vector3(...G.level.itAnchor)), 500);
});
// caught: ink overpaints the screen for 0.6 s, then the snapshot from before the sort that started the hunt comes back
bus.on('caught', () => {
  caught = true; ink.style.transition = 'opacity .5s ease-in'; ink.style.opacity = 1;
  setTimeout(() => { G.flat.caughtRestore(); ink.style.transition = 'opacity .3s ease-out'; ink.style.opacity = 0; caught = false; }, 650);
});

if (q.has('models')) { setInternalResolution(960, 720); sheet = modelSheet(q.get('only'), +(q.get('page') ?? 0)); fade.style.opacity = 0; }
else if (q.has('flat')) { /* ?flat= still needs one click for audio; the card does that */ titleCard(); }
else titleCard();

// is IT roughly in front of the camera (inside the view cone)?
function isVisible(world, camera, p) {
  const f = camera.getWorldDirection(new THREE.Vector3()), to = new THREE.Vector3(p.x - camera.position.x, 1 - camera.position.y, p.z - camera.position.z).normalize();
  return f.dot(to) > 0.55;
}
const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  if (sheet) { renderSimple(renderer, sheet.scene, sheet.cam); return; }
  if (!G) { hands.updateMatrixWorld(); renderer.setRenderTarget(null); renderer.setClearColor(0, 1); renderer.clear(); return; }
  const { level, world, player, flat, clip, mix } = G;
  if (mode === 'play') {
    tClock += dt;
    const raised = input.held('Tab') || input.buttons.has(2);
    if (raised) sel = Math.max(0, Math.min(level.lines.length - 1, sel + input.wheel));
    const lines = level.lines.filter((l) => l.id !== 'YOU');
    const selId = lines[Math.max(0, Math.min(lines.length - 1, sel))].id;
    const look = targeter.update(dt, lookCandidate(cam, world, level, { lit: flat.lit() }));
    const target = raised ? selId : look;
    flat.target = look; flat.raised = raised;
    const can = (op, id) => id !== 'YOU' && canSort(flat.st, op, id, { overlaps: flat.overlaps }).ok;
    if (input.hit('KeyQ') && target) flat.request('sink', target);
    if (input.hit('KeyE') && target) flat.request('raise', target);
    if (input.hit('KeyZ')) flat.undo();
    if (input.hit('KeyR')) { fade.style.transition = 'none'; fade.style.opacity = 1; void fade.offsetWidth; fade.style.transition = 'opacity 0.5s'; fade.style.opacity = 0; flat.restart(); }

    const boxes = world.colliders();
    if (player.update(dt, boxes) === 'step') bus.emit('step');
    flat.update(dt);
    G.it.update(dt, boxes);
    if (G.it.state === 'HUNTING' && !isVisible(world, cam, G.it.pos)) smear(sideOf(cam, G.it.pos), 250); // out of sight: the edge tells you where
    if (input.hit('KeyQ') || input.hit('KeyE') || input.hit('KeyZ')) hints.reset();
    world.update(tClock);
    cam.updateMatrixWorld();
    clip.rig.position.copy(cam.position); clip.rig.quaternion.copy(cam.quaternion);
    clip.update(dt, { st: flat.st, target, hint: huntHint ?? hints.update(dt, level, flat.sorts), raised, delivered: flat.delivered, canSort: can });
    mix.update(dt);
  }
  hands.updateMatrixWorld();
  renderFrame(renderer, world.scene, cam, world, hands);
  hud?.update(dt, flat);
  input.endFrame();
});
if (q.has('debug')) import('./audio/measure.js').then((m) => { window.__lotl.measure = m.measure; });
window.__lotl = { get G() { return G; }, cam, THREE, start: startFlat, input };
