import test from 'node:test';
import assert from 'node:assert/strict';
import { createHints, LADDER } from '../src/play/hints.js';
import { createState, applySort } from '../src/core/list.js';
import { byId } from '../src/levels/index.js';

// a minimal stand-in for the live flat
function fakeFlat(level) {
  const f = { st: createState(level.lines), held: null, delivered: [], sorts: 0,
    solverFrom: () => ({ state: structuredClone(f.st), held: f.held, done: [...f.delivered], zone: level.entry, at: { ...level.items } }) };
  return f;
}
const tick = (h, level, f, secs) => { let r = null; for (let i = 0; i < secs; i++) r = h.update(1, level, f); return r; };

test('F2: nothing before 45 s, then a dot, then the glyph at 80 s, then leave at 130 s', () => {
  const level = byId.f2, f = fakeFlat(level), h = createHints();
  assert.equal(tick(h, level, f, LADDER.dot - 2), null);
  const dot = tick(h, level, f, 3); assert.ok(dot.dot && !dot.glyph);
  const glyph = tick(h, level, f, LADDER.glyph - LADDER.dot); assert.ok(glyph.glyph);
  assert.ok(['sink', 'raise'].includes(glyph.glyph));
  assert.ok(!glyph.leave);
  const leave = tick(h, level, f, LADDER.leave - LADDER.glyph); assert.ok(leave.leave);
});

test('the dot points at a line the solver actually needs next', () => {
  const level = byId.f2, f = fakeFlat(level), h = createHints();
  const r = tick(h, level, f, 50); assert.ok(['FRIDGE', 'KETTLE'].includes(r.id), r.id);
});

test('progress toward a solution resets the timer; a useless sort does not', () => {
  const level = byId.f2, f = fakeFlat(level), h = createHints();
  tick(h, level, f, 60);                                           // dot is showing
  f.st = applySort(f.st, 'raise', 'KETTLE').state;                 // closer
  assert.equal(tick(h, level, f, 1), null, 'timer was reset');
  tick(h, level, f, 60);
  f.st = applySort(f.st, 'sink', 'BIN').state;                     // not closer (wastes a line)
  assert.ok(tick(h, level, f, 1)?.dot, 'timer kept running');
});

test('the timer pauses during a hunt and in menus', () => {
  const level = byId.f5, f = fakeFlat(level), h = createHints();
  tick(h, level, f, 20);
  f.st = applySort(f.st, 'raise', 'TIN').state;                    // hunting
  assert.equal(tick(h, level, f, 100), null);
  f.st = applySort(f.st, 'sink', 'IT').state;                      // hunt over
  const before = h.seconds; h.update(5, level, f, true); assert.equal(h.seconds, before);   // paused
});

test('F1 keeps its own faster prompt at 15 s; hints can be turned off', () => {
  const level = byId.f1, f = fakeFlat(level), h = createHints();
  assert.equal(tick(h, level, f, 14), null);
  assert.deepEqual(tick(h, level, f, 2), { id: 'WARDROBE', glyph: 'sink', pulse: true });
  h.enabled = false; assert.equal(tick(h, level, f, 200), null);
});

test('a solve is fast enough to do when the list changes', () => {
  const level = byId.f7, f = fakeFlat(level), h = createHints(), t = performance.now();
  for (let i = 0; i < 20; i++) { h.forget(); h.observe(level, f); }
  assert.ok((performance.now() - t) / 20 < 25, 'under 25 ms per solve');
});
