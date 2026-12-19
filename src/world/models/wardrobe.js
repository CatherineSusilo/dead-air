import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// 1.0 x 2.0 x 0.6, front toward +z. Right door ajar, a foot out of true, a knob missing.
export function build() {
  const wood = mat('wood'), dark = mat('darkwood'), metal = mat('metal');
  const g = new THREE.Group();
  g.add(box(1.0, 0.1, 0.6, dark, 0, 0.1, 0));                               // plinth
  for (const [x, z, h] of [[-0.45, 0.25, 0.06], [0.45, 0.25, 0.06], [-0.45, -0.25, 0.06], [0.45, -0.25, 0.035]]) {
    g.add(box(0.07, h, 0.07, dark, x, h / 2, z));                            // feet, one worn short
  }
  g.add(box(0.03, 1.78, 0.58, wood, -0.485, 1.04, 0));                       // sides
  g.add(box(0.03, 1.78, 0.58, wood, 0.485, 1.04, 0));
  g.add(box(0.94, 1.78, 0.02, dark, 0, 1.04, -0.29));                        // back
  g.add(box(1.0, 0.04, 0.6, wood, 0, 1.94, 0));                              // top
  g.add(box(1.08, 0.08, 0.66, dark, 0, 2.0, 0.01));                          // crown
  g.add(box(0.94, 0.02, 0.5, wood, 0, 1.6, 0));                              // shelf
  const rail = cyl(0.012, 0.94, metal, 0, 1.5, 0.05); rail.rotation.z = Math.PI / 2; g.add(rail);
  for (const [x, rz] of [[-0.3, 0.2], [-0.12, -0.15], [0.05, 0.3], [0.22, 0.1]]) {
    const h = box(0.38, 0.015, 0.01, metal, x, 1.4, 0.05); h.rotation.z = rz; g.add(h);   // wire hangers
    g.add(box(0.01, 0.1, 0.01, metal, x, 1.46, 0.05));
  }
  g.add(box(0.2, 0.8, 0.1, mat('fabric'), -0.28, 1.0, 0.05));              // a coat left behind
  // left door closed
  g.add(box(0.48, 1.76, 0.025, wood, -0.25, 1.04, 0.3));
  g.add(box(0.34, 1.4, 0.01, dark, -0.25, 1.04, 0.318));
  const knob = cyl(0.02, 0.03, metal, -0.06, 1.0, 0.33, 6); knob.rotation.x = Math.PI / 2; g.add(knob);
  const crack = box(0.01, 0.5, 0.012, mat('darkwood', 0x222222), -0.3, 0.7, 0.32); crack.rotation.z = 0.35; g.add(crack);
  // right door ajar on its hinge; no knob
  const hinge = new THREE.Group();
  hinge.position.set(0.5, 1.04, 0.3); hinge.rotation.y = 0.5;
  hinge.add(box(0.48, 1.76, 0.025, wood, -0.25, 0, 0));
  hinge.add(box(0.34, 1.4, 0.01, dark, -0.25, 0, 0.018));
  g.add(hinge);
  g.rotation.z = 0.008; // very slightly out of true
  return g;
}
