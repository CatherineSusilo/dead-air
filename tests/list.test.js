import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, applySort, canSort, isHunting, buffer, isIts } from '../src/core/list.js';
import { levels, byId } from '../src/levels/index.js';

const st = (id) => createState(byId[id].lines);
const below = (s) => s.order.slice(s.order.indexOf('YOU') + 1);
const sort = (s, op, id) => applySort(s, op, id);

test('T1 F1: sink WARDROBE', () => {
  const { state } = sort(st('f1'), 'sink', 'WARDROBE');
  assert.deepEqual(below(state), ['WARDROBE', 'COAT', 'RUG', 'IT', 'CALENDAR']);
  assert.equal(buffer(state), 3);
  assert.deepEqual(state.stained, []);
  assert.ok(isIts(state, 'CALENDAR'));
});

test('T2 F4: raise STAIRS hunts with a surfaced event', () => {
  const { state, events } = sort(st('f4'), 'raise', 'STAIRS');
  assert.ok(isHunting(state));
  assert.ok(events.some((e) => e.type === 'surfaced'));
});

test('T3 F4: sink BASKET then raise STAIRS', () => {
  const a = sort(st('f4'), 'sink', 'BASKET').state;
  const { state } = sort(a, 'raise', 'STAIRS');
  assert.ok(!isHunting(state));
  assert.equal(buffer(state), 0);
  assert.deepEqual(state.stained, ['STAIRS']);
});

test('T4 F5: raise TIN hunts; sinking IT ends it', () => {
  const a = sort(st('f5'), 'raise', 'TIN').state;
  assert.ok(isHunting(a));
  const { state, events } = sort(a, 'sink', 'IT');
  assert.ok(!isHunting(state));
  assert.equal(buffer(state), 0);
  assert.ok(events.some((e) => e.type === 'hunt-ended'));
  assert.equal(events.filter((e) => e.type === 'sorted').length, 1);
});

test('T5 F2: raise FRIDGE with an overlap is refused, state unchanged', () => {
  const s = sort(st('f2'), 'sink', 'FRIDGE').state;
  const before = structuredClone(s);
  assert.deepEqual(canSort(s, 'raise', 'FRIDGE', { overlaps: () => true }), { ok: false, reason: 'wont-fit' });
  assert.deepEqual(s, before);
});

test('T6 F2: raise TABLE when already real', () => {
  assert.deepEqual(canSort(st('f2'), 'raise', 'TABLE'), { ok: false, reason: 'already' });
});

test('T7 finale: stairs, outside, then sink THE LIST', () => {
  let s = sort(st('finale'), 'raise', 'STAIRSDOWN').state;
  s = sort(s, 'raise', 'OUTSIDE').state;
  assert.deepEqual(canSort(s, 'sink', 'LIST', {}), { ok: false, reason: 'untouchable' });
  assert.ok(canSort(s, 'sink', 'LIST', { listOpen: true }).ok);
  s = sort(s, 'sink', 'LIST').state;
  const o = s.order;
  assert.deepEqual(o.slice(o.indexOf('YOU') + 1, o.indexOf('IT')), ['LIST']);
  assert.deepEqual(canSort(s, 'sink', 'WARDROBE'), { ok: false, reason: 'list-final' });
});

test('T8 sorts never mutate their input, so undo is exact (every level, every legal sort)', () => {
  for (const lv of levels) {
    const s = createState(lv.lines);
    const snap = structuredClone(s);
    for (const id of s.order) for (const op of ['sink', 'raise']) {
      if (!canSort(s, op, id, { listOpen: true }).ok) continue;
      applySort(s, op, id);
      assert.deepEqual(s, snap, `${lv.id} ${op} ${id}`);
    }
  }
});

test('T9 F3: raise THE LIGHT', () => {
  const { state } = sort(st('f3'), 'raise', 'LIGHT');
  assert.equal(buffer(state), 2);
  assert.ok(isIts(state, 'PARTYWALL'));
});

test('edge cases: self, IT below YOU, sink already sunk, sink IT while hunting', () => {
  const s = st('f1');
  assert.equal(canSort(s, 'sink', 'YOU').reason, 'self');
  assert.equal(canSort(s, 'sink', 'IT').reason, 'untouchable');
  assert.equal(canSort(s, 'sink', 'COAT').reason, 'already');
  const h = sort(st('f5'), 'raise', 'TIN').state;
  assert.equal(canSort(h, 'raise', 'IT').reason, 'already');
  // any other sort while hunting: IT climbs one more line
  const { events } = sort(h, 'sink', 'SOFA');
  assert.equal(events.filter((e) => e.type === 'climbed').length, 1);
});
