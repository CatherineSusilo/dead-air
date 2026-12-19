import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Round hatbox with a strap, lid sitting crooked, a dent in the side.
export function build() {
  const card = mat('cardboard', 0xaa8f78), g = new THREE.Group();
  g.add(cyl(0.19, 0.2, card, 0, 0.1, 0, 12));
  const lid = cyl(0.2, 0.06, mat('rug', 0xaa8855), 0.012, 0.23, 0, 12); lid.rotation.z = 0.07; g.add(lid);
  g.add(box(0.04, 0.26, 0.4, mat('rug'), 0, 0.12, 0));                      // strap over the top
  g.add(box(0.1, 0.1, 0.03, mat('darkwood', 0x333333), 0.17, 0.1, 0.1));    // dent
  g.add(box(0.07, 0.04, 0.02, mat('brass'), 0, 0.27, 0.2));                 // buckle
  return g;
}
