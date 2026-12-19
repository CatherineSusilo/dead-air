import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Facing +z. A torn-off page curls at the bottom.
export function build() {
  const g = new THREE.Group();
  g.add(box(0.35, 0.5, 0.015, mat('calendar'), 0, 0, 0));
  g.add(box(0.37, 0.04, 0.02, mat('darkwood'), 0, 0.27, 0));
  const curl = box(0.35, 0.12, 0.01, mat('paper'), 0, -0.28, 0.02); curl.rotation.x = -0.6; g.add(curl);
  const nail = cyl(0.01, 0.03, mat('metal'), 0, 0.3, 0.02, 6); nail.rotation.x = Math.PI / 2; g.add(nail);
  return g;
}
