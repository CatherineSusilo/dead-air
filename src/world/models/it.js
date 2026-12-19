import * as THREE from 'three';
import { box, cyl } from '../prims.js';
import { itScrawl, rim } from '../materials.js';

// 2.1 m, flat unlit ink with a faint violet rim, no face. It stands like a person reading
// a list held too close: head bowed, forearms up, a page in front of the face.
export function build() {
  const m = itScrawl(), body = new THREE.Group();
  for (const x of [-0.12, 0.12]) body.add(cyl(0.065, 0.95, m, x, 0.475, 0, 7));          // legs
  body.add(box(0.36, 0.2, 0.2, m, 0, 1.0, 0));                                            // pelvis
  const torso = new THREE.Group(); torso.position.set(0, 1.1, 0); torso.rotation.x = 0.28; // leaning in
  torso.add(box(0.4, 0.62, 0.22, m, 0, 0.31, 0));
  torso.add(box(0.5, 0.12, 0.24, m, 0, 0.64, 0));                                          // shoulders
  torso.add(cyl(0.05, 0.22, m, 0, 0.78, 0.04, 6));                                         // long neck
  const head = cyl(0.11, 0.26, m, 0, 0.98, 0.1, 8); head.rotation.x = 0.5; torso.add(head);
  for (const x of [-0.29, 0.29]) {
    const up = box(0.09, 0.4, 0.09, m, x, 0.42, 0.1); up.rotation.x = -0.9; torso.add(up);
    const fore = box(0.08, 0.38, 0.08, m, x * 0.8, 0.78, 0.36); fore.rotation.x = -2.0; torso.add(fore);
  }
  torso.add(box(0.34, 0.44, 0.012, m, 0, 0.92, 0.42));                                     // the list, held close
  body.add(torso);
  const g = new THREE.Group(); g.add(body);
  body.updateMatrixWorld(true);
  const shell = new THREE.Group();
  body.traverse((o) => {
    if (!o.isMesh) return;
    const s = new THREE.Mesh(o.geometry, rim());
    s.matrixAutoUpdate = false;
    s.matrix.copy(o.matrixWorld).multiply(new THREE.Matrix4().makeScale(1.07, 1.02, 1.07));
    shell.add(s);
  });
  g.add(shell);
  return g;
}
