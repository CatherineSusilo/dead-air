import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// The PS1 grunge pass: hard colour banding that digs deeper as the tape wears,
// crushed blacks, rust shadows, olive middles and hot cream lamps, plus grain,
// scanlines, vignette, and a colour grade for each memory.
export const LINES = 400; // vertical resolution of the picture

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
    clean: { value: 0 },
    px: { value: new THREE.Vector2(640, LINES) },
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
    uniform float time, wear, grain, scan, sat, gain, clean;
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
      vec2 uv = mix((cell + 0.5) / px, vUv, clean);   // clean: the picture is no longer pixels
      vec2 cc = uv - 0.5;
      float r2 = dot(cc, cc);
      float ab = 0.0012 + wear * 0.000025;
      vec3 col;
      col.r = texture2D(tDiffuse, uv + cc * ab * 4.0).r;
      col.g = texture2D(tDiffuse, uv).g;
      col.b = texture2D(tDiffuse, uv - cc * ab * 4.0).b;

      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(lum), col, sat) * tint * gain;

      // grade and quantise in display space so the bands survive the dark
      vec3 disp = pow(max(col, 0.0), vec3(0.4545));
      vec3 plain = disp;
      disp *= mix(0.4, 1.06, smoothstep(0.62, 0.08, r2));
      // lift the room so small things read, then crush what was already black
      disp = 1.0 - exp(-disp * 1.75);
      disp = clamp((disp - 0.095) * 1.22, 0.0, 1.0);
      disp = mix(disp, disp * disp * (3.0 - 2.0 * disp), 0.4);
      float l = dot(disp, vec3(0.299, 0.587, 0.114));
      vec3 tone = mix(vec3(1.2, 0.82, 0.8), vec3(1.02, 1.0, 0.8), smoothstep(0.1, 0.4, l));
      tone = mix(tone, vec3(1.1, 1.02, 0.86), smoothstep(0.55, 0.9, l));
      // the cold memories keep their own colour
      tone = mix(vec3(1.0), tone, smoothstep(0.55, 0.9, sat));
      disp = max(mix(vec3(l), disp, 1.16) * tone, 0.0);
      // the clear picture: back to the colours the models were painted in
      disp = mix(disp, plain, clean * 0.8);
      // band the brightness, not each channel, so pale surfaces don't turn to
      // pink and green stripes; a worn tape lets the channels drift apart
      float worn = clamp(wear / 100.0, 0.0, 1.0);
      float levels = mix(mix(16.0, 7.0, worn), 255.0, clean);
      float v = max(max(disp.r, disp.g), max(disp.b, 0.001));
      vec3 even = disp * (floor(v * levels + 0.5 + bayer(cell) * 0.3) / levels) / v;
      vec3 split = floor(disp * levels + 0.5 + bayer(cell) * 0.3) / levels;
      disp = mix(even, split, worn);
      disp += (hash(uv * 900.0 + fract(time)) - 0.5) * (grain + wear * 0.0005) * (1.0 - clean * 0.85) * smoothstep(0.0, 0.12, l);
      disp *= 1.0 - scan * (1.0 - clean) * (0.5 + 0.5 * sin(vUv.y * px.y * 6.28318));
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
    clean(on) { u.clean.value = on ? 1 : 0; },
    calm(on) { u.grain.value = on ? 0.012 : 0.035; u.scan.value = on ? 0.04 : 0.1; },
    resize(w, h) { composer.setSize(w, h); u.px.value.set(Math.round((LINES * w) / h), LINES); },
  };
}
