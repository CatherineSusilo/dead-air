import * as THREE from 'three';

// ~1 m quads keep the affine warp tasteful. tile > 0 repeats the texture every `tile` metres
// (walls, floors); tile 0 stretches one copy of the texture over each face (props).
export function boxGeo(w, h, d, tile = 0) {
  const seg = (n) => Math.max(1, Math.round(n));
  const g = new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d));
  if (tile > 0) {
    const uv = g.attributes.uv, nr = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i));
      const [su, sv] = ax > 0.5 ? [d, h] : ay > 0.5 ? [w, d] : [w, h];
      uv.setXY(i, uv.getX(i) * su / tile, uv.getY(i) * sv / tile);
    }
  }
  return g;
}

export function box(w, h, d, mat, x, y, z, ry = 0, tile = 0) {
  const m = new THREE.Mesh(boxGeo(w, h, d, tile), mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  return m;
}

export function cyl(r, h, mat, x, y, z, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  return m;
}
