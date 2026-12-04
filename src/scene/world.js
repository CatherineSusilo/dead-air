// The renderer, the first-person view, picking things in the room, the memory
// eras, and everything the house does as the night goes on.
import * as THREE from 'three';
import { buildRoom, HALL, ROOM } from './room.js';
import { Heroes } from './hero.js';
import { People } from './people.js';
import { setupPostFX } from '../postfx/horror.js';
import { snapUniform, M } from './kit.js';
import { hhmm } from '../game/state.js';
import { SHELF } from '../story/shelf.js';

const HOME = { pos: [0, 1.5, 0.75], look: [0, 1.15, -2.6] };

const ERAS = {
  now:   { eye: 1.5,  sky: 0x050506, hemi: [0x6a6f80, 0x2a2118, 1.1], main: [0xffe2b8, 9],  lamp: 4, tv: 1.2, hall: 1.6, grade: { tint: [1, 0.99, 1.03], sat: 0.9, gain: 1.05 } },
  a8:    { eye: 1.02, sky: 0x6a5a30, hemi: [0xfff2c8, 0x806030, 2.3], main: [0xffeeb0, 16], lamp: 6, tv: 0,   hall: 3,   grade: { tint: [1.1, 1.03, 0.84], sat: 1.08, gain: 1.08 } },
  a11:   { eye: 1.15, sky: 0x10161d, hemi: [0x8fa8c0, 0x1c242c, 1.7], main: [0xaac4dd, 6],  lamp: 0, tv: 0,   hall: 0.4, grade: { tint: [0.86, 0.96, 1.14], sat: 0.5, gain: 1 } },
  fall:  { eye: 1.05, sky: 0x040405, hemi: [0x555560, 0x201a12, 0.7], main: [0xffe2b8, 0],  lamp: 5, tv: 0.6, hall: 0.8, grade: { tint: [1.05, 0.98, 0.9], sat: 0.75, gain: 0.95 } },
  a14:   { eye: 1.4,  sky: 0x232b23, hemi: [0xd8f0dc, 0x4a5a48, 2.0], main: [0xdfffe6, 14], lamp: 0, tv: 0,   hall: 2.2, grade: { tint: [0.92, 1.1, 0.96], sat: 0.8, gain: 1.08 } },
  dawn:  { eye: 1.1,  sky: 0x33405a, hemi: [0x9fb4d8, 0x3a3228, 1.5], main: [0xffe2b8, 0],  lamp: 1, tv: 0,   hall: 0.2, grade: { tint: [0.96, 1, 1.12], sat: 0.7, gain: 1 } },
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
      clockRunning: false, pose: 'sit', turnedAway: false, aidsDrawerOpen: false,
      curtainsClosed: false, lampOn: false, mainOff: false, tvCovered: false, radioOff: false,
      recording: false, spinning: false, dawn: false, doorOpen: false,
    };
    this._clockExtra = 0;
    this._pick = null;
    this._hover = null;
    this._markers = new Map();
    this._shake = 0;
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
    cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, drag: false }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      if (down) {
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        if (down.drag || Math.hypot(dx, dy) > 5) {
          down.drag = true;
          this.turn(dx * 0.0042, dy * 0.0034);
          down.x = e.clientX; down.y = e.clientY;
        }
      }
      this._hover = this._cast(e.clientX, e.clientY);
      const item = this._pick?.list.find((t) => t.id === this._hover);
      cv.style.cursor = item && !item.disabled ? 'pointer' : down?.drag ? 'grabbing' : 'grab';
      this.ui.tooltip(item ? (item.disabled ? `${item.label}: ${item.why ?? 'not now'}` : item.label) : null, e.clientX, e.clientY);
    });
    cv.addEventListener('pointerup', (e) => {
      const wasClick = down && !down.drag;
      down = null;
      if (!wasClick || !this._pick) return;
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
    this.goalYaw += dyaw;
    this.goalPitch = Math.max(-1.1, Math.min(0.9, this.goalPitch + dpitch));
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

  // ---------- views ----------
  goTo(spot, snap = false) {
    this.goal.set(...spot.pos);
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

  home(snap = false) {
    this.goTo({ pos: [HOME.pos[0], ERAS[this.era].eye, HOME.pos[2]], look: HOME.look }, snap);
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
    this.r.dressEra(name === 'dawn' ? 'now' : name);
    // this week's things don't exist in the older memories
    const old = name === 'a8' || name === 'a11' || name === 'a14';
    for (const n of [this.r.board, this.r.checklist, this.r.heroes.pills, this.r.monitor]) n.visible = !old;
    this.r.kettle.visible = name !== 'a11';
    this.heroes.setEra(name === 'dawn' ? 'now' : name);
    if (snap) this.home(true);
  }

  // ---------- the house ----------
  _buildSpill() {
    const from = new THREE.Vector3(-0.68, 0.5, 1.15);
    const pts = [from, new THREE.Vector3(-0.95, 0.46, 1.1), new THREE.Vector3(-1.02, 0.03, 0.95)];
    const r = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (let i = 1; i <= 26; i++) {
      const k = i / 26;
      pts.push(new THREE.Vector3(-1.02 - k * 1.9 + (r() - 0.5) * 0.55, 0.025 + (i % 3) * 0.012, 0.95 - k * 1.65 + (r() - 0.5) * 0.55));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 360, 0.009, 3);
    this.spill = new THREE.Mesh(geo, M(0x6a4428, { emissive: 0x1a0e06 }));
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
    const k = still ? 1 : 1 - Math.exp(-dt * 4.5);
    this.pos.lerp(this.goal, k);
    this.yaw += (this.goalYaw - this.yaw) * (still ? 1 : 1 - Math.exp(-dt * 7));
    this.pitch += (this.goalPitch - this.pitch) * (still ? 1 : 1 - Math.exp(-dt * 7));
    this.camera.position.copy(this.pos);
    const sway = still ? 0 : 1;
    this.camera.rotation.set(this.pitch + Math.sin(t * 0.7) * 0.0025 * sway, this.yaw + Math.sin(t * 0.43) * 0.003 * sway, 0);

    const wear = present ? s.wear : 0;
    this.heroes.setWear(s.wear);
    this.postfx.setWear(this.settings.gentle ? wear * 0.4 : wear);

    // lights follow the Care Round
    const L = r.lights;
    L.main.intensity = present && v.mainOff ? 0.6 : e.main[1];
    L.lamp.intensity = present ? (v.lampOn ? 9 : 1.2) : e.lamp;
    r.shade.material.emissive.setHex(present ? (v.lampOn ? 0x9a6a20 : 0x120c04) : 0x6a4a18);
    L.tv.intensity = v.tvCovered || !present ? 0 : e.tv * (0.8 + Math.random() * 0.4) * (still ? 0.8 : 1);
    L.hall.intensity = e.hall;
    r.sky.color.setHex(v.dawn ? 0x8aa0c0 : this.era === 'a8' ? 0xbfe0ff : 0x131a2b);

    // the long hall: a distance you made
    const high = present && s.reframed ? Math.max(0, Math.min(1, (s.agitation - 40) / 50)) : 0;
    const want = HALL.min + (HALL.max - HALL.min) * high * (this.settings.gentle ? 0.4 : 1);
    r.hallBody.scale.x += (want - r.hallBody.scale.x) * (still ? 1 : 1 - Math.exp(-dt * 0.8));
    r.door.position.x = -r.hallBody.scale.x;
    L.hall.position.x = -r.hallBody.scale.x + 0.25;

    // the figure at the glass
    const pose = !present ? 'none' : v.recording && s.reframed ? 'away' : v.pose;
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
    r.drawer.position.x = r.drawer.userData.closedX - (v.aidsDrawerOpen ? 0.22 : 0);
    // his door eases open when the story opens it
    this._doorK = (this._doorK ?? 0) + ((v.doorOpen ? 1 : 0) - (this._doorK ?? 0)) * (still ? 1 : 1 - Math.exp(-dt * 2.2));
    r.leaf.rotation.y = -1.55 * this._doorK;
    r.underLight.visible = this._doorK < 0.5;
    const rp = r.heroes.recordplayer.userData;
    if (v.spinning && !still) rp.disc.rotation.y -= dt * 3.4;
    rp.arm.rotation.y += ((v.spinning ? -0.45 : 0.62) - rp.arm.rotation.y) * (still ? 1 : 1 - Math.exp(-dt * 2));
    const rec = r.heroes.recorder.userData;
    rec.rec.material.emissive.setHex(v.recording ? 0xff3a28 : 0x000000);
    if (v.recording && !still) for (const sp of rec.spools ?? []) sp.rotation.y += dt * 2.4;
    r.redLight.visible = !present || Math.sin(t * 4) > -0.2 || still;

    // the monitor's visual twin on the object itself
    const m = amb?.meter ?? { hum: 0, whine: 0, hiss: 0 };
    const teeth = r.heroes.musicbox.userData.comb.children;
    const flat = present ? s.wound * 2 : 0;
    teeth.forEach((tooth, i) => { tooth.rotation.x = i >= teeth.length - flat ? Math.PI / 2 : 0; });
    r.bars.forEach((b, i) => {
      const level = i < 4 ? Math.max(m.hiss, m.hum * (0.6 + 0.4 * Math.sin(t * 9 + i))) : Math.max(m.hiss * 0.5, m.whine);
      b.scale.y = Math.max(0.08, Math.min(1, level));
    });

    // the tape spill creeps toward his door
    const spillGoal = present && (v.recording || s.route === 'A') ? Math.min(1, (s.wear - 18) / 55) : present && s.wear > 45 ? (s.wear - 45) / 90 : 0;
    const max = this.settings.gentle ? 0.35 : 1;
    this.spillAmount += (Math.max(0, Math.min(max, spillGoal)) - this.spillAmount) * (1 - Math.exp(-dt * 0.5));
    this.spill.visible = present && this.spillAmount > 0.02;
    this.spill.geometry.setDrawRange(0, Math.floor(this.spill.geometry.index.count * this.spillAmount / 18) * 18);

    this._updateMarkers(t);
    this.people.update(dt, { doorOpen: this._doorK > 0.4 });
    this.postfx.setTime(still ? 0 : t);
  }

  render() { this.postfx.composer.render(); }
}

const heroFor = (shelfId) => (shelfId === 'photo' ? 'photoShelf' : shelfId);
