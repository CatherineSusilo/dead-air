import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// The PS1 pass: chunky pixels, ordered dither that digs deeper as the tape
// wears, grain, scanlines, vignette, and a colour grade for each memory.

const Shader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    wear: { value: 0 },
    grain: { value: 0.035 },
    scan: { value: 0.1 },
    tint: { value: new THREE.Vector3(1, 1, 1) },
    sat: { value: 1 },
    gain: { value: 1 },
    px: { value: new THREE.Vector2(384, 240) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time, wear, grain, scan, sat, gain;
    uniform vec3 tint;
    uniform vec2 px;
    varying vec2 vUv;

    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }

    float bayer(vec2 p) {
      vec2 a = mod(floor(p), 4.0);
      float v = 0.0;
      vec2 hi = floor(a / 2.0), lo = mod(a, 2.0);
      v = 4.0 * mod(2.0 * lo.x + 3.0 * lo.y, 4.0) + mod(2.0 * hi.x + 3.0 * hi.y, 4.0);
      return v / 16.0 - 0.5;
    }

    void main() {
      vec2 cell = floor(vUv * px);
      vec2 uv = (cell + 0.5) / px;
      vec2 cc = uv - 0.5;
      float r2 = dot(cc, cc);
      float ab = 0.0012 + wear * 0.000025;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + cc * ab * 4.0).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - cc * ab * 4.0).b;

      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(lum), col, sat) * tint * gain;

      // quantise in display space so the dither survives the dark
      vec3 disp = pow(max(col, 0.0), vec3(0.4545));
      float levels = mix(40.0, 9.0, clamp(wear / 100.0, 0.0, 1.0));
      disp = floor(disp * levels + 0.5 + bayer(cell) * 0.95) / levels;
      disp += (hash(uv * 900.0 + fract(time)) - 0.5) * (grain + wear * 0.0005);
      disp *= 1.0 - scan * (0.5 + 0.5 * sin(vUv.y * px.y * 6.28318));
      disp *= mix(0.62, 1.04, smoothstep(0.7, 0.14, r2));
      col = pow(max(disp, 0.0), vec3(2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function setupPostFX(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const pass = new ShaderPass(Shader);
  composer.addPass(pass);
  composer.addPass(new OutputPass());
  const u = pass.uniforms;
  return {
    composer,
    setTime(t) { u.time.value = t; },
    setWear(w) { u.wear.value = w; },
    grade({ tint = [1, 1, 1], sat = 1, gain = 1 } = {}) { u.tint.value.fromArray(tint); u.sat.value = sat; u.gain.value = gain; },
    calm(on) { u.grain.value = on ? 0.012 : 0.035; u.scan.value = on ? 0.04 : 0.1; },
    resize(w, h) { composer.setSize(w, h); u.px.value.set(Math.round((240 * w) / h), 240); },
  };
}
