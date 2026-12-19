import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { mat } from '../materials.js';

// A net curtain across the bay, facing +z: a wire rail, a gathered panel, one corner unhooked.
export function build() {
  const g = new THREE.Group(), net = mat('net');
  const rail = cyl(0.008, 1.6, mat('metal'), 0, 2.1, 0, 6); rail.rotation.z = Math.PI / 2; g.add(rail);
  for (let i = 0; i < 6; i++) g.add(box(0.26, i === 5 ? 1.5 : 1.85, 0.015, net, -0.65 + i * 0.26, i === 5 ? 1.35 : 1.18, (i % 2) * 0.03));
  g.add(box(1.56, 0.05, 0.02, mat('paper'), 0, 0.28, 0.02));
  return g;
}
