import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Standing coat rack with a hat and a scarf; one hook snapped.
export function build() {
  const w = mat('darkwood'), g = new THREE.Group();
  g.add(cyl(0.025, 1.8, w, 0, 0.9, 0, 6));
  g.add(cyl(0.22, 0.05, w, 0, 0.025, 0, 8));
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, hook = box(0.2, 0.03, 0.03, w, Math.cos(a) * 0.1, 1.7, Math.sin(a) * 0.1); hook.rotation.y = -a;
    if (k === 2) hook.scale.x = 0.4;
    g.add(hook);
  }
  g.add(cyl(0.13, 0.04, mat('fabric', 0x555555), 0.2, 1.72, 0, 8));
  g.add(box(0.06, 0.4, 0.04, mat('rug'), 0, 1.48, 0.12));
  return g;
}
