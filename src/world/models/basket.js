import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Wicker laundry basket, lid not shut, a sleeve hanging out.
export function build() {
  const w = mat('wicker'), g = new THREE.Group();
  g.add(box(0.45, 0.55, 0.35, w, 0, 0.3, 0));
  g.add(box(0.5, 0.04, 0.4, mat('darkwood'), 0, 0.02, 0));
  const lid = box(0.47, 0.04, 0.37, w, 0.03, 0.6, 0.05); lid.rotation.z = 0.12; g.add(lid);
  g.add(box(0.08, 0.3, 0.06, mat('fabric'), 0.2, 0.5, 0.17));                       // sleeve
  g.add(box(0.03, 0.04, 0.03, mat('darkwood'), -0.2, 0.6, 0.18));
  return g;
}
