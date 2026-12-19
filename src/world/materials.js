import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { canvasTex } from '../scene/textures.js';
import { psxify } from '../render/psxMaterial.js';

const hex = (n) => '#' + n.toString(16).padStart(6, '0');
const rnd = (n) => Math.random() * n;

function speckle(g, s, base, n, cols, size = 2) {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[(Math.random() * cols.length) | 0];
    g.fillRect((rnd(s)) | 0, (rnd(s)) | 0, 1 + (rnd(size)) | 0, 1 + (rnd(size)) | 0);
  }
}
function stripes(g, s, step, col, vertical = true) {
  g.fillStyle = col;
  for (let i = 0; i < s; i += step) vertical ? g.fillRect(i, 0, 1, s) : g.fillRect(0, i, s, 1);
}
function stain(g, s, n, col) {
  for (let i = 0; i < n; i++) { g.fillStyle = col; g.fillRect(rnd(s), rnd(s * 0.4) + s * 0.6, 4 + rnd(14), 6 + rnd(24)); }
}

// Palette-only textures: 128 px for walls and floors, 64 px for props.
const TEX = {
  wallpaper: () => canvasTex(128, (g, s) => {
    speckle(g, s, hex(PALETTE.wall), 700, ['#9a8e66', '#7a7050', '#6e6446'], 3);
    stripes(g, s, 16, 'rgba(78,90,60,.25)');
    stain(g, s, 8, 'rgba(50,60,38,.35)');
  }),
  lino: () => canvasTex(128, (g, s) => {
    speckle(g, s, hex(PALETTE.lino), 600, ['#5a3c2e', '#7a5644', '#4a3226'], 3);
    g.strokeStyle = 'rgba(20,12,8,.5)'; g.strokeRect(0, 0, s, s);
    stain(g, s, 6, 'rgba(20,14,10,.4)');
  }),
  concrete: () => canvasTex(128, (g, s) => {
    speckle(g, s, hex(PALETTE.concrete), 800, ['#5c5b54', '#7e7d74', '#4e4d46'], 3);
    stain(g, s, 6, 'rgba(30,30,26,.35)');
  }),
  wood: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#7a6240', 160, ['#6a5232', '#8a7048', '#4a3820'], 2);
    stripes(g, s, 8, 'rgba(40,28,14,.35)', false);
  }),
  darkwood: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#4e3c26', 160, ['#3e2e1c', '#5e4830', '#2e2012'], 2);
    stripes(g, s, 7, 'rgba(20,12,6,.45)', false);
  }),
  cardboard: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#8a7050', 140, ['#7a6040', '#9a8060', '#6a5030'], 2);
    stripes(g, s, 6, 'rgba(60,44,24,.3)', false);
  }),
  paper: () => canvasTex(64, (g, s) => {
    speckle(g, s, hex(PALETTE.paper), 90, ['#c4bda0', '#e4ddc4'], 2);
  }),
  fabric: () => canvasTex(64, (g, s) => {
    speckle(g, s, hex(PALETTE.green), 200, ['#3e4a30', '#5e6a4a', '#2e3a22'], 2);
    stripes(g, s, 4, 'rgba(0,0,0,.15)');
  }),
  rug: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#6a2a24', 120, ['#5a2018', '#8a4a30'], 2);
    g.strokeStyle = hex(PALETTE.sodium); g.lineWidth = 2; g.strokeRect(5, 5, s - 10, s - 10);
    g.strokeStyle = '#2a1a14'; g.strokeRect(10, 10, s - 20, s - 20);
  }),
  metal: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#5a5e60', 120, ['#4a4e50', '#6a6e70'], 2);
    g.fillStyle = 'rgba(90,50,30,.4)'; g.fillRect(rnd(s), rnd(s), 6, 10);
  }),
  calendar: () => canvasTex(64, (g, s) => {
    g.fillStyle = hex(PALETTE.paper); g.fillRect(0, 0, s, s);
    g.fillStyle = '#8a3a2a'; g.fillRect(0, 0, s, 14);
    g.strokeStyle = hex(PALETTE.pencil); g.lineWidth = 1;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(4, 20 + i * 7); g.lineTo(s - 4, 20 + i * 7); g.stroke(); }
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(4 + i * 8, 20); g.lineTo(4 + i * 8, 62); g.stroke(); }
    g.fillStyle = '#8a3a2a'; g.fillRect(28, 34, 7, 7); // a day circled in red
  }),
  label: () => canvasTex(64, (g, s) => {
    g.fillStyle = hex(PALETTE.paper); g.fillRect(0, 0, s, s);
    g.fillStyle = hex(PALETTE.pencil); g.font = 'bold 14px monospace'; g.fillText('RETURNS', 2, 36);
  }),
  enamel: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#b4b098', 140, ['#a49f88', '#c4c0a8'], 2);
    g.fillStyle = 'rgba(110,60,30,.45)'; g.fillRect(8, 40, 10, 18); g.fillRect(40, 6, 6, 8);
  }),
  brass: () => canvasTex(64, (g, s) => { speckle(g, s, '#8a6a2a', 120, ['#6a4e1e', '#aa8a3a'], 2); }),
  stripe: () => canvasTex(64, (g, s) => {
    g.fillStyle = hex(PALETTE.paper); g.fillRect(0, 0, s, s);
    g.fillStyle = '#7a3a2a'; for (let x = 4; x < s; x += 16) g.fillRect(x, 0, 6, s);
  }),
  clockface: () => canvasTex(64, (g, s) => {
    g.fillStyle = '#c8c0a0'; g.fillRect(0, 0, s, s);
    g.strokeStyle = hex(PALETTE.pencil); g.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(32 + Math.sin(a) * 24, 32 - Math.cos(a) * 24); g.lineTo(32 + Math.sin(a) * 29, 32 - Math.cos(a) * 29); g.stroke(); }
    g.beginPath(); g.moveTo(32, 32); g.lineTo(32, 12); g.moveTo(32, 32); g.lineTo(44, 38); g.stroke();
  }),
  net: () => canvasTex(64, (g, s) => {
    g.fillStyle = '#b8b4a0'; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(30,30,24,.55)'; for (let y = 2; y < s; y += 6) for (let x = (y / 6 % 2) * 3; x < s; x += 6) g.fillRect(x, y, 2, 2);
  }),
  wicker: () => canvasTex(64, (g, s) => {
    speckle(g, s, '#9a7a4a', 120, ['#7a5a2e', '#b89a62'], 2);
    g.strokeStyle = 'rgba(50,30,10,.5)'; for (let y = 0; y < s; y += 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y + 2); g.stroke(); }
  }),
  glass: () => canvasTex(64, (g, s) => {
    g.fillStyle = '#6a7470'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(210,220,210,.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(6, 52); g.lineTo(26, 6); g.stroke();
    g.fillStyle = 'rgba(20,24,20,.3)'; g.fillRect(0, 44, s, 20);
  }),
  scrawl: () => canvasTex(64, (g, s) => {
    g.fillStyle = '#13110f'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#2c2a30'; g.lineWidth = 1;
    for (let i = 0; i < 38; i++) {
      g.beginPath(); let x = rnd(s), y = rnd(s); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) g.lineTo(x += rnd(10) - 3, y += rnd(8) - 4);
      g.stroke();
    }
  }),
};

