// Fails if any flat's solver result differs from the design table.
import { levels } from '../src/levels/index.js';
import { solve } from '../src/core/solver.js';

const EXPECT = {
  f1: { sorts: 1, huntFree: true }, f2: { sorts: 2, huntFree: true }, f3: { sorts: 1, huntFree: true },
  f5: { sorts: 2, hunts: 1, huntFree: false }, f4: { sorts: 2, huntFree: true },
  f7: { sorts: 3, huntFree: true }, finale: { sorts: 2, huntFree: true },
};

let bad = 0;
for (const lv of levels) {
  const want = EXPECT[lv.id];
  const any = solve(lv, { allowHunts: true });
  const free = solve(lv, { allowHunts: false });
  const errs = [];
  if (any?.minSorts !== want.sorts) errs.push(`min sorts ${any?.minSorts} != ${want.sorts}`);
  if ((any?.hunts ?? 0) !== (want.hunts ?? 0)) errs.push(`hunts ${any?.hunts} != ${want.hunts ?? 0}`);
  if ((free !== null) !== want.huntFree) errs.push(`hunt-free ${free !== null} != ${want.huntFree}`);
  if (lv.target.sorts !== want.sorts || lv.target.huntFree !== want.huntFree) errs.push('level.target disagrees');
  console.log(`${lv.id.padEnd(7)} sorts=${any?.minSorts} hunts=${any?.hunts} huntFree=${free !== null}  ${any?.path.join(' > ')}${errs.length ? '   FAIL: ' + errs.join('; ') : ''}`);
  bad += errs.length;
}
process.exit(bad ? 1 : 0);
