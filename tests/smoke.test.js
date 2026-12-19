import test from 'node:test';
import assert from 'node:assert/strict';
import { box, cyl } from '../src/world/prims.js';

test('prims export builders', () => {
  assert.equal(typeof box, 'function');
  assert.equal(typeof cyl, 'function');
});
