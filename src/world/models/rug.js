import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// A runner with fringe at both ends and one corner curled up.
export function build() {
  const rug = mat('rug'), g = new THREE.Group();
  g.add(box(0.7, 0.02, 1.8, rug, 0, 0.01, 0));
  for (let i = 0; i < 8; i++) {
    g.add(box(0.03, 0.01, 0.1, mat('paper'), -0.3 + i * 0.085, 0.006, 0.95));
    g.add(box(0.03, 0.01, 0.1, mat('paper'), -0.3 + i * 0.085, 0.006, -0.95));
  }
  const curl = box(0.2, 0.02, 0.2, rug, 0.26, 0.08, 0.78); curl.rotation.x = -0.5; g.add(curl);
  return g;
}
