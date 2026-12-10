// The figure at the glass: his blurred shape on the frosted pane. He sits,
// rocks, stands, reaches for the handle, and turns away while you record.
// It never lunges, never grows fast: every pose change is a slow cross-fade.
// He can also move about his room (`act`): walk past far off and faint, trail
// a hand along the wallpaper, come up to the door, stand, and go again.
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
// the pane sits about 1.2-1.9 m up the door, so it shows a standing man from
// the chest to just over his head (EYE, a fraction of his height) and no more:
// seated, his head sits low in the glass
const EYE = 0.9;
const POSES = {
  sit:   { clip: 'sit', zoom: 2.6, eye: 0.66 },    // sat on the bed, his head low in the glass
  rock:  { clip: 'rock', zoom: 2.6, eye: 0.66 },
  stand: { clip: 'stand', zoom: 2.6 },
  reach: { clip: 'reach', zoom: 2.6, once: true },
  close: { clip: 'stand', zoom: 3.3 },
  away:  { clip: 'stand', zoom: 2.2, rotY: Math.PI },
};

// his movements behind the door, as legs of a path. each leg eases its values
// over `dur` seconds; x is across the pane (negative is your left), zoom is
// how near the glass, alpha how solid, arm how far his right hand is lifted
// to the wall. a leg with no clip keeps the last one
const L90 = -Math.PI / 2, R90 = Math.PI / 2;
const ACTS = {
  // steps, far off: a faint shape crossing to the left
  steps: [{ dur: 0.01, clip: 'walk', x: 0.42, zoom: 1.25, rotY: L90, alpha: 0, arm: 0 }, { dur: 1.6, alpha: 0.5, x: 0.25 }, { dur: 2.6, x: -0.02 }],
  // a hand on the wallpaper, still walking left
  wall: [{ dur: 0.8, clip: 'walk', arm: 1 }, { dur: 3, x: -0.36 }],
  // he turns, comes up to the door and stands there
  approach: [{ dur: 0.9, clip: 'walk', rotY: 0, arm: 0 }, { dur: 2.8, x: 0, zoom: 2.6, alpha: 0.9 }, { dur: 0.01, clip: 'stand' }, { dur: 1.5 }],
  // and walks back into the room until he is gone
  leave: [{ dur: 1.2, clip: 'walk', rotY: Math.PI }, { dur: 3.2, zoom: 1.2, alpha: 0 }],
  // restless: across and back, and across again, never at the door
  pacing: [{ dur: 0.01, clip: 'walk', x: -0.38, zoom: 1.5, rotY: R90, alpha: 0, arm: 0 }, { dur: 0.8, alpha: 0.6 }, { dur: 2, x: 0.34 }, { dur: 0.6, rotY: L90 }, { dur: 2, x: -0.34 }, { dur: 0.6, rotY: R90 }, { dur: 1.8, x: 0.3, alpha: 0 }],
  // calm: one slow crossing
  shuffle: [{ dur: 0.01, clip: 'walk', x: 0.4, zoom: 1.4, rotY: L90, alpha: 0, arm: 0 }, { dur: 1.2, alpha: 0.55, x: 0.25 }, { dur: 3, x: -0.2 }, { dur: 1.4, x: -0.4, alpha: 0 }],
  // looking for the door: along the wall with a hand out
  wallSlide: [{ dur: 0.01, clip: 'walk', x: 0.4, zoom: 1.6, rotY: L90, alpha: 0, arm: 1 }, { dur: 1, alpha: 0.6, x: 0.26 }, { dur: 3.4, x: -0.25 }, { dur: 1.2, x: -0.42, alpha: 0 }],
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
    const names = ['sit', 'rock', 'stand', 'reach', 'walk'];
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
    cam.position.set(0, size.y * EYE, dist);
    cam.lookAt(0, size.y * EYE, 0);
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
      // walking stays on the spot: the path moves him, not the clip
      if (n === 'walk') clip.tracks = clip.tracks.filter((t) => !/Hips\.position$/.test(t.name));
      const a = mixer.clipAction(clip);
      if (POSES[n]?.once) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
      if (n === 'walk') a.timeScale = 0.7;   // an old man's pace
      actions[n] = a;
    });
    let armR = null;
    model.traverse((c) => { if (/^(mixamorig:?)?RightArm$/.test(c.name)) armR = c; });
    state.live = { renderer, cam, pivot, mixer, actions, dist, goalDist: dist, goalRotY: 0, current: null, height: size.y, goalEye: EYE, armR };
    livePlay(state, state.pose);
  } catch { /* no model on disk: the sprite/drawn paths stay */ }
}

function liveClip(L, name, fade = FADE) {
  const next = name ? L.actions[name] : null;
  if (next === L.current) return;
  for (const a of Object.values(L.actions)) if (a !== next) a.fadeOut(fade);
  if (next) next.reset().setEffectiveWeight(1).fadeIn(fade).play();
  L.current = next;
}

