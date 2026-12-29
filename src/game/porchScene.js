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
const SEAT = { x: 0.85, z: 11.0, y: 0.5 };    // the bench seen through the door
const GATE_Z = 5.9;
const PATH_X = 0.4;                   // where you stop and let him go on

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
  await ui.veil(true);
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
  const cam = V(-0.5, 0.87 + 1.68, -1.25);   // in his doorway, just behind him
  const look = V(PATH_X, 2.1, -0.7);
  const van = { x: 0 };   // how far it has driven (it leaves towards -x, the way it faces)
  const lift = { y: 0 };  // his height once he is on the van's floor
  let mode = 'follow', lookBlend = 0, bob = 0;
  w.cine = (dt, t) => {
    const f = father.position;
    if (mode === 'follow') {
      const goal = V(-0.85, 0, 0).setY(f.y + 1.68).setZ(Math.max(f.z - 1.5, -1.25));   // never back inside the house
      goal.x = f.x - 0.4;   // a little off his shoulder, clear of the porch rail
      cam.lerp(goal, 1 - Math.exp(-dt * 3));
      bob += dt * 6.2;
    }
    let target;
    if (mode === 'van') target = V(-van.x, 1.3, 11);
    else if (mode === 'door') target = V(DOOR.x, 1.1, 10.4);
    else target = new THREE.Vector3(f.x, f.y + 1.3, f.z);
    // a lag on the eyes: they find what you look at, they do not snap to it
    look.lerp(target, 1 - Math.exp(-dt * (mode === 'follow' ? 6 : 1.7)));
    w.camera.position.copy(cam);
    if (mode === 'follow') w.camera.position.y += Math.sin(bob) * 0.012;
    w.camera.lookAt(look);
    // him on the porch steps, rising and falling with them
    if (f.z < 0.4) f.y += (stepY(f.z) - f.y) * Math.min(1, dt * 10);
    else f.y = lift.y;
  };
  w.camera.position.copy(cam);

  // ---- up out of black, into the morning
  cue('morning', { caption: false, gain: 0.5 });
  g.ui.sound('a street at nine in the morning. Birds. A van idling at the kerb', 4);
  for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));   // draw him once in the dark
  await ui.veil(false);
  await sleep(1.2);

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
  people.clip('father', 'walk', 0.3);
  await step([OX + DOOR.x, DOOR.z + 0.55], 0, 0.9);              // to the sill
  await step([OX + DOOR.x, DOOR.z + 0.95], FLOOR, 1.1);           // up, one foot then the other
  await step([OX + SEAT.x, SEAT.z - 0.15], FLOOR, 1.0);           // across the floor to the bench
  father.rotation.y = Math.PI;                                    // he turns, and sits facing the door
  await step([OX + SEAT.x, SEAT.z], SEAT.y, 0.6);
  people.clip('father', 'sit', 0.5);
  await sleep(1.8);

  // ---- she shuts the door, and turns to you
  porch.setDoor(false);
  people.hide('father');   // seated and out of sight behind the glass
  g.sound('vanShut', { caption: false, pan: 0.2 }, 0);
  await sleep(1.4);
  people.place('dana', [OX + 2.0, 0, 9.0], [cam.x, 0, cam.z], null);
  people.stand('dana');
  await g.say('dana_thanks', { pan: 0.2, stay: true });
  await sleep(0.6);

  // ---- she walks the length of the van to the driver's door, opens it and gets in
  people.clip('dana', 'walk', 0.3);
  await people.walkTo('dana', [OX - 1.55, 0, 9.35], { speed: 1.3 });
  people.stand('dana');
  g.sound('vanOpen', { caption: false, pan: -0.2, gain: 0.7 }, 0);
  await sleep(0.7);
  const d = people.persons.get('dana');
  d.stand = false;
  people.clip('dana', 'walk', 0.2);
  const from = dana.position.clone(), t1 = performance.now();
  await new Promise((done) => {
    const tick = () => {
      const e = Math.min(1, (performance.now() - t1) / 1000 / 1.3);
      const up = e < 0.6 ? 0.45 * (e / 0.6) : 0.45 - 0.38 * ((e - 0.6) / 0.4);   // up the step, then down on to the seat
      dana.position.set(from.x - 0.1 * e, from.y + up, from.z + 1.2 * e);
      if (e < 1) requestAnimationFrame(tick); else done();
    };
    tick();
  });
  people.stand('dana');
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
    dana.position.x = OX - 1.65 - van.x;
    // five seconds in: the picture clears
    if (!cleaned && e > 5.2) {
      cleaned = true;
      clarity.classList.add('on');
      setTimeout(() => clarity.classList.remove('on'), 160);
      setTimeout(() => {
        w.postfx.clean(true);
        w.postfx.grade({ tint: [1.05, 1.02, 0.94], sat: 1.08, gain: 1.12 });
        porch.setClean(true);
      }, 70);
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
