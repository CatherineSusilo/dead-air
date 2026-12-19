import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Wooden-cased portable TV on a low stand, screen toward +z, rabbit-ear aerial bent over.
export function build() {
  const wood = mat('darkwood'), g = new THREE.Group();
  g.add(box(0.6, 0.06, 0.4, wood, 0, 0.35, 0));
  for (const x of [-0.25, 0.25]) g.add(box(0.05, 0.33, 0.05, mat('metal'), x, 0.165, 0));
  g.add(box(0.6, 0.45, 0.44, wood, 0, 0.61, 0));
  g.add(box(0.42, 0.33, 0.02, mat('glass', 0x607060), -0.03, 0.62, 0.225));        // screen
  for (let k = 0; k < 3; k++) g.add(box(0.05, 0.05, 0.03, mat('metal'), 0.24, 0.72 - k * 0.09, 0.225));
  const a = box(0.01, 0.4, 0.01, mat('metal'), -0.1, 0.98, 0); a.rotation.z = 0.7; g.add(a);
  const b = box(0.01, 0.35, 0.01, mat('metal'), 0.1, 0.96, 0); b.rotation.z = -0.3; g.add(b);
  g.rotation.y = 0.04;
  return g;
}
