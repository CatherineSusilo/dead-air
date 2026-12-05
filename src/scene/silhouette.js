// The figure at the glass: his blurred shape on the frosted pane. He sits,
// rocks, stands, reaches for the handle, and turns away while you record.
// It never lunges, never grows fast: every pose change is a slow cross-fade.
// When the rigged Meshy model is on disk he is a real animated body — rendered
// offscreen flat-dark at pane scale and blurred into the texture. Otherwise the
// baked sprite sheet, then the drawn two-frame sway.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { drawnTex } from './kit.js';

const W = 48;
const H = 64;
const DARK = 0x27323a;
const FADE = 1.6; // seconds for a live pose cross-fade; the pane stays gentle

// pose -> which anim clip plays, and how he fills the pane
const POSES = {
  sit:   { clip: 'sit', zoom: 1.9 },
  rock:  { clip: 'rock', zoom: 1.9 },
  stand: { clip: 'stand', zoom: 2.1 },
  reach: { clip: 'reach', zoom: 2.1, once: true },
  close: { clip: 'stand', zoom: 3.0 },
  away:  { clip: 'stand', zoom: 1.5, rotY: Math.PI },
};

function figure(g, pose, sway, breath = 0) {
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const x = 24 + sway;
  if (pose === 'sit' || pose === 'rock') { dot(x, 36 - breath * 0.4, 7); poly([[x - 13, 64], [x - 9 - breath, 44], [x + 9 + breath, 44], [x + 13, 64]]); }
  if (pose === 'stand') { dot(x, 18 - breath * 0.4, 7); poly([[x - 11, 64], [x - 10 - breath, 26], [x + 10 + breath, 26], [x + 11, 64]]); }
  if (pose === 'reach') { dot(x - 2, 19, 7); poly([[x - 13, 64], [x - 12, 27], [x + 8, 27], [x + 9, 64]]); poly([[x + 6, 29], [x + 18, 44], [x + 16, 48], [x + 3, 36]]); }
  if (pose === 'close') { dot(x, 21 - breath * 0.5, 12); poly([[x - 22, 64], [x - 17 - breath, 33], [x + 17 + breath, 33], [x + 22, 64]]); }
  if (pose === 'away') { dot(x + 5, 36, 6); poly([[x - 5, 64], [x - 2, 44], [x + 12, 44], [x + 15, 64]]); }
}

// The rigged old man behind the glass: one skinned model, flat dark, in a tiny
// scene rendered at twice pane size so the downscale reads as frost.
async function loadLive(state) {
  try {
    const loader = new GLTFLoader();
    const names = ['sit', 'rock', 'stand', 'reach'];
    const [rig, ...anims] = await Promise.all([
      loader.loadAsync('./models/people/father_sil.glb'),
      ...names.map((n) => loader.loadAsync(`./models/people/anim/${n}.glb`)),
    ]);
    const model = rig.scene;
    model.traverse((c) => {
      if (c.isMesh || c.isSkinnedMesh) { c.material = new THREE.MeshBasicMaterial({ color: DARK }); c.frustumCulled = false; }
    });
    const bb = new THREE.Box3().setFromObject(model);
    const size = bb.getSize(new THREE.Vector3());
    const centre = bb.getCenter(new THREE.Vector3());
    const scene = new THREE.Scene();
    const pivot = new THREE.Group();
    model.position.set(-centre.x, -bb.min.y, -centre.z);
    pivot.add(model);
    scene.add(pivot);
    const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 20);
    const dist = (size.y * 1.14) / (2 * Math.tan(THREE.MathUtils.degToRad(17)));
    cam.position.set(0, size.y * 0.58, dist);
    cam.lookAt(0, size.y * 0.58, 0);
    const cv = document.createElement('canvas');
    cv.width = W * 2;
    cv.height = H * 2;
    const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setClearColor(0x000000, 0);
    const mixer = new THREE.AnimationMixer(model);
    const actions = {};
    names.forEach((n, i) => {
      const clip = anims[i].animations[0];
      if (!clip) return;
      const a = mixer.clipAction(clip);
      if (POSES[n].once) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
      actions[n] = a;
    });
    state.live = { renderer, cam, pivot, mixer, actions, dist, goalDist: dist, goalRotY: 0, current: null };
    livePlay(state, state.pose);
  } catch { /* no model on disk: the sprite/drawn paths stay */ }
}

