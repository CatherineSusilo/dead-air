// Player AABB 0.6 x 1.75 x 0.6 m against Box3-like {min,max}. Pure: no three.
export const PLAYER = { w: 0.6, h: 1.75, step: 0.32, gravity: 9.8 };
const EPS = 1e-4, HW = PLAYER.w / 2;

export const overlaps = (p, b) =>
  p.x + HW > b.min.x + EPS && p.x - HW < b.max.x - EPS &&
  p.z + HW > b.min.z + EPS && p.z - HW < b.max.z - EPS &&
  p.y + PLAYER.h > b.min.y + EPS && p.y < b.max.y - EPS;

// Is there room for the head if the player steps up onto b? (a low ceiling means no climbing there)
const overXZ = (p, b) => p.x + HW > b.min.x + EPS && p.x - HW < b.max.x - EPS && p.z + HW > b.min.z + EPS && p.z - HW < b.max.z - EPS;
const headroom = (p, b, boxes) => !boxes.some((o) => o !== b && overXZ(p, o) && o.min.y >= p.y + PLAYER.h - 0.4 && o.min.y < b.max.y + PLAYER.h - EPS && o.min.y > b.max.y - 0.01);

// Resolve X, then Z: step up onto anything no higher than 0.32 m, otherwise stop at its face.
export function moveHoriz(p, dx, dz, boxes) {
  for (const axis of ['x', 'z']) {
    const d = axis === 'x' ? dx : dz;
    if (!d) continue;
    p[axis] += d;
    for (const b of boxes) {
      if (!overlaps(p, b)) continue;
      if (b.max.y - p.y <= PLAYER.step + EPS && headroom(p, b, boxes)) p.y = b.max.y;
      else p[axis] = d > 0 ? b.min[axis] - HW : b.max[axis] + HW;
    }
  }
}

// Then Y. Returns true when standing on something.
export function moveVert(p, v, dt, boxes) {
  v.y -= PLAYER.gravity * dt;
  const prev = p.y;
  p.y += v.y * dt;
  let grounded = false;
  for (const b of boxes) {
    if (!overlaps(p, b)) continue;
    if (v.y <= 0 && prev >= b.max.y - 0.05) { p.y = b.max.y; v.y = 0; grounded = true; }
    else if (v.y > 0) { p.y = b.min.y - PLAYER.h; v.y = 0; }
  }
  return grounded;
}

export const blocked = (p, boxes) => boxes.some((b) => overlaps(p, b));

// If something low (steppable) now sits under the player, stand on it.
export function lift(p, boxes) {
  for (const b of boxes) if (overlaps(p, b) && b.max.y - p.y <= PLAYER.step + EPS) p.y = b.max.y;
}
