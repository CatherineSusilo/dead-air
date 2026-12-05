// The pieces the redesign adds to the room: the booth behind the glass and the
// thing that sits in it, the duel rack, talkback speaker, pipe run, lamps and
// the corridor light under the door. All procedural; GLB models may replace
// them (see scene/models.js).

import * as THREE from 'three';
import { texMetal, texGrill, texWood } from './textures.js';

const lambert = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts });
const basic = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });
const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return m;
};
const cyl = (r, h, mat, x = 0, y = 0, z = 0, seg = 10) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  return m;
};
const group = (name, ...children) => {
  const g = new THREE.Group();
  g.name = name;
  g.userData.keep = true;
  g.add(...children);
  return g;
};

export function cassetteMesh(label) {
  const g = new THREE.Group();
  g.add(box(0.1, 0.018, 0.064, lambert(0x23241f)));
  const strip = box(0.074, 0.004, 0.022, basic(label), 0, 0.011, -0.012);
  g.add(strip);
  for (const x of [-0.022, 0.022]) g.add(cyl(0.008, 0.004, basic(0x9a917c), x, 0.011, 0.012, 8));
  g.userData.label = strip;
  return g;
}

export function buildStudio(scene, refs) {
  const metal = lambert(0xffffff, { map: texMetal('#3a3d40') });
  const metalD = lambert(0xffffff, { map: texMetal('#24272a') });
  const grill = lambert(0xffffff, { map: texGrill() });
  const wood = lambert(0xffffff, { map: texWood() });
  const W = refs.window;
  const back = -3;

  // ---------- the booth ----------
  const dark = basic(0x07090b);
  // the back wall of the booth warms up when someone is in it, so they read as a shape
  const boothWall = basic(0x07090b);
  const booth = group('booth',
    box(1.3, 1.5, 0.05, boothWall, W.x, 1.45, back - 0.95),
    box(0.05, 1.5, 0.95, dark, W.x - 0.65, 1.45, back - 0.48),
    box(0.05, 1.5, 0.95, dark, W.x + 0.65, 1.45, back - 0.48),
    box(1.3, 0.05, 0.95, dark, W.x, 2.2, back - 0.48),
    box(1.2, 0.06, 0.4, basic(0x15110d), W.x, 1.17, back - 0.38),
  );
  scene.add(booth);

  // a thin figure in a worn suit with a loudspeaker where a head should be
  const suit = lambert(0x2b2a31);
  const shirt = lambert(0x6a665a);
  const head = group('head',
    box(0.2, 0.2, 0.13, lambert(0x3a332a)),
    new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), basic(0x0b0b0b)),
    new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 5, 14), lambert(0x8a7a50)),
    new THREE.Mesh(new THREE.CircleGeometry(0.014, 8), basic(0xcc3a2a, { toneMapped: false })),
  );
  head.children[1].position.z = 0.067;
  head.children[2].position.z = 0.069;
  head.children[3].position.z = 0.071;
  head.position.set(0, 0.5, 0);
  const handR = box(0.05, 0.03, 0.09, shirt, 0.17, 0.02, 0.2);
  const caller = group('caller',
    box(0.28, 0.4, 0.15, suit, 0, 0.19, 0),
    box(0.05, 0.3, 0.02, shirt, 0, 0.22, 0.08),
    box(0.05, 0.05, 0.06, lambert(0x111111), 0, 0.41, 0),
    box(0.065, 0.3, 0.07, suit, -0.19, 0.18, 0.02),
    box(0.065, 0.3, 0.07, suit, 0.19, 0.18, 0.02),
    box(0.065, 0.06, 0.24, suit, -0.18, 0.04, 0.12),
    box(0.065, 0.06, 0.24, suit, 0.18, 0.04, 0.12),
    box(0.05, 0.03, 0.09, shirt, -0.17, 0.02, 0.2),
    handR, head,
  );
  caller.position.set(W.x, 1.2, back - 0.5);
  caller.visible = false;
  scene.add(caller);
  const boothLight = new THREE.PointLight(0xd8a060, 0, 2.2, 1.5);
  boothLight.position.set(W.x - 0.2, 2.05, back - 0.25);
  scene.add(boothLight);

  // ---------- the duel rack: where the cassettes are loaded ----------
  const deck = group('deck', box(0.56, 0.035, 0.2, wood), box(0.54, 0.012, 0.018, metalD, 0, 0.024, -0.095));
  const slots = Array.from({ length: 8 }, (_, i) => {
    const c = cassetteMesh(0x9a8f6a);
    c.position.set(-0.235 + (i % 4) * 0.115 + (i >= 4 ? 0.025 : 0), 0.03, i >= 4 ? -0.045 : 0.045);
    c.scale.setScalar(0.95);
    c.visible = false;
    deck.add(c);
    return c;
  });
  deck.position.set(0.42, 0.83, -1.82);
  scene.add(deck);

  // ---------- talkback speaker ----------
  const speaker = group('speaker',
    box(0.2, 0.24, 0.14, metalD, 0, 0.12, 0),
    box(0.16, 0.18, 0.015, grill, 0, 0.13, 0.075),
    box(0.05, 0.02, 0.01, basic(0x8a7a30), 0, 0.022, 0.078),
  );
  speaker.position.set(1.3, 0.81, -2.4);
  speaker.rotation.y = -0.35;
  scene.add(speaker);

  // ---------- the pipe run you answer ----------
  const pipeMat = lambert(0xffffff, { map: texMetal('#4a4038') });
  const valve = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 6, 12), lambert(0x7e2f24));
  valve.position.set(2.31, 1.35, 0.32);
  valve.rotation.y = Math.PI / 2;
  const pipes = group('pipes',
    cyl(0.075, 3, pipeMat, 2.42, 1.5, 0.32),
    cyl(0.04, 3, pipeMat, 2.44, 1.5, 0.52),
    cyl(0.095, 0.1, metal, 2.42, 1.9, 0.32),
    cyl(0.095, 0.1, metal, 2.42, 0.8, 0.32),
    valve,
  );
  pipes.userData.type = 'pipes';
  scene.add(pipes);

  // ---------- VU lamp: the health of the record ----------
  const vuGlass = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), basic(0xffb040, { toneMapped: false }));
  vuGlass.position.y = 0.075;
  const vu = group('vu', box(0.11, 0.05, 0.09, metalD, 0, 0.025, 0), vuGlass);
  vu.position.set(-0.42, 0.81, -1.8);
  scene.add(vu);
  const vuLight = new THREE.PointLight(0xffa030, 0.8, 1.1, 1.6);
  vuLight.position.set(-0.42, 0.96, -1.76);
  scene.add(vuLight);

  // ---------- cue light (a Studio Mod) ----------
  const cueGlass = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), basic(0x2a0806, { toneMapped: false }));
  cueGlass.position.set(0.6, 0.86, -1.76);
  cueGlass.visible = false;
  scene.add(cueGlass);

  // ---------- work lamp ----------
  const workLight = new THREE.PointLight(0xffe0a8, 0, 4, 1.4);
  workLight.position.set(-0.2, 1.6, -1.5);
  scene.add(workLight);

  // ---------- corridor light under the door ----------
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.028), basic(0xcdbb86, { toneMapped: false }));
  strip.position.set(-1.5, 0.03, -2.9);
  scene.add(strip);
  const feet = [-0.13, 0.13].map((dx) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.034), basic(0x000000));
    f.position.set(-1.5 + dx, 0.03, -2.898);
    f.visible = false;
    scene.add(f);
    return f;
  });

  return { booth, boothWall, caller, head, handR, boothLight, deck, slots, speaker, pipes, valve, vu, vuGlass, vuLight, cueGlass, workLight, strip, feet };
}
