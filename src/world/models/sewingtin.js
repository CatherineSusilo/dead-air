import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// A round biscuit tin used for sewing: lid off true, a spool and a thread end escaped.
export function build() {
  const tin = mat('rug', 0xaa8844), g = new THREE.Group();
  g.add(cyl(0.13, 0.09, tin, 0, 0.045, 0, 12));
  g.add(cyl(0.135, 0.015, mat('brass'), 0, 0.095, 0, 12));
  const lid = cyl(0.14, 0.03, tin, 0.025, 0.125, 0, 12); lid.rotation.z = 0.12; g.add(lid);
  g.add(cyl(0.025, 0.04, mat('paper'), 0.2, 0.02, 0.06, 6));                      // spool
  g.add(box(0.12, 0.004, 0.006, mat('rug'), 0.12, 0.003, -0.05));                  // loose thread
  return g;
}
