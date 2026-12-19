import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// 0.7 x 1.55 x 0.65, door toward +z. Freezer door sits proud, main door hangs a little open, rust at the base.
export function build() {
  const e = mat('enamel'), dark = mat('darkwood', 0x555555), metal = mat('metal'), g = new THREE.Group();
  g.add(box(0.7, 1.5, 0.6, e, 0, 0.8, -0.02));                                   // carcass
  g.add(box(0.7, 0.05, 0.62, dark, 0, 0.025, 0));                                // plinth
  const hinge = new THREE.Group(); hinge.position.set(-0.35, 0.55, 0.3); hinge.rotation.y = -0.06; // main door, ajar
  hinge.add(box(0.7, 1.0, 0.05, e, 0.35, 0, 0)); hinge.add(box(0.03, 0.4, 0.04, metal, 0.62, 0.05, 0.04)); g.add(hinge);
  g.add(box(0.7, 0.38, 0.05, e, 0, 1.31, 0.33));                                 // freezer door
  g.add(box(0.03, 0.14, 0.04, metal, 0.28, 1.32, 0.37));
  g.add(box(0.72, 0.02, 0.62, mat('rug', 0x555555), 0, 1.56, -0.02));            // grimy top
  g.add(box(0.5, 0.05, 0.02, dark, 0, 0.12, 0.31));                              // grille
  for (const x of [-0.3, 0.3]) g.add(box(0.05, 0.04, 0.05, dark, x, 0.02, 0.25));
  g.add(box(0.12, 0.1, 0.002, mat('label'), -0.2, 1.1, 0.327));                  // a faded sticker
  return g;
}
