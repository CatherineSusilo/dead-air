import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Kitchen chair: slatted back, one leg snapped short.
export function build() {
  const w = mat('wood'), g = new THREE.Group();
  g.add(box(0.42, 0.04, 0.4, w, 0, 0.45, 0));
  for (const [x, z, h] of [[-0.19, -0.17, 0.44], [0.19, -0.17, 0.44], [-0.19, 0.17, 0.44], [0.19, 0.17, 0.3]]) g.add(box(0.035, h, 0.035, w, x, h / 2, z));
  for (const x of [-0.19, 0.19]) g.add(box(0.035, 0.45, 0.035, w, x, 0.7, -0.17));
  for (const y of [0.68, 0.8, 0.92]) g.add(box(0.36, 0.06, 0.02, w, 0, y, -0.17));
  g.rotation.z = 0.03;
  return g;
}
