// The duet's last scene, outdoors at nine in the morning: the porch, the path,
// the van at the kerb. Built far from the room (x = OX) so the same scene can
// hold both. Every prop ships twice: a ~300-triangle PSX version and the
// 4000-triangle version the "clarity" cut swaps to.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { psxify, snapUniform } from './kit.js';

export const OX = 80;
// size: [axis, metres]. every prop is scaled by one dimension and stood on the ground
const PROPS = {
  house: { w: 7.5 }, fence: { w: 3.4 }, lamp: { h: 5.2 },
  van_open: { w: 5.4 }, van_shut: { w: 5.4 },
  tree_plane: { h: 10 }, tree_red: { h: 5.2 }, tree_round: { h: 6 },
  house_cream: { w: 8.5 }, house_brown: { w: 8.5 }, house_white: { w: 8.5 },
  flowerbed: { w: 2.4 }, hedge: { w: 3.2 }, picket: { w: 3.2 }, car: { w: 4.1 }, shrub: { h: 1.3 },
};

const noise = (base, spread, size = 64) => {
  const c = Object.assign(document.createElement('canvas'), { width: size, height: size }), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  for (let i = 0; i < size * size * 0.5; i++) {
    const v = Math.floor(Math.random() * spread);
    g.fillStyle = `rgba(${v},${v},${v},0.25)`; g.fillRect(Math.random() * size, Math.random() * size, 1, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// a tiny deterministic scatter so the street is not a stamp
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

export async function buildPorch(scene, people) {
  const root = new THREE.Group();
  root.position.set(OX, 0, 0);
  root.visible = false;
  scene.add(root);
  const fog = new THREE.Fog(0xd2e0ea, 28, 100);

  // ---- ground: lawn everywhere, the road, pavements, the path. Plain (not
  // vertex-snapped) materials at separate heights: snapped coplanar quads shimmer
  const groundMaps = [];
  const flat = (w, d, x, z, tex, y, rep) => {
    const t = tex.clone(); t.repeat.set(...rep); t.needsUpdate = true; groundMaps.push(t);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
    root.add(m);
    return m;
  };
  flat(400, 200, 0, 10, noise('#68923a', 50), 0, [150, 75]);       // lawn, to the horizon
  flat(400, 8.5, 0, 12.65, noise('#44464a', 40), 0.02, [150, 3]);  // the road
  flat(400, 1.5, 0, 7.6, noise('#a8a59d', 40), 0.04, [150, 1]);    // our pavement
  flat(400, 1.5, 0, 17.65, noise('#a8a59d', 40), 0.04, [150, 1]);  // theirs
  flat(1.6, 6.3, 0.4, 3.35, noise('#a09d95', 60), 0.06, [1, 4]);   // the path
  // dappled shade under the street trees: soft dark blotches laid over the road and pavements
  const dapple = (() => {
    const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
    for (let i = 0; i < 70; i++) {
      const x = rnd(i) * 256, y = rnd(i + 50) * 256, r = 10 + rnd(i + 99) * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(20,30,10,0.34)'); gr.addColorStop(1, 'rgba(20,30,10,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(24, 2.2);
    return tx;
  })();
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(400, 11), new THREE.MeshBasicMaterial({ map: dapple, transparent: true, depthWrite: false }));
  shade.rotation.x = -Math.PI / 2; shade.position.set(0, 0.07, 12.4); root.add(shade);
  const kerbMat = new THREE.MeshLambertMaterial({ color: 0xb4b2ab });
  for (const z of [8.4, 16.9]) { const k = new THREE.Mesh(new THREE.BoxGeometry(400, 0.14, 0.2), kerbMat); k.position.set(0, 0.07, z); root.add(k); }
  // ---- light: a low, pale-gold morning sun
  const sun = new THREE.DirectionalLight(0xffe9c4, 1.5);
  sun.position.set(-8, 9, -6);
  root.add(sun, sun.target);
  sun.target.position.set(0, 0, 8);

  // ---- the Meshy props, twice each (PSX and detailed); a prop is loaded once and cloned
  const loader = new GLTFLoader();
  const scenery = [];   // [{ psx, hd }] — everything that swaps with the clean cut
  const normalised = {};
  // the model's seat just inside the door faces the rear: swing it half a turn about its own middle, so it faces the front
  const SEATS = [{ x0: 0.97, x1: 2.05 }];
  const turnSeats = (model, holder) => {
    holder.updateMatrixWorld(true);
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    model.traverse((c) => {
      if (!c.isMesh) return;
      const pos = c.geometry.attributes.position, nor = c.geometry.attributes.normal;
      const inv = c.matrixWorld.clone().invert();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(c.matrixWorld);
        const g = SEATS.find((q) => v.x >= q.x0 && v.x <= q.x1);
        if (!g || v.y < 0.55 || v.y > 2.0 || Math.abs(v.z) > 0.85) continue;
        v.x = g.x0 + g.x1 - v.x; v.z = -v.z;
        pos.setXYZ(i, ...v.applyMatrix4(inv).toArray());
        if (nor) { n.fromBufferAttribute(nor, i); nor.setXYZ(i, -n.x, n.y, -n.z); }
      }
      pos.needsUpdate = true; if (nor) nor.needsUpdate = true;
    });
  };
  const load = async (name, kind) => {
    const gltf = await loader.loadAsync(`./models/porch/${name}_${kind}.glb`);
    const model = gltf.scene;
    model.traverse((c) => {
      if (!c.isMesh) return;
      const map = c.material.map ?? null;
      if (map) { map.magFilter = kind === 'psx' ? THREE.NearestFilter : THREE.LinearFilter; map.needsUpdate = true; }
      c.material = kind === 'psx' ? psxify(new THREE.MeshLambertMaterial({ map })) : new THREE.MeshLambertMaterial({ map });
      c.frustumCulled = false;
    });
    const bb = new THREE.Box3().setFromObject(model), sz = bb.getSize(new THREE.Vector3());
    const spec = PROPS[name];
    const s = spec.h ? spec.h / sz.y : spec.w / Math.max(sz.x, sz.z);
    model.scale.setScalar(s);
    const bb2 = new THREE.Box3().setFromObject(model);
    model.position.set(-(bb2.min.x + bb2.max.x) / 2, -bb2.min.y, -(bb2.min.z + bb2.max.z) / 2);
    const holder = new THREE.Group();
    holder.add(model);
    if (name === 'van_open') turnSeats(model, holder);
    return { holder, size: bb2.getSize(new THREE.Vector3()) };
  };
  const ready = {};
  const need = (name) => (ready[name] ??= Promise.all(['psx', 'hd'].map((k) => load(name, k))).then(([psx, hd]) => ({ psx, hd })).catch((e) => { console.warn('porch', name, e.message); return null; }));
  // put one copy of a prop in the street; s scales it, ry turns it, front=true stands it with its front at z
  const spawn = async (name, { x = 0, z = 0, ry = 0, s = 1, y = 0, front = false } = {}) => {
    const set = await need(name);
    if (!set) return null;
    const pair = {};
    for (const kind of ['psx', 'hd']) {
      const h = set[kind].holder.clone(true);
      h.scale.setScalar(s); h.rotation.y = ry;
      h.position.set(x, y, front ? z - (set[kind].size.z * s) / 2 : z);
      root.add(h); pair[kind] = h;
    }
    scenery.push(pair);
    return pair;
  };

  // our own things, kept by name: the van moves, the door swaps
  const holders = {};
  for (const [name, put] of Object.entries({
    house: (z) => [0, -z / 2 + 0.2], lamp: () => [11, 7.7], van_open: () => [0, 11], van_shut: () => [0, 11],
  })) {
    const set = await need(name);
    if (!set) continue;
    holders[name] = {};
    for (const kind of ['psx', 'hd']) {
      const h = set[kind].holder.clone(true);
      const [x, z] = put(set[kind].size.z);
      h.position.set(x, 0, z); h.rotation.y = PLACE[name.startsWith('van') ? 'van' : name] ?? 0;
      root.add(h); holders[name][kind] = h;
    }
  }

  // ---- the street, as in the reference: trees both sides, bungalows set back behind clipped lawns
  const jobs = [];
  const houses = ['house_cream', 'house_brown', 'house_white'];
  // our side: neighbours either way along the street, fronts level with ours
  [-10, 10, -20.5, 20.5, -31, 31].forEach((x, i) => jobs.push(spawn(houses[i % 3], { x, z: 0.2, front: true, s: 1 + (rnd(i) - 0.5) * 0.1 })));
  // theirs: across the road, facing us
  [-6, 8, -17, 19, -28, 30].forEach((x, i) => jobs.push(spawn(houses[(i + 1) % 3], { x, z: 24, ry: Math.PI, front: true })));
  // hedges and pickets along both front boundaries, flowerbeds and shrubs by the doors
  for (let x = -34; x <= 34; x += 3.3) {
    if (x > -1.6 && x < 2.4) continue;   // our own path
    jobs.push(spawn(Math.abs(x) % 2 < 1 ? 'hedge' : 'picket', { x, z: 5.7, s: 0.7 }));
    jobs.push(spawn('hedge', { x: x + 0.4, z: 19.4, ry: Math.PI }));
  }
  [-10, 10, -20.5, 20.5, -31, 31].forEach((x, i) => {
    jobs.push(spawn('flowerbed', { x: x + 1.5, z: 2.4, s: 1 }));
    jobs.push(spawn('shrub', { x: x - 3.2, z: 1.6, s: 1 + rnd(i + 9) * 0.5 }));
  });
  [-6, 8, -17, 19, -28, 30].forEach((x, i) => jobs.push(spawn('shrub', { x: x + 2.5, z: 21.2, s: 1 + rnd(i + 3) * 0.4 })));
  // street trees, the big planes arching over the road, with the odd red and round one between
  const types = ['tree_plane', 'tree_plane', 'tree_round', 'tree_plane', 'tree_red'];
  for (let i = 0, x = -40; x <= 40; x += 8.2, i++) {
    if (x > -4 && x < 6) continue;   // keep our gate, path and van door clear
    jobs.push(spawn(types[i % types.length], { x, z: 7.9, ry: rnd(i) * 6.28, s: 0.9 + rnd(i + 4) * 0.35 }));
    jobs.push(spawn(types[(i + 2) % types.length], { x: x + 4, z: 17.7, ry: rnd(i + 7) * 6.28, s: 0.9 + rnd(i + 2) * 0.35 }));
  }
  // a parked car or two, ordinary
  jobs.push(spawn('car', { x: 15, z: 15.2, ry: -Math.PI / 2 }));
  await Promise.all(jobs);

  const api = {
    root, holders, clean: false,
    // psx <-> hd, and which van is parked
    refresh() {
      for (const [name, h] of Object.entries(holders)) {
        const door = name === 'van_open' ? api.doorOpen : name === 'van_shut' ? !api.doorOpen : true;
        if (h.psx) h.psx.visible = door && !api.clean;
        if (h.hd) h.hd.visible = door && api.clean;
      }
      for (const p of scenery) { p.psx.visible = !api.clean; p.hd.visible = api.clean; }
    },
    // pale morning haze so the road does not end in a hard line
    haze(on) { scene.fog = on ? fog : null; },
    setDoor(open) { api.doorOpen = open; api.refresh(); },
    setClean(on) {
      api.clean = on;
      snapUniform.value.set(on ? 4000 : innerWidth / innerHeight * 120, on ? 4000 : 120);
      // the people too: smooth their textures, drop the vertex snap
      for (const p of people.persons.values()) p.root.traverse((c) => { if (c.isMesh && c.material.map) { c.material.map.magFilter = on ? THREE.LinearFilter : THREE.NearestFilter; c.material.map.needsUpdate = true; } });
      for (const m of groundMaps) { m.magFilter = on ? THREE.LinearFilter : THREE.NearestFilter; m.needsUpdate = true; }
      api.refresh();
    },
    // the van, as one thing that can drive
    vanNodes: () => Object.values(holders.van_open ? [holders.van_open.psx, holders.van_open.hd, holders.van_shut?.psx, holders.van_shut?.hd] : []).filter(Boolean),
    moveVan(x) { for (const n of api.vanNodes()) n.position.x = x; },
  };
  api.doorOpen = true;
  api.refresh();
  return api;
}

// by-eye orientations, set once the models have been looked at
export const PLACE = { house: 0, fence: 0, lamp: 0, van: 0 };
