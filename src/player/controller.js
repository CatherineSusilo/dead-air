import { FEEL } from '../config.js';
import { moveHoriz, moveVert, lift } from './collision.js';
import { input } from './input.js';

export const settings = { sensitivity: 0.0022, invertY: false, headBob: true };

export function createController(cam) {
  const c = {
    pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, z: 0, y: 0 }, yaw: 0, pitch: 0,
    grounded: false, phase: 0, speed: 0, frozen: false,
    teleport(p, yaw = 0) { Object.assign(c.pos, p); c.vel.x = c.vel.z = c.vel.y = 0; c.yaw = yaw; c.pitch = 0; },
    // returns 'step' on the frame a foot lands
    update(dt, boxes) {
      c.yaw -= input.mouse.dx * settings.sensitivity;
      c.pitch -= input.mouse.dy * settings.sensitivity * (settings.invertY ? -1 : 1);
      c.pitch = Math.max(-1.4, Math.min(1.4, c.pitch));
      let ix = 0, iz = 0;
      if (!c.frozen) {
        ix = (input.held('KeyD') ? 1 : 0) - (input.held('KeyA') ? 1 : 0);
        iz = (input.held('KeyS') ? 1 : 0) - (input.held('KeyW') ? 1 : 0);
      }
      const len = Math.hypot(ix, iz) || 1;
      const sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
      const tx = ((ix * cos + iz * sin) / len) * FEEL.moveSpeed * (ix || iz ? 1 : 0);
      const tz = ((-ix * sin + iz * cos) / len) * FEEL.moveSpeed * (ix || iz ? 1 : 0);
      const rate = (ix || iz ? FEEL.accel : FEEL.brake) * dt;
      for (const [k, t] of [['x', tx], ['z', tz]]) {
        const d = t - c.vel[k];
        c.vel[k] += Math.abs(d) <= rate ? d : Math.sign(d) * rate;
      }
      lift(c.pos, boxes);
      moveHoriz(c.pos, c.vel.x * dt, c.vel.z * dt, boxes);
      c.grounded = moveVert(c.pos, c.vel, dt, boxes);
      c.speed = Math.hypot(c.vel.x, c.vel.z);
      let ev = null;
      if (c.grounded && c.speed > 0.3) {
        const before = Math.floor(c.phase);
        c.phase += FEEL.bobHz * dt * (c.speed / FEEL.moveSpeed);
        if (Math.floor(c.phase) !== before) ev = 'step';
      }
      const bob = settings.headBob && c.grounded ? Math.sin(c.phase * Math.PI * 2) * FEEL.bobAmp * Math.min(1, c.speed / FEEL.moveSpeed) : 0;
      cam.position.set(c.pos.x, c.pos.y + FEEL.eye + bob, c.pos.z);
      cam.rotation.set(c.pitch, c.yaw, 0, 'YXZ');
      return ev;
    },
  };
  return c;
}