const texCache = new Map(), matCache = new Map();
const tex = (name) => texCache.get(name) ?? texCache.set(name, TEX[name]()).get(name);

// Lambert with baked vertex colours (the builder writes them), psx-wobbled.
export function mat(name, tint = 0xffffff) {
  const k = name + tint;
  if (!matCache.has(k)) {
    matCache.set(k, psxify(new THREE.MeshLambertMaterial({ map: tex(name), color: tint, vertexColors: true })));
  }
  return matCache.get(k);
}

export const flat = (color) => {
  const k = 'flat' + color;
  if (!matCache.has(k)) matCache.set(k, psxify(new THREE.MeshBasicMaterial({ color, vertexColors: true })));
  return matCache.get(k);
};

// IT and everything it has passed: unlit ink.
export const ink = () => flat(PALETTE.itInk);
export const itScrawl = () => {
  if (!matCache.has('scrawl')) matCache.set('scrawl', psxify(new THREE.MeshBasicMaterial({ map: tex('scrawl'), vertexColors: true })));
  return matCache.get('scrawl');
};
export const rim = () => {
  if (!matCache.has('rim')) matCache.set('rim', psxify(new THREE.MeshBasicMaterial({ color: PALETTE.itRim, side: THREE.BackSide, vertexColors: true })));
  return matCache.get('rim');
};
