import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Pedal bin, lid ajar, a bag corner hanging out.
export function build() {
  const m = mat('metal', 0x889088), g = new THREE.Group();
  g.add(cyl(0.16, 0.5, m, 0, 0.27, 0, 10));
  const lid = cyl(0.165, 0.025, m, 0, 0.53, 0, 10); lid.rotation.z = 0.2; lid.position.x = 0.02; g.add(lid);
  g.add(box(0.1, 0.03, 0.06, mat('metal', 0x444444), 0, 0.03, 0.18));
  g.add(box(0.1, 0.12, 0.02, mat('paper', 0x555555), -0.1, 0.5, 0.12));
  return g;
}
