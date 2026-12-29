// One living room, 8 PM to 3 AM. North (-z) is the piano, west (-x) is the hall
// to his door, east is the mantel and Mum's sideboard, south is the sofa.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { M, box, cyl, plane, group, grainTex, grime, drawnTex, psxify, hearingAids } from './kit.js';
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
  const glassMat = new THREE.MeshBasicMaterial({ map: sil.tex, transparent: true });
  // the pane sits inside a real opening in the slab — nothing proud to clip
  const glass = plane(0.52, 0.74, glassMat, 0, 1.5, 0.47, Math.PI / 2);
  leaf.add(
    box(0.06, 1.13, 0.94, wood, 0, 0.565, 0.47),   // rail below the opening
    box(0.06, 0.21, 0.94, wood, 0, 1.975, 0.47),   // rail above it
    box(0.06, 0.74, 0.21, wood, 0, 1.5, 0.105),    // hinge-side stile
    box(0.06, 0.74, 0.21, wood, 0, 1.5, 0.835),    // handle-side stile
    glass,
    cyl(0.028, 0.028, 0.06, brass, 0.07, 1.0, 0.84),
    box(0.012, 0.4, 0.62, woodD, 0.036, 0.5, 0.47),
  );
  leaf.children[5].rotation.z = Math.PI / 2;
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
    box(1.48, 0.014, 0.17, woodD, 0, 0.733, 0.31),
    box(0.08, 0.7, 0.1, woodD, -0.78, 0.35, 0.34), box(0.08, 0.7, 0.1, woodD, 0.78, 0.35, 0.34),
    box(0.24, 0.025, 0.05, brass, 0, 0.12, 0.2),
  );
  // every key is its own mesh so the player answers on the piano itself.
  // white 7 of 22 is C4: KEYBOARD's notes fill the middle octave
  const KEY_OCT = 7;
  const KEY_WHITES = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5'];
  const KEY_BLACKS = { 7: 'C#4', 8: 'D#4', 10: 'F#4', 11: 'G#4', 12: 'A#4' };
  const pkeys = [];
  for (let i = 0; i < 22; i++) {
    const x = -0.74 + i * 0.0673 + 0.0336;
    const inOct = i >= KEY_OCT && i < KEY_OCT + KEY_WHITES.length;
    const w = box(0.0615, 0.024, 0.15, inOct ? M(0xe4ddc8, {}) : M(0xcfc8b2), x, 0.746, 0.31);
    if (inOct) { w.userData.note = KEY_WHITES[i - KEY_OCT]; w.userData.y0 = 0.746; }
    piano.add(w);
    pkeys.push(w);
    if (![2, 6].includes(i % 7) && i < 21) {
      const b = box(0.036, 0.02, 0.09, KEY_BLACKS[i] ? M(0x141519, {}) : black, x + 0.0336, 0.766, 0.28);
      if (KEY_BLACKS[i]) { b.userData.note = KEY_BLACKS[i]; b.userData.y0 = 0.766; }
      piano.add(b);
      pkeys.push(b);
    }
  }
  piano.add(box(0.7, 0.06, 0.28, woodD, 0, 0.47, 0.75), box(0.05, 0.44, 0.05, woodD, -0.3, 0.22, 0.75), box(0.05, 0.44, 0.05, woodD, 0.3, 0.22, 0.75));
  thing('piano', 'The piano', piano, { spot: { pos: [0, 1.17, -2.03], look: [0, 0.7, -2.45] } });   // seated on the bench, close enough to bend your elbows

  // a nursery parent unit: cream plastic with a chamfered top, a slatted
  // speaker grille, a row of sound LEDs that climb green to amber to red, a
  // power lamp, a volume wheel, belt clip and a telescopic aerial with a ball tip
  const monitor = group(-0.55, 1.272, -2.66);
  const plastic = M(0xd6ceb2), plasticD = M(0xa89f84), grille = M(0x4a443a);
  const ledMat = (on) => new THREE.MeshBasicMaterial({ color: on });
  const bars = [];   // the sound LEDs: lit by how much comes out of the speaker
  const LED = [0x3fbf6a, 0x3fbf6a, 0x8fc85a, 0xe8b25c, 0xe8b25c, 0xd9533c];
  for (let i = 0; i < LED.length; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.006), ledMat(LED[i]));
    b.position.set(-0.047 + i * 0.019, 0.148, 0.062);
    b.userData.color = new THREE.Color(LED[i]);
    bars.push(b);
  }
  const power = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.006), ledMat(0x8a2a20));
  power.position.set(0.062, 0.148, 0.062);
  // the red lamp's bloom: a small soft disc right over the lamp, lit with him
  const bloomTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,0,0,1)'); grad.addColorStop(0.4, 'rgba(220,0,0,.45)'); grad.addColorStop(1, 'rgba(180,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const bloom = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ map: bloomTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  bloom.position.copy(power.position);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 4), plasticD);
  ball.position.set(0.075, 0.305, -0.03);
  const wheel = cyl(0.016, 0.016, 0.014, plasticD, 0.04, 0.173, 0.01, 8);
  wheel.rotation.z = Math.PI / 2;
  // the glow the speaker throws when he is on it: a warm panel on the front
  // and a small lamp in front of it, both driven from world.update
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.12), new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.set(0, 0.075, 0.066);
  const monLamp = new THREE.PointLight(0xffa850, 0, 1.6, 2);
  monLamp.position.set(0, 0.11, 0.16);
  // the stand-in body; the Meshy model replaces it once it loads, and the
  // LEDs, glow and lamp stay on whichever is showing
  const procBody = new THREE.Group();
  procBody.add(
    box(0.19, 0.12, 0.1, plastic, 0, 0.06, 0), box(0.17, 0.06, 0.1, plastic, 0, 0.15, 0), box(0.15, 0.02, 0.09, plastic, 0, 0.19, 0),
    box(0.15, 0.036, 0.004, grille, 0, 0.13, 0.052), box(0.186, 0.012, 0.11, plasticD, 0, 0.006, 0),
    box(0.03, 0.014, 0.03, plasticD, -0.07, 0, 0.03), box(0.03, 0.014, 0.03, plasticD, 0.07, 0, 0.03),
    box(0.07, 0.09, 0.008, plasticD, 0, 0.09, -0.054),
    cyl(0.005, 0.005, 0.1, plasticD, 0.075, 0.2, -0.03, 6), cyl(0.0035, 0.0035, 0.1, metal, 0.075, 0.25, -0.03, 6), ball, wheel,
  );
  for (let i = 0; i < 9; i++) procBody.add(box(0.12, 0.005, 0.004, grille, 0, 0.03 + i * 0.0085, 0.052));
  procBody.add(box(0.03, 0.02, 0.003, M(0x8a8a78), -0.07, 0.15, 0.058));
  monitor.add(procBody, power, bloom, halo, monLamp, ...bars);
  monitor.userData.glow = { halo, lamp: monLamp, power, bloom };
  new GLTFLoader().loadAsync('./models/furn/babymonitor.glb').then((gltf) => {
    const model = gltf.scene;
    model.traverse((c) => {
      if (!c.isMesh) return;
      const map = c.material.map ?? null;
      if (map) { map.magFilter = THREE.NearestFilter; map.needsUpdate = true; }
      c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : c.material.color }));
    });
    const bb = new THREE.Box3().setFromObject(model);
    model.scale.setScalar(0.23 / Math.max(bb.getSize(new THREE.Vector3()).y, 0.01));
    bb.setFromObject(model);
    const c = bb.getCenter(new THREE.Vector3());
    model.position.set(-c.x, -bb.min.y, -c.z);
    const wrap = new THREE.Group();
    wrap.add(model);
    monitor.add(wrap);
    procBody.visible = false;
    // the lights move onto the model: the red lamp at the left of its face,
    // the glow over the slatted grille, and the LED row goes
    monitor.updateWorldMatrix(true, true);
    const fit = new THREE.Box3().setFromObject(wrap).applyMatrix4(monitor.matrixWorld.clone().invert()), sz = fit.getSize(new THREE.Vector3());
    const face = fit.max.z + 0.004;
    for (const b of bars) b.visible = false;
    // the lamp is the red dot painted on the model's face (found by ray from the
    // front): sit a solid disc right on it, just proud of the surface, so it is
    // the dot that lights and not the plastic around it
    power.geometry = new THREE.CircleGeometry(0.0095, 14);
    power.material = new THREE.MeshBasicMaterial({ color: 0x3a0c08 });
    power.position.set(fit.min.x + 0.157 * sz.x, 0.4865 * sz.y, fit.max.z - 0.11 * sz.z + 0.0035);
    bloom.position.copy(power.position).add(new THREE.Vector3(0, 0, 0.003));
    halo.geometry = new THREE.PlaneGeometry(0.45 * sz.x, 0.36 * sz.y);
    halo.position.set(fit.min.x + 0.66 * sz.x, 0.34 * sz.y, face);
    monLamp.position.set(fit.min.x + 0.5 * sz.x, 0.45 * sz.y, face + 0.1);
    monitor.userData.model = wrap;
  }).catch((e) => console.warn('babymonitor', e.message));
  thing('monitor', 'The baby monitor', monitor, { hit: { size: [0.26, 0.26, 0.2] }, spot: { pos: [-0.35, 1.5, -1.6], look: [-0.55, 1.33, -2.66] } });

  // ---------- window, curtains, floor lamp ----------
  // the night sky pane stays even when the Meshy window lands — the model's
  // glass is open, so without something behind it the window looks onto paper
  const sky = new THREE.MeshBasicMaterial({ color: 0x131a2b });
  const windowPane = plane(1.0, 1.1, sky, 1.95, 1.6, -hz + 0.008);
  root.add(windowPane);
  const winFrame = group(0, 0, 0,
    box(1.0, 0.05, 0.06, woodD, 1.95, 2.08, -hz + 0.02), box(1.0, 0.05, 0.1, woodD, 1.95, 1.02, -hz + 0.04), box(0.04, 1.0, 0.04, woodD, 1.95, 1.55, -hz + 0.02));
  root.add(winFrame);
  const curtains = group(1.95, 0, -hz + 0.1);
  const cl = box(0.24, 1.35, 0.06, M(0x6a3f35), -0.5, 1.5, 0);
  const cr = box(0.24, 1.35, 0.06, M(0x6a3f35), 0.5, 1.5, 0);
  curtains.add(cl, cr, box(1.5, 0.03, 0.03, brass, 0, 2.19, 0));
  thing('curtains', 'The curtains', curtains, { hit: { size: [1.35, 1.35, 0.1], at: [0, 1.5, 0] }, spot: { pos: [1.4, 1.5, -1.0], look: [1.95, 1.5, -3] } });
  // the pair you draw: kept apart from the stand-ins the window model hides,
  // tucked away behind its own tied-back curtains until you pull them across.
  // pleated, faded, a water stain at the hem
  const pleats = drawnTex(32, 64, (g) => {
    g.fillStyle = '#8a6a48'; g.fillRect(0, 0, 32, 64);
    for (let x = 0; x < 32; x++) { const k = Math.sin(x * 1.25); g.fillStyle = `rgba(${k > 0 ? '235,205,160' : '30,18,8'},${Math.abs(k) * 0.22})`; g.fillRect(x, 0, 1, 64); }
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(200,170,120,.25)'; g.fillRect((Math.random() * 30) | 0, (Math.random() * 60) | 0, 2, 2); }
    g.fillStyle = 'rgba(60,40,20,.25)'; g.fillRect(0, 54, 32, 10);
  }).tex;
  const drape = M(0xffffff, { map: pleats, side: THREE.DoubleSide });
  const draw = [-1, 1].map((s) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 1.3), drape);
    m.position.set(1.95 + s * 0.62, 1.58, -hz + 0.13);
    m.userData = { side: s };
    m.visible = false;
    root.add(m);
    return m;
  });

  const lamp = group(2.52, 0, -2.5);   // the corner by the window
  const shade = cyl(0.13, 0.2, 0.24, M(0xc9a96a, { emissive: 0x000000 }), 0, 1.47, 0, 12);
  lamp.add(cyl(0.015, 0.015, 1.4, brass, 0, 0.7, 0), cyl(0.14, 0.16, 0.03, brass, 0, 0.015, 0), shade);
  thing('lamp', 'The warm lamp', lamp, { hit: { size: [0.42, 1.65, 0.42] }, spot: { pos: [1.7, 1.45, -1.7], look: [2.52, 1.2, -2.5] } });

  // ---------- television, radio, memory shelf ----------
  const crt = makeCrtScreen();
  const tvBody = group(0, 0, 0, box(0.78, 0.5, 0.55, woodD, 0, 0.25, 0), box(0.68, 0.52, 0.5, M(0x7a6a52), 0, 0.76, 0));
  const tv = group(-2.25, 0, -2.5, tvBody);
  // static fills the GLB's screen glass: measured off the model, the dome bulges
  // z 0.36→0.40 over x[-0.30..0.15] y[0.38..0.70] — a spherical patch rides it
  const dome = new THREE.SphereGeometry(0.655, 20, 12, Math.PI / 2 - 0.47, 0.94, Math.PI / 2 - 0.34, 0.68);
  tv.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ map: crt.tex })));
  tv.children[tv.children.length - 1].position.set(-0.075, 0.54, -0.235);
  // the dust cloth thrown over it: lying on the top (the set is 0.9 tall,
  // ±0.45 by ±0.41), hanging down over the screen at the front and a little
  // at the sides, with the folds the throw left in it
  const folds = drawnTex(32, 32, (g) => {
    g.fillStyle = '#bcb39c'; g.fillRect(0, 0, 32, 32);
    for (let x = 0; x < 32; x += 1) { const k = Math.sin(x * 0.9) * 0.5 + Math.sin(x * 0.37 + 1) * 0.5; g.fillStyle = `rgba(${k > 0 ? '255,250,235' : '40,32,20'},${Math.abs(k) * 0.16})`; g.fillRect(x, 0, 1, 32); }
    g.fillStyle = 'rgba(110,90,50,.12)'; g.fillRect(6, 20, 9, 6); g.fillRect(21, 5, 5, 4);
  }).tex;
  const clothM = M(0xffffff, { map: folds });
  const flap = (w, h, x, y, z, ry, rx) => { const m = box(w, h, 0.012, clothM, x, y, z, ry); m.rotation.x = rx; return m; };
  const cloth = group(0, 0, 0,
    box(0.98, 0.014, 0.9, clothM, 0, 0.907, 0),
    flap(0.98, 0.5, 0, 0.66, 0.445, 0, -0.06),                  // over the screen
    flap(0.9, 0.22, 0.49, 0.8, 0, Math.PI / 2, 0.05),            // the sides, shorter
    flap(0.9, 0.3, -0.49, 0.76, 0.02, Math.PI / 2, -0.05),
    flap(0.98, 0.18, 0, 0.82, -0.45, 0, 0.04));
  cloth.visible = false;
  tv.add(cloth);
  tv.rotation.y = 0.35;
  thing('tv', 'The television', tv, { spot: { pos: [-1.5, 1.35, -1.1], look: [-2.25, 0.75, -2.5] } });

  const radioBody = group(0, 0.72, 0, box(0.34, 0.2, 0.14, M(0x39503a), 0, 0.1, 0), box(0.14, 0.12, 0.01, black, -0.07, 0.1, 0.072));
  const radio = group(-1.25, 0, -2.75, box(0.42, 0.72, 0.3, woodD, 0, 0.36, 0), radioBody);
  const dialLight = box(0.1, 0.035, 0.006, new THREE.MeshBasicMaterial({ color: 0xe8b25c }), 0.08, 0.86, 0.072);
  radio.add(dialLight);
  thing('radio', 'The radio', radio, { hit: { size: [0.46, 0.95, 0.34] }, spot: { pos: [-0.9, 1.4, -1.5], look: [-1.25, 0.8, -2.75] } });

  const shelfBoard = box(1.25, 0.035, 0.22, wood, -1.35, 1.5, -hz + 0.12);
  root.add(shelfBoard);

  // ---------- mantel: clock, music box, photograph ----------
  const mantel = group(0, 0, 0,
    box(0.22, 1.12, 1.9, M(0x5a4a40), hx - 0.11, 0.56, -0.9),
    box(0.04, 0.6, 0.9, black, hx - 0.23, 0.32, -0.9),
    box(0.36, 0.07, 2.1, woodD, hx - 0.18, 1.16, -0.9),
  );
  root.add(mantel);
  const onMantel = (node, z, ry = -Math.PI / 2) => { node.position.set(hx - 0.24, 1.245, z); node.rotation.y = ry; return node; };
  const mantelSpot = (z) => ({ pos: [1.55, 1.5, z], look: [2.85, 1.3, z] });
  thing('clock', 'The mantel clock', onMantel(heroes.clock, -0.9), { hit: { size: [0.32, 0.42, 0.2] }, spot: mantelSpot(-0.9) });
  thing('musicbox', "Mum's music box", onMantel(heroes.musicbox, -1.32), { hit: { size: [0.44, 0.36, 0.28] }, spot: mantelSpot(-1.32) });   // in from the end, so none of it overhangs
  thing('photo', 'The family photograph', onMantel(heroes.photo, -0.3), { hit: { size: [0.36, 0.3, 0.1] }, spot: mantelSpot(-0.3) });

  // ---------- sideboard: record player, answering machine, drawer ----------
  const sideboard = group(hx - 0.28, 0, 1.2, box(0.5, 0.74, 1.5, wood, 0, 0.37, 0), box(0.54, 0.035, 1.56, woodD, 0, 0.757, 0));
  root.add(sideboard);
  // the drawer is a real one: behind the front, a tray that slides out with
  // the felt tin of hearing aids in it and the new batteries under a string
  const tray = M(0x3a2414);
  const tin = group(0.2, -0.045, 0.05,
    cyl(0.05, 0.05, 0.022, M(0x6b6f74), 0, 0, 0, 12), cyl(0.046, 0.046, 0.004, M(0x5a2a2a), 0, 0.011, 0, 12));
  const aids = hearingAids();
  aids.position.set(0, 0.014, 0);
  tin.add(aids);
  const cells = group(0.2, -0.052, -0.13, box(0.07, 0.003, 0.05, M(0xd8c22a)), box(0.074, 0.002, 0.004, M(0xd9cfb4), 0, 0.003, 0));
  const drawer = group(hx - 0.505, 0.56, 0.8,
    box(0.05, 0.18, 0.56, woodD, 0, 0, 0), box(0.04, 0.025, 0.12, brass, -0.035, 0, 0),
    box(0.42, 0.01, 0.5, tray, 0.21, -0.07, 0), box(0.42, 0.12, 0.01, tray, 0.21, -0.015, 0.25), box(0.42, 0.12, 0.01, tray, 0.21, -0.015, -0.25), box(0.01, 0.12, 0.5, tray, 0.42, -0.015, 0),
    tin, cells);
  drawer.userData.closedX = hx - 0.505;
  drawer.userData.aids = aids;
  thing('drawer', 'The sideboard drawer', drawer, { hit: { size: [0.12, 0.24, 0.6], at: [0, 0, 0] }, spot: { pos: [1.45, 1.2, 0.75], look: [2.6, 0.3, 0.8] } });
  heroes.recordplayer.position.set(hx - 0.28, 0.777, 0.85);
  heroes.recordplayer.rotation.y = -Math.PI / 2;
  thing('recordplayer', "Mum's record player", heroes.recordplayer, { hit: { size: [0.5, 0.4, 0.42] }, spot: { pos: [1.7, 1.55, 0.85], look: [2.75, 0.85, 0.85] } });

  // a beige 80s answering machine, its whole top painted small and blown up:
  // smoked window on the micro-cassette, speaker grille, the button row
  const machine = group(hx - 0.3, 0.777, 1.65);
  const redLight = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc2392b }));
  redLight.position.set(-0.07, 0.092, 0.085);
  const top = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 102, height: 72 });
    const g = c.getContext('2d');
    const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    r(0, 0, 102, 72, '#cbc2a8');
    for (let i = 0; i < 260; i++) r(Math.random() * 102 | 0, Math.random() * 72 | 0, 1, 1, Math.random() < 0.5 ? '#b9b097' : '#d6cdb4');
    r(0, 0, 102, 2, '#a89f86'); r(0, 70, 102, 2, '#8f8770');
    r(7, 7, 48, 36, '#5a554c'); r(8, 8, 46, 34, '#1d1b18');                     // the smoked window
    r(14, 14, 34, 22, '#55524b'); r(16, 16, 30, 6, '#d8cfb2');                  // the micro-cassette, its label
    r(18, 18, 18, 1, '#6a5c48'); r(18, 20, 12, 1, '#6a5c48');
    for (const x of [21, 37]) { r(x - 3, 25, 7, 7, '#2a2824'); r(x - 1, 27, 3, 3, '#e8e2d0'); }
    r(8, 8, 46, 3, 'rgba(255,255,255,.18)');
    for (let y = 9; y < 41; y += 3) for (let x = 64; x < 96; x += 3) r(x, y, 2, 2, '#4d4739');   // grille
    r(4, 50, 94, 16, '#b3aa90');                                               // the button row
    ['PLAY', 'REW', 'FF', 'STOP', 'ANNC'].forEach((t, i) => {
      r(7 + i * 15, 53, 12, 7, '#3a3631');
      g.fillStyle = '#e8e2d0'; g.font = '4px monospace'; g.fillText(t, 7 + i * 15, 64.5);
    });
    r(84, 52, 11, 10, '#1a0b08'); g.fillStyle = '#ff3b23'; g.font = 'bold 9px monospace'; g.fillText('3', 87, 61);   // three messages
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    const geo = new THREE.PlaneGeometry(0.34, 0.24);
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(-Math.PI / 2);    // the picture's top towards the wall, its right along the sideboard
    const m = new THREE.Mesh(geo, M(0xffffff, { map: tex }));
    m.position.y = 0.0705;
    return m;
  })();
  const keys = [0, 1, 2, 3, 4].map((i) => box(0.022, 0.008, 0.03, M(0x3a3631), -0.071, 0.074, -0.125 + i * 0.05));
  machine.add(box(0.24, 0.07, 0.34, M(0xcbc2a8), 0, 0.035, 0), box(0.24, 0.012, 0.35, M(0x8f8770), 0, 0.004, 0), top, ...keys, redLight);
  machine.userData.signals = [redLight];   // the one part the model keeps: the blinking light
  heroes.machine = machine;   // a Meshy model that loses polygons with every tape erased
  thing('machine', 'The answering machine', machine, { hit: { size: [0.3, 0.22, 0.4] }, spot: { pos: [1.7, 1.5, 1.65], look: [2.7, 0.82, 1.65] } });

  // ---------- phone table, tucked into the corner past the sideboard ----------
  // the table is a Meshy sidetable when it loads; the handset stays
  // procedural and moves itself onto whatever surface is there
  const phoneTable = group(2.45, 0, hz - 0.42, box(0.5, 0.7, 0.36, woodD, 0, 0.35, 0));
  root.add(phoneTable);
  const phone = group(2.45, 0, hz - 0.42, box(0.24, 0.07, 0.2, M(0xd8cfae), 0, 0.735, 0), box(0.28, 0.05, 0.07, M(0xcdc3a2), 0, 0.8, 0), box(0.07, 0.04, 0.09, M(0xcdc3a2), -0.12, 0.775, 0), box(0.07, 0.04, 0.09, M(0xcdc3a2), 0.12, 0.775, 0));
  thing('phone', 'The landline', phone, { hit: { size: [0.55, 0.95, 0.42] }, spot: { pos: [2.05, 1.45, 1.8], look: [2.45, 0.85, 2.6] } });
  root.add(box(0.2, 0.13, 0.008, M(0xf3e17a), 1.9, 1.12, hz - 0.008));

  const sw = group(0.26, 1.25, hz - 0.012, box(0.09, 0.13, 0.014, cream, 0, 0, 0), box(0.025, 0.04, 0.02, metal, 0, 0, -0.012));
  thing('mainswitch', 'The main light switch', sw, { hit: { size: [0.22, 0.26, 0.1], at: [0, 0, 0] }, spot: { pos: [0.26, 1.45, 1.6], look: [0.26, 1.25, 3] } });

  // ---------- the door that was once your room, and the way out ----------
  // a second door on the south wall so the house is more than this room and his.
  const door2 = group(-1.8, 0, hz - 0.035);
  door2.add(
    box(0.9, 2.08, 0.055, woodD, 0, 1.04, 0),
    box(0.6, 0.8, 0.02, wood, 0, 1.42, 0.032),
    box(0.6, 0.55, 0.02, wood, 0, 0.5, 0.032),
    box(1.0, 0.11, 0.09, wood, 0, 2.14, -0.01),
    box(0.1, 2.14, 0.09, wood, -0.5, 1.07, -0.01),
    box(0.1, 2.14, 0.09, wood, 0.5, 1.07, -0.01),
    cyl(0.026, 0.026, 0.06, brass, 0.32, 1.0, 0.05),
  );
  door2.children[6].rotation.x = Math.PI / 2;
  thing('yourdoor', 'The door to your old room', door2, { hit: { size: [1.0, 2.1, 0.2], at: [0, 1.05, 0] }, spot: { pos: [-1.55, 1.45, 1.8], look: [-1.8, 1.2, 3] } });

  // the front door: a recessed dark entryway, ajar on black, under the coats
  const entry = group(1.0, 0, hz - 0.02);
  entry.add(
    box(1.0, 2.15, 0.02, M(0x08090b), 0, 1.07, 0.02),
    box(0.9, 2.06, 0.05, woodD, -0.03, 1.03, 0.075, -0.09),
    box(1.06, 0.12, 0.14, woodD, 0, 2.16, 0.05),
    box(0.11, 2.16, 0.14, woodD, -0.53, 1.08, 0.05),
    box(0.11, 2.16, 0.14, woodD, 0.53, 1.08, 0.05),
    cyl(0.024, 0.024, 0.07, brass, 0.3, 1.0, 0.12),
  );
  entry.children[5].rotation.x = Math.PI / 2;
  thing('entry', 'The front door', entry, { hit: { size: [1.1, 2.15, 0.25], at: [0, 1.05, 0.05] }, spot: { pos: [1.0, 1.45, 1.75], look: [1.0, 1.25, 3] } });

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
  // its buttons are targets of their own: the game can ask for a finger on REC
  const recSpot = { pos: [-0.42, 1.22, 1.72], look: [-0.57, 0.55, 1.14] };
  for (const [id, at, label] of [
    ['rec:rec', [-0.08, 0.1, 0.07], 'The red REC button'],
    ['rec:play', [-0.035, 0.1, 0.07], 'The play button'],
  ]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), new THREE.MeshBasicMaterial({ visible: false }));
    h.position.set(...at);
    h.userData.thing = id;
    heroes.recorder.add(h);
    things.set(id, { id, label, node: h, spot: recSpot });
  }
  heroes.pills.position.set(0.05, 0.467, 1.22);
  thing('pills', 'The pill organiser', heroes.pills, { hit: { size: [0.38, 0.14, 0.14] }, spot: { pos: [0.1, 1.2, 1.9], look: [0.1, 0.46, 1.15] } });
  const checklist = group(0.15, 0.467, 0.99, box(0.2, 0.01, 0.26, M(0x8a6a44), 0, 0.005, 0), box(0.17, 0.004, 0.22, ivory, 0, 0.013, 0.01), box(0.07, 0.012, 0.025, metal, 0, 0.017, -0.1));
  checklist.rotation.y = 0.3;
  thing('checklist', 'The care-home checklist', checklist, { hit: { size: [0.22, 0.12, 0.28] }, spot: { pos: [0.2, 1.2, 1.75], look: [0.15, 0.46, 0.98] } });

  heroes.rug.position.set(-0.4, 0, 0.1);
  root.add(heroes.rug);

  // ---------- kitchen row on the west wall: fridge, stove, cabinet ----------
  const fridgeTex = drawnTex(128, 256, (g, w, h) => {
    g.fillStyle = '#c4c7bd'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(80,74,58,${Math.random() * 0.14})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = 'rgba(60,54,42,0.6)'; g.fillRect(0, h - 30, w, 30);           // grime at the feet
    g.fillStyle = '#7e8178'; g.fillRect(Math.round(w * 0.76), 8, 4, h - 16);   // door seam
    g.fillStyle = '#5f625b'; g.fillRect(Math.round(w * 0.76) + 4, 8, 2, h - 16);
    g.fillStyle = '#9a9d94'; g.fillRect(8, Math.round(h * 0.36), w - 16, 4);   // freezer split
    g.fillStyle = '#565a52'; g.fillRect(Math.round(w * 0.1), Math.round(h * 0.28), 7, Math.round(h * 0.24)); // handle
    g.fillStyle = '#e4e7de'; g.fillRect(Math.round(w * 0.1) - 3, Math.round(h * 0.28), 3, Math.round(h * 0.24));
    g.fillStyle = '#8b5e3c'; g.fillRect(Math.round(w * 0.42), Math.round(h * 0.14), 20, 8); // faded brand badge
  });
  const enamel = M(0xbfc2ba);
  const fridgeFace = new THREE.MeshLambertMaterial({ map: fridgeTex.tex });
  const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.75, 0.66),
    [enamel, enamel, enamel, enamel, enamel, fridgeFace]);
  fridgeBody.position.set(0, 0.875, 0);
  const fridge = group(-hx + 0.28, 0, 2.45, fridgeBody, box(0.03, 0.5, 0.03, metal, 0.36, 1.2, -0.28));
  fridge.rotation.y = -Math.PI / 2;   // front faces the room
  root.add(fridge);
  const boardTex = drawnTex(96, 72, (g, w, h, word = '') => {
    g.fillStyle = '#e6e4da'; g.fillRect(0, 0, w, h);
    for (const [x, y, c] of [[6, 6, '#f3e17a'], [36, 8, '#cfd3d6'], [66, 6, '#e9e7de'], [10, 34, '#d9cf7a'], [52, 36, '#bcd0da']]) {
      g.fillStyle = c; g.fillRect(x, y, 24, 18);
      g.fillStyle = '#555'; for (let i = 0; i < 3; i++) g.fillRect(x + 3, y + 5 + i * 4, 17, 1);
    }
    g.fillStyle = '#222'; g.font = 'bold 13px Courier New'; g.fillText(word, 8, 68);
  });
  const board = group(-hx + 0.02, 1.35, 1.75, plane(0.5, 0.4, psxify(new THREE.MeshLambertMaterial({ map: boardTex.tex })), 0, 0, 0, Math.PI / 2));
  thing('whiteboard', 'The whiteboard', board, { hit: { size: [0.1, 0.5, 0.6], at: [0, 0, 0] }, spot: { pos: [-1.7, 1.5, 1.75], look: [-2.95, 1.35, 1.75] } });
  const counter = group(-hx + 0.3, 0, 0.9, box(0.56, 0.86, 0.9, M(0x6f7a6c), 0, 0.43, 0), box(0.6, 0.04, 0.94, cream, 0, 0.88, 0));
  root.add(counter);
  // the cabinet's top drawer: a front flush over the model's own, and behind
  // it a tray that slides out with the menus and the bagged tape in it
  const kfront = M(0x2f2419), ktray = M(0x4a3826);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), brass);
  knob.position.set(0.032, 0, 0);
  const menu = (x, z, ry, col) => { const m = box(0.27, 0.004, 0.2, M(col), x, -0.055, z); m.rotation.y = ry; return m; };
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.062), new THREE.MeshBasicMaterial({ color: 0xdfe8ec, transparent: true, opacity: 0.32 }));
  bag.position.set(-0.13, -0.044, 0.09);
  const kdrawer = group(-2.454, 0.47, 0.9,
    box(0.022, 0.16, 0.55, kfront, 0.011, 0, 0), knob,
    box(0.38, 0.01, 0.5, ktray, -0.19, -0.065, 0), box(0.38, 0.11, 0.01, ktray, -0.19, -0.015, 0.25), box(0.38, 0.11, 0.01, ktray, -0.19, -0.015, -0.25), box(0.01, 0.11, 0.5, ktray, -0.375, -0.015, 0),
    menu(-0.2, -0.08, 0.12, 0xd9cfb4), menu(-0.17, -0.02, -0.08, 0xc9b25a),
    box(0.052, 0.009, 0.034, M(0x2a2622), -0.13, -0.046, 0.09), bag);
  kdrawer.userData.closedX = -2.454;
  thing('kitchendrawer', 'The kitchen drawer', kdrawer, { hit: { size: [0.06, 0.2, 0.58], at: [0.02, 0, 0] }, spot: { pos: [-1.55, 1.3, 0.9], look: [-2.3, 0.45, 0.9] } });
  // a chipped enamel stovetop kettle, eight-sided like everything else here:
  // turned body, spout to the room, a bakelite handle over the lid. cream
  // enamel with a green band, black where it's chipped, brown with years of
  // gas flame at the bottom, a rust run under the spout
  const kettleEnamel = drawnTex(32, 32, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 32);   // v runs base (top of canvas) to lid
    grad.addColorStop(0, '#3a2a1c'); grad.addColorStop(0.18, '#8a7a5e'); grad.addColorStop(0.3, '#d8cfb4'); grad.addColorStop(1, '#e2dac2');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#4f6a4a'; g.fillRect(0, 13, 32, 3);                     // the band
    g.fillStyle = 'rgba(40,30,20,.35)'; for (let x = 0; x < 32; x += 4) g.fillRect(x, 0, 1, 32);   // the facets catch light
    for (const [x, y, w, h] of [[5, 20, 2, 2], [17, 9, 3, 2], [26, 24, 2, 1], [11, 27, 1, 2], [22, 17, 2, 2]]) { g.fillStyle = '#16120e'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(120,70,30,.6)'; g.fillRect(x, y + h, w, 1); }
    g.fillStyle = 'rgba(130,70,30,.45)'; g.fillRect(2, 14, 2, 9);          // rust under the spout
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(70,55,35,.18)'; g.fillRect((i * 13) % 32, (i * 7) % 32, 1, 1); }
  }).tex;
  const steel = M(0xffffff, { map: kettleEnamel, flatShading: true });
  const kbody = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.085, 0], [0.096, 0.03], [0.09, 0.11], [0.066, 0.16], [0.036, 0.178], [0.03, 0.19], [0, 0.19]].map(([r, y]) => new THREE.Vector2(r, y)), 8), steel);
  const spout = cyl(0.011, 0.021, 0.13, steel, 0.1, 0.085, 0, 6);
  spout.rotation.z = -0.85;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.011, 4, 8, Math.PI), M(0x1a1612, { flatShading: true }));
  handle.position.y = 0.19;
  handle.rotation.y = Math.PI / 2;
  const kettle = group(-2.6, 0.885, 1.79, kbody, spout, handle, cyl(0.016, 0.016, 0.022, black, 0, 0.2, 0, 6));
  root.add(kettle);

  // ---------- memory-only dressing ----------
  const dust = group(0, 0, 0);
  const sheet = M(0xffffff, { map: drawnTex(32, 32, (g) => {
    g.fillStyle = '#b9b3a3'; g.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 32; i++) { const k = Math.sin(i * 0.8) + Math.sin(i * 0.31 + 2) * 0.7; g.fillStyle = `rgba(${k > 0 ? '250,246,232' : '24,22,18'},${Math.min(0.42, Math.abs(k) * 0.22)})`; g.fillRect(i, 0, 1, 32); }
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${90 + (i % 3) * 20},${80 + (i % 3) * 14},60,.18)`; g.fillRect((i * 7) % 31, (i * 13) % 29, 2 + (i % 3), 2); }
    g.fillStyle = 'rgba(110,95,60,.22)'; g.fillRect(4, 22, 11, 6); g.fillRect(20, 4, 6, 5);
  }).tex, side: THREE.DoubleSide });
  // a cloth swept along one axis over a cross-section, rumpled: profile is
  // [[across, up], ...] points; it runs from a to b along x (or z)
  const clothOver = (profile, a, b, alongZ, seg = 14) => {
    const pos = [], uv = [], idx = [];
    const rows = profile.length;
    let run = 0;
    const len = profile.map((p, i) => (run += i ? Math.hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1]) : 0));
    for (let i = 0; i <= seg; i++) {
      const t = a + ((b - a) * i) / seg;
      profile.forEach(([c, y], j) => {
        // wrinkles: soft ridges across the run, and a sag between the ends
        const w = Math.sin(t * 23 + j * 1.7) * 0.012 + Math.sin(t * 9 - j) * 0.008 - Math.sin((i / seg) * Math.PI) * 0.015 * (j > 0 && j < rows - 1 ? 1 : 0);
        pos.push(...(alongZ ? [c + w, y + w * 0.5, t] : [t, y + w * 0.5, c + w]));
        uv.push((i / seg) * 2, len[j] * 2.5);
      });
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < rows - 1; j++) {
      const q = i * rows + j;
      idx.push(q, q + rows, q + 1, q + 1, q + rows, q + rows + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, sheet);
  };
  const sheetPiece = (w, h, d, x, y, z, ry = 0, rx = 0, rz = 0) => { const m = box(w, h, d, sheet, x, y, z, ry); m.rotation.x = rx; m.rotation.z = rz; return m; };
  // the sofa's sheet is half dragged off: still over the left end of the back,
  // and the rest of it slumped on the floor
  // where he pulled it. the sofa's own fabric shows everywhere else
  const sz = hz - 0.55;   // the sofa's z; its back runs sz+0.2..sz+0.4, 0.35..0.9 high
  dust.add(
    // over the back, from where it was pulled down the front, across the top, down behind
    clothOver([[sz + 0.12, 0.47], [sz + 0.19, 0.7], [sz + 0.2, 0.89], [sz + 0.25, 0.915], [sz + 0.36, 0.915], [sz + 0.415, 0.86], [sz + 0.43, 0.6]], -1.62, -0.62, false),
    sheetPiece(0.9, 0.05, 0.6, 0.62, 0.025, sz - 0.62, 0.3),            // the dragged-off rest, in a heap
    sheetPiece(0.5, 0.09, 0.4, 0.48, 0.05, sz - 0.5, -0.4),
    box(0.86, 1.1, 0.7, sheet, -2.2, 0.55, -2.45),                      // the television, under one too
    box(0.55, 0.55, 0.55, M(0x8a7050), 0.9, 0.28, -0.2), box(0.45, 0.4, 0.45, M(0x8a7050), 1.0, 0.76, -0.15, 0.4));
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
  lights.lamp.position.set(2.45, 1.45, -2.42);
  lights.tv.position.set(-1.9, 0.9, -1.9);
  lights.hall.position.set(-0.3, 1.9, 0);
  hall.add(lights.hall);
  scene.add(lights.ambient, lights.main, lights.lamp, lights.tv);

  // ---------- Meshy furniture: swaps the box stand-ins when the GLBs land ----------
  // manifest.furniture: { "<id>": { "file": "furn/x.glb", "height": 1.2,
  //   "at": [x, y, z], "rotY": 0 } }. The model is scaled to `height` and put
  //   at `at`; the stand-in meshes listed here hide, but their thing() hitbox
  //   and spot keep working. The light the lamp casts isn't part of the model.
  const standins = {
    lamp: lamp, curtains: curtains, phone: phone, phoneTable: phoneTable,
    table: table, mantel: mantel, winFrame: winFrame, counter: counter,
    tvBody: tvBody, radioBody: radioBody,
  };
  const furn = { nodes: new Map() };
  (async () => {
    let manifest;
    try {
      const r = await fetch('./models/manifest.json');
      if (!r.ok) return;
      manifest = await r.json();
    } catch { return; }
    const specs = manifest.furniture ?? {};
    const loader = new GLTFLoader();
    for (const [id, spec] of Object.entries(specs)) {
      if (!spec.file || !spec.at) continue;
      try {
        const gltf = await loader.loadAsync(`./models/${spec.file}`);
        const model = gltf.scene;
        model.traverse((c) => {
          if (!c.isMesh) return;
          const map = c.material.map ?? null;
          if (map) { map.magFilter = THREE.NearestFilter; map.needsUpdate = true; }
          c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : c.material.color }));
          c.traverse((n) => { n.userData.thing = spec.thing ?? id; });
        });
        const bb = new THREE.Box3().setFromObject(model);
        const size = bb.getSize(new THREE.Vector3());
        const s = spec.height ? (spec.height / Math.max(size.y, 0.01)) * (spec.scale ?? 1) : (spec.scale ?? 1);
        model.scale.setScalar(s);
        bb.setFromObject(model);
        const c = bb.getCenter(new THREE.Vector3());
        const wrap = new THREE.Group();
        wrap.add(model);
        model.position.set(-c.x, -bb.min.y, -c.z);
        wrap.position.set(...spec.at);
        wrap.rotation.y = spec.rotY ?? 0;
        wrap.traverse((n) => { n.userData.thing = spec.thing ?? id; });
        root.add(wrap);
        furn.nodes.set(id, wrap);
        // a piece with a label is a thing you can walk over to and look at
        if (spec.label && !things.has(spec.thing ?? id)) {
          const tid = spec.thing ?? id;
          const look = [spec.at[0], spec.at[1] + (spec.height ?? 0.6) * 0.6, spec.at[2]];
          const face = spec.face ?? [0, 0, 1];
          const spot = { pos: [look[0] + face[0] * 1.35, 1.45, look[2] + face[2] * 1.35], look };
          things.set(tid, { id: tid, label: spec.label, node: wrap, spot });
        }
        // the boxes it replaces go away; the invisible hitbox stays for picking
        for (const node of [spec.hides].flat().filter(Boolean)) {
          const stand = standins[node] ?? things.get(node)?.node;
          stand?.traverse((m) => { if (m.isMesh && m.material.visible !== false) m.visible = false; });
        }
      } catch (e) { console.warn('furniture', id, e.message); }
    }
  })();

  return {
    root, things, heroes, lights, sil, crt, bars, hall, hallBody, door, leaf, glass, glassMat, underLight, curtains: [cl, cr], draw, cloth, shade, sky,
    dialLight, drawer, kdrawer, redLight, dust, boardTex, board, checklist, kettle, monitor, piano, pkeys, thing, furn, table,
    dress, dressEra, tv,
  };
}
