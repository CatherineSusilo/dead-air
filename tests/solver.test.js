import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../src/levels/index.js';
import { solve } from '../src/core/solver.js';

for (const lv of levels) {
  test(`solver ${lv.id} matches level.target`, () => {
    const any = solve(lv, { allowHunts: true });
    assert.equal(any.minSorts, lv.target.sorts);
    assert.equal(solve(lv, { allowHunts: false }) !== null, lv.target.huntFree);
  });
}
