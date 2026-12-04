// The figure at the glass: his blurred shape on the frosted pane. He sits,
// rocks, stands, reaches for the handle, and turns away while you record.
// It never lunges, never grows fast: every pose change is a slow cross-fade.
// With a baked sprite sheet (the rigged Meshy figure) it shows those frames;
// without one it falls back to the drawn two-frame sway.
import { drawnTex } from './kit.js';

const W = 48;
const H = 64;

function figure(g, pose, sway, breath = 0) {
  const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const x = 24 + sway;
  if (pose === 'sit' || pose === 'rock') { dot(x, 36 - breath * 0.4, 7); poly([[x - 13, 64], [x - 9 - breath, 44], [x + 9 + breath, 44], [x + 13, 64]]); }
  if (pose === 'stand') { dot(x, 18 - breath * 0.4, 7); poly([[x - 11, 64], [x - 10 - breath, 26], [x + 10 + breath, 26], [x + 11, 64]]); }
  if (pose === 'reach') { dot(x - 2, 19, 7); poly([[x - 13, 64], [x - 12, 27], [x + 8, 27], [x + 9, 64]]); poly([[x + 6, 29], [x + 18, 44], [x + 16, 48], [x + 3, 36]]); }
  if (pose === 'close') { dot(x, 21 - breath * 0.5, 12); poly([[x - 22, 64], [x - 17 - breath, 33], [x + 17 + breath, 33], [x + 22, 64]]); }
  if (pose === 'away') { dot(x + 5, 36, 6); poly([[x - 5, 64], [x - 2, 44], [x + 12, 44], [x + 15, 64]]); }
}

export function makeSilhouette() {
  const state = { pose: 'none', prev: 'none', mix: 1, t: 0, since: 0, prevSince: 0, lit: 1, sheet: null };
  const FPS = 3; // the motion clips are four seconds long, twelve frames
  const baked = (g, pose, since, sway) => {
    const { img, spec } = state.sheet;
    const row = spec.rows.indexOf(pose);
    if (row < 0) return false;
    const n = spec.frames;
    const k = Math.floor(since * FPS);
    // reaching happens once and holds; everything else goes there and back
    const frame = pose === 'reach' ? Math.min(n - 1, k) : n - 1 - Math.abs((k % (2 * n - 2)) - (n - 1));
    g.drawImage(img, frame * W, row * H, W, H, pose === 'rock' ? sway * 0.6 : 0, 0, W, H);
    return true;
  };
  const sh = drawnTex(W, H, (g) => {
    const l = state.lit;
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, `rgb(${(183 * l) | 0},${(200 * l) | 0},${(207 * l) | 0})`);
    grad.addColorStop(1, `rgb(${(130 * l) | 0},${(150 * l) | 0},${(160 * l) | 0})`);
    g.filter = 'none';
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.filter = 'blur(2px)';
    const sway = (p) => (p === 'rock' ? Math.sin(state.t * 1.3) * 3 : Math.sin(state.t * 0.6) * 0.6);
    const breath = Math.sin(state.t * 0.85) * 0.7;
    for (const [p, a, since] of [[state.prev, 1 - state.mix, state.prevSince], [state.pose, state.mix, state.since]]) {
      if (p === 'none' || a <= 0.01) continue;
      if (state.sheet) {
        g.globalAlpha = a * 0.84;
        const done = baked(g, p, since, sway(p));
        g.globalAlpha = 1;
        if (done) continue;
      }
      g.fillStyle = `rgba(39,50,58,${a * 0.92})`;
      figure(g, p, sway(p), breath);
    }
    g.filter = 'none';
    for (let i = 0; i < 160; i++) {
      g.fillStyle = 'rgba(255,255,255,.07)';
      g.fillRect((Math.random() * W) | 0, (Math.random() * H) | 0, 1, 1);
    }
  });

  let acc = 0;
  return {
    tex: sh.tex,
    get pose() { return state.pose; },
    set(pose) {
      if (pose === state.pose) return;
      state.prev = state.pose;
      state.prevSince = state.since;
      state.pose = pose;
      state.since = 0;
      state.mix = 0;
    },
    light(v) { state.lit = v; },
    sheet(img, spec) { state.sheet = { img, spec }; },
    update(dt) {
      state.t += dt;
      state.since += dt;
      state.prevSince += dt;
      state.mix = Math.min(1, state.mix + dt * 0.45);
      acc += dt;
      if (acc > 0.1) { acc = 0; sh.redraw(); }
    },
  };
}
