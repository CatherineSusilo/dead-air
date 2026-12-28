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
    Object.assign(p, { pointT: 0, headRest: null, twitchAt: null, stand: false });
    p.root.position.set(...pos);
    p.root.rotation.y = Math.atan2(face[0] - pos[0], face[2] - pos[2]);
    p.anchor = 'custom';
    p.userManaged = true;
    p.root.visible = true;
    if (clip) this.clip(id, clip, p.aim ? 0 : 0.6);
    if (p.aim) p.mixer?.update(0.001);   // take the clip's first frame, then hold it
    return true;
  }

  // our own idle, for someone who should simply stand: no clip at all. the whole
  // skeleton goes back to its bind pose, and the arms are eased straight down
  // with the hands just off the hips. nothing moves unless a scene says so
  // (rig() over it); the clip's bobbing and turning of the head is gone
  stand(id) {
    const p = this.persons.get(id);
    if (!p) return;
    p.mixer?.stopAllAction();
    p.current = null;
    p.root.traverse((n) => { if (n.isBone && n.userData.bindQ) n.quaternion.copy(n.userData.bindQ); });
    p.stand = true;
    p.standSnap = 2;
  }

  _stand(p, dt) {
    const b = p.sb ??= Object.fromEntries(['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand'].map((n) => [n, p.root.getObjectByName(n)]));
    const k = p.standSnap-- > 0 ? 1 : Math.min(1, dt * 6);
    for (const side of ['Left', 'Right']) {
      if (p.rigged?.hands?.[side]) continue;   // a scene is carrying this hand somewhere
      const arm = b[side + 'Arm'], fore = b[side + 'ForeArm'], hand = b[side + 'Hand'];
      if (!arm || !fore) continue;
      fore.quaternion.identity(); hand?.quaternion.identity();
      p.root.updateWorldMatrix(true, true);
      const a = arm.getWorldPosition(new THREE.Vector3());
      const now = fore.getWorldPosition(new THREE.Vector3()).sub(a).normalize();
      const off = a.clone().sub(p.root.position).setY(0).normalize().multiplyScalar(0.05);
      this._aimArm(arm, fore, hand, now.lerp(off.add(new THREE.Vector3(0, -1, 0)).normalize(), k).normalize());
    }
  }

  hide(id) { const p = this.persons.get(id); if (p) { p.root.visible = false; p.rigged = null; p.grief = null; p.walk = null; p.userManaged = false; p.stand = false; p.root.scale.setScalar(1); } }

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

  // a smudge where the face should be: a face remembered wrongly. it is drawn,
  // then dragged sideways across itself until only a warm streak is left, eyes
  // and mouth pulled into bands, soft at the edges and never quite still.
  // pinned just in front of the head, so it turns with her and cannot be seen
  // through the back of her hair
  blurFace(id, on = true) {
    const p = this.persons.get(id);
    if (!p) return;
    if (!p.smudge) {
      const head = p.root.getObjectByName('Head');
      if (!head) return;
      // a paint smudge: a thumb dragged through wet paint. an uneven opaque patch
      // of skin and hair colour, a few dozen dragged strokes across it, trails and
      // bristle marks running out past the edge, the whole thing pulled one way.
      // nothing in it is a face, and nothing in it is quite not one
      const W = 192, H = 128;
      const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
      const R = (a, b) => a + Math.random() * (b - a);
      const SKIN = [[170, 112, 86], [148, 96, 74], [188, 130, 102], [118, 76, 62], [204, 150, 120]], HAIR = [[126, 78, 48], [96, 58, 38]], SHADE = [[62, 36, 34], [92, 52, 48]];
      const col = (a, al) => `rgba(${a[0]},${a[1]},${a[2]},${al})`;
      const blob = (cx, cy, rx, ry, jitter) => {
        const ph = [R(0, 6), R(0, 6), R(0, 6)];
        g.beginPath();
        for (let i = 0; i <= 36; i++) {
          const t = (i / 36) * Math.PI * 2, r = 1 + 0.16 * Math.sin(t * 3 + ph[0]) + 0.1 * Math.sin(t * 5 + ph[1]) + 0.06 * Math.sin(t * 9 + ph[2]) + R(-jitter, jitter);
          g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(t) * rx * r, cy + Math.sin(t) * ry * r);
        }
        g.closePath();
      };
      g.fillStyle = col(SKIN[1], 1); blob(W / 2, H * 0.52, W * 0.27, H * 0.46, 0.02); g.fill();
      g.fillStyle = col(HAIR[0], 0.95); blob(W / 2, H * 0.2, W * 0.25, H * 0.2, 0.03); g.fill();
      const sweep = R(-0.5, -0.2);   // the direction it was dragged
      g.lineCap = 'round';
      for (let i = 0; i < 90; i++) {
        const x = W / 2 + R(-0.26, 0.26) * W, y = H * 0.5 + R(-0.42, 0.42) * H, ang = sweep + R(-0.45, 0.45), len = R(24, 120), wid = R(5, 22);
        const pal = Math.random() < 0.18 ? HAIR : Math.random() < 0.3 ? SHADE : SKIN;
        g.strokeStyle = col(pal[Math.floor(Math.random() * pal.length)], R(0.35, 0.85));
        g.lineWidth = wid;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(ang + 0.3) * len * 0.5, y + Math.sin(ang + 0.3) * len * 0.5, x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        g.stroke();
        // bristle marks trailing off the end of the stroke
        for (let j = 0; j < 4; j++) {
          g.strokeStyle = col(pal[0], R(0.15, 0.4)); g.lineWidth = R(1, 3);
          g.beginPath(); g.moveTo(x + Math.cos(ang) * len * 0.7, y + Math.sin(ang) * len * 0.7 + R(-wid, wid) * 0.4); g.lineTo(x + Math.cos(ang) * len * R(1.05, 1.5), y + Math.sin(ang) * len * R(1.05, 1.5) + R(-wid, wid) * 0.5); g.stroke();
        }
      }
      // one dark drag through where the eyes were, and one pale one across the mouth
      g.strokeStyle = col(SHADE[0], 0.55); g.lineWidth = H * 0.1; g.beginPath(); g.moveTo(W * 0.3, H * 0.42); g.quadraticCurveTo(W * 0.5, H * 0.38, W * 0.74, H * 0.47); g.stroke();
      g.strokeStyle = col(SKIN[4], 0.5); g.lineWidth = H * 0.07; g.beginPath(); g.moveTo(W * 0.38, H * 0.7); g.quadraticCurveTo(W * 0.52, H * 0.74, W * 0.68, H * 0.68); g.stroke();
      // the thumb: the whole patch pulled along the sweep, so everything in it is wet
      const snap = Object.assign(document.createElement('canvas'), { width: W, height: H });
      snap.getContext('2d').drawImage(c, 0, 0);
      for (let i = 1; i <= 12; i++) { g.globalAlpha = 0.07; g.drawImage(snap, Math.cos(sweep) * i * 2.4, Math.sin(sweep) * i * 2.4); }
      g.globalAlpha = 1;
      // an uneven, ragged edge
      g.globalCompositeOperation = 'destination-in';
      g.filter = 'blur(2px)';
      g.fillStyle = '#000'; blob(W / 2, H * 0.5, W * 0.44, H * 0.5, 0.05); g.fill();
      g.filter = 'none';
      g.globalCompositeOperation = 'source-over';
      const tex = new THREE.CanvasTexture(c);
      const hh = p.height * 0.13;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xd8b8a0, transparent: true, opacity: 1, depthWrite: false, depthTest: false }));
      sprite.renderOrder = 5;
      sprite.scale.set(hh * 1.5, hh, 1);
      this.scene.add(sprite);
      p.smudge = { sprite, head, front: p.root.getObjectByName('headfront') ?? head, top: p.root.getObjectByName('head_end') ?? head, base: [hh * 1.5, hh] };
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
      // a chest that breathes and a body that settles its weight: slow, small, never in step
      const t = this._t + (p.phase ??= Math.random() * 20);
      const wq = b.Spine02.getWorldQuaternion(new THREE.Quaternion())
        .premultiply(new THREE.Quaternion().setFromAxisAngle(left, 0.012 * Math.sin(t * 1.7) + 0.006 * Math.sin(t * 0.43)))
        .premultiply(new THREE.Quaternion().setFromAxisAngle(fwd, 0.01 * Math.sin(t * 0.37 + 1)));
      b.Spine02.quaternion.copy(b.Spine02.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
      p.root.updateWorldMatrix(true, true);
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
      // the eyes lead and the head follows with a little give: a spring, not a straight glide,
      // and attention never sits perfectly still (about a degree of drift)
      const tt = this._t + (p.phase ??= Math.random() * 20);
      const aim = r.look.clone().add(new THREE.Vector3(Math.sin(tt * 0.61) * 0.035 + Math.sin(tt * 1.9) * 0.01, Math.sin(tt * 0.47 + 2) * 0.025, Math.sin(tt * 0.53 + 1) * 0.03));
      r.lookV ??= V();
      const h = Math.min(dt, 0.04), w0 = 6.5;
      r.lookV.addScaledVector(aim.sub(r.at.look), w0 * w0 * h).multiplyScalar(Math.exp(-2 * 0.82 * w0 * h));
      r.at.look.addScaledVector(r.lookV, h);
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
      // a hand travels in an arc, lifting on the way and settling with a touch of give, never a straight line at one speed
      r.hv ??= {};
      r.hv[side] ??= V();
      const hh = Math.min(dt, 0.04), ww = (r.handSpeed ?? 5) * 1.25;
      const left2 = goal.distanceTo(r.at[side]);
      const hand = goal.clone();
      hand.y += Math.min(0.09, left2 * 0.35);
      const tm = this._t + (p.phase ??= Math.random() * 20);
      hand.x += Math.sin(tm * 2.3 + (side === 'Left' ? 1 : 0)) * 0.0025;
      hand.y += Math.sin(tm * 1.7 + 3) * 0.0025;
      r.hv[side].addScaledVector(hand.sub(r.at[side]), ww * ww * hh).multiplyScalar(Math.exp(-2 * 0.8 * ww * hh));
      r.at[side].addScaledVector(r.hv[side], hh);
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
      else if (!p.body && !p.stand) p.mixer?.update(dt);   // a driven body (hands.js) holds its pose; so does one that simply stands   // a driven body (hands.js) holds its pose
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
      if (p.stand && p.root.visible && !p.grief) this._stand(p, dt);
      if (p.grief && p.root.visible) this._grieve(p, dt, view.still);
      else if (p.rigged && p.root.visible) this._rig(p, dt);
      if (p.smudge) {
        p.smudge.sprite.visible = p.smudge.on && p.root.visible;
        if (p.smudge.sprite.visible) {
          const sm = p.smudge, k = p.root.scale.x;
          // on the face, wherever the head is turned: the middle of the skull, then out along the line from the skull to the front of the head,
          // and a little toward the viewer so it lies over the face. from behind her, it is not there at all
          const c = sm.head.getWorldPosition(new THREE.Vector3()), f = sm.front.getWorldPosition(new THREE.Vector3()), t = sm.top.getWorldPosition(new THREE.Vector3());
          const dir = f.clone().sub(c).setY(0).normalize();
          sm.sprite.position.copy(c).addScaledVector(t.sub(c), 0.36).addScaledVector(dir, 0.085 * k);
          if (view.camera) {
            const toCam = view.camera.position.clone().sub(sm.sprite.position);
            sm.sprite.visible = dir.dot(toCam.clone().setY(0).normalize()) > -0.4;   // side-on it is still over her face; only from behind is it gone
            sm.sprite.position.addScaledVector(toCam.normalize(), 0.05);
          }
          // never quite still: it creeps and breathes
          sm.sprite.material.rotation = 0.015 * Math.sin(this._t * 0.9 + 1);
          sm.sprite.scale.set(sm.base[0] * k * (1 + 0.02 * Math.sin(this._t * 0.8)), sm.base[1] * k * (1 + 0.015 * Math.sin(this._t * 1.3 + 2)), 1);
        }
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
