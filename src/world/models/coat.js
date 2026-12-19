import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// A coat on a peg rail, front toward +z. One sleeve hangs longer, the belt trails.
export function build() {
  const cloth = mat('fabric'), wood = mat('darkwood'), g = new THREE.Group();
  g.add(box(0.6, 0.06, 0.05, wood, 0, 1.7, -0.07));
  g.add(box(0.36, 0.22, 0.12, cloth, 0, 1.52, 0));                      // shoulders
  g.add(box(0.46, 0.7, 0.14, cloth, 0, 1.06, 0));                       // body
  g.add(box(0.5, 0.16, 0.15, cloth, 0, 0.62, 0));                       // hem
  for (const [x, len, rz] of [[-0.27, 0.62, 0.1], [0.27, 0.74, -0.04]]) {
    const s = box(0.1, len, 0.1, cloth, x, 1.4 - len / 2 + 0.1, 0); s.rotation.z = rz; g.add(s);
  }
  g.add(box(0.14, 0.12, 0.02, mat('fabric', 0x888888), -0.12, 0.9, 0.08)); // pocket
  const belt = box(0.04, 0.5, 0.02, cloth, 0.1, 0.45, 0.09); belt.rotation.z = 0.2; g.add(belt);
  return g;
}
