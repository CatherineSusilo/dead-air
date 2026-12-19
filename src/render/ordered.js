import * as THREE from 'three';
import { PALETTE, RENDER } from '../config.js';
import { PSX } from './psxMaterial.js';
import { createPost } from './post.js';

// scene.background stays null: in r169 a Color background forces a clear on every render()
// call, which would erase the earlier passes. The clear colour is set with setClearColor.
let rt = makeTarget(RENDER.width, RENDER.height);
const post = createPost();

function makeTarget(w, h) {
  return new THREE.WebGLRenderTarget(w, h, {
    minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    type: THREE.HalfFloatType, depthBuffer: true,
  });
}

export function setInternalResolution(w, h) {
  RENDER.width = w; RENDER.height = h;
  rt.setSize(w, h);
  PSX.uRes.value.set(w, h);
}

// The draw order is physical reality: the top line is painted last, so it is in front.
export function renderFrame(r, scene, cam, world, handsScene) {
  r.autoClear = false;
  r.setRenderTarget(rt);
  r.setViewport(0, 0, RENDER.width, RENDER.height);
  r.setClearColor(PALETTE.fog, 1);
  r.clear(true, true, true);

  const o = world.state.order, you = o.indexOf('YOU');
  world.hideAllLines();

  // 0. What lies beyond windows and hatches: a lit exterior, so ink and outlines read against it.
  world.backdrop.visible = true; r.render(scene, cam); world.backdrop.visible = false;
  r.clearDepth();

  // 1. Sunk lines, bottom first, depth cleared between them: painter's algorithm.
  //    A sunk line is hidden wherever something real (or a higher sunk line) is painted over it.
  for (let i = o.length - 1; i > you; i--) {
    const g = world.groups.get(o[i]);
    if (!g) continue;
    g.visible = true; r.render(scene, cam); g.visible = false;
    r.clearDepth();
  }

  // 2. Real lines together, with normal depth.
  world.always.visible = true;
  for (let i = 0; i < you; i++) {
    const g = world.groups.get(o[i]);
    if (g) g.visible = true;
  }
  r.render(scene, cam);
  r.clearDepth();

  // 3. Stippled outlines of sunk things, then hands and clipboard.
  world.outlines.render(r, cam, world.sunkIds());
  r.clearDepth();
  if (handsScene) r.render(handsScene, cam);

  // 4. IT over your hands, once it is listed above them or reaching.
  if (world.itAboveHands()) {
    r.clearDepth();
    world.hideAllLines();
    world.groups.get('IT').visible = true;
    r.render(scene, cam);
  }

  post.render(r, rt.texture, r.domElement.width, r.domElement.height, RENDER.width, RENDER.height);
}

// One scene through the same target and post, for the model contact sheet.
export function renderSimple(r, scene, cam) {
  r.autoClear = false;
  r.setRenderTarget(rt);
  r.setViewport(0, 0, RENDER.width, RENDER.height);
  r.setClearColor(PALETTE.fog, 1);
  r.clear(true, true, true);
  r.render(scene, cam);
  post.render(r, rt.texture, r.domElement.width, r.domElement.height, RENDER.width, RENDER.height);
}
