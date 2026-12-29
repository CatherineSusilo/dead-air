// The twelve hero objects as primitive stand-ins. scene/hero.js swaps any of
// them for a Meshy model when public/models/manifest.json lists it. Each is
// built with its base at y=0.
import * as THREE from 'three';
import { M, box, cyl, group, grainTex, drawnTex, plane, psxify } from './kit.js';

const basic = (tex) => psxify(new THREE.MeshLambertMaterial({ map: tex }));

export function photoFace() {
  let picture = null, last = 0;
  const face = drawnTex(96, 72, (g, w, h, wear = 0) => {
    last = wear;
    // the faces smooth to blank ovals as the archive wears
    const keep = Math.max(0, 1 - Math.max(0, wear - 20) / 55);
    if (picture) {
      g.drawImage(picture.img, 0, 0, w, h);
      for (const [x, y, rx, ry, skin] of picture.faces) {
        g.fillStyle = `rgba(${skin},${1 - keep})`;
        g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill();
      }
      return;
    }
    g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, w, h);
    const people = [[24, 28, '#3b4a5a', 9], [52, 28, '#5a3b3b', 9], [74, 40, '#3b5a44', 7]];
    for (const [x, y, col, r] of people) {
      g.fillStyle = col; g.fillRect(x - r, y + r, r * 2, h - y - r - 4);
      g.fillStyle = '#d9b48f';
      g.beginPath(); g.ellipse(x, y, r * 0.85, r, 0, 0, 7); g.fill();
      g.globalAlpha = keep;
      g.fillStyle = '#222'; g.fillRect(x - 4, y - 2, 2, 2); g.fillRect(x + 3, y - 2, 2, 2);
      g.fillStyle = '#8a3b3b'; g.fillRect(x - 3, y + 4, 6, 1);
      g.globalAlpha = 1;
    }
  });
  // a generated print replaces the drawn one; faces: [x, y, rx, ry] on 96x72
  face.setPicture = (img, faces) => {
    // each smear takes the skin colour from the cheek of the face it covers
    const probe = Object.assign(document.createElement('canvas'), { width: 96, height: 72 }).getContext('2d', { willReadFrequently: true });
    probe.drawImage(img, 0, 0, 96, 72);
    picture = { img, faces: faces.map(([x, y, rx, ry]) => [x, y, rx, ry, probe.getImageData(x, y + Math.round(ry / 3), 1, 1).data.slice(0, 3).join(',')]) };
    face.redraw(last);
  };
  return face;
}

export function clockFace() {
  return drawnTex(64, 64, (g, w, h, minutes = 21 * 60 + 47) => {
    g.fillStyle = '#efe9d2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      g.beginPath(); g.moveTo(32 + Math.sin(a) * 23, 32 - Math.cos(a) * 23); g.lineTo(32 + Math.sin(a) * 28, 32 - Math.cos(a) * 28); g.stroke();
    }
    const hand = (frac, len, wide) => {
      const a = frac * Math.PI * 2;
      g.lineWidth = wide; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.sin(a) * len, 32 - Math.cos(a) * len); g.stroke();
    };
    hand((minutes % 720) / 720, 15, 4);
    hand((minutes % 60) / 60, 24, 2);
  });
}

