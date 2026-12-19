import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// A big old coach pram, handle toward +z. Hood half up, one wheel flat and splayed.
export function build() {
  const body = mat('fabric', 0x445066), metal = mat('metal'), g = new THREE.Group();
  g.add(box(0.55, 0.3, 1.0, body, 0, 0.62, 0));
  g.add(box(0.5, 0.22, 0.9, mat('paper', 0x887766), 0, 0.72, 0));
  const hood = box(0.55, 0.04, 0.5, body, 0, 1.0, -0.3); hood.rotation.x = 0.7; g.add(hood);
  g.add(box(0.5, 0.04, 0.04, metal, 0, 1.0, 0.55));                          // handle
  for (const z of [-0.45, 0.45]) {
    g.add(box(0.03, 0.4, 0.03, metal, -0.25, 0.8, z)); g.add(box(0.03, 0.4, 0.03, metal, 0.25, 0.8, z));
  }
  for (const [x, z, flat] of [[-0.34, -0.4, 0], [0.34, -0.4, 0], [-0.34, 0.4, 0], [0.34, 0.4, 1]]) {
    const w = cyl(0.19, 0.05, mat('darkwood', 0x222222), x, flat ? 0.15 : 0.2, z, 10); w.rotation.z = Math.PI / 2; if (flat) w.rotation.x = 0.35; g.add(w);
    g.add(box(0.03, 0.3, 0.03, metal, x * 0.8, 0.35, z));
  }
  return g;
}
