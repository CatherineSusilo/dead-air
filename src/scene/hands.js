// Your own arms: the player model (the age-8 one in the oldest memory) under
// the camera with its head hidden, both arms placed by two-bone IK. At the
// piano they reach the keys and the hand nearer a key goes to it and presses;
// on the fall tape they hold the phone.
// Needs the 'player' / 'player8' rigs from public/models/manifest.json; with
// no rig there are simply no arms.
import * as THREE from 'three';

const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();

// turn `bone` so its child lands on the line towards `target`
export function aimTo(bone, child, target) {
  bone.updateWorldMatrix(true, true);
  const a = bone.getWorldPosition(V());
  const now = child.getWorldPosition(V()).sub(a).normalize();
  const want = target.clone().sub(a).normalize();
  const world = bone.getWorldQuaternion(Q()).premultiply(Q().setFromUnitVectors(now, want));
  bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(world));
}

// shoulder-elbow-wrist onto `target`, the elbow bending towards `pole`;
// `fingers` (world) turns the hand that way; null leaves it with the forearm.
// `palm` (world), with fingers, sets the hand so its palm faces that way
export function reach(b, side, target, pole, fingers = null, palm = null) {
  const arm = b[side + 'Arm'], fore = b[side + 'ForeArm'], hand = b[side + 'Hand'];
  arm.updateWorldMatrix(true, true);
  const s = arm.getWorldPosition(V()), e = fore.getWorldPosition(V()), h = hand.getWorldPosition(V());
  const l1 = s.distanceTo(e), l2 = e.distanceTo(h);
  const d = Math.min(l1 + l2 - 1e-4, s.distanceTo(target));
  const dir = target.clone().sub(s).normalize();
  const a = Math.acos(THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const bend = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
  aimTo(arm, fore, s.add(dir.multiplyScalar(Math.cos(a) * l1)).add(bend.multiplyScalar(Math.sin(a) * l1)));
  aimTo(fore, hand, target);
  if (!fingers) return;
  hand.updateWorldMatrix(true, false);
  let wq;
  if (palm) {
    // the player rigs' hands: the fingertips lie along the bone's local +y
    // and the palm faces local +z (measured off the skinned mesh), so the
    // hand is set outright from the two directions
    const y = fingers.clone().normalize();
    const z = palm.clone().addScaledVector(y, -palm.dot(y)).normalize();   // the palm, square to the fingers
    const x = new THREE.Vector3().crossVectors(y, z);
    wq = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  } else {
    wq = hand.getWorldQuaternion(Q());
    const now = new THREE.Vector3(0, 1, 0).applyQuaternion(wq);
    wq.premultiply(Q().setFromUnitVectors(now, fingers.clone().normalize()));
  }
  hand.quaternion.copy(hand.parent.getWorldQuaternion(Q()).invert().multiply(wq));
}

export function buildHands(world) {
  const BONES = ['LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'Head'];
  const REST = { Left: 'D4', Right: 'A4' };
  const UP = new THREE.Vector3(0, 1, 0);
  const h = {
    _on: false,
    _phone: null,
    _body: null,
    _x: { Left: null, Right: null },
    _dip: { Left: 0, Right: 0 },
    show(on) {
      this._on = on;
      this._x = { Left: null, Right: null };
      if (!on && !this._phone) this._drop();
    },
    // the fall tape: the phone held low in both hands, the right thumb doing
    // the scrolling. pass the phone (scene/phone.js), or null to put it down
    holdPhone(phone) {
      if (this._phone && this._phone !== phone) this._phone.group.removeFromParent();
      this._phone = phone;
      if (phone) {
        world.camera.add(phone.group);
        phone.group.position.set(0.02, -0.11, -0.27);
        phone.group.rotation.set(-0.39, -0.06, 0);   // screen square to your eye
      } else if (!this._on) this._drop();
    },
    // something held out on your open right palm, at chest height, for
    // someone to take. pass the object, or null to let the hand drop
    offer(obj) {
      if (this._offer && this._offer !== obj && this._offer.parent === world.camera) this._offer.removeFromParent();
      this._offer = obj;
      if (obj) {
        world.camera.add(obj);
        obj.position.set(0.06, -0.1, -0.42);
        obj.rotation.set(0.25, 0, 0);
      } else if (!this._on && !this._phone) this._drop();
    },
    press(key) {
      if (!key || !this._body) return;
      const x = key.getWorldPosition(V()).x;
      const side = Math.abs(x - this._x.Left) < Math.abs(x - this._x.Right) ? 'Left' : 'Right';
      this._x[side] = x;
      this._dip[side] = 1;
    },
    _drop() {
      if (this._offer) return;
      const b = this._body;
      if (!b) return;
      b.p.root.visible = false;
      b.p.body = false;
      b.bones.Head.scale.setScalar(1);
      this._body = null;
    },
    // put the right body under the eye, holding its first frame still
    _take() {
      const id = world.era === 'a8' ? 'player8' : 'player';
      if (this._body?.id === id) return this._body;
      this._drop();
      const people = world.people;
      const p = people.persons.get(id);
      if (!p) return null;
      const bones = Object.fromEntries(BONES.map((n) => [n, p.root.getObjectByName(n)]));
      if (BONES.some((n) => !bones[n])) return null;
      people.place(id, [0, 0, 0], [0, 0, 1], null);
      people.clip(id, 'idle', 0);
      p.mixer?.update(0.001);
      p.body = true;
      p.root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      p.root.updateWorldMatrix(true, true);
      // in the body's own space: the eye a little above and in front of the head bone
      const eye = p.root.worldToLocal(bones.Head.getWorldPosition(V())).add(new THREE.Vector3(0, 0.04, 0.07));
      bones.Head.scale.setScalar(0.001);
      return (this._body = { id, p, bones, eye });
    },
    update(dt) {
      if (!this._on && !this._phone && !this._offer) return;
      const b = this._take();
      if (!b) return;
      // face wherever the camera faces, flat on the floor, eye on the lens
      const look = world.camera.getWorldDirection(V());
      const yaw = Math.atan2(look.x, look.z);
      b.p.root.rotation.y = yaw;
      b.p.root.position.copy(world.camera.position).sub(b.eye.clone().applyAxisAngle(UP, yaw));
      b.p.root.updateWorldMatrix(true, true);
      const fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const left = new THREE.Vector3(fwd.z, 0, -fwd.x);   // the body's own left
      const pole = (side) => left.clone().multiplyScalar(side === 'Left' ? 1 : -1).add(new THREE.Vector3(0, -0.7, 0)).addScaledVector(fwd, -0.3);
      if (this._offer) {
        // palm up under it, fingers forward; the other arm stays down
        const o = this._offer.parent === world.camera ? this._offer : null;
        const at = o ? o.getWorldPosition(V()) : world.camera.localToWorld(new THREE.Vector3(0.06, -0.1, -0.42));
        // the wrist just behind and under it, so it sits in the cup of the palm
        reach(b.bones, 'Right', at.add(new THREE.Vector3(0, -0.035, 0)).addScaledVector(fwd, -0.05), pole('Right'), fwd.clone().add(new THREE.Vector3(0, 0.1, 0)).addScaledVector(left, 0.15), new THREE.Vector3(0, 1, 0));
        return;
      }
      if (this._phone) {
        this._phone.update(dt);
        const g = this._phone.group;
        g.updateWorldMatrix(true, false);
        const along = new THREE.Vector3(0, 1, 0).transformDirection(g.matrixWorld);   // up the phone
        const thumb = this._phone.swiping() ? 0.012 : 0;
        for (const side of ['Left', 'Right']) {
          const s = side === 'Left' ? -1 : 1;
          // the right hand holds it from behind, the left steadies it lower
          // down; both well behind its back so the screen stays clear
          const grip = g.localToWorld(new THREE.Vector3(s * 0.042, -0.135 + (s > 0 ? thumb : 0), -0.075));
          reach(b.bones, side, grip, pole(side), along.clone().addScaledVector(left, s * 0.12));
        }
        return;
      }
      for (const side of ['Left', 'Right']) {
        const rest = world.keyMesh(REST[side])?.getWorldPosition(V());
        if (!rest) return;
        this._x[side] ??= rest.x;
        this._dip[side] = Math.max(0, this._dip[side] - dt * 7);
        // the wrist rests just in front of the keys, the palm down and the
        // fingers sloping onto them; a press drops the whole hand a little
        const target = new THREE.Vector3(this._x[side], rest.y + 0.055 - this._dip[side] * 0.022, rest.z + 0.1);
        // the hand carries on the line of the forearm (shoulder to wrist, seen
        // from above), only a little turned toward the keys, then tips down:
        // a wrist bent sideways reads as twisted
        const along = target.clone().sub(b.bones[side + 'Arm'].getWorldPosition(V())).setY(0).normalize();
        const flat = along.multiplyScalar(0.7).addScaledVector(fwd, 0.3).normalize();
        const fingers = flat.add(new THREE.Vector3(0, -0.45 - this._dip[side] * 0.35, 0));
        reach(b.bones, side, target, pole(side), fingers, new THREE.Vector3(0, -1, 0));
      }
    },
  };
  return h;
}
