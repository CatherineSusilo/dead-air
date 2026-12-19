import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/config.js';
import { createState, applySort } from '../src/core/list.js';
import { createIt } from '../src/it/it.js';
import { byId } from '../src/levels/index.js';

const world = { lampMul: 1, setPose() {}, setOffset() {} };
const GROUND = [{ min: { x: -9, y: -1, z: -9 }, max: { x: 9, y: 0, z: 9 } }];
const player = (x, z) => ({ pos: { x, y: 0, z } });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// raise TIN in F5 (buffer 0): IT surfaces; emit what the flat would
function hunt(playerAt, level = byId.f5) {
  const flat = { st: createState(level.lines) }, p = player(...playerAt);
  const it = createIt({ level, world, flat, player: p });
  const res = applySort(flat.st, 'raise', 'TIN'); flat.st = res.state;
  bus.emit('sort:climb', { passed: 'YOU', events: res.events });
  return { it, flat, p };
}
const run = (it, secs, boxes = GROUND) => { for (let i = 0; i < secs * 60; i++) it.update(1 / 60, boxes); };

test('it surfaces 1.0 s before it walks, and room lamps dip', () => {
  const { it } = hunt([0, 1.4]); assert.equal(it.state, 'SURFACING'); assert.ok(world.lampMul < 0.5);
  run(it, 0.9); assert.equal(it.state, 'SURFACING'); run(it, 0.2); assert.equal(it.state, 'HUNTING');
  it.dispose();
});

test('never surfaces closer than 3 m: too-close anchor falls back to the farthest spawn', () => {
  const near = byId.f5.itAnchor, { it, p } = hunt([near[0] + 0.5, near[2] + 0.5]);
  assert.ok(dist(it.pos, p.pos) >= 3, `started ${dist(it.pos, p.pos).toFixed(2)} m away`);
  it.dispose();
});

test('first hunt is slower (1.0 m/s) and starts at least 4 m away; later hunts are 1.2', () => {
  const { it, p } = hunt([0, 1.4]);
  assert.equal(it.speed(), 1.0); assert.ok(dist(it.pos, p.pos) >= 4);
  it.reset(); bus.emit('sort:climb', { passed: 'YOU', events: [{ type: 'surfaced' }] });
  assert.equal(it.speed(), 1.2); it.dispose();
});

test('every other sort during a hunt makes it 0.2 m/s faster', () => {
  const { it, flat } = hunt([0, 1.4]); const s0 = it.speed();
  const r = applySort(flat.st, 'sink', 'SOFA'); flat.st = r.state; bus.emit('sort:climb', { passed: r.events.find((e) => e.type === 'climbed')?.passed, events: r.events });
  assert.ok(Math.abs(it.speed() - s0 - 0.2) < 1e-9); it.dispose();
});

test('it walks continuously: no single step larger than speed * dt (no teleport)', () => {
  const { it } = hunt([0, 1.4]); run(it, 1.1);
  let prev = { ...it.pos }, worst = 0;
  for (let i = 0; i < 300; i++) { it.update(1 / 60, GROUND); worst = Math.max(worst, dist(prev, it.pos)); prev = { ...it.pos }; }
  assert.ok(worst <= it.speed() / 60 + 1e-6, `max step ${worst}`); it.dispose();
});

test('standing within 0.9 m for 0.6 s catches you; moving away resets it', () => {
  const { it, p } = hunt([0, 1.4]); let caught = 0; const on = () => caught++; bus.on('caught', on);
  run(it, 1.1); p.pos.x = it.pos.x + 0.5; p.pos.z = it.pos.z;          // right next to it
  run(it, 0.4); assert.equal(caught, 0); p.pos.x = it.pos.x + 3; run(it, 0.3); assert.equal(it.state, 'HUNTING');
  p.pos.x = it.pos.x + 0.5; run(it, 0.7); assert.equal(caught, 1);
  bus.off('caught', on); it.dispose();
});

test('no-chase: it surfaces but stands still', async () => {
  const { itSettings } = await import('../src/it/it.js'); itSettings.noChase = true;
  const { it } = hunt([0, 1.4]); run(it, 1.1); const at = { ...it.pos }; run(it, 2); assert.deepEqual(it.pos, at);
  itSettings.noChase = false; it.dispose();
});
