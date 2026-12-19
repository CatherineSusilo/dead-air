import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Washstand with a basin and a dripping tap; one door hangs loose.
export function build() {
  const w = mat('wood'), g = new THREE.Group();
  g.add(box(0.7, 0.8, 0.4, w, 0, 0.42, 0));
  g.add(box(0.74, 0.04, 0.44, mat('enamel'), 0, 0.84, 0));
  const basin = cyl(0.16, 0.08, mat('enamel'), 0, 0.9, 0, 10); g.add(basin);
  g.add(box(0.03, 0.18, 0.03, mat('brass'), 0, 1.0, -0.14));
  g.add(box(0.03, 0.03, 0.1, mat('brass'), 0, 1.1, -0.1));
  const door = box(0.3, 0.6, 0.02, mat('darkwood'), 0.17, 0.42, 0.22); door.rotation.y = 0.35; g.add(door);
  return g;
}
