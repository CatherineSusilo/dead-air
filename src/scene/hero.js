// The house forgets. Each hero object loses geometry as Wear rises. With Meshy
// files listed in public/models/manifest.json it steps down the six-mesh remesh
// ladder; with the primitive stand-ins it sheds its smallest parts instead.
//
// manifest.json: { "heroes": { "<id>": { "lods": ["a.glb", ...6],
//   "eras": { "a8": "b.glb" }, "rotX": 0, "rotY": 0, "signals": [x, y, z] } } }
// A file may repeat in "lods". Some stand-in parts carry the story (the red
// record light, the platter, the comb, the clock face, the photo): they stay
// on top of the model, nudged by "signals".
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { psxify, M } from './kit.js';
import { songStage } from '../game/state.js';

function visibleBox(node) {
  node.updateWorldMatrix(true, true);
  const inv = node.matrixWorld.clone().invert();
  const bb = new THREE.Box3();
  node.traverse((c) => {
    if (!c.isMesh || c.material.visible === false) return;
    c.geometry.computeBoundingBox();
    bb.union(c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld).applyMatrix4(inv));
  });
  return bb;
}

function psxMaterials(model) {
  model.traverse((c) => {
    if (!c.isMesh) return;
    const old = c.material;
    const map = old.map ?? null;
    if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter; map.needsUpdate = true; }
    c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : old.color }));
  });
}

export class Heroes {
  constructor(heroes) {
    this.heroes = heroes;
    this.level = -1;
    this.era = 'now';
    this.models = {};
    this.loaded = 0;
    // remember each stand-in's parts, biggest first
    this.parts = {};
    for (const [id, g] of Object.entries(heroes)) {
      const meshes = [];
      g.traverse((c) => { if (c.isMesh && c.material.visible !== false) meshes.push(c); });
      meshes.forEach((m) => { m.geometry.computeBoundingSphere(); });
      this.parts[id] = meshes.sort((a, b) => b.geometry.boundingSphere.radius - a.geometry.boundingSphere.radius);
    }
  }

  async load() {
    let manifest;
    try {
      const r = await fetch('./models/manifest.json');
      if (!r.ok) return;
      manifest = await r.json();
    } catch { return; }
    const loader = new GLTFLoader();
    const get = (file) => loader.loadAsync(`./models/${file}`).then((g) => g.scene).catch((e) => { console.warn('model', file, e.message); return null; });
    const entries = Object.entries(manifest.heroes ?? {}).flatMap(([id, spec]) => (id === 'photo' ? [[id, spec], ['photoShelf', spec]] : [[id, spec]]));
    await Promise.all(entries.map(async ([id, spec]) => {
      const holder = this.heroes[id];
      if (!holder || !spec.lods?.length) return;
      const target = visibleBox(holder).getSize(new THREE.Vector3());
      const files = [...new Set([...spec.lods, ...Object.values(spec.eras ?? {})])];
      const scenes = await Promise.all(files.map(get));
      const fit = (model) => {
        if (!model) return null;
        psxMaterials(model);
        const wrap = new THREE.Group();
        model.rotation.set(spec.rotX ?? 0, spec.rotY ?? 0, 0, 'YXZ'); // lay it down, then turn it
        model.updateWorldMatrix(true, true);
        const bb = new THREE.Box3().setFromObject(model);
        const size = bb.getSize(new THREE.Vector3());
        const s = Math.max(target.x, target.y, target.z) / Math.max(size.x, size.y, size.z);
        const c = bb.getCenter(new THREE.Vector3());
        model.position.set(-c.x * s, -bb.min.y * s, -c.z * s);
        model.scale.setScalar(s);
        wrap.add(model);
        wrap.visible = false;
        wrap.traverse((n) => { n.userData.thing = holder.userData.thing; });
        holder.add(wrap);
        return wrap;
      };
      if (!scenes[files.indexOf(spec.lods[0])]) return;
      const fitted = new Map(files.map((f, i) => [f, fit(scenes[i])]));
      this.models[id] = {
        lods: spec.lods.map((f) => fitted.get(f)),
        eras: Object.fromEntries(Object.entries(spec.eras ?? {}).map(([k, f]) => [k, fitted.get(f)])),
      };
      const signals = holder.userData.signals ?? [];
      const keeps = (mesh) => signals.some((s) => s === mesh || s.getObjectById(mesh.id));
      this.parts[id].forEach((m) => { m.visible = keeps(m); });
      if (spec.signals) for (const s of signals) s.position.add(new THREE.Vector3(...spec.signals));
      this.loaded++;
    }));
    this._apply();
  }

  setWear(wear) {
    const level = songStage(wear) - 1;
    if (level !== this.level) { this.level = level; this._apply(); }
  }

  setEra(era) { if (era !== this.era) { this.era = era; this._apply(); } }

  _apply() {
    const level = Math.max(0, this.level);
    const past = this.era !== 'now' && this.era !== 'black';
    for (const [id, parts] of Object.entries(this.parts)) {
      const m = this.models[id];
      if (m) {
        const era = past ? m.eras[this.era] : null;
        // memories are whole: a flashback never shows the present's damage
        const pick = era ?? m.lods[past ? 0 : Math.min(level, m.lods.length - 1)] ?? m.lods[0];
        for (const x of [...m.lods, ...Object.values(m.eras)]) if (x) x.visible = x === pick;
        continue;
      }
      if (id.startsWith('photo') || id === 'rug') continue; // the photo smooths its faces instead
      const keep = past ? parts.length : Math.max(1, Math.ceil(parts.length * (1 - level * 0.15)));
      parts.forEach((p, i) => { p.visible = i < keep; });
    }
    if (this.heroes.photo.userData.photo) this.heroes.photo.userData.photo.redraw(past ? 0 : [0, 25, 40, 55, 70, 95][level]);
  }

  // the visible mend: masking tape and yellow thread hold a keepsake together
  mend(ids) {
    for (const id of ids) {
      const g = this.heroes[id];
      if (!g || g.userData.mended) continue;
      const bb = visibleBox(g);
      const size = bb.getSize(new THREE.Vector3());
      const c = bb.getCenter(new THREE.Vector3());
      const tape = new THREE.Mesh(new THREE.BoxGeometry(size.x * 1.06, 0.012, 0.028), M(0xd8c9a0));
      tape.position.set(c.x, bb.max.y + 0.004, c.z);
      tape.rotation.y = 0.35;
      const patch = new THREE.Group();
      patch.add(tape);
      for (let i = -2; i <= 2; i++) {
        const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.006, 0.045), M(0xe8c23c, { emissive: 0x3a2c00 }));
        stitch.position.set(c.x + (i * size.x) / 6, bb.max.y + 0.013, c.z - (i * size.x) / 18);
        stitch.rotation.y = 0.35 + (i % 2 ? 0.4 : -0.4);
        patch.add(stitch);
      }
      patch.traverse((n) => { n.userData.thing = g.userData.thing; });
      g.add(patch);
      g.userData.mended = patch;
    }
  }

  unmend() {
    for (const g of Object.values(this.heroes)) {
      g.userData.mended?.removeFromParent();
      g.userData.mended = null;
    }
  }
}
