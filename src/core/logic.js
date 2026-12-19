// Walkability, light, pickup and delivery. Pure.
import { isReal, isHunting } from './list.js';

export const zoneSolid = (level, s, zone) => {
  const f = level.zones[zone].floor;
  return f === null || isReal(s, f);
};

// real lines must be real, sunk lines must be sunk, both zones need a real floor.
export function edgeOpen(level, s, [a, b, c = {}]) {
  return zoneSolid(level, s, a) && zoneSolid(level, s, b)
    && (c.real ?? []).every((id) => isReal(s, id))
    && (c.sunk ?? []).every((id) => !isReal(s, id));
}

export function reachableZones(level, s, from) {
  const seen = new Set();
  if (!zoneSolid(level, s, from)) return seen;
  const open = level.edges.filter((e) => edgeOpen(level, s, e));
  seen.add(from);
  for (let grew = true; grew;) {
    grew = false;
    for (const [a, b] of open) {
      if (seen.has(a) !== seen.has(b)) { seen.add(a); seen.add(b); grew = true; }
    }
  }
  return seen;
}

export const isLit = (level, s, zone) =>
  Object.entries(level.lights ?? {}).some(([lamp, zs]) => isReal(s, lamp) && zs.includes(zone));

// held: id in hands or null; at: the zone the item sits in.
export function canPickUp(level, s, itemId, fromZone, { held = null, at = level.items[itemId] } = {}) {
  return held === null && isReal(s, itemId) && isReal(s, 'HANDS')
    && isLit(level, s, at) && reachableZones(level, s, fromZone).has(at);
}

export function canDeliver(level, s, itemId, fromZone, { held = itemId } = {}) {
  return held === itemId && !isHunting(s) && reachableZones(level, s, fromZone).has(level.exit);
}
