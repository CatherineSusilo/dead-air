import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// The returns crate: slatted sides, lid ajar on its back edge, rope handles, a label.
export function build() {
  const wood = mat('wood'), dark = mat('darkwood'), g = new THREE.Group();
  for (const y of [0.09, 0.26, 0.43]) {
    g.add(box(0.8, 0.14, 0.03, wood, 0, y, 0.29));
    g.add(box(0.8, 0.14, 0.03, wood, 0, y, -0.29));
    g.add(box(0.03, 0.14, 0.56, wood, 0.385, y, 0));
    g.add(box(0.03, 0.14, 0.56, wood, -0.385, y, 0));
  }
  for (const [x, z] of [[-0.39, 0.29], [0.39, 0.29], [-0.39, -0.29], [0.39, -0.29]]) g.add(box(0.05, 0.5, 0.05, dark, x, 0.25, z));
  g.add(box(0.76, 0.02, 0.56, dark, 0, 0.01, 0));
  const lid = new THREE.Group(); lid.position.set(0, 0.52, -0.3); lid.rotation.x = -0.18;
  lid.add(box(0.84, 0.03, 0.62, wood, 0, 0, 0.31)); g.add(lid);
  const rope = cyl(0.012, 0.14, mat('paper'), 0.41, 0.35, 0, 5); rope.rotation.x = Math.PI / 2; g.add(rope);
  g.add(box(0.2, 0.1, 0.004, mat('label'), 0, 0.25, 0.31));
  return g;
}
