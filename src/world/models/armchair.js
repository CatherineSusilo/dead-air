import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Wing-less armchair, front toward +z. Sagging seat, one arm higher than the other.
export function build() {
  const f = mat('fabric', 0xaa9966), w = mat('darkwood'), g = new THREE.Group();
  g.add(box(0.8, 0.22, 0.75, f, 0, 0.32, 0));
  g.add(box(0.7, 0.1, 0.55, mat('fabric', 0x998855), 0, 0.46, 0.08));
  g.add(box(0.8, 0.6, 0.18, f, 0, 0.65, -0.3));
  g.add(box(0.16, 0.32, 0.7, f, -0.4, 0.5, 0));
  g.add(box(0.16, 0.38, 0.7, f, 0.4, 0.53, 0));
  for (const [x, z] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) g.add(box(0.06, 0.2, 0.06, w, x, 0.1, z));
  return g;
}
