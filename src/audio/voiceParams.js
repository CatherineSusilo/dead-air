// How a line sounds, decided only by its place on the list. Pure.
import { isReal, isIts } from '../core/list.js';

const clear = { cutoff: 20000, gainDb: 0, semitones: 0, reverb: 1, wrong: false, wobbleHz: 0, ghostMs: 0 };

export function voiceParams(s, id) {
  if (id === 'YOU' || id === 'IT') return null; // IT has no voice of its own
  if (isReal(s, id)) return { ...clear, ghostMs: s.stained.includes(id) ? 180 : 0 };
  // wrong: pitched down, wobbling, some grains reversed, dry and too close
  if (isIts(s, id)) return { ...clear, reverb: 0, semitones: -4, wobbleHz: 0.4, wrong: true, reversed: true };
  // under paper: 900 Hz nearest YOU, 120 Hz lower per line, floor 300 Hz
  const rank = s.order.indexOf(id) - s.order.indexOf('YOU') - 1;
  return { ...clear, cutoff: Math.max(300, 900 - 120 * rank), gainDb: -10, reverb: 0 };
}