export function buildHeroes() {
  const wood = M(0xffffff, { map: grainTex('#6b4528', { stripes: 6 }) });
  const knit = M(0xffffff, { map: grainTex('#5d6b52', { stripes: 12 }) });
  const brass = M(0xc9a54a);
  const dark = M(0x2b2d30);
  const cream = M(0xd9d2bd);
  const H = {};

  H.flatcap = group(0, 0, 0,
    cyl(0.11, 0.13, 0.05, M(0xffffff, { map: grainTex('#6a5c46', { stripes: 8 }) }), 0, 0.035, 0),
    box(0.15, 0.015, 0.1, M(0x594c39), 0, 0.015, 0.11));

  H.mug = group(0, 0, 0,
    cyl(0.045, 0.04, 0.095, M(0xb9c2c4), 0, 0.048, 0),
    new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.008, 6, 10), M(0xb9c2c4)));
  H.mug.children[1].position.set(0.055, 0.048, 0);

  H.cardigan = group(0, 0, 0,
    box(0.34, 0.1, 0.24, knit, 0, 0.05, 0),
    box(0.1, 0.06, 0.3, knit, -0.21, 0.035, 0.04, 0.4),
    box(0.1, 0.06, 0.3, knit, 0.21, 0.035, 0.04, -0.4));

  const photo = photoFace();
  const frame = () => group(0, 0, 0,
    box(0.34, 0.27, 0.035, wood, 0, 0.135, 0),
    plane(0.28, 0.21, basic(photo.tex), 0, 0.135, 0.019));
  H.photo = frame();          // on the mantel
  H.photoShelf = frame();     // the memory-shelf copy; same picture
  H.photo.userData.photo = photo;
  for (const g of [H.photo, H.photoShelf]) g.userData.signals = [g.children[1]];

  H.whistle = group(0, 0, 0,
    cyl(0.011, 0.014, 0.26, M(0x9aa0a6), 0, 0.015, 0),
    cyl(0.016, 0.016, 0.04, M(0x3d6a58), -0.12, 0.015, 0));
  H.whistle.children.forEach((c) => { c.rotation.z = Math.PI / 2; });

  H.aidcase = group(0, 0, 0,
    cyl(0.085, 0.085, 0.035, M(0x35604a), 0, 0.018, 0, 14),
    cyl(0.07, 0.07, 0.008, M(0x2c4a3a), 0, 0.04, 0, 14));

  const lid = box(0.36, 0.2, 0.015, wood, 0, 0.21, -0.1);
  lid.rotation.x = -0.35;
  const comb = group(0, 0.11, 0.02);
  for (let i = 0; i < 25; i++) comb.add(box(0.007, 0.012 + (i % 5) * 0.006, 0.006, cream, -0.132 + i * 0.011, 0.012, 0));
  H.musicbox = group(0, 0, 0, box(0.36, 0.11, 0.22, wood, 0, 0.055, 0), lid, comb, cyl(0.01, 0.01, 0.07, brass, 0.2, 0.06, 0));
  H.musicbox.userData.comb = comb;
  H.musicbox.userData.signals = [comb];

  const rec = box(0.026, 0.012, 0.026, M(0x9b2b20, { emissive: 0x000000 }), -0.08, 0.085, 0.07);
  const play = box(0.035, 0.012, 0.03, M(0x4d5157, { emissive: 0x000000 }), -0.035, 0.085, 0.07);
  const spools = [cyl(0.024, 0.024, 0.006, M(0x77797d), -0.03, 0.084, -0.02), cyl(0.024, 0.024, 0.006, M(0x77797d), 0.07, 0.084, -0.02)];
  for (const sp of spools) { sp.rotation.order = 'YXZ'; sp.rotation.x = 0; const spoke = box(0.006, 0.008, 0.04, M(0x4d5157), 0, 0.006, 0); sp.add(spoke); }
  H.recorder = group(0, 0, 0,
    box(0.3, 0.075, 0.19, dark, 0, 0.038, 0),
    box(0.18, 0.006, 0.08, M(0x0d0e0f), 0.02, 0.078, -0.02),
    ...spools,
    rec, play, box(0.035, 0.012, 0.03, M(0x4d5157), 0.01, 0.085, 0.07));
  H.recorder.userData.rec = rec;
  H.recorder.userData.play = play;
  H.recorder.userData.spools = spools;
  H.recorder.userData.signals = [rec, play];
  H.recorder.userData.fixed = spools;       // they sit in the model's cassette window

  const disc = group(-0.04, 0.115, 0, cyl(0.15, 0.15, 0.008, M(0x0c0c0c), 0, 0, 0, 20), cyl(0.04, 0.04, 0.011, brass, 0, 0, 0, 12), box(0.05, 0.012, 0.008, cream, 0.08, 0, 0));
  disc.traverse((o) => { o.userData.rec = 'disc'; });
  const plid = box(0.46, 0.3, 0.015, M(0x4a2e18), 0, 0.24, -0.2);
  plid.rotation.x = -0.25;
  const arm = group(0.17, 0.14, -0.11, box(0.012, 0.012, 0.2, M(0xb5b5b5), -0.03, 0, 0.1, -0.35));
  // the arm is thin as a pencil: a fat invisible box around it makes it easy to find
  arm.add(box(0.09, 0.07, 0.3, new THREE.MeshBasicMaterial({ visible: false }), -0.03, 0, 0.1));
  arm.traverse((o) => { o.userData.rec = 'arm'; });
  const meterTex = drawnTex(96, 14, (g, w, h, tune = 0, target = 63, clarity = 0) => {
    g.fillStyle = '#0a0a08'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(120,160,90,0.5)'; g.fillRect(w * (target - 6.5) / 100, 2, w * 13 / 100, h - 4);   // the green: 6.5 either side
    g.fillStyle = '#cfc9b4'; g.fillRect(Math.round(w * tune / 100) - 1, 0, 3, h);
    if (clarity > 0.9) { g.fillStyle = '#e8d06a'; g.fillRect(0, h - 2, w, 2); }
  });
  const meter = plane(0.32, 0.05, new THREE.MeshBasicMaterial({ map: meterTex.tex, transparent: true }), -0.04, 0.42, 0.1);
  meter.rotation.x = -0.5;
  meter.visible = false;
  H.recordplayer = group(0, 0, 0, box(0.48, 0.105, 0.36, wood, 0, 0.053, 0), disc, arm, plid, meter);
  H.recordplayer.userData = { disc, arm, meter, meterTex, signals: [disc], fixed: [arm, meter] };   // the model brings its own deck; the needle and meter stay ours

  const face = clockFace();
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.085, 18), basic(face.tex));
  dial.position.set(0, 0.17, 0.066);
  H.clock = group(0, 0, 0, box(0.24, 0.27, 0.12, wood, 0, 0.135, 0), box(0.28, 0.025, 0.15, M(0x4a2c18), 0, 0.012, 0), cyl(0.09, 0.09, 0.12, wood, 0, 0.27, 0, 12), dial);
  H.clock.children[2].rotation.x = Math.PI / 2;
  H.clock.userData.face = face;
  H.clock.userData.signals = [dial];

  const rugTex = drawnTex(64, 64, (g, s) => {
    g.fillStyle = '#6b3a33'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#c4a46a'; g.lineWidth = 3; g.strokeRect(5, 5, s - 10, s - 10);
    g.strokeStyle = '#3d2420'; g.strokeRect(12, 12, s - 24, s - 24);
    for (let i = 0; i < 90; i++) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect((Math.random() * s) | 0, (Math.random() * s) | 0, 2, 2); }
  });
  const curl = box(0.5, 0.012, 0.22, M(0x6b3a33), 0.7, 0.045, 0.52);
  curl.rotation.x = -0.35;
  H.rug = group(0, 0, 0, box(2.0, 0.014, 1.35, basic(rugTex.tex), 0, 0.008, 0), curl);

  H.pills = group(0, 0, 0, box(0.34, 0.025, 0.09, cream, 0, 0.013, 0));
  for (let i = 0; i < 7; i++) H.pills.add(box(0.038, 0.018, 0.07, M(i < 3 ? 0x7aa6c8 : 0x9fb6c6), -0.138 + i * 0.046, 0.034, 0));
  H.pills.userData.signals = H.pills.children.slice(1);   // seven lids, exactly

  for (const [id, g] of Object.entries(H)) g.userData.hero = id;
  return H;
}
