import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, applySort } from '../src/core/list.js';
import { reachableZones, canPickUp, canDeliver, isLit } from '../src/core/logic.js';
import { byId } from '../src/levels/index.js';

test('F1: the wardrobe blocks the back until sunk', () => {
  const lv = byId.f1;
  const s = createState(lv.lines);
  assert.deepEqual([...reachableZones(lv, s, 'door')].sort(), ['crate', 'door']);
  assert.ok(!canPickUp(lv, s, 'SHOEBOX', 'door'));
  const t = applySort(s, 'sink', 'WARDROBE').state;
  assert.ok(canPickUp(lv, t, 'SHOEBOX', 'door'));
  assert.ok(canDeliver(lv, t, 'SHOEBOX', 'door'));
});

test('F1: a sunk shoe box cannot be picked up', () => {
  const lv = byId.f1;
  const s = applySort(applySort(createState(lv.lines), 'sink', 'WARDROBE').state, 'sink', 'SHOEBOX').state;
  assert.ok(!canPickUp(lv, s, 'SHOEBOX', 'door'));
});

test('F3: the dark room needs the light raised', () => {
  const lv = byId.f3;
  const s = createState(lv.lines);
  assert.ok(!isLit(lv, s, 'room') && !canPickUp(lv, s, 'CLOCK', 'room'));
  assert.ok(canPickUp(lv, applySort(s, 'raise', 'LIGHT').state, 'CLOCK', 'room'));
});

test('F5: no delivery during a hunt', () => {
  const lv = byId.f5;
  const s = applySort(createState(lv.lines), 'raise', 'TIN').state;
  assert.ok(!canDeliver(lv, s, 'TIN', 'room'));
});

test('F7: sunk door removes the landing floor; sunk ladder cuts off the wardrobe top', () => {
  const lv = byId.f7;
  const s = createState(lv.lines);
  assert.ok(!reachableZones(lv, s, 'room').has('landing'));
  assert.ok(!reachableZones(lv, s, 'room').has('top'));
});
