import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Rubbish chute hatch on the stairwell wall, facing +z. Flap hangs off one hinge, a stain runs from it.
export function build() {
  const g = new THREE.Group(), m = mat('metal', 0x7a7e78);
  g.add(box(0.5, 0.6, 0.06, mat('darkwood', 0x333333), 0, 0.3, 0));
  const flap = box(0.42, 0.5, 0.03, m, 0.02, 0.3, 0.05); flap.rotation.set(0.05, 0, 0.08); g.add(flap);
  g.add(box(0.1, 0.03, 0.03, mat('brass'), 0.1, 0.45, 0.08));
  g.add(box(0.06, 0.4, 0.004, mat('rug', 0x442211), -0.15, 0.0, 0.04));
  return g;
}
