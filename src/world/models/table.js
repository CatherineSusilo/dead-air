import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Formica-top table; a leg is short and wedged with folded paper.
export function build() {
  const top = mat('lino', 0xb0b0a0), leg = mat('metal'), g = new THREE.Group();
  g.add(box(0.8, 0.04, 0.8, top, 0, 0.74, 0));
  g.add(box(0.82, 0.02, 0.82, leg, 0, 0.71, 0));
  for (const [x, z, h] of [[-0.36, -0.36, 0.7], [0.36, -0.36, 0.7], [-0.36, 0.36, 0.7], [0.36, 0.36, 0.66]]) g.add(box(0.04, h, 0.04, leg, x, h / 2, z));
  g.add(box(0.06, 0.04, 0.06, mat('paper'), 0.36, 0.02, 0.36));
  g.add(box(0.1, 0.012, 0.1, mat('wallpaper', 0x555544), -0.2, 0.765, 0.1));   // a ring stain
  return g;
}
