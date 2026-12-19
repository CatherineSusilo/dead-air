import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// The lid is off true and one corner is torn.
export function build() {
  const card = mat('cardboard'), g = new THREE.Group();
  g.add(box(0.32, 0.11, 0.2, card, 0, 0.055, 0));
  const lid = box(0.33, 0.04, 0.21, card, 0.02, 0.13, 0); lid.rotation.set(0, 0.12, 0.06); g.add(lid);
  g.add(box(0.1, 0.06, 0.002, mat('label'), -0.05, 0.06, 0.101));
  g.add(box(0.05, 0.05, 0.05, mat('darkwood', 0x333333), 0.14, 0.03, 0.085)); // torn corner
  return g;
}
