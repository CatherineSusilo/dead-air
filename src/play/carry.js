import * as THREE from 'three';
import { canPickUp, canDeliver } from '../core/logic.js';

export const REACH = 2.6;

// Where the held thing sits: low, right of centre, just in front of the camera.
export function heldCenter(cam, out = new THREE.Vector3()) {
  const f = cam.getWorldDirection(new THREE.Vector3()), r = new THREE.Vector3().crossVectors(f, cam.up).normalize();
  return cam.getWorldPosition(out).addScaledVector(f, 0.6).addScaledVector(r, 0.2).addScaledVector(cam.up, -0.22);
}

// Highest real surface under (x, z) that the player could stand on (floor by default).
export function groundAt(world, x, z, maxY) {
  let y = 0;
  for (const b of world.colliders()) {
    if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= maxY && b.max.y > y) y = b.max.y;
  }
  return y;
}

export const pickupOk = (level, st, id, playerZone, held, itemZone, dist) =>
  dist <= REACH && canPickUp(level, st, id, playerZone, { held, at: itemZone });
export const deliverOk = (level, st, id, playerZone, held) => canDeliver(level, st, id, playerZone, { held });
