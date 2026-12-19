import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Two-seater, front toward +z, 1.8 long. One cushion sags, one arm is worn bare.
export function build() {
  const f = mat('fabric', 0xb08060), w = mat('darkwood'), g = new THREE.Group();
  g.add(box(1.8, 0.28, 0.85, f, 0, 0.3, 0));
  g.add(box(0.82, 0.14, 0.62, mat('fabric', 0xa87858), -0.42, 0.51, 0.1));
  g.add(box(0.82, 0.1, 0.62, mat('fabric', 0xa07050), 0.42, 0.49, 0.1));      // sagging
  g.add(box(1.8, 0.55, 0.2, f, 0, 0.7, -0.33));
  g.add(box(0.18, 0.4, 0.85, f, -0.9, 0.5, 0));
  g.add(box(0.18, 0.4, 0.85, mat('wicker'), 0.9, 0.5, 0));                  // the worn arm
  for (const [x, z] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) g.add(box(0.07, 0.14, 0.07, w, x, 0.07, z));
  const throwb = box(0.5, 0.04, 0.4, mat('rug'), 0.4, 0.6, 0.1); throwb.rotation.y = 0.4; g.add(throwb);
  return g;
}
