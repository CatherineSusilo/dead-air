import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// Hard-sided suitcase lying flat, handle toward +z. Scuffed corners, one clasp sprung, a strap trailing.
export function build() {
  const shell = mat('cardboard', 0x886a4a), brass = mat('brass'), g = new THREE.Group();
  g.add(box(0.7, 0.2, 0.46, shell, 0, 0.1, 0));
  g.add(box(0.7, 0.012, 0.462, mat('darkwood'), 0, 0.1, 0));                        // seam
  for (const x of [-0.2, 0.2]) g.add(box(0.05, 0.05, 0.02, brass, x, 0.13, 0.235));
  const sprung = g.children[g.children.length - 1]; sprung.rotation.x = 0.5;
  g.add(box(0.14, 0.03, 0.03, mat('darkwood'), 0, 0.215, 0.1));                     // handle
  for (const [x, z] of [[-0.35, -0.23], [0.35, -0.23], [-0.35, 0.23], [0.35, 0.23]]) g.add(box(0.05, 0.05, 0.05, brass, x, 0.025, z));
  g.add(box(0.04, 0.005, 0.3, mat('fabric', 0xaa8855), 0.42, 0.003, 0.12));
  g.rotation.y = 0.15;
  return g;
}
