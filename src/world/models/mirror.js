import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Wall mirror, face toward +z. Gilt frame chipped, glass cracked across one corner.
export function build() {
  const g = new THREE.Group();
  g.add(box(0.5, 0.7, 0.04, mat('brass'), 0, 0, 0));
  g.add(box(0.4, 0.6, 0.02, mat('glass'), 0, 0, 0.022));
  g.add(box(0.06, 0.06, 0.045, mat('darkwood', 0x333333), 0.2, 0.3, 0.002));
  const c = box(0.3, 0.01, 0.004, mat('paper'), 0.08, 0.15, 0.034); c.rotation.z = 0.6; g.add(c);
  return g;
}
