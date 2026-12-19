import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { modelIds, getModel } from '../world/models/index.js';
import { bakeModel } from '../world/builder.js';

// ?models=1 : every model, normal (top row) and as ITS (bottom row), in the game's renderer.
// ?models=1&only=wardrobe zooms on one.
export function modelSheet(only) {
  const scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xa0a088, 1.6));
  const key = new THREE.PointLight(PALETTE.fluor, 60, 40, 1.2); key.position.set(-2, 4, 8); scene.add(key);
  // a pale backdrop so ink reads against it
  const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), new THREE.MeshBasicMaterial({ color: 0x4a4c42 }));
  back.position.set(0, -1.6, -1.2); scene.add(back);
  const ids = only ? [only] : modelIds;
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