function livePlay(state, pose) {
  const L = state.live;
  const spec = POSES[pose];
  const next = spec ? L.actions[spec.clip] : null;
  if (next === L.current) return;
  for (const a of Object.values(L.actions)) if (a !== next) a.fadeOut(FADE);
  if (next) next.reset().setEffectiveWeight(1).fadeIn(FADE).play();
  L.current = next;
  L.goalDist = L.dist / (spec?.zoom ?? 1);
  L.goalRotY = spec?.rotY ?? 0;
}

export function makeSilhouette() {
  const state = { pose: 'none', prev: 'none', mix: 1, t: 0, since: 0, prevSince: 0, lit: 1, sheet: null, live: null };
  const FPS = 3; // the motion clips are four seconds long, twelve frames
  const baked = (g, pose, since, sway) => {
    const { img, spec } = state.sheet;
    const row = spec.rows.indexOf(pose);
    if (row < 0) return false;
    const n = spec.frames;
    const k = Math.floor(since * FPS);
    // reaching happens once and holds; everything else goes there and back
    const frame = pose === 'reach' ? Math.min(n - 1, k) : n - 1 - Math.abs((k % (2 * n - 2)) - (n - 1));
    g.drawImage(img, frame * W, row * H, W, H, pose === 'rock' ? sway * 0.6 : 0, 0, W, H);
    return true;
  };
  const sh = drawnTex(W, H, (g) => {
    const l = state.lit;
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${(183 * l) | 0},${(200 * l) | 0},${(207 * l) | 0})`);
    grad.addColorStop(1, `rgb(${(130 * l) | 0},${(150 * l) | 0},${(160 * l) | 0})`);
    g.filter = 'none';
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    if (state.live && state.pose !== 'none') {
      g.filter = 'blur(1px)';
      g.globalAlpha = 0.86;
      g.drawImage(state.live.renderer.domElement, 0, 0, W, H);
      g.globalAlpha = 1;
      g.filter = 'none';
    } else {
      g.filter = 'blur(2px)';
      const sway = (p) => (p === 'rock' ? Math.sin(state.t * 1.3) * 3 : Math.sin(state.t * 0.6) * 0.6);
      const breath = Math.sin(state.t * 0.85) * 0.7;
      for (const [p, a, since] of [[state.prev, 1 - state.mix, state.prevSince], [state.pose, state.mix, state.since]]) {
        if (p === 'none' || a <= 0.01) continue;
        if (state.sheet) {
          g.globalAlpha = a * 0.84;
          const done = baked(g, p, since, sway(p));
          g.globalAlpha = 1;
          if (done) continue;
        }
        g.fillStyle = `rgba(39,50,58,${a * 0.92})`;
        figure(g, p, sway(p), breath);
      }
      g.filter = 'none';
    }
    for (let i = 0; i < 160; i++) {
      g.fillStyle = 'rgba(255,255,255,.07)';
      g.fillRect((Math.random() * W) | 0, (Math.random() * H) | 0, 1, 1);
    }
  });

  loadLive(state);

  let acc = 0;
  return {
    tex: sh.tex,
    get pose() { return state.pose; },
    set(pose) {
      if (pose === state.pose) return;
      state.prev = state.pose;
      state.prevSince = state.since;
      state.pose = pose;
      state.since = 0;
      state.mix = 0;
      if (state.live) livePlay(state, pose);
    },
    light(v) { state.lit = v; },
    sheet(img, spec) { state.sheet = { img, spec }; },
    update(dt) {
      state.t += dt;
      state.since += dt;
      state.prevSince += dt;
      state.mix = Math.min(1, state.mix + dt * 0.45);
      const L = state.live;
      if (L) {
        L.mixer.update(dt);
        L.cam.position.z += (L.goalDist - L.cam.position.z) * Math.min(1, dt * 2.2);
        L.pivot.rotation.y += (L.goalRotY - L.pivot.rotation.y) * Math.min(1, dt * 2.2);
      }
      acc += dt;
      if (acc > 0.1) {
        acc = 0;
        if (L && state.pose !== 'none') L.renderer.render(L.pivot.parent, L.cam);
        sh.redraw();
      }
    },
  };
}
