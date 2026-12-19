// Play order: F1, F2, F3, F5, F4, F7, finale.
import f1 from './f1.js';
import f2 from './f2.js';
import f3 from './f3.js';
import f5 from './f5.js';
import f4 from './f4.js';
import f7 from './f7.js';
import finale from './finale.js';

export const levels = [f1, f2, f3, f5, f4, f7, finale];
export const byId = Object.fromEntries(levels.map((l) => [l.id, l]));
