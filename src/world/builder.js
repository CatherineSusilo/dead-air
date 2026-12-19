import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PALETTE, RENDER } from '../config.js';
import { createState, isReal, isIts, isHunting } from '../core/list.js';
import { createOutlines } from '../render/outline.js';
import { lampIntensity } from '../scene/lighting.js';
import { box } from './prims.js';
import { mat, flat, ink } from './materials.js';
import { getModel } from './models/index.js';

export const OUTLINED = new Set(['prop', 'item', 'door', 'stairs']);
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
function itsOf(real, geometry, opts = {}) {
  const [sx, sy, sz] = opts.scale ?? ITS_STRETCH, top = opts.anchor === 'top';
  const g = new THREE.Group();
  if (!geometry) return g;
  const bb = new THREE.Box3().setFromBufferAttribute(geometry.attributes.position);
  const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const geos = [];
  real.traverse((o) => {
    if (!o.isMesh) return;
    const s = o.geometry.clone(), p = s.attributes.position;
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, cx + (p.getX(i) - cx) * sx, top ? bb.max.y - (bb.max.y - p.getY(i)) * sy : bb.min.y + (p.getY(i) - bb.min.y) * sy, cz + (p.getZ(i) - cz) * sz);
    }
    geos.push(s);
  });
  g.add(new THREE.Mesh(mergeGeometries(geos), opts.color ? flat(opts.color) : ink()));
  return g;
}

