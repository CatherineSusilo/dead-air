import test from 'node:test';
import assert from 'node:assert/strict';
import { load, save, markCleared, markSkipped, nextToPlay, reset, KEY } from '../src/save.js';

test('works when storage throws (embeds)', () => {
  globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  reset();
  assert.deepEqual(load().cleared, []);
  markCleared('f1'); assert.deepEqual(load().cleared, ['f1']);   // kept in memory
  assert.equal(nextToPlay(['f1', 'f2']), 'f2');
});

test('round-trips through storage, tolerates garbage', () => {
  const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  reset(); markCleared('f1'); markSkipped('f2'); save({ settings: { fov: 80 } });
  assert.deepEqual(JSON.parse(store[KEY]).cleared, ['f1']);
  assert.equal(nextToPlay(['f1', 'f2', 'f3']), 'f3');
  store[KEY] = '{nope'; assert.doesNotThrow(() => load());
  delete globalThis.localStorage;
});
