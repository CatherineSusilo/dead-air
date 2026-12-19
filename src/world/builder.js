import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE, RENDER } from '../config.js';
import { createState, isReal, isIts, isHunting } from '../core/list.js';
import { createOutlines } from '../render/outline.js';
import { lampIntensity } from '../scene/lighting.js';
import { box } from './prims.js';
import { mat, flat, ink } from './materials.js';
import { getModel } from './models/index.js';

const OUTLINED = new Set(['prop', 'item', 'door', 'stairs']);
const ITS_STRETCH = [0.85, 1.3, 0.85];

// Baked shading: darker at the base and underneath, so props sit in the room.
function bake(geo) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, p.getY(i) / 0.9));
    const k = (0.55 + 0.45 * t * t * (3 - 2 * t)) * (n.getY(i) < -0.5 ? 0.6 : 1);
    c.set([k, k, k], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

// Every mesh under `root` goes to world space and merges to one mesh per material.
function mergeGroup(root) {
  root.updateMatrixWorld(true);
  const byMat = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.color) bake(g);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    (byMat.get(o.material) ?? byMat.set(o.material, []).get(o.material)).push(g);
  });
  const out = new THREE.Group(), all = [];
  for (const [m, geos] of byMat) {
    const merged = mergeGeometries(geos);
    out.add(new THREE.Mesh(merged, m));
    all.push(merged);
  }
  return { group: out, geometry: all.length ? mergeGeometries(all) : null };
}

// ITS variant: ink, stretched tall and thin about the bottom centre of the thing.
function itsOf(real, geometry) {
  const g = new THREE.Group();
  if (!geometry) return g;
  const bb = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
  const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const geos = [];
  real.traverse((o) => {
    if (!o.isMesh) return;
    const s = o.geometry.clone(), p = s.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, cx + (p.getX(i) - cx) * ITS_STRETCH[0], bb.min.y + (p.getY(i) - bb.min.y) * ITS_STRETCH[1], cz + (p.getZ(i) - cz) * ITS_STRETCH[2]);
    }
    geos.push(s);
  });
  g.add(new THREE.Mesh(mergeGeometries(geos), ink()));
  return g;
}

export function buildWorld(level) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(PALETTE.fog, RENDER.fogNear, RENDER.fogMax ?? RENDER.fogFar);
  scene.add(new THREE.AmbientLight(0x8a8a70, RENDER.ambient * 4));
  const outlines = createOutlines();
  const state = createState(level.lines);
  const kindOf = Object.fromEntries(level.lines.map((l) => [l.id, l.kind]));

  const raw = new Map(); // line id -> Group of loose parts
  const lamps = [];
  const into = (id) => raw.get(id) ?? raw.set(id, new THREE.Group()).get(id);

  for (const e of level.geometry) {
    const line = e.line ?? 'ALWAYS';
    if (e.prim === 'lamp') {
      const light = new THREE.PointLight(PALETTE[e.color ?? 'fluor'], e.intensity ?? 6, 9, 1.4);
      light.position.set(...e.pos);
      scene.add(light);
      lamps.push({ line, light, base: e.intensity ?? 6, kind: e.kind ?? 'fluorescent' });
      into(line).add(box(0.9, 0.05, 0.12, flat(PALETTE[e.color ?? 'fluor']), ...e.pos, 0));
    } else if (e.model) {
      const m = getModel(e.model);
      m.position.set(...e.pos); m.rotation.y = e.ry ?? 0;
      into(line).add(m);
    } else {
      into(line).add(box(...e.size, mat(e.tex, e.tint ?? 0xffffff), ...e.pos, e.ry ?? 0, e.tile ?? 0));
    }
  }

  const groups = new Map(), its = new Map(), real = new Map();
  let always = new THREE.Group();
  for (const [id, loose] of raw) {
    const { group, geometry } = mergeGroup(loose);
    const holder = new THREE.Group();
    holder.add(group);
    holder.visible = false;
    if (id === 'ALWAYS') { always = holder; scene.add(holder); continue; }
    scene.add(holder);
    groups.set(id, holder);
    real.set(id, group);
    if (kindOf[id] !== 'it') {
      const alt = itsOf(group, geometry); alt.visible = false;
      holder.add(alt); its.set(id, alt);
    }
    if (OUTLINED.has(kindOf[id]) && geometry) outlines.add(id, geometry);
  }

  const world = {
    scene, groups, always, outlines, state,
    hideAllLines() { for (const g of groups.values()) g.visible = false; always.visible = false; },
    sunkIds() {
      const s = new Set();
      for (const l of level.lines) if (OUTLINED.has(l.kind) && !isReal(state, l.id)) s.add(l.id);
      return s;
    },
    itAboveHands: () => state.order.indexOf('IT') < state.order.indexOf('HANDS') && groups.has('IT'),
    // Call after the list changes: swap ITS looks and lamp levels.
    setState(next) {
      world.state = next; Object.assign(state, next);
      for (const [id, alt] of its) {
        const bad = isIts(next, id);
        alt.visible = bad; real.get(id).visible = !bad;
      }
    },
    update(t, flicker = true) {
      for (const l of lamps) l.light.intensity = lampIntensity(l.base, isReal(world.state, l.line), l.kind, t, flicker);
    },
  };
  world.setState(state);
  return world;
}

// For the contact sheet: a model as the game draws it, real and as ITS.
export function bakeModel(model) {
  const { group, geometry } = mergeGroup(model);
  return { real: group, its: itsOf(group, geometry) };
}
