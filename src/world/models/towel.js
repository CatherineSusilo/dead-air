import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Tea towel over a rail, facing +z; one corner folded.
export function build() {
  const g = new THREE.Group(), cloth = mat('stripe');
  const rail = cyl(0.012, 0.5, mat('brass'), 0, 1.5, 0, 6); rail.rotation.z = Math.PI / 2; g.add(rail);
  g.add(box(0.38, 0.55, 0.012, cloth, 0, 1.2, 0.012));
  g.add(box(0.38, 0.1, 0.012, cloth, 0, 1.46, -0.01));
  const fold = box(0.1, 0.1, 0.014, cloth, 0.14, 0.95, 0.02); fold.rotation.z = 0.5; g.add(fold);
  return g;
}
