// Draw-call diet: bake the meshes nothing ever touches into one mesh per look.
//
// A mesh is left alone if anyone holds a reference to it (so they may move,
// hide or recolor it) or it is marked userData.keep. A referenced, kept or
// clickable group stays where it is and is merged within itself.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// every object and material reachable from the given handles
export function collectReferences(...handles) {
  const objects = new Set(), materials = new Set(), seen = new Set();
  const visit = (v) => {
    if (!v || typeof v !== 'object' || seen.has(v)) return;
    seen.add(v);
    if (v.isMaterial) materials.add(v);
    else if (v.isObject3D) {
      objects.add(v);
      v.traverse((o) => Object.values(o.userData).forEach(visit));
    } else if (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype) Object.values(v).forEach(visit);
  };
  handles.forEach(visit);
  return { objects, materials };
}

const look = (m) => [
  m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.map?.uuid, m.emissiveMap?.uuid,
  m.side, m.opacity, m.toneMapped, m.flatShading, m.vertexColors, m.fog, m.roughness, m.metalness,
].join('|');

export function mergeStatic(root, { objects = new Set(), materials = new Set() } = {}) {
  root.updateWorldMatrix(true, true);
  let saved = 0;
  const roots = [root];
  while (roots.length) {
    const base = roots.pop();
    const toBase = base.matrixWorld.clone().invert();
    const groups = new Map();
    const walk = (o) => {
      const boundary = o !== base && (objects.has(o) || o.userData.keep || o.userData.type || !o.visible);
      if (boundary) { if (o.children.length) roots.push(o); return; }
      const m = o.material;
      if (o !== base && o.isMesh && !o.isInstancedMesh && !o.children.length && !Array.isArray(m) && !m.transparent) {
        // a material someone holds may change later, so it only merges with itself
        const key = [materials.has(m) ? m.uuid : look(m), o.renderOrder, !!o.geometry.index, Object.keys(o.geometry.attributes).sort()].join('#');
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(o);
      }
      for (const c of o.children) walk(c);
    };
    walk(base);
    for (const meshes of groups.values()) {
      if (meshes.length < 2) continue;
      const parts = meshes.map((o) => o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(toBase, o.matrixWorld)));
      const geometry = mergeGeometries(parts);
      parts.forEach((g) => g.dispose());
      if (!geometry) continue;
      const merged = new THREE.Mesh(geometry, meshes[0].material);
      merged.renderOrder = meshes[0].renderOrder;
      meshes.forEach((o) => o.removeFromParent());
      base.add(merged);
      saved += meshes.length - 1;
    }
  }
  return saved;
}
