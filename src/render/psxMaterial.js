import * as THREE from 'three';
import { RENDER } from '../config.js';

export const PSX = {
  uSnap: { value: 1 }, uAffine: { value: 1 },
  uRes: { value: new THREE.Vector2(RENDER.width, RENDER.height) },
};

// For MeshLambertMaterial and MeshBasicMaterial: vertex snap + affine texture warp.
export function psxify(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, PSX);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uSnap; uniform vec2 uRes;
        varying vec2 vAffUv; varying float vAffW;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        if (uSnap > 0.5 && gl_Position.w > 0.0) {
          vec2 h = uRes * 0.5;
          gl_Position.xy = floor(gl_Position.xy / gl_Position.w * h + 0.5) / h * gl_Position.w;
        }
        vAffW = gl_Position.w;
        vAffUv = vec2(0.0);
        #ifdef USE_MAP
          vAffUv = vMapUv * gl_Position.w;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uAffine;
        varying vec2 vAffUv; varying float vAffW;`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          float affK = uAffine * smoothstep(0.6, 2.0, vAffW); // no warp right at the camera
          diffuseColor *= texture2D(map, mix(vMapUv, vAffUv / vAffW, affK));
        #endif`);
  };
  mat.customProgramCacheKey = () => 'psx1';
  return mat;
}
