import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { createBus } from '../src/core/bus.js';
import { createFsm } from '../src/core/fsm.js';
import { createFixedLoop } from '../src/core/loop.js';

const take = (r, n = 8) => Array.from({ length: n }, () => r.next());

test('rng: same seed, same stream', () => {
  assert.deepEqual(take(createRng('abc')), take(createRng('abc')));
  assert.notDeepEqual(take(createRng('abc')), take(createRng('abd')));
});

test('rng: forks do not depend on how far the parent has run', () => {
  const a = createRng('s'), b = createRng('s');
  take(b, 100);
  assert.deepEqual(take(a.fork('crawler')), take(b.fork('crawler')));
  assert.notDeepEqual(take(a.fork('crawler')), take(a.fork('visitor')));
});

test('rng: ranges are inclusive and in bounds', () => {
  const r = createRng('range');
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const v = r.int(2, 5);
    assert.ok(v >= 2 && v <= 5);
    seen.add(v);
    const d = r.d20();
    assert.ok(d >= 1 && d <= 20);
  }
  assert.equal(seen.size, 4);
});

test('bus: on returns an unsubscribe', () => {
  const b = createBus();
  let n = 0;
  const off = b.on('x', (v) => { n += v; });
  b.emit('x', 2); off(); b.emit('x', 5);
  assert.equal(n, 2);
});

test('fsm: guarded transitions run exit and enter', () => {
  const log = [];
  const m = createFsm({
    a: { exit: () => log.push('-a'), to: ['b'] },
    b: { enter: () => log.push('+b') },
    c: {},
  }, 'a');
  assert.equal(m.go('c'), false);
  assert.equal(m.go('b'), true);
  assert.deepEqual(log, ['-a', '+b']);
});

test('loop: fixed steps with remainder carried', () => {
  let n = 0, alpha = 0;
  const l = createFixedLoop({ step: () => n++, render: (a) => { alpha = a; }, dt: 0.1 });
  l.frame(0.25);
  assert.equal(n, 2);
  assert.ok(Math.abs(alpha - 0.5) < 1e-6);
  l.frame(0.05);
  assert.equal(n, 3);
});
