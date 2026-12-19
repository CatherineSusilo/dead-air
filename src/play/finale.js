// The street door: the clipboard lifts by itself and only THE LIST can be targeted.
//  - sink THE LIST (Q): it goes under YOU, IT climbs once more, all sorting ends
//  - walk out holding it: STILL LISTED
import { bus } from '../config.js';
import { isReal } from '../core/list.js';

export function createFinale({ level, flat, player }) {
  const on = level.id === 'finale';
  let moment = false, over = false;
  const subs = [['sort:start', ({ id, op }) => { if (on && id === 'LIST' && op === 'sink') pending = true; }]];
  let pending = false;
  for (const [ev, fn] of subs) bus.on(ev, fn);
  const between = () => {
    const o = flat.st.order, a = o.indexOf('YOU'), b = o.indexOf('IT');
    return b > a ? o.slice(a + 1, b) : [];
  };
  return {
    get moment() { return moment && !over; },
    dispose() { for (const [ev, fn] of subs) bus.off(ev, fn); },
    update() {
      if (!on || over) return;
      if (!moment && player.pos.z > 7.9 && isReal(flat.st, 'OUTSIDE')) { moment = true; flat.listOpen = true; bus.emit('finale:moment'); }
      if (pending && !flat.anim) { over = true; bus.emit('ending', { kind: 'sink', between: between() }); }       // after the sort has played
      else if (moment && !pending && player.pos.z > 9.4) { over = true; bus.emit('ending', { kind: 'listed', between: between() }); }
    },
  };
}
