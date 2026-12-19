import * as THREE from 'three';
import { PSX } from './psxMaterial.js';

// Every toggle is one uniform (0 = off).
export const POST = {
  uBarrel: { value: 1 }, uAberr: { value: 1 }, uVig: { value: 1 }, uDither: { value: 1 },
  uScan: { value: 1 }, uGrain: { value: 1 }, uFlash: { value: 0 }, uTime: { value: 0 },
};

// Caps full-screen brightness flashes at 3 per second.
export class FlashLimiter {
  constructor(max = 3) { this.max = max; this.times = []; }
  allow(now) {
    this.times = this.times.filter((t) => now - t < 1);
    if (this.times.length >= this.max) return false;
    this.times.push(now);
    return true;
  }
}

const FRAG = `
uniform sampler2D tex; uniform vec2 uRes;
uniform float uBarrel, uAberr, uVig, uDither, uScan, uGrain, uFlash, uTime;
varying vec2 vUv;
const float D[16] = float[16](-4.,0.,-3.,1., 2.,-2.,3.,-1., -3.,1.,-4.,0., 3.,-1.,2.,-2.);
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // 1. barrel + aberration
  vec2 cc = vUv - 0.5;
  float r2 = dot(cc, cc);
  vec2 uv = 0.5 + cc * (1.0 + uBarrel * 0.10 * r2);
  vec2 ab = cc * uAberr * 0.006;
  vec3 c = vec3(texture2D(tex, uv + ab).r, texture2D(tex, uv).g, texture2D(tex, uv - ab).b);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) c = vec3(0.0);
  // 2. vignette + green grade, then linear -> sRGB exactly once
  c *= 1.0 - uVig * 0.55 * smoothstep(0.25, 0.8, length(cc));
  c *= mix(vec3(1.0), vec3(0.93, 1.03, 0.9), uVig);
  c += uFlash;
  c = toSRGB(max(c, 0.0));
  // 3. 15-bit quantise, dither indexed by the target (render target) pixel
  ivec2 p = ivec2(floor(vUv * uRes));
  float d = uDither > 0.5 ? D[(p.y & 3) * 4 + (p.x & 3)] / 8.0 : 0.5;
  c = clamp(floor(c * 31.0 + d) / 31.0, 0.0, 1.0);
  // 4. scanlines + grain
  c *= 1.0 - uScan * 0.18 * mod(float(p.y), 2.0);
  c += (hash(vec2(p) + uTime) - 0.5) * uGrain * 0.05;
  gl_FragColor = vec4(c, 1.0);
}`;

export function createPost() {
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null }, uRes: PSX.uRes, ...POST },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG, depthTest: false, depthWrite: false,
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  return {
    // Letterboxed to 4:3, integer scale when it fits. W,H = drawing buffer size in pixels.
    render(r, texture, W, H, rw, rh) {
      const k = Math.min(W / rw, H / rh);
      const s = k >= 1 ? Math.floor(k) : k;
      const vw = Math.round(rw * s), vh = Math.round(rh * s);
      mat.uniforms.tex.value = texture;
      r.setRenderTarget(null);
      r.setViewport(0, 0, W, H);
      r.setClearColor(0x000000, 1);
      r.clear(true, true, true);
      r.setViewport((W - vw) >> 1, (H - vh) >> 1, vw, vh);
      r.render(scene, cam);
    },
  };
}
