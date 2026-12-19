// One flat in play: the list, snapshots, undo, restart, carrying, delivery, win.
import * as THREE from 'three';
import { bus, FEEL } from '../config.js';
import { createState, canSort, applySort, isHunting, isReal, buffer } from '../core/list.js';
import { isLit } from '../core/logic.js';
import { PLAYER } from '../player/collision.js';
import { input } from '../player/input.js';
import { heldCenter, groundAt, pickupOk, deliverOk, REACH } from './carry.js';

export function zoneAt(level, p) {
  for (const [name, z] of Object.entries(level.zones)) {
    const b = z.bounds;
    if (b && p.x >= b[0] && p.x <= b[2] && p.z >= b[1] && p.z <= b[3] && (!z.y || (p.y >= z.y[0] && p.y <= z.y[1]))) return name;
  }
  return level.entry;
}

const SWAP_AT = 0.1; // the object pops to its new paint layer; IT climbs itClimbDelay later

export function createFlat({ level, world, player, cam }) {
  const f = {
    level, world, player, st: createState(level.lines), held: null, delivered: [],
    sorts: 0, undos: 0, restarts: 0, time: 0, anim: null, history: [], won: false, fall: 0, target: null,
    listOpen: false, groundY: 0,

    zone: () => zoneAt(level, player.pos),
    lit: () => isLit(level, f.st, f.zone()),
    get buffer() { return buffer(f.st); },

    snapshot() {
      return {
        st: structuredClone(f.st), held: f.held, delivered: [...f.delivered],
        offsets: Object.fromEntries(level.marked.map((m) => [m, world.getOffset(m).toArray()])),
        player: { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw },
      };
    },
    restore(s) {
      f.anim = null; f.st = structuredClone(s.st); f.held = s.held; f.delivered = [...s.delivered];
      world.setState(f.st);
      for (const [m, o] of Object.entries(s.offsets)) world.setOffset(m, new THREE.Vector3(...o));
      player.teleport(s.player, s.player.yaw); f.groundY = s.player.y; f.listOpen = false;
    },

    // The player's own box, and anything being carried, may not share space with a line being raised.
    overlaps(id) {
      const pb = new THREE.Box3(
        new THREE.Vector3(player.pos.x - PLAYER.w / 2 + 0.01, player.pos.y + PLAYER.step, player.pos.z - PLAYER.w / 2 + 0.01),
        new THREE.Vector3(player.pos.x + PLAYER.w / 2 - 0.01, player.pos.y + PLAYER.h, player.pos.z + PLAYER.w / 2 - 0.01));
      const held = f.held ? world.boxesOf(f.held) : [];
      return world.boxesOf(id).some((b) => b.intersectsBox(pb) || held.some((h) => h !== b && id !== f.held && h.intersectsBox(b)));
    },

    request(op, id) {
      if (f.anim || f.won) return false;
      const r = canSort(f.st, op, id, { overlaps: f.overlaps, listOpen: f.listOpen });
      if (!r.ok) { bus.emit('refuse', { op, id, reason: r.reason }); return false; }
      f.history.push(f.snapshot());
      const res = applySort(f.st, op, id);
      if (f.held && op === 'sink' && (id === f.held || id === 'HANDS')) f.drop(true);
      f.st = res.state; f.sorts++;
      const passed = res.events.find((e) => e.type === 'climbed')?.passed ?? null;
      if (res.events.some((e) => e.type === 'surfaced')) f.huntRestore = { snap: f.history[f.history.length - 1], len: f.history.length - 1, sorts: f.sorts - 1 };
      f.anim = { t: 0, res, op, id, passed, applied: false, climbed: false };
      bus.emit('sort:start', { op, id, passed, events: res.events });
      return true;
    },

    undo() {
      if (isHunting(f.st) || !f.history.length) { bus.emit('refuse', { op: 'undo', id: null, reason: 'nothing' }); return; }
      f.restore(f.history.pop()); f.sorts = Math.max(0, f.sorts - 1); f.undos++;
      bus.emit('undo');
    },
    restart() {
      f.restore({
        st: createState(level.lines), held: null, delivered: [],
        offsets: Object.fromEntries(level.marked.map((m) => [m, [0, 0, 0]])),
        player: { ...level.start.pos.reduce((o, v, i) => ({ ...o, [['x', 'y', 'z'][i]]: v }), {}), yaw: level.start.yaw },
      });
      f.player.pos.y = 0;
      f.history.length = 0; f.sorts = 0; f.won = false; f.time = 0; f.restarts++;
      bus.emit('restart');
    },

    // Caught: back to the moment before the sort that started the hunt.
    caughtRestore() {
      const h = f.huntRestore;
      if (!h) return f.restart();
      f.restore(h.snap); f.history.length = h.len; f.sorts = h.sorts;
      bus.emit('caught-restore');
    },
    // the real line under the player's feet (stairs, loft floor, ...), for how footsteps sound
    standingOn() {
      for (let i = 0; i < f.st.order.indexOf('YOU'); i++) {
        const id = f.st.order[i];
        if (id === 'IT' || id === 'FLOOR') continue;
        for (const b of world.boxesOf(id)) {
          if (Math.abs(b.max.y - player.pos.y) < 0.03 && player.pos.x + 0.3 > b.min.x && player.pos.x - 0.3 < b.max.x && player.pos.z + 0.3 > b.min.z && player.pos.z - 0.3 < b.max.z) return id; // footprint, not centre
        }
      }
      return null;
    },

    // Where the solver should start from: the live state of the flat.
    solverFrom() {
      return {
        state: structuredClone(f.st), held: f.held, done: [...f.delivered], zone: f.zone(),
        at: Object.fromEntries(level.marked.map((m) => [m, zoneAt(level, world.centerOf(m))])),
      };
    },

    pickup(id) { f.held = id; bus.emit('pickup', { id }); },
    // Drops to the nearest real surface in front of the player (or leaves it where it was carried when sunk).
    drop(sunk = false) {
      const id = f.held; if (!id) return;
      f.held = null;
      if (sunk) { bus.emit('drop', { id, sunk }); return; }
      const fwd = cam.getWorldDirection(new THREE.Vector3()); fwd.y = 0; fwd.normalize();
      const x = player.pos.x + fwd.x * 0.7, z = player.pos.z + fwd.z * 0.7;
      const c = world.baseCenterOf(id), y = groundAt(world, x, z, player.pos.y + PLAYER.step);
      world.setOffset(id, new THREE.Vector3(x - c.x, y - world.baseMinY(id), z - c.z));
      bus.emit('drop', { id, sunk });
    },
    deliver() {
      const id = f.held, crate = world.taggedBoxes('crate')[0];
      f.held = null; f.delivered.push(id);
      const c = world.baseCenterOf(id), cc = crate.getCenter(new THREE.Vector3());
      world.setOffset(id, new THREE.Vector3(cc.x - c.x, 0.06 - world.baseMinY(id), cc.z - c.z));
      bus.emit('deliver', { id });
      if (level.marked.every((m) => f.delivered.includes(m))) { f.won = true; bus.emit('win'); }
    },

    // Is the crate under the reticle (within reach)?
    atCrate() {
      const crate = world.taggedBoxes('crate')[0]; if (!crate) return false;
      const o = cam.getWorldPosition(new THREE.Vector3()), ray = new THREE.Ray(o, cam.getWorldDirection(new THREE.Vector3()));
      const p = ray.intersectBox(crate.clone().expandByScalar(0.3), new THREE.Vector3());
      return p !== null && p.distanceTo(o) <= REACH;
    },
    // Why can (or can't) this marked item be picked up right now? 'ok' | 'sunk' | 'far' | 'dark' | 'blocked' | 'hands' | null
    pickState(id) {
      if (!level.marked.includes(id) || f.delivered.includes(id) || f.held) return null;
      if (!isReal(f.st, id)) return 'sunk';
      if (!isReal(f.st, 'HANDS')) return 'hands';
      const c = world.centerOf(id);
      if (c.distanceTo(cam.getWorldPosition(new THREE.Vector3())) > REACH) return 'far';
      if (!isLit(level, f.st, zoneAt(level, c))) return 'dark';
      return pickupOk(level, f.st, id, f.zone(), null, zoneAt(level, c), 0) ? 'ok' : 'blocked';
    },

    interact() {
      const crate = world.taggedBoxes('crate')[0];
      if (f.held) {
        if (!f.atCrate()) return f.drop();
        if (deliverOk(level, f.st, f.held, f.zone(), f.held)) f.deliver();
        else bus.emit('refuse', { op: 'deliver', id: f.held, reason: isHunting(f.st) ? 'hunt' : 'unreachable' });
      } else if (f.target && level.marked.includes(f.target) && !f.delivered.includes(f.target)) {
        const c = world.centerOf(f.target), d = c.distanceTo(cam.getWorldPosition(new THREE.Vector3()));
        const itemZone = zoneAt(level, c);
        if (pickupOk(level, f.st, f.target, f.zone(), null, itemZone, d)) f.pickup(f.target);
        else bus.emit('refuse', { op: 'pickup', id: f.target, reason: f.pickState(f.target) ?? 'blocked' });
      }
    },

    update(dt) {
      f.time += dt;
      const a = f.anim;
      if (a) {
        a.t += dt;
        if (!a.applied && a.t >= SWAP_AT) {
          a.applied = true; world.setState(a.res.mid); world.jitter(a.id, 0.05, 1);
          bus.emit('sort:apply', { op: a.op, id: a.id });
          if (a.res.events.some((e) => e.type === 'hunt-ended')) bus.emit('hunt:end');
        }
        if (!a.climbed && a.t >= SWAP_AT + FEEL.itClimbDelay) {
          a.climbed = true; world.setState(a.res.state);
          if (a.passed) world.jitter(a.passed, 0.015, 14);
          bus.emit('sort:climb', { passed: a.passed, events: a.res.events });
        }
        if (a.t >= FEEL.sortSeconds) f.anim = null;
      }
      if (f.held) {
        const c = world.baseCenterOf(f.held);
        world.setOffset(f.held, heldCenter(cam).sub(c));
      }
      if (input.clicked.has(0) && !f.raised) f.interact();
      // sinking the floor under you: fall for at most 1.2 s, then restore from before that sort, free
      if (player.grounded) f.groundY = player.pos.y; // 'the floor' is wherever you last stood (the finale goes down nine floors)
      f.fall = !player.grounded && player.vel.y < -1 ? f.fall + dt : 0;
      if (player.pos.y < f.groundY - 1.5 || f.fall > 1.2) {
        f.fall = 0;
        if (f.history.length) { f.restore(f.history.pop()); f.sorts = Math.max(0, f.sorts - 1); bus.emit('fall-restore'); }
        else f.restart();
      }
    },
  };
  f.restart(); f.restarts = 0;
  return f;
}
