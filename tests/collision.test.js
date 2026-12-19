import test from 'node:test';
import assert from 'node:assert/strict';
import { moveHoriz, moveVert, PLAYER, blocked } from '../src/player/collision.js';

const B = (x0, y0, z0, x1, y1, z1) => ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });
const floor = B(-5, -0.1, -5, 5, 0, 5);

function settle(p, boxes) { const v = { y: 0 }; for (let i = 0; i < 30; i++) moveVert(p, v, 1 / 60, boxes); return v; }

test('player lands on the floor and stays', () => {
  const p = { x: 0, y: 1, z: 0 }; settle(p, [floor]);
  assert.ok(Math.abs(p.y) < 1e-3);
});

test('a wall stops the player at its face', () => {
  const wall = B(1, 0, -5, 1.2, 3, 5), p = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 100; i++) moveHoriz(p, 0.02, 0, [floor, wall]); // frame-sized steps
  assert.ok(Math.abs(p.x - (1 - PLAYER.w / 2)) < 1e-6);
});

test('steps up onto 0.3 m, blocked by 0.4 m', () => {
  const low = B(0.5, 0, -1, 2, 0.3, 1), high = B(0.5, 0, -1, 2, 0.4, 1);
  let p = { x: 0, y: 0, z: 0 }; moveHoriz(p, 0.5, 0, [floor, low]);
  assert.equal(p.y, 0.3);
  p = { x: 0, y: 0, z: 0 }; moveHoriz(p, 0.5, 0, [floor, high]);
  assert.equal(p.y, 0); assert.ok(p.x < 0.5);
});

test('with the floor removed the player falls', () => {
  const p = { x: 0, y: 0, z: 0 }; const v = { y: 0 };
  for (let i = 0; i < 60; i++) moveVert(p, v, 1 / 60, []);
  assert.ok(p.y < -1.5);
});

test('overlap detection', () => {
  assert.ok(blocked({ x: 0, y: 0, z: 0 }, [B(-0.1, 0, -0.1, 0.1, 1, 0.1)]));
  assert.ok(!blocked({ x: 0, y: 0, z: 0 }, [B(1, 0, 1, 2, 1, 2)]));
});

test('no stepping up under a low ceiling (and no being shoved sideways by it)', () => {
  const step = B(0.5, 0, -1, 2, 0.3, 1), ceiling = B(-5, 1.9, -5, 5, 2.0, 5), p = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 60; i++) moveHoriz(p, 0.02, 0, [floor, step, ceiling]);
  assert.equal(p.y, 0); assert.ok(p.x < 0.5);
});
