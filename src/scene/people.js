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
import { reach, aimTo } from './hands.js';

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
  threshold: { pos: (hall) => [-ROOM.W / 2 - (hall?.scale.x ?? HALL.min) + 0.45, 0, -0.7], rotY: Math.PI / 2 },   // in his doorway, facing the room (+x)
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
        this.persons.set(id, { root, mixer, actions, clipNames: spec.clips ?? {}, current: null, height: spec.height ?? 1.7 });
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
    // no rig ships with a pointing clip: 'point' raises the right arm at
    // whatever they face, on top of the idle motion (see _point)
    p.aim = clip === 'point' ? new THREE.Vector3(face[0], face[1] - 0.15, face[2]) : null;
    Object.assign(p, { pointT: 0, headRest: null, twitchAt: null });
    p.root.position.set(...pos);
    p.root.rotation.y = Math.atan2(face[0] - pos[0], face[2] - pos[2]);
    p.anchor = 'custom';
    p.userManaged = true;
    p.root.visible = true;
    if (clip) this.clip(id, clip, p.aim ? 0 : 0.6);
    if (p.aim) p.mixer?.update(0.001);   // take the clip's first frame, then hold it
    return true;
  }

  hide(id) { const p = this.persons.get(id); if (p) p.root.visible = false; }

  // a smudge where the face should be, worn off like a played-out tape: a
  // tiny hand-smeared texture blown up with hard pixels, pinned to the head
  blurFace(id, on = true) {
    const p = this.persons.get(id);
    if (!p) return;
    if (!p.smudge) {
      const head = p.root.getObjectByName('Head');
      if (!head) return;
      const c = Object.assign(document.createElement('canvas'), { width: 9, height: 11 });
      const g = c.getContext('2d');
      for (let x = 0; x < 9; x++) {
        for (let y = 0; y < 11; y++) {
          const d = Math.hypot((x - 4) / 4.6, (y - 5) / 5.6);
          if (d > 1) continue;
          const k = 0.45 + 0.28 * Math.sin(x * 2.3 + y * 0.4) + Math.random() * 0.12;   // vertical runs
          g.fillStyle = `rgba(${120 * k + 22 | 0},${86 * k + 14 | 0},${70 * k + 10 | 0},${d > 0.8 ? 0.75 : 1})`;
          g.fillRect(x, y, 1, 1);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.magFilter = tex.minFilter = THREE.NearestFilter;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0x8a7464, transparent: true, depthTest: false }));
      sprite.renderOrder = 5;
      sprite.scale.set(p.height * 0.1 + 0.07, (p.height * 0.1 + 0.07) * 1.2, 1);
      this.scene.add(sprite);
      p.smudge = { sprite, head };
    }
    p.smudge.on = on;
  }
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

  // a man coming apart on a sofa: hunched, rocking, the sobs jolting his
  // shoulders, his hands over his face ('face') or dropped to his knees
  // ('knees', on his thighs). posed over his sit clip; grieve(id, null) lets him go
  grieve(id, mode) {
    const p = this.persons.get(id);
    if (p) { p.grief = mode; p.griefT ??= 0; }
  }

  _grieve(p, dt, still) {
    const b = p.gb ??= Object.fromEntries(['Spine02', 'neck', 'head_end', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'Head', 'LeftLeg', 'RightLeg', 'LeftUpLeg', 'RightUpLeg'].map((n) => [n, p.root.getObjectByName(n)]));
    if (!b.Spine02 || !b.neck || !b.Head) return;
    const t = (p.griefT += dt);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.root.quaternion);
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(p.root.quaternion);   // the model's left
    const up = new THREE.Vector3(0, 1, 0);
    const sob = still ? 0 : Math.max(0, Math.sin(t * 4.6)) ** 6 * (0.5 + 0.5 * Math.sin(t * 0.7)) * 0.12;
    // the sit clip reclines him; aim the spine outright instead of bending
    // its output: up, tipped forward over his knees, rocking, jolted by sobs
    const lean = 0.42 + (still ? 0 : Math.sin(t * 1.9) * 0.1) + sob;
    const along = (a) => up.clone().multiplyScalar(Math.cos(a)).addScaledVector(fwd, Math.sin(a));
    p.root.updateWorldMatrix(true, true);
    aimTo(b.Spine02, b.neck, b.Spine02.getWorldPosition(new THREE.Vector3()).add(along(lean)));
    if (b.head_end) aimTo(b.neck, b.head_end, b.neck.getWorldPosition(new THREE.Vector3()).add(along(lean + 0.45 + sob)));
    const head = b.Head.getWorldPosition(new THREE.Vector3());
    for (const side of ['Left', 'Right']) {
      const out = left.clone().multiplyScalar(side === 'Left' ? 1 : -1);
      const target = p.grief === 'face'
        ? head.clone().addScaledVector(along(lean + 0.45), 0.06).addScaledVector(fwd, 0.1).addScaledVector(out, 0.045)
        : b[side + 'Leg'].getWorldPosition(new THREE.Vector3()).lerp(b[side + 'UpLeg'].getWorldPosition(new THREE.Vector3()), 0.35).add(new THREE.Vector3(0, 0.08, 0));   // on his thighs
      reach(b, side, target, out.clone().add(new THREE.Vector3(0, -1, 0)), null);
    }
  }

  // swing a straightened arm from the shoulder so it runs along `dir`
  _aimArm(arm, fore, hand, dir) {
    if (!arm || !fore) return;
    fore.quaternion.identity();
    hand?.quaternion.identity();
    arm.updateWorldMatrix(true, true);
    const a = arm.getWorldPosition(new THREE.Vector3());
    const now = fore.getWorldPosition(new THREE.Vector3()).sub(a).normalize();
    const world = arm.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(now, dir));
    arm.quaternion.copy(arm.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  }

  // the accusation. no rig ships with one, so it is posed by hand on a body
  // held dead still: the left arm hangs, the right comes up slowly from the
  // side until it points at you and locks there, the head cocked, watching.
  // every few seconds the head jerks, one frame, like a tape skipping.
  _point(p, dt, still) {
    const b = p.bones ??= Object.fromEntries(['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'Head'].map((n) => [n, p.root.getObjectByName(n)]));
    p.pointT += dt;
    const t = p.pointT;
    const out = (arm) => { const v = arm.getWorldPosition(new THREE.Vector3()).sub(p.root.position); v.y = 0; return v.normalize().multiplyScalar(0.12); };
    if (b.LeftArm) this._aimArm(b.LeftArm, b.LeftForeArm, b.LeftHand, out(b.LeftArm).add(new THREE.Vector3(0, -1, 0)).normalize());
    if (b.RightArm) {
      const a = b.RightArm.getWorldPosition(new THREE.Vector3());
      const down = out(b.RightArm).add(new THREE.Vector3(0, -1, 0)).normalize();
      const want = p.aim.clone().sub(a).normalize();
      const k = Math.min(1, Math.max(0, (t - 0.3) / 1.8));
      this._aimArm(b.RightArm, b.RightForeArm, b.RightHand, down.lerp(want, k * k * (3 - 2 * k)).normalize());
    }
    const head = b.Head;
    if (!head) return;
    p.headRest ??= head.quaternion.clone();
    p.twitchAt ??= 2.2 + Math.random() * 1.5;
    let roll = 0.32 * Math.min(1, t / 2.2);
    if (!still && t > p.twitchAt) { roll -= 0.4; if (t > p.twitchAt + 0.08) p.twitchAt = t + 2 + Math.random() * 2.5; }
    head.quaternion.copy(p.headRest);
    head.updateWorldMatrix(true, false);
    const fwd = p.aim.clone().sub(head.getWorldPosition(new THREE.Vector3())).normalize();
    const world = head.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromAxisAngle(fwd, roll));
    head.quaternion.copy(head.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world));
  }

  update(dt, view = {}) {
    this._t = (this._t ?? 0) + dt;
    for (const [id, p] of this.persons) {
      if (p.aim) { if (p.root.visible) this._point(p, dt, view.still); }
      else if (!p.body) p.mixer?.update(dt);   // a driven body (hands.js) holds its pose
      if (p.grief && p.root.visible) this._grieve(p, dt, view.still);
      if (p.smudge) {
        p.smudge.sprite.visible = p.smudge.on && p.root.visible;
        if (p.smudge.sprite.visible) { p.smudge.head.getWorldPosition(p.smudge.sprite.position); p.smudge.sprite.position.y += p.height * 0.06; }
      }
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
