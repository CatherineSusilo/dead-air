// The renderer, the first-person view, picking things in the room, the memory
// eras, and everything the house does as the night goes on.
import * as THREE from 'three';
import { buildRoom, HALL, ROOM } from './room.js';
import { Heroes } from './hero.js';
import { People } from './people.js';
import { buildHands } from './hands.js';
import { setupPostFX } from '../postfx/horror.js';
import { snapUniform, M } from './kit.js';
import { hhmm } from '../game/state.js';
import { SHELF } from '../story/shelf.js';
import { makeTears } from '../ui/tears.js';
import { buildPorch } from './porch.js';

const HOME = { pos: [0, 1.5, 0.75], look: [0, 1.15, -2.6] };

const ERAS = {
  now:   { eye: 1.5,  sky: 0x050506, hemi: [0x6a6f80, 0x2a2118, 1.1], main: [0xffe2b8, 9],  lamp: 4, tv: 1.2, hall: 1.6, grade: { tint: [1, 0.99, 1.03], sat: 0.9, gain: 1.05 } },
  a8:    { eye: 1.02, sky: 0x6a5a30, hemi: [0xfff2c8, 0x806030, 2.3], main: [0xffeeb0, 16], lamp: 6, tv: 0,   hall: 3,   grade: { tint: [1.1, 1.03, 0.84], sat: 1.08, gain: 1.08 } },
  a11:   { eye: 1.15, sky: 0x10161d, hemi: [0x8fa8c0, 0x1c242c, 1.7], main: [0xaac4dd, 6],  lamp: 0, tv: 0,   hall: 0.4, grade: { tint: [0.86, 0.96, 1.14], sat: 0.5, gain: 1 } },
  fall:  { eye: 1.05, sky: 0x040405, hemi: [0x555560, 0x201a12, 1.05], main: [0xffe2b8, 2.2],  lamp: 5, tv: 0.6, hall: 0.8, grade: { tint: [1.05, 0.98, 0.9], sat: 0.75, gain: 0.95 } },
  a14:   { eye: 1.4,  sky: 0x232b23, hemi: [0xd8f0dc, 0x4a5a48, 2.0], main: [0xdfffe6, 14], lamp: 0, tv: 0,   hall: 2.2, grade: { tint: [0.92, 1.1, 0.96], sat: 0.8, gain: 1.08 } },
  dawn:  { eye: 1.1,  sky: 0x33405a, hemi: [0x9fb4d8, 0x3a3228, 1.5], main: [0xffe2b8, 0],  lamp: 1, tv: 0,   hall: 0.2, grade: { tint: [0.96, 1, 1.12], sat: 0.7, gain: 1 } },
  morning: { eye: 1.65, sky: 0xa6cdea, hemi: [0xe6f0ff, 0x8a9a68, 2.3], main: [0xfff0d8, 0], lamp: 0, tv: 0, hall: 0, grade: { tint: [0.97, 1.03, 1.01], sat: 0.85, gain: 1.08 } },
  black: { eye: 1.5,  sky: 0x000000, hemi: [0, 0, 0],                  main: [0, 0],         lamp: 0, tv: 0,   hall: 0,   grade: { tint: [0, 0, 0], sat: 0, gain: 0 } },
};

