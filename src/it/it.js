// IT: LISTED -> SURFACING (1.0 s) -> HUNTING -> REACHING (0.6 s) -> CAUGHT, or SUNK -> LISTED.
// It has no sound of its own; the audio layer cuts its footsteps from the last voice it passed.
// Fairness: every hunt is caused by the player's own sort, it never surfaces closer than 3 m,
// always walks (no teleport mid-hunt), and uses no random timing.
import * as THREE from 'three';
import { bus } from '../config.js';
import { isHunting } from '../core/list.js';
import { moveHoriz, moveVert } from '../player/collision.js';

export const itSettings = { slow: false, noChase: false }; // slow hunt = 60% speed; no-chase: it surfaces but stands still

const BASE = 1.2, PER_CLIMB = 0.2, SURFACE_TIME = 1.0, REACH_DIST = 0.8, REACH_DY = 0.5, REACH_TIME = 0.6, CAUGHT_TIME = 0.7, STEP = 0.75;

export function createIt({ level, world, flat, player }) {
  const anchor = new THREE.Vector3(level.itAnchor[0], level.itAnchor[1], level.itAnchor[2]);
  const pos = { x: anchor.x, y: anchor.y, z: anchor.z }, vel = { y: 0 };
  const it = { state: 'LISTED', pos, firstHunt: true };
  let t = 0, climbs = 0, reach = 0, stepAcc = 0, yaw = 0, sway = 0, speed0 = BASE, walked = 0;

  const horiz = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // it bleeds up from the floor while surfacing, and bobs and sways as it walks (it never just appears)
  const pose = () => {
    const rise = it.state === 'SURFACING' ? 1 - Math.max(0, t / SURFACE_TIME) : 1, e = 1 - (1 - rise) ** 3;
    const step = Math.sin(walked * Math.PI / STEP);
    world.setPose('IT', new THREE.Vector3(pos.x, pos.y + Math.abs(step) * 0.05, pos.z), yaw, Math.max(0.02, e), 1 + (1 - e) * 0.8, step * 0.03);
  };
  const forward = () => ({ x: -Math.sin(player.yaw ?? 0), z: -Math.cos(player.yaw ?? 0) });
  const inView = (x, z) => { const f = forward(), dx = x - player.pos.x, dz = z - player.pos.z, d = Math.hypot(dx, dz) || 1; return (f.x * dx + f.z * dz) / d > 0.45; };
  const face = () => { yaw = Math.atan2(player.pos.x - pos.x, player.pos.z - pos.z); };

  function surface() {
    const hunt = level.hunt ?? {};
    const minDist = it.firstHunt ? (hunt.minDist ?? 3) : 3;
    // start at the anchor if it is far enough; otherwise from a spawn point at least minDist away,
    // preferring one you cannot see (so it comes from behind you, not out of thin air in front of you)
    const spots = [[anchor.x, anchor.z], ...(level.itSpawns ?? [])].map((c) => ({ c, d: horiz({ x: c[0], z: c[1] }, player.pos) }));
    const far = spots.filter((sp) => sp.d >= minDist);
    const hidden = far.filter((sp) => !inView(sp.c[0], sp.c[1]));
    const pool = hidden.length ? hidden : far;
    // the anchor wins if it qualifies (the scare is built around it); else the farthest qualifying spot; else the farthest there is
    const start = (pool.find((sp) => sp.c === spots[0].c) ?? (pool.length ? pool : spots).slice().sort((a, b) => b.d - a.d)[0]).c;
    pos.x = start[0]; pos.z = start[1]; pos.y = anchor.y; vel.y = 0;
    speed0 = it.firstHunt && hunt.speed ? hunt.speed : BASE;
    it.firstHunt = false; climbs = 0; reach = 0; stepAcc = 0; walked = 0; t = SURFACE_TIME; sway = 2;
    it.state = 'SURFACING'; world.lampMul = 0.3; face(); pose();
    bus.emit('it:surface', { pos });
  }
  function reset() {
    it.state = 'LISTED'; pos.x = anchor.x; pos.z = anchor.z; pos.y = anchor.y; vel.y = 0; yaw = 0;
    climbs = 0; reach = 0; world.lampMul = 1; pose();
    if (level.itCurtain) world.setOffset(level.itCurtain, new THREE.Vector3());
  }

  const subs = [
    ['sort:climb', ({ events, passed }) => {
      if (events.some((e) => e.type === 'surfaced')) surface();
      else if (isHunting(flat.st) && passed) climbs++; // any other sort during a hunt: it climbs one more and speeds up
    }],
    ['hunt:end', () => { reset(); bus.emit('it:sunk'); }],
    ['undo', reset], ['restart', reset], ['fall-restore', reset], ['caught-restore', reset],
  ];
  for (const [ev, fn] of subs) bus.on(ev, fn);

  Object.assign(it, {
    dispose() { for (const [ev, fn] of subs) bus.off(ev, fn); },
    reset,
    speed: () => (speed0 + PER_CLIMB * climbs) * (itSettings.slow ? 0.6 : 1) * (itSettings.noChase ? 0 : 1),
    update(dt, boxes) {
      if (level.itCurtain && sway > 0) { // the curtain moves because something real stepped out from behind it
        sway -= dt; world.setOffset(level.itCurtain, new THREE.Vector3(Math.sin(sway * 11) * 0.05 * Math.min(1, sway), 0, 0));
      }
      if (it.state === 'SURFACING') {
        face(); pose();
        world.lampMul = 0.3 + 0.7 * Math.max(0, 1 - t) ** 3;
        if ((t -= dt) <= 0) { it.state = 'HUNTING'; world.lampMul = 1; bus.emit('it:hunt'); }
      } else if (it.state === 'HUNTING' || it.state === 'REACHING') {
        face();
        const d = horiz(pos, player.pos), sp = it.speed();
        if (d > 0.05 && sp > 0) {
          const dx = (player.pos.x - pos.x) / d * sp * dt, dz = (player.pos.z - pos.z) / d * sp * dt, ox = pos.x, oz = pos.z;
          moveHoriz(pos, dx, dz, boxes); moveVert(pos, vel, dt, boxes);
          const moved = Math.hypot(pos.x - ox, pos.z - oz); stepAcc += moved; walked += moved;
          if (stepAcc >= STEP) { stepAcc -= STEP; bus.emit('it:step', { pos }); }
        }
        pose();
        // reach is real 3D: a thing on a lower step, or under the loft, is not touching you
        if (d < REACH_DIST && Math.abs(pos.y - player.pos.y) < REACH_DY) {
          it.state = 'REACHING'; reach += dt;
          if (reach >= REACH_TIME) { it.state = 'CAUGHT'; t = CAUGHT_TIME; bus.emit('caught'); }
        } else { it.state = 'HUNTING'; reach = 0; }
      } else if (it.state === 'CAUGHT') {
        if ((t -= dt) <= 0) { it.state = 'LISTED'; bus.emit('caught-done'); }
      }
    },
  });
  reset();
  return it;
}
