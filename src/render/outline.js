import * as THREE from 'three';
import { PALETTE } from '../config.js';

// Stippled outlines of sunk things, drawn at their true position with depth testing off.
export function createOutlines() {
  const scene = new THREE.Scene();
  const byId = new Map();
  const mat = new THREE.LineDashedMaterial({
    color: PALETTE.paper, transparent: true, opacity: 0.4, dashSize: 0.03, gapSize: 0.04,
    depthTest: false, depthWrite: false, fog: false,
  });
  return {
    add(id, geometry) {
      const edges = new THREE.EdgesGeometry(geometry, 30);
      const lines = new THREE.LineSegments(edges, mat);
      lines.computeLineDistances();
      lines.visible = false;
      scene.add(lines);
      byId.set(id, lines);
    },
    get: (id) => byId.get(id),
    // Never outlines IT: it is simply never added.
    render(r, cam, ids) {
      for (const [id, l] of byId) l.visible = ids.has(id);
      r.render(scene, cam);
    },
  };
}
