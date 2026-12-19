import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Curtains on a rail, pleated, facing +x (hung on the right wall). Hem fallen off its hooks at one end.
export function build() {
  const g = new THREE.Group(), cloth = mat('fabric', 0xa07050);
  const rail = cyl(0.015, 1.4, mat('brass'), 0, 2.1, 0, 6); rail.rotation.x = Math.PI / 2; g.add(rail);
  for (let i = 0; i < 9; i++) {
    const z = -0.62 + i * 0.155, off = (i % 2) * 0.05, h = i === 8 ? 1.2 : 1.6;
    g.add(box(0.04, h, 0.16, cloth, off, 2.05 - h / 2, z));
  }
  return g;
}
