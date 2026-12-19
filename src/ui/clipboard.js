import * as THREE from 'three';
import { bus, PALETTE } from '../config.js';
import { isIts } from '../core/list.js';
import { mat } from '../world/materials.js';

// The clipboard is the health bar, the map and the puzzle board. 160x240 canvas on a 3D board.
const W = 160, H = 240, ROW = 17, TOP = 28, SLIDE = 0.45;
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const easeOut = (t) => 1 - (1 - t) ** 3;
// deterministic hand wobble per glyph: +-4 degrees, +-1 px baseline
const wob = (id, i) => { const h = Math.sin((id.charCodeAt(0) * 31 + i * 17) * 12.9898) * 43758.5453; const f = h - Math.floor(h); return [(f - 0.5) * 0.14, Math.round((f * 7 % 1 - 0.5) * 2)]; };

function paper() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = hex(PALETTE.paper); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(90,80,50,${Math.random() * 0.12})`; g.fillRect(Math.random() * W, Math.random() * H, 2, 1); }
  g.strokeStyle = 'rgba(80,110,140,.25)';
  for (let y = TOP + 3; y < H; y += ROW) { g.beginPath(); g.moveTo(4, y); g.lineTo(W - 4, y); g.stroke(); }
  return c;
}

export function createClipboard(level) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const bg = paper();
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false;

  const rig = new THREE.Group(), board = new THREE.Group();
  board.add(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.51), new THREE.MeshBasicMaterial({ map: tex, fog: false, color: 0xa8a290 })));
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.54, 0.012), mat('darkwood')); back.position.z = -0.009; board.add(back);
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.035, 0.02), mat('metal')); clip.position.set(0, 0.255, 0.006); board.add(clip);
  rig.add(board); rig.visible = false; // the board is drawn as a crisp overlay now: 3D at 240p was unreadable
  cv.style.cssText = 'position:fixed;left:0;bottom:0;z-index:3;pointer-events:none;image-rendering:pixelated;filter:brightness(.92) contrast(1.05)';
  document.body.appendChild(cv);

  const rows = new Map(); // id -> { y, from, to, t, stroke, scribble, tap }
  level.lines.forEach((l) => rows.set(l.id, { y: -40, from: -40, to: -40, t: 1, delay: 0, stroke: 1, scribble: 0, tap: 0 }));
  let raised = 0, pend = { passed: null }, time = 0, underline = 0, lastTarget = null, first = true;
  const label = Object.fromEntries(level.lines.map((l) => [l.id, l.label ?? l.id.toLowerCase()]));

  const onSort = ({ id, passed }) => { rows.get(id).stroke = 0; pend = { passed }; };
  const onRefuse = ({ id, reason }) => { const r = rows.get(id); if (r) { if (reason === 'wont-fit') r.scribble = 0.5; else r.tap = 0.35; } };
  bus.on('sort:start', onSort); bus.on('refuse', onRefuse);

  function glyphs(text, x, y, id, size, color) {
    g.fillStyle = color; g.font = `${size}px "Courier New", monospace`;
    let cx = x;
    [...text].forEach((ch, i) => {
      const [rot, dy] = wob(id, i);
      g.save(); g.translate(cx, y + dy); g.rotate(rot); g.fillText(ch, 0, 0); g.restore();
      cx += g.measureText(ch).width;
    });
    return cx - x;
  }

  return {
    rig, canvas: cv, raisedAmount: () => raised,
    dispose() { bus.off('sort:start', onSort); bus.off('refuse', onRefuse); cv.remove(); },
    setVisible(v) { cv.style.display = v ? '' : 'none'; },
    // ctx: { st, target, hint:{id,glyph}|null, raised:bool, delivered:[], canSort:(op,id)->bool }
    update(dt, ctx) {
      time += dt;
      raised += ((ctx.raised ? 1 : 0) - raised) * (1 - Math.exp(-dt * 12));
      const o = ctx.st.order, you = o.indexOf('YOU');
      o.forEach((id, i) => {
        const r = rows.get(id), to = TOP + i * ROW;
        if (first) { r.y = r.from = r.to = to; r.t = 1; return; }
        if (r.to !== to) { r.from = r.y; r.to = to; r.t = -((id === 'IT' || id === pend.passed) ? 0.2 : 0); }
        if (r.t < 1) { r.t += dt / SLIDE; r.y = r.from + (r.to - r.from) * easeOut(Math.max(0, Math.min(1, r.t))); }
        r.stroke = Math.min(1, r.stroke + dt / 0.18); r.scribble = Math.max(0, r.scribble - dt); r.tap = Math.max(0, r.tap - dt);
      });
      first = false;

      g.drawImage(bg, 0, 0);
      glyphs(level.title, 8, 14, 'title', 10, hex(PALETTE.pencil));
      const itIdx = o.indexOf('IT');
      for (const id of o) {
        const r = rows.get(id), i = o.indexOf(id), y = r.y;
        const sunk = i > you, its = isIts(ctx.st, id);
        if (sunk) { g.fillStyle = its ? 'rgba(20,16,12,.28)' : 'rgba(60,64,60,.13)'; g.fillRect(2, y - 12, W - 4, ROW); }
        const isTarget = ctx.target === id;
        const pulse = ctx.hint?.id === id && ctx.hint.pulse ? 0.5 + 0.5 * Math.sin(time * 7) : 0;
        if (ctx.hint?.id === id && ctx.hint.dot) { g.fillStyle = 'rgba(43,47,51,.55)'; g.beginPath(); g.arc(W - 8, y - 4, 2.2, 0, 6.3); g.fill(); } // a faint pencil dot
        if (pulse) { g.fillStyle = `rgba(224,160,64,${0.15 + pulse * 0.25})`; g.fillRect(2, y - 12, W - 4, ROW); }
        let w;
        if (id === 'YOU') { g.fillStyle = hex(PALETTE.pencil); g.fillRect(4, y - 9, 3, 9); w = glyphs('you', 11, y, id, 12, hex(PALETTE.pencil)); }
        else if (id === 'IT') w = glyphs('IT', 11, y, 'IT', 14, '#2a1a3a'); // not your handwriting
        else {
          // long names shrink to fit the paper
          let size = 11; g.font = `${size}px "Courier New", monospace`;
          while (size > 7 && g.measureText(label[id]).width > W - 52) { size--; g.font = `${size}px "Courier New", monospace`; }
          w = glyphs(label[id], 11, y, id, size, sunk ? '#4a4e52' : hex(PALETTE.pencil));
          if (level.marked.includes(id) && !ctx.delivered.includes(id)) { // a pencil circle: this is what you are here to clear
            g.strokeStyle = '#8a3a2a'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(11 + w / 2, y - 4, w / 2 + 6, 8.5, -0.05, 0, 6.2); g.stroke();
          }
        }
        if (ctx.delivered.includes(id)) { g.strokeStyle = hex(PALETTE.pencil); g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, y - 4); g.lineTo(12 + w, y - 5); g.stroke(); }
        if (r.stroke < 1) { g.strokeStyle = hex(PALETTE.pencil); g.lineWidth = 2; g.beginPath(); g.moveTo(4, y - 3); g.lineTo(4 + (W - 8) * r.stroke, y - 5); g.stroke(); }
        if (r.scribble) { g.strokeStyle = '#7a2a24'; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 14; k++) g.lineTo(6 + k * 10.5, y - 3 + (k % 2 ? 4 : -4)); g.stroke(); }
        if (r.tap) { g.fillStyle = hex(PALETTE.pencil); g.fillRect(W - 12, y - 8, 3, 3); g.fillRect(W - 8, y - 5, 3, 3); }
        if (isTarget || (ctx.hint?.id === id && ctx.hint.glyph)) {
          if (isTarget) { g.strokeStyle = hex(PALETTE.pencil); g.lineWidth = 1.5; g.beginPath(); g.moveTo(10, y + 2); g.lineTo(14 + w, y + 2); g.stroke(); }
          const ops = isTarget ? ['sink', 'raise'].filter((op) => ctx.canSort(op, id)) : [ctx.hint.glyph];
          ops.forEach((op, k) => {
            const gx = W - 30 + k * 13, glow = ctx.hint?.id === id && ctx.hint.glyph === op ? (ctx.hint.pulse ? 0.5 + 0.5 * Math.sin(time * 7) : 0.35) : 0;
            g.fillStyle = glow ? `rgba(224,160,64,${0.5 + glow * 0.5})` : hex(PALETTE.paper);
            g.fillRect(gx - 1, y - 10, 12, 12); g.strokeStyle = hex(PALETTE.pencil); g.lineWidth = 1; g.strokeRect(gx - 1, y - 10, 12, 12);
            glyphs(op === 'sink' ? 'Q' : 'E', gx + 2, y, 'glyph', 10, hex(PALETTE.pencil));
          });
        }
      }
      if (ctx.leave) { g.fillStyle = 'rgba(43,47,51,.85)'; g.fillRect(4, H - 18, W - 8, 14); glyphs('hold L: leave this flat', 8, H - 7, 'leave', 9, hex(PALETTE.paper)); }
      tex.needsUpdate = true;

      // rest: low on the left, partly out of frame. raised: filling the view.
      const k = raised;
      // rest: low on the left, bottom part off screen. raised: big, in the middle. Whole-number-ish scales keep pixels square.
      const sRest = Math.max(2, Math.round(innerHeight / 330)), sUp = (innerHeight * 0.94) / H, sc = sRest + (sUp - sRest) * k;
      const restBottom = -H * sc * 0.3, upBottom = (innerHeight - H * sc) / 2, upLeft = (innerWidth - W * sc) / 2;
      cv.style.width = `${W * sc}px`; cv.style.height = `${H * sc}px`;
      cv.style.left = `${14 + (upLeft - 14) * k}px`; cv.style.bottom = `${restBottom + (upBottom - restBottom) * k}px`;
    },
    // for hint dots on rows: clipboard reads them from ctx
    rowIds: () => [...rows.keys()],
  };
}
