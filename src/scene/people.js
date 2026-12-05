// Character slots for when the models arrive: father, mother, player,
// caretaker. Add them to public/models/manifest.json under "people" and they
// appear at named anchors; until then nothing changes and the frosted-glass
// silhouette keeps standing in for him.
//
// manifest.json: { "people": { "father": {
//   "file": "father.glb", "height": 1.72, "rotY": 1.5708,
//   "clips": { "idle": "Idle", "hum": "Hum", "shuffle": "Walk" } } } }
//
// "file" may be a list for LODs by wear, same ladder as the heroes. Clips map
// our names to the GLB's own animation names; the first clip plays as idle.
// height scales the model so all four land at believable sizes.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { psxify, drawnTex } from './kit.js';
import { ROOM, HALL } from './room.js';

// flat drawn figures — painted the way the house's other ghosts are
function drawMother(g, w, h) {
  g.clearRect(0, 0, w, h);
  const cx = w / 2;
  g.fillStyle = '#3d3428';                                     // hair, the loose bun
  g.beginPath(); g.arc(cx, h * 0.11, w * 0.16, 0, 7); g.fill();
  g.beginPath(); g.arc(cx + w * 0.13, h * 0.075, w * 0.07, 0, 7); g.fill();
  g.fillStyle = '#9a8874';                                      // face, warm and half-forgotten
  g.beginPath(); g.ellipse(cx, h * 0.145, w * 0.115, h * 0.075, 0, 0, 7); g.fill();
  g.fillStyle = '#5a4a3c';                                      // cardigan, off the shoulders
  g.beginPath();
  g.moveTo(cx - w * 0.3, h * 0.32); g.lineTo(cx - w * 0.18, h * 0.2); g.lineTo(cx + w * 0.18, h * 0.2);
  g.lineTo(cx + w * 0.3, h * 0.32); g.lineTo(cx + w * 0.26, h * 0.55); g.lineTo(cx - w * 0.26, h * 0.55);
  g.closePath(); g.fill();
  g.fillStyle = '#6b5a52';                                      // the housedress under it
  g.beginPath();
  g.moveTo(cx - w * 0.2, h * 0.28); g.lineTo(cx + w * 0.2, h * 0.28);
  g.lineTo(cx + w * 0.34, h * 0.97); g.lineTo(cx - w * 0.34, h * 0.97);
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(230,210,190,0.5)';                        // the faded print
  for (let i = 0; i < 40; i++) g.fillRect(cx - w * 0.3 + Math.random() * w * 0.6, h * 0.35 + Math.random() * h * 0.55, 2, 2);
}

// Where each person can stand, in room coordinates. Anchors take the hall
// group so 'threshold' and 'hall' track the long hall as it stretches.
const ANCHORS = {
  threshold: { pos: (hall) => [-ROOM.W / 2 - (hall?.scale.x ?? HALL.min) + 0.45, 0, -0.7], rotY: -Math.PI / 2 },  // in his doorway, facing the room
  hall:      { pos: (hall) => [-ROOM.W / 2 - (hall?.scale.x ?? HALL.min) - 0.6, 0, -0.7], rotY: -Math.PI / 2 },   // inside his room
  piano:     { pos: () => [0, 0, -2.0], rotY: Math.PI },                       // at the keys, facing out
  sofa:      { pos: () => [-0.55, 0, 2.3], rotY: Math.PI },
  kitchen:   { pos: () => [-2.1, 0, 1.6], rotY: Math.PI / 2 },                 // by the counter
  porch:     { pos: () => [2.2, 0, 2.4], rotY: Math.PI * 0.75 },               // caretaker at the door
  centre:    { pos: () => [0, 0, 0.3], rotY: Math.PI },
};

export class People {
  constructor(scene) {
    this.scene = scene;
    this.persons = new Map();   // id -> { root, mixer, actions, current }
    this.loaded = 0;
    this._hall = null;          // set by world so 'hall' anchors track the long hall
  }