function livePlay(state, pose) {
  const L = state.live;
  if (state.act || pose === 'none') return;   // a movement owns the body; gone, he fades as he was
  const spec = POSES[pose];
  const next = spec ? L.actions[spec.clip] : null;
  if (next === L.current) return;
  for (const a of Object.values(L.actions)) if (a !== next) a.fadeOut(FADE);
  if (next) next.reset().setEffectiveWeight(1).fadeIn(FADE).play();
  L.current = next;
  L.goalDist = L.dist / (spec?.zoom ?? 1);
  L.goalEye = spec?.eye ?? EYE;
  L.goalRotY = spec?.rotY ?? 0;
}

export function makeSilhouette() {
  const state = { pose: 'none', prev: 'none', mix: 1, t: 0, since: 0, prevSince: 0, lit: 1, sheet: null, live: null, act: null, path: { x: 0, zoom: 1, rotY: 0, alpha: 0, arm: 0 } };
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
    if (state.live && (state.pose !== 'none' || state.act || state.fade > 0.01)) {
      g.filter = 'blur(1px)';
      g.globalAlpha = 0.86 * (state.act ? state.path.alpha : state.fade);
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
      // a pose takes him back from a held stop
      if (state.act?.holding && pose !== 'none') { state.act = null; state.fade = state.path.alpha; if (state.live) state.live.current = null; }
      state.prev = state.pose;
      state.prevSince = state.since;
      state.pose = pose;
      state.since = 0;
      state.mix = 0;
      if (state.live) livePlay(state, pose);
    },
    light(v) { state.lit = v; },
    // move him along one of the ACTS paths; resolves when he has walked it
    act(name) {
      const legs = ACTS[name];
      if (!legs || !state.live) return Promise.resolve();
      const L = state.live;
      // start from wherever he is: standing at the door, or nowhere
      if (!state.act) {
        const spec = POSES[state.pose];
        Object.assign(state.path, { x: 0, zoom: spec?.zoom ?? 1.3, rotY: spec?.rotY ?? 0, alpha: state.fade * 0.95, arm: 0 });
      }
      const path = legs.map((l) => ({ ...l }));
      // already standing at the glass: he turns and walks off before the path starts
      if (!state.act && state.fade > 0.05 && path[0].alpha === 0) path.unshift({ dur: 0.8, clip: 'walk', rotY: Math.PI }, { dur: 1.6, zoom: 1.4, alpha: 0 });
      return new Promise((done) => {
        state.act = { legs: path, i: -1, t: 0, from: null, done };
        state.act.next = () => {
          const a = state.act;
          a.i++; a.t = 0; a.from = { ...state.path };
          const leg = a.legs[a.i];
          if (!leg) {
            // still in view: he stops where the path left him and waits there
            // for the next movement (or a pose) to move him on
            if (state.path.alpha > 0.05) { a.holding = true; a.i--; liveClip(L, 'stand', 0.8); done(); return; }
            // gone: hand back to the pose, fading in from nothing, not popping
            state.act = null; state.fade = 0;
            L.goalDist = L.cam.position.z; L.current = null; livePlay(state, state.pose); done(); return;
          }
          if (leg.clip) liveClip(L, leg.clip, 0.5);
        };
        state.act.next();
      });
    },
    get acting() { return !!state.act; },
    sheet(img, spec) { state.sheet = { img, spec }; },
    update(dt) {
      state.t += dt;
      state.since += dt;
      state.prevSince += dt;
      state.mix = Math.min(1, state.mix + dt * 0.45);
      const L = state.live;
      state.fade = Math.max(0, Math.min(1, (state.fade ?? 0) + (state.pose === 'none' ? -dt / FADE : dt / FADE)));
      if (L) {
        L.mixer.update(dt);
        const a = state.act;
        if (a) {
          const leg = a.holding ? { dur: 1 } : a.legs[a.i];
          a.t += dt;
          const k = a.holding ? 0 : Math.min(1, a.t / leg.dur), e = k * k * (3 - 2 * k);
          for (const key of ['x', 'zoom', 'rotY', 'alpha', 'arm']) if (leg[key] !== undefined) state.path[key] = a.from[key] + (leg[key] - a.from[key]) * e;
          const P = state.path;
          L.pivot.position.x = P.x;
          L.pivot.rotation.y = P.rotY;
          L.cam.position.z = L.dist / P.zoom;
          L.cam.position.y += (EYE * L.height - L.cam.position.y) * Math.min(1, dt * 2.2);
          // his right hand out to the wall: the arm lifts from his side
          if (L.armR && P.arm > 0.01) L.armR.rotateOnAxis(new THREE.Vector3(0, 0, 1), -0.75 * P.arm), L.armR.rotateOnAxis(new THREE.Vector3(1, 0, 0), -0.35 * P.arm);
          if (k >= 1) a.next();
        } else {
          L.pivot.position.x += (0 - L.pivot.position.x) * Math.min(1, dt * 2.2);
          L.cam.position.z += (L.goalDist - L.cam.position.z) * Math.min(1, dt * 2.2);
          L.cam.position.y += (L.goalEye * L.height - L.cam.position.y) * Math.min(1, dt * 2.2);
          L.pivot.rotation.y += (L.goalRotY - L.pivot.rotation.y) * Math.min(1, dt * 2.2);
        }
      }
      acc += dt;
      if (acc > 0.1) {
        acc = 0;
        if (L && (state.pose !== 'none' || state.act || state.fade > 0.01)) L.renderer.render(L.pivot.parent, L.cam);
        sh.redraw();
      }
    },
  };
}
