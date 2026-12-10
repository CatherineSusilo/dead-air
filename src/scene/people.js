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

  // resolves once every person on disk is loaded (whoever asked first starts it)
  load() { return (this.ready ??= this._load()); }

  async _load() {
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
        // you don't really remember her, or don't want to: a soft shape that
        // always turns to you, drawn blurred and faceless, speckled like old
        // film, fading in and out so she never quite resolves
        const ht = spec.height ?? 1.64;
        const sh = drawnTex(48, 96, (g, w, h, sway = 0) => {
          g.save();
          g.filter = 'blur(1.6px) brightness(2.1) saturate(.45)';   // washed out, like an over-exposed photo
          g.translate(sway * w * 0.03, 0);
          drawMother(g, w, h);
          g.filter = 'none';
          g.globalCompositeOperation = 'source-atop';
          for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,245,225,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 1, 2 + Math.random() * 6); }
          g.restore();
        });
        const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map: sh.tex, color: 0xfff1dc, transparent: true, opacity: 0.7, depthWrite: false }));
        mesh.center.set(0.5, 0);
        mesh.scale.set(ht * 0.55, ht, 1);
        mesh.userData.haze = true;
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
        // the same body dressed and aged differently (father50: the forty-year-
        // old's model in his fifties' colours)
        const skin = spec.texture ? await new THREE.TextureLoader().loadAsync(`./models/${spec.texture}`) : null;
        if (skin) { skin.flipY = false; skin.colorSpace = THREE.SRGBColorSpace; }
        model.traverse((c) => {
          if (!c.isMesh) return;
          const old = c.material;
          const map = skin ?? old.map ?? null;
          if (map) { map.magFilter = THREE.NearestFilter; map.needsUpdate = true; }
          c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : old.color }));
          c.frustumCulled = false;
        });
        // ground it at y=0, scale to the asked-for height
        const bb = new THREE.Box3().setFromObject(model);
        const size = bb.getSize(new THREE.Vector3());
        const s = (spec.height ?? 1.7) / Math.max(size.y, 0.01);
        model.scale.set(s * (spec.girth ?? 1), s, s * (spec.girth ?? 1));   // girth: a heavier build
        model.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
        const root = new THREE.Group();
        root.add(model);
        root.visible = false;
        root.rotation.y = spec.rotY ?? 0;
        this.scene.add(root);
        // the straight bind pose, before any clip bends it: the rig stands
        // people up from this
        model.traverse((n) => { if (n.isBone) n.userData.bindQ = n.quaternion.clone(); });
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

  hide(id) { const p = this.persons.get(id); if (p) { p.root.visible = false; p.rigged = null; p.grief = null; p.walk = null; p.userManaged = false; p.root.scale.setScalar(1); } }

  // walk to a floor point at an old man's pace, turning to go; resolves on
  // arrival, standing, facing `face` if given
  walkTo(id, pos, { speed = 0.45, face = null } = {}) {
    const p = this.persons.get(id);
    if (!p) return Promise.resolve();
    return new Promise((done) => {
      p.walk = { to: new THREE.Vector3(pos[0], 0, pos[2]), speed, face, done };
      this.clip(id, 'walk', 0.4);
    });
  }
  hideAll() { for (const id of this.persons.keys()) this.hide(id); }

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
    const b = p.gb ??= Object.fromEntries(['Spine02', 'neck', 'head_end', 'headfront', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'Head', 'LeftLeg', 'RightLeg', 'LeftUpLeg', 'RightUpLeg'].map((n) => [n, p.root.getObjectByName(n)]));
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
    // his head bowed right down into his hands
    if (b.head_end) aimTo(b.neck, b.head_end, b.neck.getWorldPosition(new THREE.Vector3()).add(along(lean + 0.8 + sob)));
    // his feet flat on the floor in front of the seat, knees up: the sit
    // clip was made for a higher chair and pushed them through the boards
    this._plantFeet(p, fwd, left);
    // his face: in front of the face bone; the hands lie over it, wrists at
    // the chin, fingers up along his brow
    const head = b.Head.getWorldPosition(new THREE.Vector3());
    const face = (b.headfront ?? b.Head).getWorldPosition(new THREE.Vector3());
    const facing = face.clone().sub(head).setY(0).normalize();
    const crown = b.head_end ? b.head_end.getWorldPosition(new THREE.Vector3()).sub(head).normalize() : new THREE.Vector3(0, 1, 0);
    for (const side of ['Left', 'Right']) {
      const out = left.clone().multiplyScalar(side === 'Left' ? 1 : -1);
      if (p.grief === 'face') {
        // wrists together under the chin, palms over the face
        const wrist = face.clone().addScaledVector(facing, 0.07).addScaledVector(out, 0.03).addScaledVector(crown, -0.07);
        reach(b, side, wrist, out.clone().add(new THREE.Vector3(0, -1, 0)), crown.clone().addScaledVector(out, -0.12).addScaledVector(facing, -0.2));
      } else {
        const thigh = b[side + 'Leg'].getWorldPosition(new THREE.Vector3()).lerp(b[side + 'UpLeg'].getWorldPosition(new THREE.Vector3()), 0.35).add(new THREE.Vector3(0, 0.08, 0));
        reach(b, side, thigh, out.clone().add(new THREE.Vector3(0, -1, 0)), null);
      }
    }
  }

  // a light rig over whatever clip is playing, for scenes that need him to
  // act rather than idle: sit or stand up straight (lean: radians forward of
  // upright, null leaves the clip's spine), turn his face to a point (look),
  // and carry each hand to a point (hands.Left / hands.Right; null lets the
  // clip have it). hands travel there, they don't jump. rig(id, null) ends it
  rig(id, opts) {
    const p = this.persons.get(id);
    if (!p) return;
    if (!opts) { p.rigged = null; return; }
    p.rigged ??= { lean: null, look: null, hands: { Left: null, Right: null }, at: {} };
    Object.assign(p.rigged, opts, { hands: { ...p.rigged.hands, ...(opts.hands ?? {}) } });
  }

  // how big someone is in this scene (a memory is a child's-eye size)
  size(id, k = 1) { const p = this.persons.get(id); if (p) p.root.scale.setScalar(k); }

  _rig(p, dt) {
    const r = p.rigged;
    const b = p.rb ??= Object.fromEntries(['Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'headfront', 'head_end', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'RightUpLeg'].map((n) => [n, p.root.getObjectByName(n)]));
    if (!b.Spine02 || !b.neck || !b.Head) return;
    const V = () => new THREE.Vector3();
    // turns are eased: he swings round to a new facing, he doesn't snap
    if (r.yaw !== undefined) {
      const d = Math.atan2(Math.sin(r.yaw - p.root.rotation.y), Math.cos(r.yaw - p.root.rotation.y));
      p.root.rotation.y += d * Math.min(1, dt * 3.2);
    }
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(p.root.quaternion);
    const left = new THREE.Vector3(1, 0, 0).applyQuaternion(p.root.quaternion);
    const up = new THREE.Vector3(0, 1, 0);
    p.root.updateWorldMatrix(true, true);
    // the clip may recline or hunch him: straighten the whole spine to the
    // bind pose, then aim it outright
    if (r.lean !== null) {
      for (const n of ['Spine02', 'Spine01', 'Spine', 'neck', 'Head']) if (b[n]?.userData.bindQ) b[n].quaternion.copy(b[n].userData.bindQ);
      p.root.updateWorldMatrix(true, true);
      const tilt = up.clone().multiplyScalar(Math.cos(r.lean)).addScaledVector(fwd, Math.sin(r.lean));
      aimTo(b.Spine02, b.neck, b.Spine02.getWorldPosition(V()).add(tilt));
      aimTo(b.neck, b.Head, b.neck.getWorldPosition(V()).add(up));
    }
    // he looks at things like a person: head upright, turned and nodded
    // within reach, the shoulders taking a share of a big turn. eased.
    if (r.look && b.headfront && b.head_end) {
      // the head's own forward and up, in its local frame, measured once from
      // the bind pose: the model stands with its face level and straight
      // ahead, so the body's forward and up are the face's. (the skull's own
      // landmarks lean back, and aiming those level pushed the chin out)
      if (!p.headAxes) {
        const q = new THREE.Quaternion();
        for (let n = b.Head; n && n !== p.root; n = n.parent) q.premultiply(n.userData.bindQ ?? n.quaternion);
        q.invert();
        const f = new THREE.Vector3(0, 0, 1).applyQuaternion(q), u = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
        p.headAxes = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(u, f), u, f);
      }
      r.at.look ??= b.Head.getWorldPosition(V()).addScaledVector(fwd, 2);
      r.at.look.lerp(r.look, Math.min(1, dt * 3));
      const head = b.Head.getWorldPosition(V());
      const to = r.at.look.clone().sub(head);
      let yaw = Math.atan2(to.dot(left), to.dot(fwd));
      // a little chin tuck: people look at things from under the brow, not
      // with the jaw pushed out
      const pitch = THREE.MathUtils.clamp(Math.atan2(to.y, Math.hypot(to.dot(left), to.dot(fwd))) - (r.tuck ?? 0.24), -0.7, 0.35);
      // past 25 degrees the shoulders come round too, up to about 50
      const share = THREE.MathUtils.clamp(yaw, -1.8, 1.8);
      let twist = 0;
      if (b.Spine && r.lean !== null && Math.abs(share) > 0.45) {   // only over a reset spine, or it would compound
        twist = (Math.abs(share) - 0.45) * 0.7 * Math.sign(share);
        const wq = b.Spine.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromAxisAngle(up, twist));
        b.Spine.quaternion.copy(b.Spine.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
        p.root.updateWorldMatrix(true, true);
      }
      // a head can't turn far on its neck: past ~65 degrees over the
      // shoulders it stops, rather than wringing the neck
      yaw = twist + THREE.MathUtils.clamp(THREE.MathUtils.clamp(yaw, -1.8, 1.8) - twist, -1.15, 1.15);
      // the neck takes half of what is left of the turn and a little of the
      // nod, so the skin between head and neck isn't twisted in one place
      if (b.neck) {
        const side = new THREE.Vector3().crossVectors(up, fwd.clone().applyAxisAngle(up, yaw)).normalize();
        const nq = b.neck.getWorldQuaternion(new THREE.Quaternion())
          .premultiply(new THREE.Quaternion().setFromAxisAngle(up, (yaw - twist) * 0.5))
          .premultiply(new THREE.Quaternion().setFromAxisAngle(side, -pitch * 0.35));
        b.neck.quaternion.copy(b.neck.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(nq));
        p.root.updateWorldMatrix(true, true);
      }
      // the head is set outright, so it aims the whole way (within reach)
      const f = fwd.clone().applyAxisAngle(up, yaw);
      f.applyAxisAngle(new THREE.Vector3().crossVectors(f, up).normalize(), pitch);
      const u = up.clone().sub(f.clone().multiplyScalar(up.dot(f))).normalize();
      const want = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(u, f), u, f);
      const wq = new THREE.Quaternion().setFromRotationMatrix(want.multiply(p.headAxes.clone().invert()));
      b.Head.quaternion.copy(b.Head.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
      p.root.updateWorldMatrix(true, true);
    }
    for (const side of ['Left', 'Right']) {
      let goal = r.hands[side];
      if (goal === 'side' && b[side + 'UpLeg']) {
        // resting: hanging at his side, just in front of the thigh
        const out = left.clone().multiplyScalar(side === 'Left' ? 1 : -1);
        goal = b[side + 'UpLeg'].getWorldPosition(V()).addScaledVector(out, 0.1).addScaledVector(fwd, 0.04).add(new THREE.Vector3(0, -0.12, 0));
      }
      if (!goal?.isVector3 || !b[side + 'Hand']) { r.at[side] = null; continue; }
      r.at[side] ??= b[side + 'Hand'].getWorldPosition(V());
      r.at[side].lerp(goal, Math.min(1, dt * (r.handSpeed ?? 5)));
      const out = left.clone().multiplyScalar(side === 'Left' ? 1 : -1);
      reach(b, side, r.at[side], out.add(new THREE.Vector3(0, -1, 0)), null);
    }
  }

  // seated: each foot set on the floor ahead of its hip, the knee bending up
  _plantFeet(p, fwd, left) {
    const b = p.legs ??= Object.fromEntries(['Left', 'Right'].flatMap((s) => [[s + 'Arm', p.root.getObjectByName(s + 'UpLeg')], [s + 'ForeArm', p.root.getObjectByName(s + 'Leg')], [s + 'Hand', p.root.getObjectByName(s + 'Foot')]]));
    if (!b.LeftArm || !b.LeftHand || !b.RightArm || !b.RightHand) return;
    for (const side of ['Left', 'Right']) {
      const hip = b[side + 'Arm'].getWorldPosition(new THREE.Vector3());
      const out = left.clone().multiplyScalar(side === 'Left' ? 0.05 : -0.05);
      const ankle = hip.clone().addScaledVector(fwd, 0.4 * p.root.scale.x).add(out).setY(0.09 * p.root.scale.y);
      reach(b, side, ankle, fwd.clone().add(new THREE.Vector3(0, 0.6, 0)), null);
    }
    p.root.updateWorldMatrix(true, true);
  }

  // swing round to face a point, eased (with a rig running)
  turnTo(id, face) {
    const p = this.persons.get(id);
    if (!p?.rigged) return;
    p.rigged.yaw = Math.atan2(face[0] - p.root.position.x, face[2] - p.root.position.z);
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
      if (p.walk && p.root.visible) {
        const w = p.walk, d = w.to.clone().sub(p.root.position).setY(0), left = d.length();
        const yaw = Math.atan2(d.x, d.z);
        if (left > 0.02) p.root.rotation.y += Math.atan2(Math.sin(yaw - p.root.rotation.y), Math.cos(yaw - p.root.rotation.y)) * Math.min(1, dt * 5);
        p.root.position.addScaledVector(d.normalize(), Math.min(left, w.speed * dt));
        if (left < 0.03) {
          p.walk = null;
          const id = [...this.persons].find(([, x]) => x === p)[0];
          this.clip(id, 'idle', 0.5);
          if (w.face) { p.rigged ??= { lean: null, look: null, hands: { Left: null, Right: null }, at: {} }; p.rigged.yaw = Math.atan2(w.face[0] - p.root.position.x, w.face[2] - p.root.position.z); }
          w.done();
        }
      }
      if (p.grief && p.root.visible) this._grieve(p, dt, view.still);
      else if (p.rigged && p.root.visible) this._rig(p, dt);
      if (p.smudge) {
        p.smudge.sprite.visible = p.smudge.on && p.root.visible;
        if (p.smudge.sprite.visible) { p.smudge.head.getWorldPosition(p.smudge.sprite.position); p.smudge.sprite.position.y += p.height * 0.06; }
      }
      if (p.sprite && p.root.visible) {
        if ((this._s ??= 0) < this._t - 0.12) { this._s = this._t; p.sprite.redraw(Math.sin(this._t * 0.9)); }
        const m = p.root.children[0];
        m.material.opacity = 0.66 + 0.14 * Math.sin(this._t * 0.7) + 0.05 * Math.sin(this._t * 2.3);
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
