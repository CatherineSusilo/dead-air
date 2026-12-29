// THE DUET, last scene: you walk your father from the front porch to the van at
// nine in the morning, looking at him the whole way. Near the van you stop and
// look at the van, and he goes on by himself. Dana helps him in, shuts the door,
// thanks you and drives him away. As it goes the picture clears: the PSX grain
// drops, the models swap to their detailed versions, and the camera follows it.
import * as THREE from 'three';
import { OX } from '../scene/porch.js';
import { cue } from '../audio/sfx.js';
import { FAST } from '../ui/ui.js';

const V = (x, y, z) => new THREE.Vector3(OX + x, y, z);
// the three steps of the porch, as the height of the ground under a given z
const stepY = (z) => (z < -0.6 ? 0.87 : z < -0.1 ? 0.58 : z < 0.22 ? 0.3 : 0);
const DOOR = { x: 0.9, z: 9.3 };        // the van's open side door, on the house side
const FLOOR = 0.45;                   // the van's floor, a step up from the road
const SEAT = { x: 1.5, z: 10.25, y: 0.79 };   // the front-facing seat just inside the door (root height of the sitting pose)
const GATE_Z = 6.7;
const PATH_X = 0.4;                   // where you stop and let him go on

// turn a figure to face `yaw` over `secs`, the short way round, easing in and out
const turn = (root, yaw, secs) => new Promise((done) => {
  const from = root.rotation.y, d = Math.atan2(Math.sin(yaw - from), Math.cos(yaw - from)), t0 = performance.now();
  const tick = () => {
    const e = Math.min(1, (performance.now() - t0) / 1000 / secs);
    root.rotation.y = from + d * e * e * (3 - 2 * e);
    if (e < 1) requestAnimationFrame(tick); else done();
  };
  tick();
});