const aim = (pos, look) => {
  const d = new THREE.Vector3(...look).sub(new THREE.Vector3(...pos));
  return { yaw: Math.atan2(-d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
};

export class World {
  constructor(container, ui) {
    this.ui = ui;
    this.settings = { gentle: false, still: false };
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    renderer.setPixelRatio(1);
    renderer.setSize(innerWidth, innerHeight);
    container.appendChild(renderer.domElement);
    this.renderer = renderer;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050506);
    this.scene = scene;
    const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 30);
    camera.rotation.order = 'YXZ';
    this.camera = camera;
    scene.add(camera);

    this.r = buildRoom(scene);
    this.heroes = new Heroes(this.r.heroes);
    this.people = new People(scene);
    this.people._hall = this.r.hallBody;
    this.hands = buildHands(this);
    this.heroes.onFigure = (img, spec) => this.r.sil.sheet(img, spec);
    this.heroes.onImage = (name, img, spec) => {
      if (name === 'photo') this.r.heroes.photo.userData.photo.setPicture(img, spec.faces);
      else this.r.dress(name, img);
    };
    this.postfx = setupPostFX(renderer, scene, camera);

    this.pos = new THREE.Vector3(...HOME.pos);
    this.goal = this.pos.clone();
    Object.assign(this, aim(HOME.pos, HOME.look));
    this.goalYaw = this.yaw; this.goalPitch = this.pitch;

    this.era = 'now';
    this.view = {         // presentation flags the story flips
      clockRunning: false, pose: 'none', turnedAway: false, aidsDrawerOpen: false,
      curtainsClosed: false, lampOn: false, mainOff: false, tvCovered: false, radioOff: false,
      recording: false, spinning: false, dawn: false, doorOpen: false, doorAjar: false, kdrawerOpen: false,
    };
    this._clockExtra = 0;
    this._pick = null;
    this._hover = null;
    this._markers = new Map();
    this._shake = 0;
    this.tears = makeTears();
    this._sob = 0;
    this._buildSpill();
    this._buildMarkers();
    this._bind();
    this.resize();
    this.setEra('now', true);
  }

  // ---------- input ----------
  _bind() {
    const cv = this.renderer.domElement;
    let down = null;
    cv.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, drag: false };
      if (this._recordMode) down.rec = this._castRec(e.clientX, e.clientY);
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', (e) => {
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        // while the record is being cued, a drag anywhere spins it: a stroke that
        // starts a little off the disc must not swing the camera away
        if (this._recordMode && down.rec !== 'arm' && (down.drag || Math.hypot(dx, dy) > 4)) {
          down.drag = true;
          this._recordMode?.({ type: 'spin', dx });
          down.x = e.clientX; down.y = e.clientY;
        } else if (!down.rec && (down.drag || Math.hypot(dx, dy) > 5)) {
          down.drag = true;
          this.turn(dx * 0.0042, dy * 0.0034);
          down.x = e.clientX; down.y = e.clientY;
        }
      }
      this._hover = this._cast(e.clientX, e.clientY);
      const item = this._pick?.list.find((t) => t.id === this._hover);
      cv.style.cursor = (item && !item.disabled) || (this._keyMode && this._castNote(e.clientX, e.clientY)) || (this._recordMode && this._castRec(e.clientX, e.clientY)) ? 'pointer' : down?.drag ? 'grabbing' : 'grab';
      this.ui.tooltip(item ? (item.disabled ? `${item.label}: ${item.why ?? 'not now'}` : item.label) : null, e.clientX, e.clientY);
    });
    cv.addEventListener('pointerup', (e) => {
      const wasClick = down && !down.drag;
      const rec = down?.rec;
      down = null;
      if (!wasClick) return;
      if (this._recordMode) {
        const hit = rec || this._castRec(e.clientX, e.clientY);
        if (hit) this._recordMode({ type: hit === 'arm' ? 'needle' : 'spin', dx: 0 });
        return;
      }
      if (this._keyMode) {
        const note = this._castNote(e.clientX, e.clientY);
        if (note) { this.hands?.press(this.keyMesh(note)); this._keyMode(note); }
        return;
      }
      if (!this._pick) return;
      const id = this._cast(e.clientX, e.clientY);
      if (this._pick.list.some((t) => t.id === id && !t.disabled)) this._choose(id);
    });
    addEventListener('keydown', (e) => {
      const step = { ArrowLeft: [0.22, 0], ArrowRight: [-0.22, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key];
      if (step && e.target.tagName !== 'INPUT') this.turn(step[0], step[1]);
    });
    addEventListener('resize', () => this.resize());
  }

  turn(dyaw, dpitch) {
    if (this.locked) return;   // a scene is driving the camera — hands off
    this.goalYaw += dyaw;
    this.goalPitch = Math.max(-1.1, Math.min(0.9, this.goalPitch + dpitch));
  }

  // scenes that stage their own shots take the camera; free play gives it back
  cinematic(on) { this.locked = !!on; }

  // when a scene hands note input to the 3D world (the piano), the player's
  // hands come into frame too
  set keyMode(fn) {
    this._keyMode = fn;
    this.hands?.show(!!fn);
  }
  get keyMode() { return this._keyMode; }

  // the record player hands its needle and disc to a scene the same way
  set recordMode(fn) { this._recordMode = fn; }
  get recordMode() { return this._recordMode; }

  _castRec(x, y) {
    const ray = (this._ray ??= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    for (const h of ray.intersectObjects(this.scene.children, true)) {
      if (h.distance > 7) break;
      if (h.object.userData.rec) return h.object.userData.rec;
    }
    return null;
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.postfx.resize(innerWidth, innerHeight);
    snapUniform.value.set(innerWidth / innerHeight * 120, 120);
  }

  _cast(x, y) {
    const ray = (this._ray ??= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    const hits = ray.intersectObjects(this.scene.children, true);
    const active = new Set(this._pick?.list.map((t) => t.id));
    // prefer a listed thing under the cursor, as long as it is close to the front
    for (const h of hits) {
      if (h.distance > 7) break;
      const id = h.object.userData.thing;
      if (id && active.has(id)) return id;
    }
    return null;
  }

  _castNote(x, y) {
    const ray = (this._ray ??= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), this.camera);
    for (const h of ray.intersectObjects(this.scene.children, true)) {
      if (h.distance > 7) break;
      if (h.object.userData.note) return h.object.userData.note;
    }
    return null;
  }

  keyMesh(note) {
    this._keyMap ??= new Map((this.r.pkeys ?? []).filter((m) => m.userData.note).map((m) => [m.userData.note, m]));
    return this._keyMap.get(note);
  }

  // is this id one of the live pick targets? the glowing buttons use it
  _pickHas(id) { return !!this._pick?.list.some((t) => t.id === id && !t.disabled); }

  // ---------- views ----------
  // the furniture you walk round rather than through, as floor rectangles:
  // `x0..z1` the piece itself (a little padded), `wide` the corners to pass
  _blockers() {
    const out = [];
    for (const node of [this.r.table, this.r.things.get('sofa')?.node]) {
      if (!node) continue;
      const bb = new THREE.Box3().setFromObject(node);
      const pad = (m) => ({ x0: bb.min.x - m, x1: bb.max.x + m, z0: bb.min.z - m, z1: bb.max.z + m });
      out.push({ ...pad(0.08), wide: pad(0.32) });
    }
    return out;
  }

  // a way across the floor from where you are to `to` that goes round the
  // coffee table and the sofa: the corners to pass, in order
  _route(to) {
    const from = { x: this.pos.x, z: this.pos.z }, goal = { x: to.x, z: to.z };
    const inside = (p, b) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1;
    // does the segment a-c cross the piece? (sampled: the pieces are big, steps small)
    const hits = (a, c, b) => { for (let k = 1; k < 24; k++) { const t = k / 24; if (inside({ x: a.x + (c.x - a.x) * t, z: a.z + (c.z - a.z) * t }, b)) return true; } return false; };
    const d = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
    const way = [];
    let at = from;
    for (const b of this._blockers()) {
      if (inside(at, b) || inside(goal, b) || !hits(at, goal, b)) continue;
      const w = b.wide;
      const corners = [{ x: w.x0, z: w.z0 }, { x: w.x1, z: w.z0 }, { x: w.x1, z: w.z1 }, { x: w.x0, z: w.z1 }];
      // one corner if it sees both ends, else two along a side
      let best = null;
      for (const c of corners) if (!hits(at, c, b) && !hits(c, goal, b)) { const len = d(at, c) + d(c, goal); if (!best || len < best.len) best = { len, pts: [c] }; }
      for (let i = 0; i < 4; i++) for (const j of [(i + 1) % 4, (i + 3) % 4]) {
        const c1 = corners[i], c2 = corners[j];
        if (hits(at, c1, b) || hits(c1, c2, b) || hits(c2, goal, b)) continue;
        const len = d(at, c1) + d(c1, c2) + d(c2, goal);
        if (!best || len < best.len - 0.01) best = { len, pts: [c1, c2] };
      }
      if (best) { way.push(...best.pts); at = best.pts[best.pts.length - 1]; }
    }
    return way;
  }

  goTo(spot, snap = false) {
    this.goal.set(...spot.pos);
    this._way = snap || this.settings.still ? [] : this._route(this.goal);
    const a = aim(spot.pos, spot.look);
    // turn the short way round
    this.goalYaw = this.yaw + Math.atan2(Math.sin(a.yaw - this.yaw), Math.cos(a.yaw - this.yaw));
    this.goalPitch = a.pitch;
    if (snap || this.settings.still) { this.pos.copy(this.goal); this.yaw = this.goalYaw; this.pitch = this.goalPitch; }
  }

  focus(id, snap = false) {
    const t = this.r.things.get(id);
    if (!t?.spot) return;
    const spot = { pos: [...t.spot.pos], look: [...t.spot.look] };
    if (id === 'door') {
      const x = -ROOM.W / 2 - this.r.hallBody.scale.x;
      spot.look[0] = x; spot.pos[0] = Math.max(x + 1.5, -2.55);
    }
    this.goTo(spot, snap);
  }

  // turn your head to a thing without moving your feet
  glance(id) {
    const t = this.r.things.get(id);
    if (!t?.spot) return;
    const look = [...t.spot.look];
    if (id === 'door') look[0] = -ROOM.W / 2 - this.r.hallBody.scale.x;
    this.goTo({ pos: this.goal.toArray(), look });
  }

  // where you are and what you're looking at, as a spot to come back to
  here() {
    const d = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(this.goalPitch, this.goalYaw, 0, 'YXZ'));
    return { pos: this.goal.toArray(), look: this.goal.clone().add(d).toArray() };
  }

  home(snap = false) {
    this.goTo({ pos: [HOME.pos[0], ERAS[this.era].eye, HOME.pos[2]], look: HOME.look }, snap);
  }

  // down at his door, eyes on the floorboards. not a glide: the knees go,
  // you catch yourself, and then you slump the rest of the way
  crouch(snap = false) {
    const x = -ROOM.W / 2 - this.r.hallBody.scale.x;
    this.goTo({ pos: [Math.max(x + 1.35, -2.45), 0.58, 0.05], look: [x + 0.45, 0, -0.25] }, snap);   // the boards in front of his door
    this._collapse = snap || this.settings.still ? null : { t: 0, from: this.pos.clone(), yaw: this.yaw, pitch: this.pitch };
  }

  // the body heaving with sobs: 0 to 1
  sob(k) { this._sob = k; }

  // the crying blur: CSS filter on the canvas, cleared under the veil
  setBlur(px = 0, secs = 2.5) {
    const cv = this.renderer.domElement;
    cv.style.transition = `filter ${secs}s ease`;
    cv.style.filter = px > 0 ? `blur(${px}px) brightness(0.85)` : '';
  }

  // ---------- picking ----------
  // list: [{ id, label, disabled, why, primary }]. ids that aren't things in
  // the room still get a button.
  pick(list) {
    this.cancelPick(null);
    return new Promise((resolve) => {
      this._pick = { list, resolve };
      this.ui.setThings(list, (id) => this._choose(id));
    });
  }

  _choose(id) {
    const p = this._pick;
    if (!p) return;
    this._pick = null;
    this.ui.clearThings();
    this.ui.tooltip(null);
    this.focus(id);
    p.resolve(id);
  }

  cancelPick(value) {
    const p = this._pick;
    if (!p) return;
    this._pick = null;
    this.ui.clearThings();
    this.ui.tooltip(null);
    p.resolve(value);
  }

  _buildMarkers() {
    const geo = new THREE.OctahedronGeometry(0.035);
    this._markerMat = new THREE.MeshBasicMaterial({ color: 0xe8b25c, depthTest: false, transparent: true, opacity: 0.85 });
    this._markerGeo = geo;
  }

  _updateMarkers(t) {
    const live = new Set();
    for (const item of this._pick?.list ?? []) {
      if (item.disabled || !this.r.things.has(item.id)) continue;
      live.add(item.id);
      let m = this._markers.get(item.id);
      if (!m) {
        m = new THREE.Mesh(this._markerGeo, this._markerMat);
        m.renderOrder = 10;
        this.scene.add(m);
        this._markers.set(item.id, m);
      }
      const bb = new THREE.Box3().setFromObject(this.r.things.get(item.id).node);
      bb.getCenter(m.position);
      m.position.y = Math.min(bb.max.y + 0.1 + Math.sin(t * 3) * 0.015, 2.35);
      const s = (this._hover === item.id ? 1.7 : 1) * (item.primary ? 1.25 : 0.8);
      m.scale.setScalar(s);
      m.rotation.y = t * 1.5;
    }
    for (const [id, m] of this._markers) m.visible = live.has(id);
  }

  // ---------- memory shelf & keepsake ----------
  placeShelf(chosen) {
    let k = 0, s = 0;
    for (const item of SHELF) {
      const g = this.r.heroes[heroFor(item.id)];
      const mine = chosen.includes(item.id);
      this.r.root.add(g);
      if (mine) g.position.set(0.02 + k++ * 0.34, 1.272, -2.68);
      else g.position.set(-1.8 + s++ * 0.42, 1.52, -ROOM.D / 2 + 0.13);
      g.rotation.set(0, mine ? 0 : 0.2, 0);
      g.traverse((c) => { c.userData.thing = `shelf:${item.id}`; });
      if (!g.userData.hit) {
        g.userData.hit = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.22), new THREE.MeshBasicMaterial({ visible: false }));
        g.userData.hit.position.y = 0.14;
        g.add(g.userData.hit);
      }
      g.userData.hit.userData.thing = `shelf:${item.id}`;
      this.r.things.set(`shelf:${item.id}`, { id: `shelf:${item.id}`, label: item.label, node: g, spot: { pos: [mine ? 0.35 : -1.1, 1.55, -1.55], look: [g.position.x, g.position.y + 0.05, g.position.z] } });
    }
  }

  // ---------- eras ----------
  setEra(name, snap = false) {
    const e = ERAS[name];
    this.era = name;
    const L = this.r.lights;
    this.scene.background.set(e.sky);
    L.ambient.color.set(e.hemi[0]); L.ambient.groundColor.set(e.hemi[1]); L.ambient.intensity = e.hemi[2];
    L.main.color.set(e.main[0]);
    this.postfx.grade(e.grade);
    this.r.dust.visible = name === 'a11';
    this.r.dressEra(name === 'dawn' || name === 'morning' ? 'now' : name);
    // this week's things don't exist in the older memories
    const old = name === 'a8' || name === 'a11' || name === 'a14';
    for (const n of [this.r.board, this.r.checklist, this.r.heroes.pills, this.r.monitor]) n.visible = !old;
    this.r.kettle.visible = name !== 'a11';
    this.r.tv.visible = name !== 'a14';   // the kitchen at fourteen has no television in it
    this.heroes.setEra(name === 'dawn' || name === 'morning' ? 'now' : name);
    if (snap) this.home(true);
  }

  // ---------- the house ----------
  // the tape off the deck: one flat brown ribbon pouring off the table and
  // wandering the floor in loops and snarls, until most of the room is
  // covered in it. revealed along its length as the night wears it out
  _buildSpill() {
    const r = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    const pts = [new THREE.Vector3(-0.68, 0.5, 1.15), new THREE.Vector3(-0.9, 0.47, 1.1), new THREE.Vector3(-0.98, 0.2, 1.02), new THREE.Vector3(-1.0, 0.006, 0.95)];
    // the floor it may cover: the room minus the walls' furniture and the sofa
    const X0 = -2.75, X1 = 2.25, Z0 = -2.15, Z1 = 1.95;
    let x = -1.0, z = 0.95, heading = Math.PI * 1.1, turn = 0, curl = 0;
    for (let i = 0; i < 16000; i++) {   // ~480 m: enough to bury the floor
      // a wandering line that sometimes coils tight on itself
      if (curl <= 0 && r() < 0.012) curl = 14 + r() * 26;
      turn += (r() - 0.5) * 0.16; turn *= 0.94;
      heading += turn + (curl > 0 ? 0.32 : 0);
      curl--;
      // pushed back from the edges toward the middle of the floor
      const out = (x < X0 + 0.3 ? 1 : 0) + (x > X1 - 0.3 ? 1 : 0) + (z < Z0 + 0.3 ? 1 : 0) + (z > Z1 - 0.3 ? 1 : 0);
      if (out) heading += Math.atan2(Math.sin(Math.atan2(-0.2 - z, -0.3 - x) - heading), Math.cos(Math.atan2(-0.2 - z, -0.3 - x) - heading)) * 0.25;
      x = Math.max(X0, Math.min(X1, x + Math.cos(heading) * 0.03));
      z = Math.max(Z0, Math.min(Z1, z + Math.sin(heading) * 0.03));
      // flat on the boards, each pass lying a hair over the last, lifting where it loops
      pts.push(new THREE.Vector3(x, 0.003 + i * 0.0000016 + (curl > 0 ? Math.abs(Math.sin(curl * 0.4)) * 0.03 : 0), z));
    }
    // a ribbon: two edges either side of the line, twisting a little
    const pos = [], idx = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      const side = new THREE.Vector3(-(b.z - a.z), 0, b.x - a.x).normalize().multiplyScalar(0.0065);
      const tw = Math.sin(i * 0.21) * 0.004;
      pos.push(pts[i].x - side.x, pts[i].y - tw, pts[i].z - side.z, pts[i].x + side.x, pts[i].y + tw, pts[i].z + side.z);
      if (i) { const q = (i - 1) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.spill = new THREE.Mesh(geo, M(0x5c3a20, { emissive: 0x1c1006, side: THREE.DoubleSide }));   // a dull oxide brown, catching the lamp
    this.spillAmount = 0;
    geo.setDrawRange(0, 0);
    this.scene.add(this.spill);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.9), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(-1.75, 0.06, 0.35);
    hit.userData.thing = 'spill';
    this.scene.add(hit);
    this.r.things.set('spill', { id: 'spill', label: 'The loose tape on the floor', node: hit, spot: { pos: [-1.1, 1.5, 1.15], look: [-2, 0, 0.1] } });
  }

  update(dt, t, s, amb) {
    const v = this.view;
    const r = this.r;
    const e = ERAS[this.era];
    const present = this.era === 'now' || this.era === 'dawn';
    const still = this.settings.still;
    // crossing the room reads as walking, not a cut: a slower glide when the
    // spot is far, and a small stride bob while the floor is moving under you
    const far = this.pos.distanceTo(this.goal) > 1.1;
    const k = still ? 1 : 1 - Math.exp(-dt * (far ? 1.6 : 3.4));
    const c = this._collapse;
    if (c) {
      // [seconds, how far down] — a drop, a jolt where you catch yourself,
      // a stall, then the slump to the floor
      const KEYS = [[0, 0], [0.16, 0.5], [0.26, 0.4], [0.42, 0.52], [0.9, 0.56], [1.15, 0.8], [1.35, 0.76], [2.1, 1]];
      c.t += dt;
      let f = 1;
      for (let i = 1; i < KEYS.length; i++) if (c.t < KEYS[i][0]) { const [t0, a] = KEYS[i - 1], [t1, b] = KEYS[i]; f = a + (b - a) * ((c.t - t0) / (t1 - t0)); break; }
      this.pos.lerpVectors(c.from, this.goal, f);
      const lag = Math.min(1, c.t / 1.6);   // the eyes drop after the body
      this.yaw = c.yaw + (this.goalYaw - c.yaw) * lag;
      this.pitch = c.pitch + (this.goalPitch - c.pitch) * lag * lag;
      if (c.t > 2.1) this._collapse = null;
    } else if (this._way?.length) {
      // round the furniture at a walk, corner by corner, rising or sinking
      // toward the last spot's height as you go
      const c = this._way[0];
      const to = new THREE.Vector3(c.x, this.pos.y + (this.goal.y - this.pos.y) * Math.min(1, dt * 2), c.z);
      const left = to.distanceTo(this.pos);
      this.pos.lerp(to, Math.min(1, (dt * 1.25) / Math.max(left, 1e-3)));
      if (left < 0.12) this._way.shift();
    } else {
      // at a walk all the way to the spot, settling only in the last few centimetres
      const gap = this.pos.distanceTo(this.goal);
      if (still || gap < 0.08) this.pos.lerp(this.goal, k);
      else this.pos.lerp(this.goal, Math.min(1, Math.max(k, (dt * 1.25) / gap)));
    }
    // walking somewhere, you face the way you're going (the next corner, or
    // the spot itself), eyes level; once there, you turn to what you came to
    // look at
    let wantYaw = this.goalYaw, wantPitch = this.goalPitch;
    const next = this._way?.length ? this._way[0] : this.goal;
    const left = Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z) + (this._way?.length ? 0.5 : 0);
    if (!c && !still && left > 0.04) {
      const dx = next.x - this.pos.x, dz = next.z - this.pos.z;
      if (Math.hypot(dx, dz) > 0.05) {
        const travel = Math.atan2(-dx, -dz);
        const w = Math.min(1, (left - 0.04) / 0.1);   // get there, then turn to it
        wantYaw += Math.atan2(Math.sin(travel - this.goalYaw), Math.cos(travel - this.goalYaw)) * w;
        wantPitch += (-0.12 - this.goalPitch) * w;
      }
    }
    const dyaw = Math.atan2(Math.sin(wantYaw - this.yaw), Math.cos(wantYaw - this.yaw));
    this.yaw += dyaw * (still ? 1 : 1 - Math.exp(-dt * 5));
    // keep the yaw's winding with the goal so arrival checks still compare
    if (Math.abs(this.goalYaw - this.yaw) > Math.PI) this.goalYaw += Math.round((this.yaw - this.goalYaw) / (2 * Math.PI)) * 2 * Math.PI;
    this.pitch += (wantPitch - this.pitch) * (still ? 1 : 1 - Math.exp(-dt * 5));
    const dx = this.pos.x - (this._px ?? this.pos.x), dz = this.pos.z - (this._pz ?? this.pos.z);
    this._px = this.pos.x; this._pz = this.pos.z;
    const spd = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    const wk = still ? 0 : Math.min(1, spd / 0.55);
    this._walk = (this._walk ?? 0) + spd * dt * 10.5;
    this.camera.position.copy(this.pos);
    this.camera.position.y += Math.sin(this._walk) * 0.014 * wk;
    const sway = still ? 0 : 1;
    // sobbing: uneven heaves, each a sharp catch and a slow let-go, with the
    // head dropping on every one
    let heave = 0;
    if (this._sob > 0 && !still) {
      this._sobT = (this._sobT ?? 0) - dt;
      if (this._sobT <= 0) { this._sobT = 0.45 + Math.random() * 1.1; this._sobHit = 0.6 + Math.random() * 0.4; }
      this._sobHit = Math.max(0, (this._sobHit ?? 0) - dt * 1.6);
      heave = this._sob * (this._sobHit ** 2 + Math.sin(t * 23) * 0.04 * this._sobHit);
      this.camera.position.y -= heave * 0.035;
    }
    this.camera.rotation.set(this.pitch + Math.sin(t * 0.7) * 0.0025 * sway - heave * 0.05, this.yaw + Math.sin(t * 0.43) * 0.003 * sway, Math.sin(this._walk * 0.5) * 0.005 * wk + heave * 0.012 * Math.sin(t * 2.1));
    this.cine?.(dt, t);   // a scene that drives the camera itself (the porch)
    this.hands?.update(dt);

    const wear = present ? s.wear : 0;
    this.heroes.setWear(s.wear);
    this.heroes.setErased(s.erased.length);
    this.postfx.setWear(this.settings.gentle ? wear * 0.4 : wear);

    // lights follow the Care Round
    const L = r.lights;
    L.main.intensity = present && v.mainOff ? 0.6 : e.main[1];
    L.lamp.intensity = present ? (v.lampOn ? 9 : 1.2) : e.lamp;
    r.shade.material.emissive.setHex(present ? (v.lampOn ? 0x9a6a20 : 0x120c04) : 0x6a4a18);
    L.tv.intensity = v.tvCovered || !present ? 0 : e.tv * (0.8 + Math.random() * 0.4) * (still ? 0.8 : 1);
    L.hall.intensity = e.hall * (1 + (this._doorK ?? 0) * 4);   // his lamp spills through a door left open
    r.sky.color.setHex(v.dawn ? 0x8aa0c0 : this.era === 'a8' ? 0xbfe0ff : 0x131a2b);

    // the long hall: a distance you made
    const high = present && s.reframed ? Math.max(0, Math.min(1, (s.agitation - 40) / 50)) : 0;
    const want = HALL.min + (HALL.max - HALL.min) * high * (this.settings.gentle ? 0.4 : 1);
    r.hallBody.scale.x += (want - r.hallBody.scale.x) * (still ? 1 : 1 - Math.exp(-dt * 0.8));
    r.door.position.x = -r.hallBody.scale.x;
    L.hall.position.x = -r.hallBody.scale.x + 0.25;

    // the figure at the glass: there when the story puts him there, and for
    // as long as he hums or talks
    const base = !present ? 'none' : v.recording && s.reframed ? 'away' : v.pose;
    this._glimpse = Math.max(0, (this._glimpse ?? 0) - dt);
    const pose = base === 'none' && present && this._glimpse > 0 ? 'stand' : base;
    r.sil.set(pose);
    r.sil.light(present ? (v.dawn ? 0.55 : 1) : this.era === 'a8' ? 1.15 : 0.45);
    r.sil.update(dt);

    // the stopped clock: 9:47 until you go to him
    if (v.clockRunning) this._clockExtra += dt / 60;
    const shown = !present ? 16 * 60 + 10 : v.clockRunning ? hhmm(21, 47) + 20 * 60 + this._clockExtra : 21 * 60 + 47;
    const key = Math.floor(shown * 2);
    if (key !== this._clockKey) { this._clockKey = key; r.heroes.clock.userData.face?.redraw(shown); }

    // static, and the name hiding in it
    r.crt.setMode(v.tvCovered || !present ? 'off' : 'noise');
    if ((this._crtT = (this._crtT ?? 0) + dt) > (still ? 0.5 : 0.07)) { this._crtT = 0; r.crt.update(); }
    r.cloth.visible = present && v.tvCovered;
    r.dialLight.visible = !(present && v.radioOff);

    r.curtains[0].position.x = present && v.curtainsClosed ? -0.14 : -0.5;
    r.curtains[1].position.x = present && v.curtainsClosed ? 0.14 : 0.5;
    r.curtains.forEach((c) => { c.scale.x = present && v.curtainsClosed ? 1.35 : 1; });
    // the drawn pair slides in from the tie-backs, bunched, spreading as it
    // comes, and meets in the middle; opened, it slides back out of sight
    this._drawK = (this._drawK ?? 0) + ((present && v.curtainsClosed ? 1 : 0) - (this._drawK ?? 0)) * (still ? 1 : 1 - Math.exp(-dt * 1.8));
    for (const m of r.draw) {
      const k = this._drawK;
      m.visible = k > 0.02;
      m.scale.x = 0.3 + 0.7 * k;
      m.position.x = 1.95 + m.userData.side * (0.62 - 0.29 * k);
      m.rotation.y = (1 - k) * 0.25 * m.userData.side;   // bunched at an angle until it is drawn flat
    }
    r.drawer.position.x += (r.drawer.userData.closedX - (v.aidsDrawerOpen ? 0.3 : 0) - r.drawer.position.x) * (still ? 1 : 1 - Math.exp(-dt * 6));
    // the kitchen drawer slides out towards the room, and back
    r.kdrawer.position.x += (r.kdrawer.userData.closedX + (v.kdrawerOpen ? 0.3 : 0) - r.kdrawer.position.x) * (still ? 1 : 1 - Math.exp(-dt * 6));
    // his door eases open when the story opens it
    // ajar is an inch: a crack of his lamp, nobody in it
    this._doorK = (this._doorK ?? 0) + ((v.doorOpen ? 1 : v.doorAjar ? 0.2 : 0) - (this._doorK ?? 0)) * (still ? 1 : 1 - Math.exp(-dt * 2.2));
    r.leaf.rotation.y = -1.55 * this._doorK;
    r.underLight.visible = this._doorK < 0.5;
    // once he's actually in the doorway there's no one left on the glass —
    // fading it also stops the pane plane clipping through the swinging leaf
    if (r.glassMat) r.glassMat.opacity = Math.max(0, 1 - this._doorK * 2.2);
    const rp = r.heroes.recordplayer.userData;
    if (v.spinning && !still) rp.disc.rotation.y -= dt * 3.4;
    rp.arm.rotation.y += ((v.spinning ? -0.45 : 0.62) - rp.arm.rotation.y) * (still ? 1 : 1 - Math.exp(-dt * 2));
    const rec = r.heroes.recorder.userData;
    // the deck's buttons glow when the story asks for a finger on them
    const bpulse = 0.5 + 0.5 * Math.sin(t * 5);
    rec.rec.material.emissive.setRGB(
      v.recording ? 1 : this._pickHas('rec:rec') ? 0.28 + 0.3 * bpulse : 0,
      v.recording ? 0.23 : 0.05,
      v.recording ? 0.16 : 0.04,
    );
    if (rec.play) rec.play.material.emissive.setRGB(this._pickHas('rec:play') ? 0.3 + 0.28 * bpulse : 0, this._pickHas('rec:play') ? 0.18 + 0.16 * bpulse : 0, 0.03);
    if (v.recording && !still) for (const sp of rec.spools ?? []) sp.rotation.y += dt * 2.4;
    r.redLight.visible = !present || Math.sin(t * 4) > -0.2 || still;

    // the monitor's visual twin on the object itself
    const m = amb?.meter ?? { hum: 0, whine: 0, hiss: 0 };
    const teeth = r.heroes.musicbox.userData.comb.children;
    const flat = present ? s.wound * 2 : 0;
    teeth.forEach((tooth, i) => { tooth.rotation.x = i >= teeth.length - flat ? Math.PI / 2 : 0; });
    // the monitor lights with every sound it puts out: the LEDs climb with the
    // level, a warm glow comes up on its face and a lamp throws it on the piano
    const out = Math.max(m.hum, m.whine * 0.5, m.hiss * 0.6);
    const glow = r.monitor.userData.glow;
    const live = m.hum > 0.01;
    r.bars.forEach((b, i) => {
      const level = Math.min(1, m.hum * (1.4 + 0.5 * Math.sin(t * 9 + i)) + m.hiss * 0.8 + m.whine * 0.4);
      b.material.color.copy(b.userData.color).multiplyScalar(level * 6 > i + 0.5 ? 1 : 0.16);
    });
    // the wide panel glow stays faint: the red lamp is what announces him
    glow.halo.material.opacity += ((live ? 0.004 + 0.012 * m.hum : 0) - glow.halo.material.opacity) * (1 - Math.exp(-dt * (live ? 14 : 3)));
    // the lamp only tints the piano a little; it must not wash out the monitor's own face
    glow.lamp.intensity += ((live ? 0.01 + 0.03 * m.hum : out * 0.01) - glow.lamp.intensity) * (1 - Math.exp(-dt * (live ? 14 : 3)));
    // standby: a dull red. with him: the dot itself goes bright and its bloom pulses with the hum
    glow.power.material.color.setHex(live ? 0xff0000 : 0x3a0c08);
    if (glow.bloom) glow.bloom.material.opacity += ((live ? 0.3 + 0.25 * Math.min(1, m.hum * (1 + 0.4 * Math.sin(t * 11))) : 0) - glow.bloom.material.opacity) * (1 - Math.exp(-dt * (live ? 18 : 4)));

    // the tape spill creeps toward his door
    const spillGoal = present && (v.recording || s.route === 'A') ? Math.min(1, (s.wear - 18) / 55) : present && s.wear > 45 ? (s.wear - 45) / 90 : 0;
    const max = this.settings.gentle ? 0.35 : 1;
    this.spillAmount += (Math.max(0, Math.min(max, spillGoal)) - this.spillAmount) * (1 - Math.exp(-dt * 0.5));
    this.spill.visible = present && this.spillAmount > 0.02;
    this.spill.geometry.setDrawRange(0, Math.floor(this.spill.geometry.index.count * this.spillAmount / 6) * 6);

    this._updateMarkers(t);
    this.people.update(dt, { doorOpen: this._doorK > 0.4, still, camera: this.camera });
    this.postfx.setTime(still ? 0 : t);
  }

  render() { this.postfx.composer.render(); }

  // resolves once the camera has got where it was going (or after `max` s)
  arrived(max = 6) {
    return new Promise((res) => {
      const t0 = performance.now();
      const check = () => {
        const there = !this._way?.length && this.pos.distanceTo(this.goal) < 0.06 && Math.abs(this.goalYaw - this.yaw) < 0.03 && Math.abs(this.goalPitch - this.pitch) < 0.03;
        if (there || performance.now() - t0 > max * 1000) res(); else requestAnimationFrame(check);
      };
      check();
    });
  }

  // the outdoor set for the duet's last scene, built once, on demand
  async porch() {
    await this.people.load();
    return (this._porch ??= await buildPorch(this.scene, this.people));
  }

  // show his shape on the glass for `sec` seconds (a hum, a line) if it isn't there
  glimpse(sec) { this._glimpse = Math.max(this._glimpse ?? 0, sec); }
}

const heroFor = (shelfId) => (shelfId === 'photo' ? 'photoShelf' : shelfId);
