// An ink smear on the screen edge IT is on: when it climbs, and while it hunts out of sight.
let strength = 1;
export const smearSettings = { set strength(v) { strength = v; } };
const edges = {};
function el(name, css) {
  if (!edges[name]) { const d = document.createElement('div'); d.style.cssText = `position:fixed;pointer-events:none;z-index:4;opacity:0;transition:opacity .15s;${css}`; document.body.appendChild(d); edges[name] = d; }
  return edges[name];
}
const GRAD = (dir) => `linear-gradient(${dir}, rgba(19,17,15,.92), rgba(19,17,15,0))`;
const SIDES = {
  left: 'left:0;top:0;bottom:0;width:18%;background:' + GRAD('to right'),
  right: 'right:0;top:0;bottom:0;width:18%;background:' + GRAD('to left'),
  top: 'top:0;left:0;right:0;height:18%;background:' + GRAD('to bottom'),
  bottom: 'bottom:0;left:0;right:0;height:18%;background:' + GRAD('to top'),
};

// side = 'left' | 'right' | 'ahead' | 'behind'
export function smear(side, ms = 500) {
  const key = side === 'ahead' ? 'top' : side === 'behind' ? 'bottom' : side;
  if (!SIDES[key] || strength <= 0) return;
  const d = el(key, SIDES[key]);
  d.style.opacity = String(Math.min(1, strength)); clearTimeout(d._t); d._t = setTimeout(() => { d.style.opacity = 0; }, ms);
}

// which screen edge a world point is on, from where the camera faces
export function sideOf(cam, p) {
  const dx = p.x - cam.position.x, dz = p.z - cam.position.z, yaw = cam.rotation.y;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), len = Math.hypot(dx, dz) || 1;
  const dot = (fx * dx + fz * dz) / len, cross = (fx * dz - fz * dx) / len;
  if (Math.abs(cross) > Math.abs(dot)) return cross > 0 ? 'right' : 'left';
  return dot > 0 ? 'ahead' : 'behind';
}
