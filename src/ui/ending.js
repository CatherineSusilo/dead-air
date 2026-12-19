// The two ending shots, drawn on a 320x240 canvas scaled up with no smoothing.
// SINK: your shadow on wet tarmac with a second figure painted beneath it, its distance set by the buffer;
//       the card prints the lines between YOU and IT ("nothing" if there are none, and then the second
//       figure is painted over your shadow).
// LISTED: the clipboard exactly as you left it, with IT on it.
import { PALETTE } from '../config.js';

const W = 320, H = 240, hex = (n) => '#' + n.toString(16).padStart(6, '0');

function person(g, x, y, sx, sy, shear, fill, rim) {
  g.save(); g.translate(x, y); g.transform(1, 0, shear, 1, 0, 0); g.scale(sx, sy);
  const body = () => { g.beginPath(); g.arc(0, -46, 5, 0, 6.3); g.rect(-6, -40, 12, 22); g.rect(-5, -18, 4, 18); g.rect(1, -18, 4, 18); g.rect(-10, -40, 4, 18); g.rect(6, -40, 4, 18); };
  if (rim) { g.strokeStyle = rim; g.lineWidth = 2; body(); g.stroke(); }
  g.fillStyle = fill; body(); g.fill(); g.restore();
}

export function showEnding({ kind, between, labels, clipCanvas, onDone }) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:25;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font-family:"Courier New",monospace;opacity:0;transition:opacity 1.5s';
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const k = Math.max(1, Math.floor(Math.min(innerWidth / W, (innerHeight * 0.72) / H)));
  cv.style.cssText = `width:${W * k}px;height:${H * k}px;image-rendering:pixelated`;
  const card = document.createElement('div');
  card.style.cssText = 'color:#d9d2b8;font-size:20px;text-align:center;min-height:56px;opacity:0;transition:opacity 1.2s;text-shadow:1px 1px #000';
  el.append(cv, card); document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = 1; });
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const names = between.map((id) => labels[id] ?? id.toLowerCase());
  const t0 = performance.now(); let done = false, raf = 0;
  const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); removeEventListener('keydown', finish); el.remove(); onDone(); };

  if (kind === 'sink') card.innerHTML = names.length ? `between you and it:<br>${names.join(', ')}` : 'between you and it:<br>nothing';
  else card.innerHTML = 'STILL LISTED';
  const rain = Array.from({ length: 60 }, () => [Math.random() * W, Math.random() * H, 3 + Math.random() * 4]);

  const frame = () => {
    const t = (performance.now() - t0) / 1000;
    if (kind === 'sink') {
      const sky = g.createLinearGradient(0, 0, 0, H * 0.45); sky.addColorStop(0, '#0f1210'); sky.addColorStop(1, '#2a302c');
      g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.45);
      g.fillStyle = '#151816'; for (let i = 0; i < 9; i++) g.fillRect(i * 38 - 6, H * 0.45 - 30 - ((i * 37) % 40), 30, 80);   // the block opposite
      g.fillStyle = '#1b1e1c'; g.fillRect(0, H * 0.45, W, H);                                                               // wet tarmac
      g.fillStyle = 'rgba(224,160,64,.22)'; for (let i = 0; i < 6; i++) g.fillRect(40 + i * 45, H * 0.5 + i * 12, 24 + i * 4, 2); // sodium on the wet
      const buffer = between.length, gap = buffer ? 14 + 16 * buffer : 0;
      person(g, 150, 168, 1.1, -0.55, -2.6, 'rgba(0,0,0,.85)', null);                                                      // your shadow, laid on the ground
      person(g, 150 + gap, 168 + (buffer ? 8 + 8 * buffer : 0), 1.1, -0.55, -2.6, hex(PALETTE.itInk), hex(PALETTE.itRim)); // the second figure, painted beneath
    } else {
      g.fillStyle = '#0b0d0a'; g.fillRect(0, 0, W, H);
      const s = Math.min(W / clipCanvas.width, H / clipCanvas.height) * 0.98;
      g.drawImage(clipCanvas, (W - clipCanvas.width * s) / 2, (H - clipCanvas.height * s) / 2, clipCanvas.width * s, clipCanvas.height * s);
    }
    g.strokeStyle = 'rgba(180,190,190,.5)'; g.lineWidth = 1;
    if (kind === 'sink') for (const d of rain) { g.beginPath(); g.moveTo(d[0], d[1]); g.lineTo(d[0] - 1, d[1] + d[2]); g.stroke(); d[1] += 5; d[0] -= 0.6; if (d[1] > H) { d[1] = -4; d[0] = Math.random() * W; } }
    if (t > 3) card.style.opacity = 1;
    if (t > 11) finish(); else raf = requestAnimationFrame(frame);
  };
  frame();
  setTimeout(() => addEventListener('keydown', finish), 4000); // skippable, but not by the key you were just holding
}
