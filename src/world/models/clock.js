import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Mantel clock, face toward +z. The case is cracked at one corner and the feet are uneven.
export function build() {
  const wood = mat('darkwood'), g = new THREE.Group();
  g.add(box(0.26, 0.2, 0.1, wood, 0, 0.14, 0));
  const arch = cyl(0.13, 0.1, wood, 0, 0.24, 0, 10); arch.rotation.x = Math.PI / 2; g.add(arch);
  const face = cyl(0.1, 0.012, mat('clockface'), 0, 0.24, 0.052, 12); face.rotation.x = Math.PI / 2; g.add(face);
  g.add(box(0.3, 0.03, 0.12, wood, 0, 0.025, 0));
  for (const x of [-0.12, 0.12]) g.add(box(0.03, x < 0 ? 0.03 : 0.022, 0.03, mat('brass'), x, 0.012, 0.03));
  const crack = box(0.07, 0.01, 0.102, mat('darkwood', 0x222222), 0.1, 0.2, 0); crack.rotation.z = 0.7; g.add(crack);
  return g;
}
