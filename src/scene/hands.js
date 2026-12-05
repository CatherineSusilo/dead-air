// First-person hands: the Meshy pair of small hands parented to the camera.
// They stay out of the way in free play and slide up into the bottom of the
// frame when a scene puts the player's hands on something (the piano keys).
// The box pair stands in until the GLB arrives.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { psxify, M } from './kit.js';

const SKIN = 0xb98d6d;

function boxHand(flip) {
  const skin = psxify(M(SKIN));
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.024, 0.095), skin));
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.016, 0.062), skin);
    f.position.set(-0.026 + i * 0.0175, -0.002, -0.078);
    f.rotation.x = -0.25;
    g.add(f);
  }
  const th = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.045), skin);
  th.position.set(flip * 0.046, 0, -0.015);
  th.rotation.y = -flip * 0.7;
  g.add(th);
  if (flip < 0) g.scale.x = -1;
  return g;
}

export function buildHands(camera) {
  const g = new THREE.Group();
  const fallback = new THREE.Group();
  const right = boxHand(1);
  const left = boxHand(-1);
  fallback.add(right, left);
  right.position.set(0.15, 0, 0);
  left.position.set(-0.15, 0, 0);
  right.rotation.set(-0.9, 0.15, 0);
  left.rotation.set(-0.9, -0.15, 0);
  g.add(fallback);
  camera.add(g);

  // rest pose: hovering over an invisible keyboard, just under the view
  g.position.set(0, -0.5, -0.63);
  g.visible = false;

  new GLTFLoader().loadAsync('./models/furn/hands2.glb').then((gltf) => {
    const pair = gltf.scene;
    pair.traverse((c) => {
      if (!c.isMesh) return;
      const map = c.material.map ?? null;
      if (map) { map.magFilter = THREE.NearestFilter; map.needsUpdate = true; }
      c.material = psxify(new THREE.MeshLambertMaterial({ map, color: map ? 0xffffff : c.material.color }));
      c.frustumCulled = false;
    });
    // palms down over the keys: sized for a child's hands, fingers away
    const bb = new THREE.Box3().setFromObject(pair);
    const size = bb.getSize(new THREE.Vector3());
    pair.scale.setScalar(0.15 / Math.max(size.x, size.z, 0.01));
    bb.setFromObject(pair);
    const c = bb.getCenter(new THREE.Vector3());
    pair.position.set(-c.x, -bb.min.y - 0.03, -c.z - 0.16);
    // fingers natively point +y: pitched well past flat so the curled
    // fingertips rest down on the keys, wrists angled out like a player's
    pair.rotation.set(-1.75, 0, 0);
    // each half dips on its own: the side of the keybed that gets pressed
    h._half = { handL: pair.getObjectByName('handL'), handR: pair.getObjectByName('handR') };
    // thumbs inward, wrists out: the way hands actually rest on a keybed
    if (h._half.handL) h._half.handL.rotation.y = 0.28;
    if (h._half.handR) h._half.handR.rotation.y = -0.28;
    fallback.visible = false;
    g.add(pair);
  }).catch(() => {});

  const h = {
    group: g,
    _on: false,
    _rise: 0,          // 0 hidden below frame, 1 in playing position
    _dip: 0,           // brief push down onto a key
    show(on) { this._on = on; if (on) g.visible = true; },
    press(side = 0) { this._dip = 1; this._side = side; },
    update(dt) {
      const target = this._on ? 1 : 0;
      this._rise += (target - this._rise) * Math.min(1, dt * 5);
      if (!this._on && this._rise < 0.02) { g.visible = false; this._rise = 0; }
      this._dip = Math.max(0, this._dip - dt * 6);
      for (const [n, m] of Object.entries(this._half ?? {})) {
        const on = (n === 'handL' ? this._side < 0 : this._side > 0) || !this._side;
        m.position.y = on ? -this._dip * 0.03 : 0;
      }
      const y = -0.5 + this._rise * 0.32 - this._dip * 0.05;
      g.position.y = y;
      // a slow idle sway so they never look frozen
      const t = performance.now() / 1000;
      g.position.y += Math.sin(t * 1.2) * 0.004 * this._rise;
      g.rotation.z = Math.sin(t * 0.9) * 0.01 * this._rise;
    },
  };
  return h;
}