  async load() {
    let manifest;
    try {
      const r = await fetch('./models/manifest.json');
      if (!r.ok) return;
      manifest = await r.json();
    } catch { return; }
    const specs = manifest.people ?? {};
    const loader = new GLTFLoader();
    await Promise.all(Object.entries(specs).map(async ([id, spec]) => {
      if (spec.sprite === 'mother') {
        const ht = spec.height ?? 1.64;
        const sh = drawnTex(48, 96, (g, w, h, sway = 0) => { g.save(); g.translate(sway * w * 0.02, 0); drawMother(g, w, h); g.restore(); });
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ht * 0.5, ht),
          new THREE.MeshBasicMaterial({ map: sh.tex, color: 0xb0a696, transparent: true, side: THREE.DoubleSide }));
        mesh.position.y = ht / 2;
        const root = new THREE.Group();
        root.add(mesh);
        root.visible = false;
        this.scene.add(root);
        this.persons.set(id, { root, mixer: null, actions: new Map(), clipNames: {}, current: null, sprite: sh });
        this.loaded++;
        return;
      }
      if (!spec.file) return;
      try {
        const gltf = await loader.loadAsync(`./models/${Array.isArray(spec.file) ? spec.file[0] : spec.file}`);
        const model = gltf.scene;
        model.traverse((c) => {
          if (!c.isMesh) return;
          const old = c.material;
          const map = old.map ?? null;
          if (map) { map.magFilter = THREE.NearestFilter; map.needsUpdate = true; }
          c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : old.color }));
          c.frustumCulled = false;
        });
        // ground it at y=0, scale to the asked-for height
        const bb = new THREE.Box3().setFromObject(model);
        const size = bb.getSize(new THREE.Vector3());
        const s = (spec.height ?? 1.7) / Math.max(size.y, 0.01);
        model.scale.setScalar(s);
        model.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
        const root = new THREE.Group();
        root.add(model);
        root.visible = false;
        root.rotation.y = spec.rotY ?? 0;
        this.scene.add(root);
        const mixer = gltf.animations?.length ? new THREE.AnimationMixer(model) : null;
        const actions = new Map();
        for (const clip of gltf.animations ?? []) actions.set(clip.name, mixer.clipAction(clip));
        this.persons.set(id, { root, mixer, actions, clipNames: spec.clips ?? {}, current: null });
        this.loaded++;
      } catch (e) { console.warn('person', id, e.message); }
    }));
  }

  has(id) { return this.persons.has(id); }

  show(id, anchor = 'centre', clip = null) {
    const p = this.persons.get(id);
    if (!p) return;
    const a = ANCHORS[anchor];
    if (a) {
      p.root.position.set(...a.pos(this._hall));
      p.root.rotation.y = a.rotY;
      p.anchor = anchor;
    }
    p.root.visible = true;
    if (clip) this.clip(id, clip);
  }

  // put someone at exact room coordinates facing a point (the blame scene)
  place(id, pos, face, clip = 'idle') {
    const p = this.persons.get(id);
    if (!p) return false;
    p.root.position.set(...pos);
    p.root.rotation.y = Math.atan2(face[0] - pos[0], face[2] - pos[2]);
    p.anchor = 'custom';
    p.userManaged = true;
    p.root.visible = true;
    if (clip) this.clip(id, clip);
    return true;
  }

  hide(id) { const p = this.persons.get(id); if (p) p.root.visible = false; }
  visible(id) { return this.persons.get(id)?.root.visible ?? false; }
  setVisible(id, on) { const p = this.persons.get(id); if (p) p.root.visible = on; }

  clip(id, name, fade = 0.6) {
    const p = this.persons.get(id);
    if (!p?.mixer || p.current === name) return;
    const target = p.clipNames[name] ?? name;
    const action = p.actions.get(target) ?? (name === 'idle' ? p.actions.values().next().value : null);
    if (!action) return;
    const prev = p.current && p.actions.get(p.clipNames[p.current] ?? p.current);
    action.reset().fadeIn(fade).play();
    if (prev && prev !== action) prev.fadeOut(fade);
    p.current = name;
  }

  update(dt, view = {}) {
    this._t = (this._t ?? 0) + dt;
    for (const [id, p] of this.persons) {
      p.mixer?.update(dt);
      if (p.sprite && p.root.visible) {
        if ((this._s ??= 0) < this._t - 0.12) { this._s = this._t; p.sprite.redraw(Math.sin(this._t * 0.9)); }
        p.root.children[0].rotation.y = Math.sin(this._t * 0.35) * 0.06;
      }
      // the hall stretches with his agitation: anyone anchored there keeps up
      if (p.root.visible && (p.anchor === 'hall' || p.anchor === 'threshold') && this._hall) {
        const a = ANCHORS[p.anchor];
        p.root.position.x = a.pos(this._hall)[0];
      }
    }
    // the father slot belongs to his door until the story says otherwise
    if (this.persons.has('father')) {
      const f = this.persons.get('father');
      if (!f.userManaged) {
        if (view.doorOpen && !f.root.visible) { this.show('father', 'threshold', 'idle'); }
        if (!view.doorOpen && f.root.visible && f.anchor === 'threshold') f.root.visible = false;
      }
    }
  }
}