export async function porchScene(g) {
  const w = g.world, ui = g.ui;
  const k = FAST ? 0.04 : 1;
  const sleep = (s) => g.sleep(s);
  const porch = await w.porch();
  const people = w.people;
  await people.load();

  // ---- set up the morning
  w.cancelPick(null);
  ui.clearAll();
  // a slow fade to black, and a card on it: when, and why
  const card = ['Dana has come to pick him up.', '9:00 AM'];
  ui.veilEl.style.transition = 'opacity 2.4s';
  await ui.veil(true, ...card);
  await sleep(1.5 * k);
  g.amb.present = false;
  w.setEra('morning', true);
  w.postfx.clean(false);
  porch.setClean(false);
  porch.setDoor(true);
  porch.moveVan(0);
  porch.root.visible = true;
  porch.haze(true);
  w.locked = true;
  w.camera.near = 0.1; w.camera.far = 160; w.camera.updateProjectionMatrix();

  const father = people.persons.get('father')?.root;
  const dana = people.persons.get('dana')?.root;
  people.hideAll();
  people.place('father', [OX + PATH_X, 0.87, -0.7], [OX, 0, 8], null);
  // standing, not the bind pose: no crossfade, one tick of the mixer before anyone looks
  people.clip('father', 'idle', 0);
  people.persons.get('father').mixer?.update(0.05);
  people.place('dana', [OX + 2.0, 0, 9.0], [OX + DOOR.x, 0, DOOR.z + 0.6], null);
  people.stand('dana');   // arms down at her sides, nothing else
  people.persons.get('father').userManaged = false;

  // ---- the camera: behind and beside him, eyes on him
  const cam = V(PATH_X - 0.9, 0.87 + 1.6, -0.95);   // at his shoulder, on the porch, not inside the house
  const look = V(PATH_X, 0.87 + 1.15, -0.7);
  const van = { x: 0 };   // how far it has driven (it leaves towards -x, the way it faces)
  const lift = { y: 0 };  // his height once he is on the van's floor
  let mode = 'follow', lookBlend = 0, bob = 0;
  const lastCam = cam.clone();
  w.cine = (dt, t) => {
    const f = father.position;
    if (mode === 'follow') {
      const goal = V(0, 0, 0).setY(f.y + 1.6).setZ(Math.max(f.z - 1.1, -0.95));   // never back inside the house
      goal.x = f.x - 0.9;   // right at his shoulder, clear of the porch rail
      cam.lerp(goal, 1 - Math.exp(-dt * 3));
    }
    // the van pulling out: you step forward past the hedge to the pavement, still watching it go
    if (mode === 'van') {
      const to = V(0.2, 1.68, 7.3), d = to.clone().sub(cam), left = d.length();
      if (left > 0.02) { cam.addScaledVector(d, Math.min(1, (1.0 * dt) / left)); }
    }
    let target;
    if (mode === 'van') target = V(-van.x, 1.3, 11);
    else if (mode === 'door') target = V(DOOR.x, 1.1, 10.4);
    else {
      // him in the left of the frame, the path ahead in the right. in the doorway there is no room to
      // stand behind him yet, so the eyes start on him and open out as the gap behind him grows
      const k = THREE.MathUtils.clamp((f.z - cam.z) / 1.1, 0, 1);
      target = new THREE.Vector3(f.x - 0.6 * k, f.y + 1.15, f.z + 2.2 * k);
    }
    // a lag on the eyes: they find what you look at, they do not snap to it
    look.lerp(target, 1 - Math.exp(-dt * (mode === 'follow' ? 6 : 1.7)));
    // the same stride bob as the room: it follows how fast you are really moving, and stops when you do
    const spd = dt > 0 ? Math.hypot(cam.x - lastCam.x, cam.z - lastCam.z) / dt : 0;
    lastCam.copy(cam);
    const wk = Math.min(1, spd / 0.55);
    bob += spd * dt * 10.5;
    w.camera.position.copy(cam);
    w.camera.position.y += Math.sin(bob) * 0.014 * wk;
    w.camera.lookAt(look);
    w.camera.rotateZ(Math.sin(bob * 0.5) * 0.005 * wk);
    // him on the porch steps, rising and falling with them
    if (f.z < 0.4) f.y += (stepY(f.z) - f.y) * Math.min(1, dt * 10);
    else f.y = lift.y;
  };
  w.camera.position.copy(cam);

  // ---- up out of black, into the morning
  cue('morning', { caption: false, gain: 0.5 });
  g.ui.sound('a street at nine in the morning. Birds. A van idling at the kerb', 4);
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));   // draw him once in the dark
  await sleep(3.2 * k);   // the card is held in the dark
  ui.veilEl.style.transition = 'opacity 3s';
  await ui.veil(false, ...card);   // and goes up with the picture
  await sleep(2 * k);
  ui.veilEl.style.transition = '';
  await sleep(0.6);

  // ---- the walk: his pace, from the porch to the gate
  cue('gravel', { caption: false, gain: 0.35 });
  await people.walkTo('father', [OX + PATH_X, 0, GATE_Z], { speed: 0.6, face: [OX, 0, 11] });

  // ---- you stop. you look at the van. he goes on without you
  mode = 'door';
  const arrived = people.walkTo('father', [OX + DOOR.x, 0, DOOR.z - 0.5], { speed: 0.55, face: [OX + DOOR.x, 0, 11] });
  await arrived;

  // ---- Dana is beside the door; he steps up into the van and sits
  await g.say('dana_help', { pan: 0.2, stay: true });
  const step = (to, y, secs) => new Promise((done) => {
    const p = people.persons.get('father'), from = father.position.clone(), y0 = lift.y, t0 = performance.now();
    father.rotation.y = Math.atan2(to[0] - from.x, to[1] - from.z);
    const tick = () => {
      const e = Math.min(1, (performance.now() - t0) / 1000 / secs);
      father.position.x = from.x + (to[0] - from.x) * e;
      father.position.z = from.z + (to[1] - from.z) * e;
      lift.y = y0 + (y - y0) * e;
      if (e < 1) requestAnimationFrame(tick); else done();
    };
    tick();
  });
  // the walk left him a facing to settle back into, which would swing him round on the seat
  const fp = people.persons.get('father');
  if (fp.rigged) fp.rigged.yaw = undefined;
  people.clip('father', 'walk', 0.3);
  await step([OX + DOOR.x, DOOR.z + 0.55], 0, 0.9);              // to the sill
  await step([OX + DOOR.x + 0.25, SEAT.z - 0.1], 0.55, 1.1);      // up and in
  await step([OX + SEAT.x + 0.15, SEAT.z], SEAT.y, 1.3);          // across, past the seat
  await step([OX + SEAT.x, SEAT.z], SEAT.y, 0.5);                 // and back to it: that turn has him facing the front, and he sits back against it
  people.clip('father', 'sit', 0.5);
  await sleep(1.8);

  // ---- she shuts the door, and turns to you
  porch.setDoor(false);
  people.hide('father');   // seated and out of sight behind the glass
  g.sound('vanShut', { caption: false, pan: 0.2 }, 0);
  await sleep(1.4);
  // she turns from the door to you the way a person does: a beat, then the head and shoulders come round
  await sleep(0.3);
  const said = g.say('dana_thanks', { pan: 0.2, stay: true });
  await turn(dana, Math.atan2(cam.x - dana.position.x, cam.z - dana.position.z), 1.3 * k);
  await said;
  await sleep(0.6);

  // ---- she walks the length of the van to the driver's door, faces it, reaches for it, and is gone
  people.persons.get('dana').stand = false;   // a standing figure's mixer is held still: let her walk
  people.clip('dana', 'walk', 0.3);
  await people.walkTo('dana', [OX - 1.55, 0, 9.35], { speed: 1.3, face: [OX - 1.55, 0, 12] });
  await turn(dana, 0, 0.9 * k);   // squarely to the van
  people.clip('dana', 'chat', 0.4);   // hands up, working the door
  g.sound('vanOpen', { caption: false, pan: -0.2, gain: 0.7 }, 0);
  await sleep(2.2);
  people.hide('dana');
  g.sound('vanShut', { caption: false, pan: -0.2 }, 0);
  await sleep(0.6);

  // ---- the engine, and the van pulls out, and the camera goes with it
  cue('vanStart', { caption: false, gain: 0.7 });
  await sleep(4.2);
  mode = 'van';
  cue('vanAway', { caption: false, gain: 0.8 });
  const t0 = performance.now();
  let cleaned = false;
  const clarity = Object.assign(document.createElement('div'), { id: 'clarity' });
  document.body.append(clarity);
  const total = 12.5 * 1000 * k;
  for (;;) {
    const e = (performance.now() - t0) / 1000 / k;
    if (e * 1000 * k >= total) break;
    // gentle at first, then it gathers
    van.x = e < 1.2 ? 0 : 0.45 * (e - 1.2) ** 2;
    porch.moveVan(-van.x);
    // five seconds in: the picture clears
    if (!cleaned && e > 5.2) {
      cleaned = true;
      clarity.classList.add('on');
      setTimeout(() => clarity.classList.remove('on'), 600);
      setTimeout(() => {
        w.postfx.clean(true);
        w.postfx.grade({ tint: [1.05, 1.02, 0.94], sat: 1.08, gain: 1.12 });
        porch.setClean(true);
      }, 450);
    }
    await new Promise((r) => requestAnimationFrame(r));
  }
  clarity.remove();

  // ---- and out, slowly
  ui.veilEl.style.transition = 'opacity 3.2s';
  await ui.veil(true);
  await sleep(2.3);
  ui.veilEl.style.transition = '';
}

// put everything back the way the next scene expects it
export function porchDone(g) {
  const w = g.world;
  w.cine = null;
  w.locked = false;
  w.camera.near = 0.05; w.camera.far = 30; w.camera.updateProjectionMatrix();
  w.postfx.clean(false);
  w._porch?.setClean(false);
  w._porch?.haze(false);
  w._porch && (w._porch.root.visible = false);
  w.people?.hideAll();
}
