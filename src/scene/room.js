// One living room, 8 PM to 3 AM. North (-z) is the piano, west (-x) is the hall
// to his door, east is the mantel and Mum's sideboard, south is the sofa.
import * as THREE from 'three';
import { M, box, cyl, plane, group, grainTex, grime, drawnTex, psxify } from './kit.js';
import { makeCrtScreen } from './textures.js';
import { buildHeroes } from './props.js';
import { makeSilhouette } from './silhouette.js';

export const ROOM = { W: 6, D: 6, H: 2.7 };
const DOOR_Z = -0.7;
const DOOR_W = 1.2;
export const HALL = { min: 0.55, max: 2.9 };

export function buildRoom(scene) {
  const { W, D, H } = ROOM;
  const hx = W / 2, hz = D / 2;
  const root = new THREE.Group();
  scene.add(root);
  const things = new Map();
  const heroes = buildHeroes();

  const paper = M(0xffffff, { map: grainTex('#59584c', { size: 128, n: 900, repeat: [4, 2], stripes: 6, stripe: 'rgba(30,34,24,.16)' }) });
  const boards = M(0xffffff, { map: grainTex('#3c2c1f', { n: 400, repeat: [5, 5], stripes: 4, stripe: 'rgba(0,0,0,.2)' }) });
  const wood = M(0xffffff, { map: grainTex('#5a3720', { stripes: 5 }) });
  const woodD = M(0xffffff, { map: grainTex('#3d2312', { stripes: 5 }) });
  const fabric = M(0xffffff, { map: grainTex('#4d4a3d', { n: 700, repeat: [2, 2] }) });
  const cream = M(0xd9d2bd);
  const ivory = M(0xe0dac8);
  const black = M(0x121212);
  const metal = M(0x6b6f74);
  const brass = M(0xc9a54a);

  // interactables: a group of meshes plus an easy-to-hit invisible box
  function thing(id, label, node, { hit, spot, parent = root } = {}) {
    if (!node.parent) parent.add(node);
    if (hit) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(...hit.size), new THREE.MeshBasicMaterial({ visible: false }));
      h.position.set(...(hit.at ?? [0, hit.size[1] / 2, 0]));
      node.add(h);
    }
    node.traverse((c) => { c.userData.thing = id; });
    things.set(id, { id, label, node, spot });
    return node;
  }

  // a stretch of papered wall keeps the pattern the same size as a full one
  const wall = (w, h, ...at) => {
    const m = plane(w, h, paper, ...at);
    const uv = m.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / W), uv.getY(i) * (h / H));
    return m;
  };

  // ---------- shell ----------
  root.add(plane(W, D, boards, 0, 0, 0, 0, -Math.PI / 2));
  const ceil = plane(W, D, M(0x45443c), 0, H, 0, 0, Math.PI / 2);
  root.add(ceil);
  root.add(wall(W, H, 0, H / 2, -hz));
  root.add(wall(W, H, 0, H / 2, hz, Math.PI));
  root.add(wall(D, H, hx, H / 2, 0, -Math.PI / 2));
  // west wall, with the hall opening cut out of it
  const northLen = DOOR_Z - DOOR_W / 2 + hz;
  const southLen = hz - (DOOR_Z + DOOR_W / 2);
  root.add(wall(northLen, H, -hx, H / 2, -hz + northLen / 2, Math.PI / 2));
  root.add(wall(southLen, H, -hx, H / 2, hz - southLen / 2, Math.PI / 2));
  root.add(wall(DOOR_W, H - 2.2, -hx, 2.2 + (H - 2.2) / 2, DOOR_Z, Math.PI / 2));

  // ---------- the hall and his door ----------
  const hall = group(-hx, 0, DOOR_Z);
  const hallBody = group(0, 0, 0);
  const hallPaper = M(0x4a4a40);
  hallBody.add(
    plane(1, 2.2, hallPaper, -0.5, 1.1, -DOOR_W / 2),
    plane(1, 2.2, hallPaper, -0.5, 1.1, DOOR_W / 2, Math.PI),
    plane(1, DOOR_W, boards, -0.5, 0.001, 0, 0, -Math.PI / 2),
    plane(1, DOOR_W, M(0x34342e), -0.5, 2.2, 0, 0, Math.PI / 2),
  );
  hall.add(hallBody);
  root.add(hall);

  const sil = makeSilhouette();
  const door = group(0, 0, 0);
  const leaf = group(0, 0, -0.47);   // hinge on the north side
  leaf.add(
    box(0.06, 2.08, 0.94, wood, 0, 1.04, 0.47),
    box(0.02, 0.84, 0.6, woodD, 0.035, 1.5, 0.47),
    plane(0.52, 0.74, new THREE.MeshBasicMaterial({ map: sil.tex }), 0.048, 1.5, 0.47, Math.PI / 2),
    cyl(0.028, 0.028, 0.06, brass, 0.07, 1.0, 0.84),
    box(0.012, 0.4, 0.62, woodD, 0.036, 0.5, 0.47),
  );
  leaf.children[3].rotation.z = Math.PI / 2;
  door.add(leaf, box(0.1, 0.11, DOOR_W, woodD, 0, 2.14, 0), box(0.1, 2.14, 0.13, woodD, 0, 1.07, -0.535), box(0.1, 2.14, 0.13, woodD, 0, 1.07, 0.535));
  const underLight = box(0.02, 0.012, 0.9, new THREE.MeshBasicMaterial({ color: 0xe8b25c }), 0.05, 0.012, 0);
  door.add(underLight);
  hall.add(door);
  thing('door', 'His door', door, { hit: { size: [0.2, 2.1, 1.05] }, spot: { pos: [-1.7, 1.45, DOOR_Z], look: [-4, 1.35, DOOR_Z] } });

  // ---------- piano and monitor ----------
  const piano = group(0, 0, -2.68);
  piano.add(
    box(1.7, 1.22, 0.42, wood, 0, 0.61, -0.04),
    box(1.76, 0.05, 0.52, woodD, 0, 1.245, 0),
    box(1.5, 0.34, 0.02, woodD, 0, 1.01, 0.18),
    box(1.62, 0.07, 0.24, woodD, 0, 0.7, 0.29),
    box(1.48, 0.025, 0.15, ivory, 0, 0.745, 0.31),
    box(0.08, 0.7, 0.1, woodD, -0.78, 0.35, 0.34), box(0.08, 0.7, 0.1, woodD, 0.78, 0.35, 0.34),
    box(0.24, 0.025, 0.05, brass, 0, 0.12, 0.2),
  );
  for (let i = 0; i < 22; i++) {
    piano.add(box(0.004, 0.027, 0.15, black, -0.74 + i * 0.0673, 0.746, 0.31));
    if (![2, 6].includes(i % 7) && i < 21) piano.add(box(0.036, 0.02, 0.09, black, -0.74 + (i + 1) * 0.0673, 0.766, 0.28));
  }
  piano.add(box(0.7, 0.06, 0.28, woodD, 0, 0.47, 0.75), box(0.05, 0.44, 0.05, woodD, -0.3, 0.22, 0.75), box(0.05, 0.44, 0.05, woodD, 0.3, 0.22, 0.75));
  thing('piano', 'The piano', piano, { spot: { pos: [0, 1.35, -1.3], look: [0, 0.9, -2.6] } });

  const monitor = group(-0.55, 1.272, -2.66);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.005), new THREE.MeshBasicMaterial({ color: 0x4fbf7a }));
  led.position.set(0.05, 0.13, 0.058);
  const bars = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.07, 0.004), new THREE.MeshBasicMaterial({ color: i < 4 ? 0x4fbf7a : 0xe8b25c }));
    b.position.set(0.015 + i * 0.013, 0.06, 0.058);
    bars.push(b);
  }
  monitor.add(box(0.19, 0.17, 0.11, cream, 0, 0.085, 0), cyl(0.004, 0.004, 0.17, metal, 0.075, 0.25, 0), led, ...bars);
  for (let i = 0; i < 5; i++) monitor.add(box(0.07, 0.007, 0.004, M(0x6b6759), -0.045, 0.045 + i * 0.022, 0.058));
  thing('monitor', 'The baby monitor', monitor, { hit: { size: [0.26, 0.26, 0.2] }, spot: { pos: [-0.35, 1.5, -1.6], look: [-0.55, 1.33, -2.66] } });

  // ---------- window, curtains, floor lamp ----------
  const sky = new THREE.MeshBasicMaterial({ color: 0x131a2b });
  const windowPane = plane(0.9, 1.0, sky, 1.95, 1.55, -hz + 0.006);
  root.add(windowPane, box(1.0, 0.05, 0.06, woodD, 1.95, 2.08, -hz + 0.02), box(1.0, 0.05, 0.1, woodD, 1.95, 1.02, -hz + 0.04), box(0.04, 1.0, 0.04, woodD, 1.95, 1.55, -hz + 0.02));
  const curtains = group(1.95, 0, -hz + 0.1);
  const cl = box(0.24, 1.35, 0.06, M(0x6a3f35), -0.5, 1.5, 0);
  const cr = box(0.24, 1.35, 0.06, M(0x6a3f35), 0.5, 1.5, 0);
  curtains.add(cl, cr, box(1.5, 0.03, 0.03, brass, 0, 2.19, 0));
  thing('curtains', 'The curtains', curtains, { hit: { size: [1.35, 1.35, 0.1], at: [0, 1.5, 0] }, spot: { pos: [1.4, 1.5, -1.0], look: [1.95, 1.5, -3] } });

  const lamp = group(1.15, 0, -2.6);
  const shade = cyl(0.13, 0.2, 0.24, M(0xc9a96a, { emissive: 0x000000 }), 0, 1.47, 0, 12);
  lamp.add(cyl(0.015, 0.015, 1.4, brass, 0, 0.7, 0), cyl(0.14, 0.16, 0.03, brass, 0, 0.015, 0), shade);
  thing('lamp', 'The warm lamp', lamp, { hit: { size: [0.42, 1.65, 0.42] }, spot: { pos: [0.9, 1.45, -1.2], look: [1.15, 1.2, -2.6] } });

  // ---------- television, radio, memory shelf ----------
  const crt = makeCrtScreen();
  const tv = group(-2.25, 0, -2.5, box(0.78, 0.5, 0.55, woodD, 0, 0.25, 0), box(0.68, 0.52, 0.5, M(0x7a6a52), 0, 0.76, 0));
  tv.add(plane(0.46, 0.36, new THREE.MeshBasicMaterial({ map: crt.tex }), -0.07, 0.77, 0.253), cyl(0.025, 0.025, 0.02, black, 0.25, 0.86, 0.255), cyl(0.025, 0.025, 0.02, black, 0.25, 0.74, 0.255));
  tv.children[3].rotation.x = tv.children[4].rotation.x = Math.PI / 2;
  const cloth = group(0, 0, 0, box(0.76, 0.03, 0.6, M(0xbfb7a2), 0, 1.035, 0), box(0.76, 0.55, 0.02, M(0xbfb7a2), 0, 0.76, 0.29));
  cloth.visible = false;
  tv.add(cloth);
  tv.rotation.y = 0.35;
  thing('tv', 'The television', tv, { spot: { pos: [-1.5, 1.35, -1.1], look: [-2.25, 0.75, -2.5] } });

  const radio = group(-1.25, 0, -2.75, box(0.42, 0.72, 0.3, woodD, 0, 0.36, 0), box(0.34, 0.2, 0.14, M(0x39503a), 0, 0.82, 0), box(0.14, 0.12, 0.01, black, -0.07, 0.82, 0.072));
  const dialLight = box(0.1, 0.035, 0.006, new THREE.MeshBasicMaterial({ color: 0xe8b25c }), 0.08, 0.86, 0.072);
  radio.add(dialLight);
  thing('radio', 'The radio', radio, { hit: { size: [0.46, 0.95, 0.34] }, spot: { pos: [-0.9, 1.4, -1.5], look: [-1.25, 0.8, -2.75] } });

  const shelfBoard = box(1.25, 0.035, 0.22, wood, -1.35, 1.5, -hz + 0.12);
  root.add(shelfBoard);

  // ---------- mantel: clock, music box, photograph ----------
  root.add(
    box(0.22, 1.12, 1.9, M(0x5a4a40), hx - 0.11, 0.56, -0.9),
    box(0.04, 0.6, 0.9, black, hx - 0.23, 0.32, -0.9),
    box(0.36, 0.07, 2.1, woodD, hx - 0.18, 1.16, -0.9),
  );
  const onMantel = (node, z, ry = -Math.PI / 2) => { node.position.set(hx - 0.19, 1.197, z); node.rotation.y = ry; return node; };
  const mantelSpot = (z) => ({ pos: [1.55, 1.5, z], look: [2.85, 1.3, z] });
  thing('clock', 'The mantel clock', onMantel(heroes.clock, -0.9), { hit: { size: [0.32, 0.42, 0.2] }, spot: mantelSpot(-0.9) });
  thing('musicbox', "Mum's music box", onMantel(heroes.musicbox, -1.55), { hit: { size: [0.44, 0.36, 0.28] }, spot: mantelSpot(-1.55) });
  thing('photo', 'The family photograph', onMantel(heroes.photo, -0.3), { hit: { size: [0.36, 0.3, 0.1] }, spot: mantelSpot(-0.3) });

  // ---------- sideboard: record player, answering machine, drawer ----------
  const sideboard = group(hx - 0.28, 0, 1.2, box(0.5, 0.74, 1.5, wood, 0, 0.37, 0), box(0.54, 0.035, 1.56, woodD, 0, 0.757, 0));
  root.add(sideboard);
  const drawer = group(hx - 0.505, 0.56, 0.8, box(0.05, 0.18, 0.56, woodD, 0, 0, 0), box(0.04, 0.025, 0.12, brass, -0.035, 0, 0));
  drawer.userData.closedX = hx - 0.505;
  thing('drawer', 'The sideboard drawer', drawer, { hit: { size: [0.12, 0.24, 0.6], at: [0, 0, 0] }, spot: { pos: [1.45, 1.2, 0.75], look: [2.6, 0.3, 0.8] } });
  heroes.recordplayer.position.set(hx - 0.28, 0.777, 0.85);
  heroes.recordplayer.rotation.y = -Math.PI / 2;
  thing('recordplayer', "Mum's record player", heroes.recordplayer, { hit: { size: [0.5, 0.4, 0.42] }, spot: { pos: [1.7, 1.55, 0.85], look: [2.75, 0.85, 0.85] } });

  const machine = group(hx - 0.3, 0.777, 1.65);
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), new THREE.MeshBasicMaterial({ color: 0xc2392b }));
  redLight.position.set(-0.07, 0.1, 0.1);
  machine.add(box(0.24, 0.07, 0.34, M(0xa9a79d), 0, 0.035, 0), box(0.14, 0.012, 0.14, black, -0.02, 0.075, -0.05), redLight, box(0.1, 0.012, 0.09, cream, 0.01, 0.075, 0.1));
  thing('machine', 'The answering machine', machine, { hit: { size: [0.3, 0.22, 0.4] }, spot: { pos: [1.7, 1.5, 1.65], look: [2.7, 0.82, 1.65] } });

  // ---------- phone table, under the coats ----------
  const phone = group(1.9, 0, hz - 0.3, box(0.5, 0.7, 0.36, woodD, 0, 0.35, 0), box(0.24, 0.07, 0.2, M(0xd8cfae), 0, 0.735, 0), box(0.28, 0.05, 0.07, M(0xcdc3a2), 0, 0.8, 0), box(0.07, 0.04, 0.09, M(0xcdc3a2), -0.12, 0.775, 0), box(0.07, 0.04, 0.09, M(0xcdc3a2), 0.12, 0.775, 0));
  thing('phone', 'The landline', phone, { hit: { size: [0.55, 0.95, 0.42] }, spot: { pos: [1.5, 1.45, 1.55], look: [1.9, 0.85, 2.75] } });
  root.add(box(0.2, 0.13, 0.008, M(0xf3e17a), 1.9, 1.12, hz - 0.008), box(0.8, 0.04, 0.05, woodD, 1.9, 1.85, hz - 0.03), box(0.3, 0.75, 0.1, M(0x38414a), 1.68, 1.46, hz - 0.07), box(0.26, 0.65, 0.09, M(0x5c4a38), 2.1, 1.5, hz - 0.07));

  const sw = group(0.9, 1.25, hz - 0.012, box(0.09, 0.13, 0.014, cream, 0, 0, 0), box(0.025, 0.04, 0.02, metal, 0, 0, -0.012));
  thing('mainswitch', 'The main light switch', sw, { hit: { size: [0.22, 0.26, 0.1], at: [0, 0, 0] }, spot: { pos: [0.9, 1.45, 1.6], look: [0.9, 1.25, 3] } });

  // ---------- sofa and coffee table ----------
  const sofa = group(-0.55, 0, hz - 0.55, box(1.8, 0.34, 0.72, fabric, 0, 0.23, 0), box(1.8, 0.55, 0.2, fabric, 0, 0.62, 0.3), box(0.18, 0.52, 0.72, fabric, -0.98, 0.34, 0), box(0.18, 0.52, 0.72, fabric, 0.98, 0.34, 0));
  const phones = group(0.65, 0.43, 0, new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 6, 12, Math.PI), black), cyl(0.035, 0.035, 0.04, black, -0.09, 0, 0), cyl(0.035, 0.035, 0.04, black, 0.09, 0, 0));
  sofa.add(phones);
  thing('sofa', 'The sofa', sofa, { spot: { pos: [-0.4, 1.12, 2.38], look: [-0.4, 0.8, 0] } });

  const table = group(-0.25, 0, 1.15, box(1.15, 0.05, 0.55, wood, 0, 0.44, 0));
  for (const [x, z] of [[-0.52, -0.22], [0.52, -0.22], [-0.52, 0.22], [0.52, 0.22]]) table.add(box(0.05, 0.42, 0.05, woodD, x, 0.21, z));
  root.add(table);
  heroes.recorder.position.set(-0.55, 0.467, 1.15);
  thing('recorder', 'The recorder', heroes.recorder, { hit: { size: [0.36, 0.2, 0.26] }, spot: { pos: [-0.5, 1.25, 1.85], look: [-0.55, 0.5, 1.1] } });
  heroes.pills.position.set(0.05, 0.467, 1.22);
  thing('pills', 'The pill organiser', heroes.pills, { hit: { size: [0.38, 0.14, 0.14] }, spot: { pos: [0.1, 1.2, 1.9], look: [0.1, 0.46, 1.15] } });
  const checklist = group(0.15, 0.467, 0.99, box(0.2, 0.01, 0.26, M(0x8a6a44), 0, 0.005, 0), box(0.17, 0.004, 0.22, ivory, 0, 0.013, 0.01), box(0.07, 0.012, 0.025, metal, 0, 0.017, -0.1));
  checklist.rotation.y = 0.3;
  thing('checklist', 'The care-home checklist', checklist, { hit: { size: [0.22, 0.12, 0.28] }, spot: { pos: [0.2, 1.2, 1.75], look: [0.15, 0.46, 0.98] } });

  heroes.rug.position.set(-0.4, 0, 0.1);
  root.add(heroes.rug);

  // ---------- kitchen corner: fridge, whiteboard, drawer ----------
  const fridge = group(-hx + 0.38, 0, hz - 0.38, box(0.7, 1.75, 0.66, M(0xcfd2cc), 0, 0.875, 0), box(0.03, 0.5, 0.03, metal, 0.36, 1.2, -0.28));
  root.add(fridge);
  const boardTex = drawnTex(96, 72, (g, w, h, word = '') => {
    g.fillStyle = '#e6e4da'; g.fillRect(0, 0, w, h);
    for (const [x, y, c] of [[6, 6, '#f3e17a'], [36, 8, '#cfd3d6'], [66, 6, '#e9e7de'], [10, 34, '#d9cf7a'], [52, 36, '#bcd0da']]) {
      g.fillStyle = c; g.fillRect(x, y, 24, 18);
      g.fillStyle = '#555'; for (let i = 0; i < 3; i++) g.fillRect(x + 3, y + 5 + i * 4, 17, 1);
    }
    g.fillStyle = '#222'; g.font = 'bold 13px Courier New'; g.fillText(word, 8, 68);
  });
  const board = group(-hx + 0.74, 1.35, hz - 0.38, plane(0.5, 0.4, psxify(new THREE.MeshLambertMaterial({ map: boardTex.tex })), 0, 0, 0, Math.PI / 2));
  thing('whiteboard', 'The whiteboard', board, { hit: { size: [0.1, 0.5, 0.6], at: [0, 0, 0] }, spot: { pos: [-1.3, 1.5, 2.55], look: [-2.3, 1.35, 2.62] } });
  const counter = group(-hx + 0.3, 0, 1.75, box(0.56, 0.86, 0.9, M(0x6f7a6c), 0, 0.43, 0), box(0.6, 0.04, 0.94, cream, 0, 0.88, 0));
  root.add(counter);
  const kdrawer = group(-hx + 0.6, 0.68, 1.75, box(0.04, 0.2, 0.6, M(0x7f8a7c), 0, 0, 0), box(0.03, 0.025, 0.14, metal, 0.03, 0, 0));
  thing('kitchendrawer', 'The kitchen drawer', kdrawer, { hit: { size: [0.12, 0.26, 0.64], at: [0, 0, 0] }, spot: { pos: [-1.5, 1.35, 1.75], look: [-2.45, 0.68, 1.75] } });
  const kettle = group(-hx + 0.3, 0.902, 1.5, cyl(0.07, 0.09, 0.18, metal, 0, 0.09, 0), box(0.02, 0.12, 0.05, black, 0.1, 0.1, 0));
  root.add(kettle);

  // ---------- memory-only dressing ----------
  const dust = group(0, 0, 0);
  const sheet = M(0xb9bcc0);
  dust.add(box(2.2, 0.96, 0.92, sheet, -0.55, 0.48, hz - 0.52), box(0.86, 1.1, 0.7, sheet, -2.2, 0.55, -2.45), box(0.55, 0.55, 0.55, M(0x8a7050), 0.9, 0.28, -0.2), box(0.45, 0.4, 0.45, M(0x8a7050), 1.0, 0.76, -0.15, 0.4));
  dust.visible = false;
  root.add(dust);

  // ---------- pictures (Meshy text-to-image, shown once they load) ----------
  const hang = (w, h, x, y, z, ry = 0, rx = 0) => {
    const m = plane(w, h, M(0xd8d4cc, { map: grainTex('#777777') }), x, y, z, ry, rx);
    m.visible = false;
    root.add(m);
    return m;
  };
  const pictures = {
    drawing: { mesh: hang(0.5, 0.375, 0.42, 1.7, -hz + 0.008), eras: ['a8'] },
    poster1: { mesh: hang(0.45, 0.6, -hx + 0.008, 1.68, 0.38, Math.PI / 2), eras: ['a14'] },
    poster2: { mesh: hang(0.45, 0.6, -hx + 0.008, 1.62, 0.98, Math.PI / 2), eras: ['a14'] },
    sleeve: { mesh: hang(0.31, 0.31, hx - 0.07, 0.935, 1.28, -Math.PI / 2) },
  };
  const papers = { plain: paper.map };
  let era = 'now';
  const dressEra = (name = era) => {
    era = name;
    const map = (era === 'a8' ? papers.paper_a8 : papers.paper_now) ?? papers.plain;
    paper.map = map;
    paper.color.setHex(map === papers.plain ? 0xffffff : era === 'a8' ? 0xaaa69c : 0x8c897c);
    for (const p of Object.values(pictures)) p.mesh.visible = p.ready === true && (!p.eras || p.eras.includes(era));
  };
  const dress = (name, img) => {
    // wallpaper: a whole wall's worth, mirrored 4 by 2 so the seams hide.
    // Tonight's is stained, painted across it once so no stain repeats; the one
    // he put up when you were eight is not.
    let source = img;
    if (name.startsWith('paper')) {
      const s = img.width;
      source = Object.assign(document.createElement('canvas'), { width: s * 4, height: s * 2 });
      const g = source.getContext('2d');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
        g.setTransform(i % 2 ? -1 : 1, 0, 0, j % 2 ? -1 : 1, (i + (i % 2)) * s, (j + (j % 2)) * s);
        g.drawImage(img, 0, 0, s, s);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (name === 'paper_now') grime(g, source.width, source.height, 70, { size: s * 0.9, strength: 0.7 });
    }
    const tex = new THREE.Texture(source);
    Object.assign(tex, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, needsUpdate: true });
    if (name.startsWith('paper')) {
      papers[name] = tex;
    } else if (pictures[name]) {
      pictures[name].mesh.material.map = tex;
      pictures[name].ready = true;
    }
    dressEra();
  };

  const lights = {
    ambient: new THREE.HemisphereLight(0x6a6f80, 0x2a2118, 1.1),
    main: new THREE.PointLight(0xffe2b8, 9, 12, 1.5),
    lamp: new THREE.PointLight(0xe8b25c, 4, 7, 1.6),
    tv: new THREE.PointLight(0x7fa4c8, 1.2, 3.5, 1.5),
    hall: new THREE.PointLight(0xe8c488, 1.6, 4, 1.5),
  };
  lights.main.position.set(0, H - 0.25, 0.2);
  lights.lamp.position.set(1.15, 1.45, -2.4);
  lights.tv.position.set(-1.9, 0.9, -1.9);
  lights.hall.position.set(-0.3, 1.9, 0);
  hall.add(lights.hall);
  scene.add(lights.ambient, lights.main, lights.lamp, lights.tv);

  return {
    root, things, heroes, lights, sil, crt, led, bars, hall, hallBody, door, leaf, underLight, curtains: [cl, cr], cloth, shade, sky,
    dialLight, drawer, kdrawer, redLight, dust, boardTex, board, checklist, kettle, monitor, piano, thing,
    dress, dressEra,
  };
}
