// Swaps the stand-ins built in code for generated models, where a file exists
// (public/models/<id>.glb, see scripts/gen-meshy.mjs). Loaded after boot, so
// the game never waits for them.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { hasAsset } from '../util/assets.js';

// model id → the objects it replaces, and the parts of them that must stay
const slots = ({ refs, studio, interactables }) => ({
  caller: { targets: [studio.caller] },
  // three labels, dealt around the rack
  ...Object.fromEntries([0, 1, 2].map((n) => [`cassette${n + 1}`, { targets: studio.slots.filter((_, i) => i % 3 === n), keep: (t) => [t.userData.label] }])),
  rack: { targets: [studio.deck], keep: () => studio.slots },
  deck: { targets: [interactables.recorder], keep: () => [refs.reelL, refs.reelR, refs.recLed] },
  mic: { targets: [refs.micHead] },
  vent: { targets: [refs.vent] },
  vulamp: { targets: [studio.vu], keep: () => [studio.vuGlass] },
  speaker: { targets: [studio.speaker] },
  valve: { targets: [studio.valve] },
});

const within = (node, set) => {
  for (let p = node; p; p = p.parent) if (set.has(p)) return true;
  return false;
};

// the room's textures are tiny and hard-edged; generated ones are brought into line
function pixelate(map) {
  const image = map.image;
  if (image && Math.max(image.width, image.height) > 256) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d').drawImage(image, 0, 0, 256, 256);
    map.image = canvas;
  }
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  return map;
}

// same lighting model as the rest of the room
function restyle(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const { map, color } = o.material;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    o.material = new THREE.MeshLambertMaterial({ map: map ? pixelate(map) : null, color });
  });
}

// Sizes the model by the longest side of what it replaces and centres it there.
function replace(target, model, keep, turn = 0) {
  const kept = new Set(keep.filter(Boolean));
  const old = [];
  target.traverse((o) => { if (o.isMesh && !within(o, kept)) old.push(o); });
  if (!old.length) return false;
  target.updateWorldMatrix(true, true);
  const toTarget = target.matrixWorld.clone().invert();
  const box = new THREE.Box3();
  for (const o of old) {
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(toTarget, o.matrixWorld)));
  }
  const copy = model.clone(true);
  const source = new THREE.Box3().setFromObject(copy);
  const longest = (b) => Math.max(...b.getSize(new THREE.Vector3()).toArray());
  const scale = longest(box) / longest(source);
  copy.scale.multiplyScalar(scale);
  copy.position.sub(source.getCenter(new THREE.Vector3())).multiplyScalar(scale);
  const holder = new THREE.Group();
  holder.position.copy(box.getCenter(new THREE.Vector3()));
  holder.rotation.y = turn;
  holder.add(copy);
  // hide by material, not by object: the game still toggles and moves these
  for (const o of old) {
    o.material = o.material.clone();
    o.material.visible = false;
  }
  target.add(holder);
  return true;
}

export async function loadModels(world) {
  const loader = new GLTFLoader();
  const done = [];
  await Promise.all(Object.entries(slots(world)).map(async ([id, slot]) => {
    if (!hasAsset(`models/${id}.glb`)) return;
    try {
      const { scene } = await loader.loadAsync(`./models/${id}.glb`);
      restyle(scene);
      for (const t of slot.targets) replace(t, scene, slot.keep?.(t) || [], slot.turn);
      done.push(id);
    } catch (e) {
      console.warn(`model ${id} unavailable, keeping the built-in one`, e.message);
    }
  }));
  return done;
}
