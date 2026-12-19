import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { modelIds, getModel } from '../world/models/index.js';
import { bakeModel } from '../world/builder.js';

// ?models=1 : every model, normal (top row) and as ITS (bottom row), in the game's renderer.
// ?models=1&only=wardrobe zooms on one; &page=N pages through them (9 a page).
export function modelSheet(only, page = 0) {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xa0a088, 1.6));
  const key = new THREE.PointLight(PALETTE.fluor, 60, 40, 1.2); key.position.set(-2, 4, 8); scene.add(key);
  // a pale backdrop so ink reads against it
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshBasicMaterial({ color: 0x4a4c42 }));
  back.position.set(0, -1.6, -1.2); scene.add(back);
  const PER = 9, ids = only ? [only] : modelIds.slice(page * PER, page * PER + PER);
  const gap = 1.5;
  ids.forEach((id, i) => {
    const x = (i - (ids.length - 1) / 2) * gap;
    const { real, its } = bakeModel(getModel(id));
    real.position.set(x, 0, 0); its.position.set(x, -3.3, 0);
    scene.add(real, its);
    if (id === 'rug' || id === 'calendar') { real.rotation.x = its.rotation.x = 0; }
  });
  const cam = new THREE.PerspectiveCamera(only ? 40 : 55, 4 / 3, 0.1, 40);
  const span = ids.length * gap;
  cam.position.set(0, only ? 0.9 : -1.2, only ? 4 : span * 0.75 + 1);
  cam.lookAt(0, only ? 0.9 : -1.3, 0);
  return { scene, cam, update() {} };
}

// ?debug=1 : the list, buffer, fps, draw calls, zone and IT state.
export function createDebugHud(renderer) {
  const el = document.getElementById('debug'); let frames = 0, acc = 0, fps = 0;
  renderer.info.autoReset = false;
  return {
    update(dt, flat) {
      acc += dt; frames++;
      if (acc > 0.5) { fps = Math.round(frames / acc); frames = acc = 0; }
      const calls = renderer.info.render.calls, tris = renderer.info.render.triangles;
      renderer.info.reset();
      if (!flat) return;
      el.textContent = `${flat.level.id}  fps ${fps}  draw ${calls}  tris ${tris}\nzone ${flat.zone()}  buffer ${flat.buffer}  sorts ${flat.sorts}  held ${flat.held ?? '-'}\n${flat.st.order.join('\n')}`;
    },
  };
}
