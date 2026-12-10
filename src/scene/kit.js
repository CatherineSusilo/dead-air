// Shared low-poly building blocks, with the PS1 vertex snap baked into every
// material (it also hides the mesh swaps when the house forgets).
import * as THREE from 'three';
import { canvasTex } from './textures.js';

export const snapUniform = { value: new THREE.Vector2(192, 120) };

// `decay` (optional, shared uniforms { amount, grid, texels }) lets a thing
// wear away smoothly: as amount goes 0 to 1 its vertices slide onto a coarse
// world grid (the mesh collapses to a few blocky facets) and its texture fades
// to a handful of big texels. a blend, so there is never a visible swap
export function psxify(mat, decay = null) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSnap = snapUniform;
    let vs = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      gl_Position.xy = floor(gl_Position.xy / gl_Position.w * uSnap + 0.5) / uSnap * gl_Position.w;`,
    );
    if (decay) {
      Object.assign(shader.uniforms, { uDecay: decay.amount, uGrid: decay.grid, uTexels: decay.texels });
      vs = `uniform float uDecay;\nuniform float uGrid;\n${vs.replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        vec4 wp = modelMatrix * vec4(transformed, 1.0);
        wp.xyz = mix(wp.xyz, floor(wp.xyz / uGrid + 0.5) * uGrid, uDecay);
        transformed = (inverse(modelMatrix) * wp).xyz;
      }`)}`;
      shader.fragmentShader = `uniform float uDecay;\nuniform float uTexels;\n${shader.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
        vec4 sharp = texture2D(map, vMapUv);
        vec4 worn = texture2D(map, (floor(vMapUv * uTexels) + 0.5) / uTexels);
        diffuseColor *= mix(sharp, worn, uDecay);
      #endif`)}`;
    }
    shader.vertexShader = `uniform vec2 uSnap;\n${vs}`;
  };
  if (decay) mat.customProgramCacheKey = () => 'psx-decay';
  return mat;
}

const cache = new Map();
export function M(color, opts) {
  if (opts) return psxify(new THREE.MeshLambertMaterial({ color, ...opts }));
  let m = cache.get(color);
  if (!m) cache.set(color, (m = psxify(new THREE.MeshLambertMaterial({ color }))));
  return m;
}

export function box(w, h, d, mat, x = 0, y = 0, z = 0, ry = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}

export function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}

export function plane(w, h, mat, x, y, z, ry = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, 0);
  return m;
}

export function group(x, y, z, ...kids) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (kids.length) g.add(...kids);
  return g;
}

// Damp, rust and old smoke: soft patches that the PS1 pass breaks into bands.
export function grime(g, w, h, n = 14, { size = w, strength = 1 } = {}) {
  const tones = ['60,22,12', '28,34,12', '12,8,10', '96,48,18'];
  for (let i = 0; i < n; i++) {
    const x = Math.random() * w, y = Math.random() * h, r = (0.06 + Math.random() * 0.2) * size;
    const c = tones[i % tones.length];
    const fade = g.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, `rgba(${c},${(0.2 + Math.random() * 0.25) * strength})`);
    fade.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = fade;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = `rgba(${c},${0.35 * strength})`;
    for (let k = 0; k < 14; k++) g.fillRect((x + (Math.random() - 0.5) * r) | 0, (y + (Math.random() - 0.5) * r * 1.6) | 0, 1, 1 + ((Math.random() * 3) | 0));
  }
}

export function grainTex(base, { size = 64, n = 300, repeat = [1, 1], stripes = 0, stripe = 'rgba(0,0,0,.12)', dirt = 7 } = {}) {
  return canvasTex(size, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.14)' : 'rgba(255,255,255,.07)';
      g.fillRect((Math.random() * s) | 0, (Math.random() * s) | 0, 2, 2);
    }
    g.fillStyle = stripe;
    for (let i = 0; i < stripes; i++) g.fillRect((i * s) / stripes, 0, s / stripes / 3, s);
    grime(g, s, s, dirt);
  }, { repeat });
}

// a canvas that can be redrawn: photo, glass, clock face, CRT, whiteboard
export function drawnTex(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const redraw = (...args) => { draw(g, w, h, ...args); tex.needsUpdate = true; };
  redraw();
  return { tex, redraw };
}

// a pair of behind-the-ear hearing aids, beige plastic with their clear tubes
// and soft tips — about four centimetres each, curled like a comma
export function hearingAids() {
  const shell = M(0xcdb69a);
  const tube = new THREE.MeshLambertMaterial({ color: 0xe8eef0, transparent: true, opacity: 0.55 });
  const one = (x, ry) => {
    const body = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0065, 5, 8, Math.PI * 0.95), shell);
    body.scale.set(1, 1, 0.75);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.01, 0.0018, 4, 8, Math.PI * 1.1), tube);
    hook.position.set(0.016, 0.004, 0);
    hook.rotation.z = -0.6;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.004, 5, 4), tube);
    tip.position.set(0.024, -0.008, 0);
    const g = group(x, 0, 0, body, hook, tip);
    g.rotation.set(-Math.PI / 2, 0, ry);   // lying on their side
    return g;
  };
  return group(0, 0.004, 0, one(-0.018, 0.3), one(0.022, -2.6));
}
