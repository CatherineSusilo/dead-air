// The house forgets. Each hero object loses geometry as Wear rises. With Meshy
// files listed in public/models/manifest.json it steps down the six-mesh remesh
// ladder; with the primitive stand-ins it sheds its smallest parts instead.
//
// manifest.json: { "heroes": { "<id>": { "lods": ["a.glb", ...6],
//   "eras": { "a8": "b.jpg" }, "rotX": 0, "rotY": 0, "scale": 1, "stretch": false,
//   "signals": [x, y, z], "signalScale": 1 } } }
// A file may repeat in "lods". An era is either another GLB or, because the
// retextures keep the original UVs, just a colour map for the first mesh.
// Some stand-in parts carry the story (the red
// record light, the platter, the comb, the clock face, the photo): they stay
// on top of the model, nudged by "signals" and sized by "signalScale".
// "stretch" fits the model to the stand-in's box on every axis (flat things).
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

function psxMaterials(model, decay = null) {
  model.traverse((c) => {
    if (!c.isMesh) return;
    const old = c.material;
    const map = old.map ?? null;
    if (map) { map.magFilter = THREE.NearestFilter; map.minFilter = THREE.NearestFilter; map.needsUpdate = true; }
    c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : old.color }), decay);
  });
}

// things that wear away while you use them (the record player as the record
// plays): per hero, the uniforms its materials share
const DECAYS = { recordplayer: { grid: 0.045, texels: 10 }, machine: { grid: 0.045, texels: 10 } };

export class Heroes {
  constructor(heroes) {
    this.heroes = heroes;
    this.level = -1;
    this.erased = 0;
    this.era = 'now';
    this.models = {};
    this.decays = {};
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
    if (manifest.figure) {
      const img = new Image();
      img.onload = () => this.onFigure?.(img, manifest.figure);
      img.src = `./models/${manifest.figure.file}`;
    }
    for (const [name, spec] of Object.entries(manifest.images ?? {})) {
      const img = new Image();
      img.onload = () => this.onImage?.(name, img, spec);
      img.src = `./models/${spec.file}`;
    }
    const loader = new GLTFLoader();
    const get = (file) => loader.loadAsync(`./models/${file}`).then((g) => g.scene).catch((e) => { console.warn('model', file, e.message); return null; });
    const entries = Object.entries(manifest.heroes ?? {}).flatMap(([id, spec]) => (id === 'photo' ? [[id, spec], ['photoShelf', spec]] : [[id, spec]]));
    await Promise.all(entries.map(async ([id, spec]) => {
      const holder = this.heroes[id];
      if (!holder || !spec.lods?.length) return;
      const target = visibleBox(holder).getSize(new THREE.Vector3());
      const isMap = (f) => /\.(jpg|png|webp)$/.test(f);
      const files = [...new Set([...spec.lods, ...Object.values(spec.eras ?? {}).filter((f) => !isMap(f))])];
      const scenes = await Promise.all(files.map(get));
      const decay = DECAYS[id] && (this.decays[id] ??= { amount: { value: 0 }, grid: { value: DECAYS[id].grid }, texels: { value: DECAYS[id].texels } });
      const fit = (model) => {
        if (!model) return null;
        psxMaterials(model, decay);
        const wrap = new THREE.Group();
        model.rotation.set(spec.rotX ?? 0, spec.rotY ?? 0, 0, 'YXZ'); // lay it down, then turn it
        model.updateWorldMatrix(true, true);
        const bb = new THREE.Box3().setFromObject(model);
        const size = bb.getSize(new THREE.Vector3());
        const s = new THREE.Vector3().setScalar(Math.max(target.x, target.y, target.z) / Math.max(size.x, size.y, size.z));
        if (spec.stretch) s.copy(target).divide(size);
        s.multiplyScalar(spec.scale ?? 1);
        const c = bb.getCenter(new THREE.Vector3());
        const centred = new THREE.Group();
        model.position.set(-c.x, -bb.min.y, -c.z);
        centred.add(model);
        centred.scale.copy(s);
        wrap.add(centred);
        wrap.visible = false;
        wrap.traverse((n) => { n.userData.thing = holder.userData.thing; });
        holder.add(wrap);
        return wrap;
      };
      if (!scenes[files.indexOf(spec.lods[0])]) return;
      const fitted = new Map(files.map((f, i) => [f, fit(scenes[i])]));
      for (const f of new Set(Object.values(spec.eras ?? {}).filter(isMap))) {
        const map = await new THREE.TextureLoader().loadAsync(`./models/${f}`).catch(() => null);
        if (!map) { console.warn('texture', f); continue; }
        Object.assign(map, { flipY: false, colorSpace: THREE.SRGBColorSpace, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter });
        const copy = fitted.get(spec.lods[0]).clone();
        const material = psxify(new THREE.MeshLambertMaterial({ map }));
        copy.traverse((n) => { if (n.isMesh) n.material = material; });
        copy.visible = false;
        holder.add(copy);
        fitted.set(f, copy);
      }
      this.models[id] = {
        lods: spec.lods.map((f) => fitted.get(f)),
        eras: Object.fromEntries(Object.entries(spec.eras ?? {}).map(([k, f]) => [k, fitted.get(f)])),
      };
      const signals = holder.userData.signals ?? [];
      const fixed = holder.userData.fixed ?? []; // kept too, but placed by the game
      const keeps = (mesh) => [...signals, ...fixed].some((s) => s === mesh || s.getObjectById(mesh.id));
      // kept parts keep whatever visibility the game gave them (the record
      // player's meter starts hidden until the tuning moment needs it)
      this.parts[id].forEach((m) => { if (!keeps(m)) m.visible = false; });
      for (const s of signals) {
        if (spec.signals) s.position.add(new THREE.Vector3(...spec.signals));
        if (spec.signalScale) s.scale.multiply(new THREE.Vector3(...[spec.signalScale].flat().length === 3 ? spec.signalScale : [spec.signalScale, spec.signalScale, spec.signalScale]));
      }
      this.loaded++;
    }));
    this._apply();
  }

  // 0 whole .. 1 worn to blocks
  decay(id, k) { const d = this.decays[id]; if (d) d.amount.value = Math.max(0, Math.min(1, k)); }

  // the answering machine wears with each message erased from it: 4000 tris,
  // then 600, 150, 100, and blockier each time
  setErased(n) {
    n = Math.max(0, Math.min(3, n));
    if (n === this.erased) return;
    this.erased = n;
    this._apply();
  }

  setWear(wear) {
    const level = songStage(wear) - 1;
    if (level !== this.level) { this.level = level; this._apply(); }
  }

  setEra(era) { if (era !== this.era) { this.era = era; this._apply(); } }

  _apply() {
    const level = Math.max(0, this.level);
    this.decay('machine', [0, 0.3, 0.6, 0.9][this.erased]);
    const past = this.era !== 'now' && this.era !== 'black';
    for (const [id, parts] of Object.entries(this.parts)) {
      const m = this.models[id];
      const lv = id === 'machine' ? [0, 2, 4, 5][this.erased] : level;
      if (m) {
        const era = past ? m.eras[this.era] : null;
        // memories are whole: a flashback never shows the present's damage
        const pick = era ?? m.lods[past ? 0 : Math.min(lv, m.lods.length - 1)] ?? m.lods[0];
        for (const x of [...m.lods, ...Object.values(m.eras)]) if (x) x.visible = x === pick;
        continue;
      }
      if (id.startsWith('photo') || id === 'rug') continue; // the photo smooths its faces instead
      const keep = past ? parts.length : Math.max(1, Math.ceil(parts.length * (1 - lv * 0.15)));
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
