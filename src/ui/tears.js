// Tears in your eyes: water welling up from the bottom of your sight, its
// edge wobbling and catching the light, rising until the picture swims in it;
// now and then it spills, and a drop runs down and is gone. Drawn small and
// scaled up with no smoothing, like the rest of the screen. Over the game,
// under the words.
const W = 240, H = 135;

export function makeTears() {
  const cv = Object.assign(document.createElement('canvas'), { width: W, height: H, id: 'tears' });
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '9', pointerEvents: 'none', imageRendering: 'pixelated', opacity: '0', transition: 'opacity 1.5s' });
  // the water itself is clear: it only blurs and swells what is behind it,
  // so it is a backdrop filter cut to the waterline, under the glints
  const water = Object.assign(document.createElement('div'), { id: 'tearwater' });
  water.setAttribute('aria-hidden', 'true');
  Object.assign(water.style, { position: 'fixed', inset: '0', zIndex: '9', pointerEvents: 'none', backdropFilter: 'blur(5px) brightness(1.12) saturate(.75)', background: 'rgba(190,205,215,.05)', clipPath: 'inset(100% 0 0 0)', opacity: '0', transition: 'opacity 1.5s' });
  document.body.append(water, cv);
  const g = cv.getContext('2d');
  let drops = [], on = false, t = 0, last = 0, raf = 0, ramp = 10, fill = 0;

  // the waterline: low in the middle, banked up at the corners where the
  // lids meet, trembling with every breath
  const edge = (x) => {
    const c = Math.abs(x - W / 2) / (W / 2);
    return H - fill * H * (0.42 + 0.28 * c ** 2.5) - Math.sin(x * 0.06 + t * 1.7) * 1.6 - Math.sin(x * 0.17 - t * 1.1) * 0.9 - Math.sin(t * 9) * 0.6 * fill;
  };

  const draw = (dt) => {
    g.clearRect(0, 0, W, H);
    if (fill > 0.005) {
      // cut the clear water to the waterline
      const pts = [];
      for (let x = 0; x <= W; x += 8) pts.push(`${((x / W) * 100).toFixed(1)}% ${((edge(x) / H) * 100).toFixed(1)}%`);
      water.style.clipPath = `polygon(0% 100%, ${pts.join(', ')}, 100% 100%)`;
      // the meniscus: a faint glint along the lip, broken, as light catches it
      for (let x = 0; x <= W; x += 1) {
        const k = Math.sin(x * 0.045 + t * 0.9) * Math.sin(x * 0.11 - t * 0.5);
        if (k < 0.45) continue;
        g.fillStyle = `rgba(255,255,255,${(k - 0.45) * 0.35})`;
        g.fillRect(x, Math.round(edge(x)), 1, 1);
      }
    }
    // spilt drops: bead on the lip, then run down and thin out
    for (const d of drops) {
      if (d.r < d.size) { d.r += dt * 3; d.y = edge(d.x) - d.r * 0.4; continue; }
      d.v = Math.min(60, d.v + dt * 40);
      d.y += d.v * dt;
      d.x += Math.sin(t * 2.3 + d.wob) * dt * 3;
      d.r = Math.max(0.6, d.r - dt * 0.5);
      d.trail.push([d.x, d.y]);
      if (d.trail.length > 10) d.trail.shift();
      d.trail.forEach(([x, y], i) => { g.fillStyle = `rgba(225,232,236,${(i / d.trail.length) * 0.25})`; g.fillRect(Math.round(x), Math.round(y), 1, 2); });
      g.fillStyle = 'rgba(30,40,48,.4)';
      g.beginPath(); g.arc(d.x, d.y + d.r * 0.3, d.r, 0, 7); g.fill();
      g.fillStyle = 'rgba(215,228,234,.5)';
      g.beginPath(); g.arc(d.x, d.y, d.r * 0.8, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,.8)';
      g.fillRect(Math.round(d.x - d.r * 0.3), Math.round(d.y - d.r * 0.4), 1, 1);
    }
    drops = drops.filter((d) => d.y < H + 4);
  };

  const loop = (now) => {
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    if (on) {
      fill = Math.min(1, t / ramp);
      // a spill every couple of seconds, more as it fills, mostly near the corners
      if (fill > 0.15 && drops.length < 4 && Math.random() < dt * (0.3 + fill * 0.8)) {
        const side = Math.random() < 0.5 ? 0.12 : 0.88;
        drops.push({ x: W * (side + (Math.random() - 0.5) * 0.18), y: 0, r: 0.5, size: 1.6 + Math.random() * 1.6, v: 0, wob: Math.random() * 6, trail: [] });
      }
    }
    draw(dt);
    if (on || drops.length) raf = requestAnimationFrame(loop);
  };

  return {
    // start welling up; full after about `secs`
    start(secs = 10) {
      ramp = secs; t = 0; last = 0; on = true; drops = []; fill = 0;
      cv.style.opacity = '1';
      water.style.opacity = '1';
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    stop() {
      on = false;
      cv.style.opacity = '0';
      water.style.opacity = '0';
      setTimeout(() => { drops = []; fill = 0; g.clearRect(0, 0, W, H); water.style.clipPath = 'inset(100% 0 0 0)'; }, 1600);
    },
  };
}
