// Every cue gets a bracketed caption with a direction. Nobody needs sound to finish.
const root = () => document.getElementById('captions');
let enabled = true, size = 18;
export const captionSettings = { set enabled(v) { enabled = v; root().style.display = v ? '' : 'none'; }, set size(v) { size = v; root().style.fontSize = v + 'px'; } };

export function caption(text, ttl = 2600) {
  const r = root(); if (!r || !enabled) return;
  const el = document.createElement('div');
  el.textContent = `[${text}]`;
  r.appendChild(el);
  while (r.children.length > 3) r.firstChild.remove();
  setTimeout(() => el.remove(), ttl);
}

// direction of a world point relative to where the listener is facing
export function direction(cam, p) {
  const to = { x: p.x - cam.position.x, z: p.z - cam.position.z };
  const yaw = cam.rotation.y, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const dot = to.x * fx + to.z * fz, cross = fx * to.z - fz * to.x; // cross>0: to the right
  const len = Math.hypot(to.x, to.z) || 1;
  const side = Math.abs(cross / len) < 0.35 ? '' : cross > 0 ? 'right' : 'left';
  const fb = Math.abs(dot / len) < 0.35 ? '' : dot > 0 ? 'ahead' : 'behind';
  return [fb, side].filter(Boolean).join(' ') || 'here';
}
