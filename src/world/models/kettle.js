import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Steel kettle, handle to the right, a dent in the side and a lid that doesn't sit.
export function build() {
  const steel = mat('metal', 0xc0c0c0), black = mat('darkwood', 0x222222), g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.19, 10), steel); body.position.y = 0.115; g.add(body);
  g.add(cyl(0.12, 0.025, black, 0, 0.012, 0, 10));                                   // base
  const lid = cyl(0.07, 0.025, steel, 0.01, 0.225, 0, 8); lid.rotation.z = 0.12; g.add(lid);
  g.add(box(0.025, 0.02, 0.025, black, 0.01, 0.245, 0));
  const spout = box(0.09, 0.04, 0.05, steel, -0.14, 0.17, 0); spout.rotation.z = 0.5; g.add(spout);
  g.add(box(0.03, 0.15, 0.025, black, 0.15, 0.17, 0));                               // handle
  g.add(box(0.1, 0.03, 0.025, black, 0.12, 0.25, 0));
  g.add(box(0.1, 0.03, 0.025, black, 0.12, 0.09, 0));
  g.add(box(0.04, 0.05, 0.03, mat('metal', 0x666666), -0.09, 0.1, 0.07));          // dent
  return g;
}