export function buildWorld(level) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(PALETTE.fog, RENDER.fogNear, RENDER.fogMax ?? RENDER.fogFar);
  scene.add(new THREE.AmbientLight(0x8a8a70, (level.ambient ?? RENDER.ambient) * 4));
  const outlines = createOutlines();
  const state = createState(level.lines);
  const kindOf = Object.fromEntries(level.lines.map((l) => [l.id, l.kind]));

  const raw = new Map(); // line id -> Group of loose parts
  const boxes = new Map(); // line id ('ALWAYS' too) -> base Box3[]
  const tagged = new Map(); // tag -> Box3[]
  const points = new Map(); // lamps have a point, not a collider
  const itsOpts = new Map(); // line id -> how its ITS variant stretches
  const lineBoxes = (id) => boxes.get(id) ?? boxes.set(id, []).get(id);
  const lamps = [];
  const into = (id) => raw.get(id) ?? raw.set(id, new THREE.Group()).get(id);

  for (const e of level.geometry) {
    const line = e.line ?? 'ALWAYS';
    if (e.its) itsOpts.set(line, e.its);
    if (e.prim === 'lamp') {
      const light = new THREE.PointLight(PALETTE[e.color ?? 'fluor'], e.intensity ?? 6, 9, 1.4);
      light.position.set(...e.pos);
      scene.add(light);
      points.set(line, new THREE.Vector3(...e.pos));
      lamps.push({ line, light, base: e.intensity ?? 6, kind: e.kind ?? 'fluorescent' });
      into(line).add(box(...(e.size ?? [0.9, 0.05, 0.12]), flat(PALETTE[e.color ?? 'fluor']), ...e.pos, 0));
    } else {
      let obj;
      if (e.model) {
        obj = getModel(e.model);
        obj.position.set(...e.pos); obj.rotation.y = e.ry ?? 0;
      } else {
        obj = box(...e.size, e.unlit ? flat(e.tint) : mat(e.tex, e.tint ?? 0xffffff), ...e.pos, e.ry ?? 0, e.tile ?? 0);
      }
      into(line).add(obj);
      if (!e.nocollide && line !== 'IT') {
        obj.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(obj);
        lineBoxes(line).push(b);
        if (e.tag) (tagged.get(e.tag) ?? tagged.set(e.tag, []).get(e.tag)).push(b);
      }
    }
  }

  if (raw.has('IT')) { // IT's box follows it; it is a target (while hunting), never a collider
    const a = level.itAnchor;
    boxes.set('IT', [new THREE.Box3(new THREE.Vector3(a[0] - 0.3, a[1], a[2] - 0.3), new THREE.Vector3(a[0] + 0.3, a[1] + 2.1, a[2] + 0.3))]);
  }
  const groups = new Map(), its = new Map(), real = new Map();
  let always = new THREE.Group(), backdrop = new THREE.Group();
  for (const [id, loose] of raw) {
    const { group, geometry } = mergeGroup(loose);
    const holder = new THREE.Group();
    holder.add(group);
    holder.visible = false;
    if (id === 'ALWAYS') { always = holder; scene.add(holder); continue; }
    if (id === 'BACKDROP') { backdrop = holder; scene.add(holder); continue; } // painted before every sunk line
    scene.add(holder);
    groups.set(id, holder);
    real.set(id, group);
    if (kindOf[id] !== 'it') {
      const alt = itsOf(group, geometry, { ...(kindOf[id] === 'walls' ? { color: 0x3c3a31 } : {}), ...itsOpts.get(id) }); // a passed wall is lighter ink, so IT still reads on it alt.visible = false;
      holder.add(alt); its.set(id, alt);
    }
    if (OUTLINED.has(kindOf[id]) && geometry) outlines.add(id, geometry);
  }

  const offsets = new Map(), jitters = new Map(); // line id -> Vector3 / {amp, ttl}
  const base = new THREE.Vector3();
  const place = (id, v) => { groups.get(id)?.position.copy(v); outlines.get(id)?.position.copy(v); };
  const world = {
    scene, groups, always, outlines, state, tagged,
    get backdrop() { return backdrop; },
    // Box3 clones of a line's colliders, moved with the line if it has been carried.
    boxesOf(id) { const o = offsets.get(id); return (boxes.get(id) ?? []).map((b) => (o ? b.clone().translate(o) : b.clone())); },
    baseBoxesOf: (id) => boxes.get(id) ?? [],
    centerOf(id) { const bs = world.boxesOf(id); if (!bs.length) return points.get(id)?.clone() ?? new THREE.Vector3(); const u = new THREE.Box3(); for (const b of bs) u.union(b); return u.getCenter(new THREE.Vector3()); },
    baseCenterOf(id) { const u = new THREE.Box3(); for (const b of world.baseBoxesOf(id)) u.union(b); return u.getCenter(new THREE.Vector3()); },
    baseMinY(id) { return Math.min(...world.baseBoxesOf(id).map((b) => b.min.y)); },
    taggedBoxes: (tag) => tagged.get(tag) ?? [],
    // Colliders of every real line plus the always-real geometry.
    colliders() {
      const out = [...world.boxesOf('ALWAYS')];
      for (let i = 0; i < world.state.order.indexOf('YOU'); i++) if (world.state.order[i] !== 'IT') out.push(...world.boxesOf(world.state.order[i]));
      return out;
    },
    lampMul: 1,
    // Stand IT at pos, facing yaw. Its group is in world coordinates, so turn it about its anchor.
    setPose(id, pos, yaw, sy = 1, sxz = 1, sway = 0) {
      const a = new THREE.Vector3(level.itAnchor[0], level.itAnchor[1], level.itAnchor[2]);
      offsets.set(id, pos.clone().sub(a));
      const g = groups.get(id); if (!g) return;
      g.rotation.y = yaw; g.scale.set(sxz, sy, sxz);
      // turn and scale about the anchor, then stand it at pos (sway = sideways step, perpendicular to facing)
      const Y = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(sway);
      g.position.copy(pos).add(side).sub(a.clone().multiply(new THREE.Vector3(sxz, sy, sxz)).applyAxisAngle(Y, yaw));
    },
    getOffset: (id) => offsets.get(id)?.clone() ?? new THREE.Vector3(),
    setOffset(id, v) { offsets.set(id, v.clone()); place(id, v); },
    // A short shake of one line's geometry (stand-in for vertex jitter).
    jitter(id, amp, ttl = 1) { jitters.set(id, { amp, ttl }); },
    hideAllLines() { for (const g of groups.values()) g.visible = false; always.visible = false; backdrop.visible = false; },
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
      for (const [id, j] of jitters) {
        const o = offsets.get(id) ?? base;
        if (j.ttl-- <= 0) { jitters.delete(id); place(id, o); continue; }
        place(id, new THREE.Vector3(o.x + (Math.random() - 0.5) * j.amp, o.y + (Math.random() - 0.5) * j.amp, o.z + (Math.random() - 0.5) * j.amp));
      }
      for (const l of lamps) l.light.intensity = lampIntensity(l.base, isReal(world.state, l.line), l.kind, t, flicker) * world.lampMul;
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
