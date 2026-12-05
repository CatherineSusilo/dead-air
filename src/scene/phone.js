// The phone in your hands on the fall tape: an endless feed of short vertical
// clips, swiped away every few seconds by a thumb that isn't really yours.
// Drawn tiny and blown up with hard pixels, at a low frame rate like the rest
// of the picture. Generic on purpose: no app name, no logos.
import * as THREE from 'three';
import { M } from './kit.js';

const W = 36, H = 72;
const CLIPS = [
  ['#3b2a4f', '#a0476b', '#f2d06b'],   // someone dancing in a bedroom
  ['#1d3b3a', '#4f8f7a', '#e8e1c8'],
  ['#4a2a18', '#c46a2b', '#f7e6b0'],
  ['#202a44', '#5468a8', '#f0b8c8'],
  ['#3a3a1c', '#9a9a3e', '#ffffff'],
];
const HEART = ['.X.X.', 'XXXXX', '.XXX.', '..X..'];

export function buildPhone() {
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.148, 0.009), M(0x111214)));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.138), new THREE.MeshBasicMaterial({ map: tex }));
  screen.position.z = 0.0047;
  group.add(screen);
  const glow = new THREE.PointLight(0x9db8ff, 0.7, 1.1);
  glow.position.z = 0.12;
  group.add(glow);

  let t = 0, frame = 0, clip = 0, next = 2.5, slide = -1;
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, w, h); };

  function drawClip(i, y0) {
    const [bg, mid, fg] = CLIPS[i % CLIPS.length];
    px(0, y0, W, H, bg);
    px(0, y0 + 30, W, 42, mid);                                   // a floor, a bed, a wall
    const sway = Math.sin(t * 6 + i) * 3;
    px(14 + sway, y0 + 18, 7, 7, fg);                             // a head
    px(12 + sway * 0.6, y0 + 25, 11, 16, fg);                     // a body, dancing
    px(9 + sway, y0 + 27 + Math.sin(t * 12) * 3, 3, 9, fg);       // arms going
    px(24 + sway * 0.4, y0 + 27 - Math.sin(t * 12) * 3, 3, 9, fg);
    // the column of buttons down the right
    HEART.forEach((row, r) => [...row].forEach((ch, k) => ch === 'X' && px(W - 7 + k, y0 + 30 + r, 1, 1, '#e8344a')));
    px(W - 6, y0 + 35, 4, 1, '#ffffff');
    px(W - 7, y0 + 39, 5, 4, '#ffffff'); px(W - 6, y0 + 43, 1, 1, '#ffffff');   // a speech bubble
    px(W - 6, y0 + 45, 4, 1, '#ffffff');
    px(W - 7, y0 + 49, 4, 1, '#ffffff'); px(W - 4, y0 + 48, 1, 3, '#ffffff');   // an arrow
    px(W - 6, y0 + 53, 4, 1, '#ffffff');
    // a handle and a caption nobody reads, and how far through the clip is
    px(3, y0 + 58, 3, 3, '#ffffff'); px(7, y0 + 59, 9 + (i * 5) % 8, 1, '#ffffff');
    px(3, y0 + 63, 22 - (i * 3) % 9, 1, '#d8d8d8');
    px(3, y0 + 66, 14 + (i * 7) % 10, 1, '#d8d8d8');
    px(0, y0 + H - 2, W, 1, '#555555');
    px(0, y0 + H - 2, (W * Math.min(1, (2.5 - Math.max(0, next)) / 2.5)) | 0, 1, '#ffffff');
  }

  const phone = {
    group,
    swiping: () => slide >= 0,
    update(dt) {
      t += dt;
      next -= dt;
      if (next <= 0 && slide < 0) slide = 0;
      if (slide >= 0) {
        slide += dt / 0.28;
        if (slide >= 1) { slide = -1; clip++; next = 2.2 + Math.random() * 2.4; }
      }
      // twelve frames a second, like a cheap capture
      if ((frame += dt) < 1 / 12) return;
      frame = 0;
      const off = slide >= 0 ? Math.round(slide * slide * H) : 0;
      drawClip(clip, -off);
      if (off) drawClip(clip + 1, H - off);
      tex.needsUpdate = true;
      glow.color.set(CLIPS[clip % CLIPS.length][1]).lerp(new THREE.Color(0x9db8ff), 0.6);
    },
  };
  phone.update(0);
  return phone;
}
