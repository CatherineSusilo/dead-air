import * as THREE from 'three';
import { OUTLINED } from '../world/builder.js';

const CONE = (6 * Math.PI) / 180, DWELL = 0.15, REACH = 6;
const ray = new THREE.Ray(), hit = new THREE.Vector3();

// Whatever is within 6 degrees of the reticle (outline or object), not hidden behind real geometry.
export function lookCandidate(cam, world, level, { lit = true } = {}) {
  if (!lit) return null; // dark zone: only the clipboard can be used
  const o = cam.getWorldPosition(new THREE.Vector3()), dir = cam.getWorldDirection(new THREE.Vector3());
  ray.set(o, dir);
  const order = world.state.order, you = order.indexOf('YOU');
  const occluders = world.colliders();
  let best = null;
  for (const l of level.lines) {
    if (!OUTLINED.has(l.kind) && !(l.id === 'IT' && order.indexOf('IT') < you)) continue;
    const real = order.indexOf(l.id) < you;
    for (const b of world.boxesOf(l.id)) {
      const c = b.getCenter(new THREE.Vector3()), d = c.distanceTo(o), r = b.getSize(new THREE.Vector3()).length() / 2;
      if (d > REACH + r) continue;
      // angle from the reticle to the box: 0 if the ray passes through it, else the nearest corner
      let eff = 0;
      if (!ray.intersectsBox(b)) {
        eff = Math.PI;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          eff = Math.min(eff, Math.acos(Math.max(-1, Math.min(1, dir.dot(hit.set(x, y, z).sub(o).normalize())))));
        }
      } else if (dir.dot(c.clone().sub(o)) < 0) continue; // behind you
      if (eff > CONE) continue;
      const score = eff + r * 0.01; // when several are in the cone, the smaller thing wins
      if (real && occluders.some((ob) => !ob.equals(b) && ray.intersectBox(ob, hit) && hit.distanceTo(o) < d - r * 0.5 && !ob.containsPoint(c))) continue;
      if (!best || score < best.score) best = { id: l.id, score, dist: d };
    }
  }
  return best;
}

// Dwell: a candidate has to be held for 0.15 s before it becomes the target.
export function createTargeter() {
  let cur = null, cand = null, t = 0;
  return {
    get id() { return cur; },
    update(dt, candidate) {
      const id = candidate?.id ?? null;
      if (id === cur) { cand = null; t = 0; return cur; }
      if (id === null) { cur = null; cand = null; t = 0; return cur; }
      if (id !== cand) { cand = id; t = 0; }
      t += dt;
      if (t >= DWELL) { cur = id; cand = null; t = 0; }
      return cur;
    },
    reset() { cur = cand = null; t = 0; },
  };
}
