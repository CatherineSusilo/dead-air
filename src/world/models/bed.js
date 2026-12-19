import * as THREE from 'three';
import { box } from '../prims.js';
import { mat } from '../materials.js';

// Single bed, head to -z (a wall behind it). Blanket half off, pillow squashed.
export function build() {
  const w = mat('darkwood'), g = new THREE.Group();
  g.add(box(0.9, 0.12, 1.9, w, 0, 0.3, 0));
  g.add(box(0.86, 0.18, 1.8, mat('paper', 0xb0a890), 0, 0.45, 0.02));
  g.add(box(0.9, 0.7, 0.06, w, 0, 0.62, -0.95));                         // headboard
  g.add(box(0.9, 0.4, 0.06, w, 0, 0.5, 0.95));                           // footboard
  for (const [x, z] of [[-0.42, -0.92], [0.42, -0.92], [-0.42, 0.92], [0.42, 0.92]]) g.add(box(0.06, 0.26, 0.06, w, x, 0.13, z));
  const pil = box(0.5, 0.1, 0.3, mat('paper', 0xa8a088), 0, 0.6, -0.7); pil.rotation.x = -0.08; g.add(pil);
  const bl = box(0.88, 0.05, 1.0, mat('fabric'), 0.04, 0.56, 0.3); bl.rotation.z = 0.05; g.add(bl);
  g.add(box(0.5, 0.05, 0.5, mat('fabric'), 0.5, 0.15, 0.55));            // blanket on the floor
  return g;
}
