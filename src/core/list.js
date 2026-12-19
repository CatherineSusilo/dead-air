// The list is the world. order[0] is painted last (in front), order[n-1] first.
// Pure: no three, no DOM. All functions return new objects; nothing mutates its input.

const at = (s, id) => s.order.indexOf(id);

export function createState(lines) {
  return { order: lines.map((l) => (typeof l === 'string' ? l : l.id)), stained: [], final: false };
}

// IT is above YOU: it is hunting.
export const isHunting = (s) => at(s, 'IT') < at(s, 'YOU');

// Above YOU: real. Below YOU: not there for you.
export const isReal = (s, id) => at(s, id) < at(s, 'YOU');

// Below IT, while IT is below YOU: the lines IT has passed.
export const isIts = (s, id) => {
  const it = at(s, 'IT');
  return it > at(s, 'YOU') && at(s, id) > it;
};

// Lines strictly between YOU and IT; 0 while hunting.
export const buffer = (s) => Math.max(0, at(s, 'IT') - at(s, 'YOU') - 1);

// ctx: { overlaps(id) -> bool, listOpen: bool }
export function canSort(s, op, id, ctx = {}) {
  const no = (reason) => ({ ok: false, reason });
  if (s.final) return no('list-final');
  if (id === 'YOU') return no('self');
  const hunting = isHunting(s);
  if (id === 'IT') {
    if (!hunting) return no('untouchable');
    return op === 'sink' ? { ok: true } : no('already');
  }
  if (id === 'LIST' && !ctx.listOpen) return no('untouchable');
  const real = isReal(s, id);
  if ((op === 'raise' && real) || (op === 'sink' && !real)) return no('already');
  if (op === 'raise' && ctx.overlaps?.(id)) return no('wont-fit');
  return { ok: true };
}

// Order of operations for a sort: remove the line, insert it directly below YOU (sink)
// or directly above YOU (raise), then swap IT with the line directly above IT.
//
// Consequences:
//  - A sink leaves the buffer unchanged: the sunk line adds one, IT climbs past one.
//    The line IT passes becomes ITS.
//  - Raising a line from the buffer costs 2.
//  - Raising a line from beneath IT (a rescue) costs 1, and that line becomes stained.
//  - Buffer 0: any raise starts a hunt. Buffer 1: raising that buffer line starts one too.
//  - With IT below YOU, a sink never starts a hunt.
//  - Sinking IT during a hunt puts it directly under YOU, no climb, one sort.
export function applySort(s, op, id) {
  const hunting = isHunting(s);
  const rescue = op === 'raise' && !hunting && at(s, id) > at(s, 'IT');
  const order = s.order.filter((x) => x !== id);
  order.splice(order.indexOf('YOU') + (op === 'sink' ? 1 : 0), 0, id);
  const events = [{ type: 'sorted', op, id }];
  const mid = { order: [...order], stained: [...s.stained], final: s.final }; // before IT climbs

  if (id === 'IT') {
    events.push({ type: 'hunt-ended' });
  } else {
    const it = order.indexOf('IT');
    if (it > 0) {
      const passed = order[it - 1];
      [order[it - 1], order[it]] = ['IT', passed];
      events.push({ type: 'climbed', passed });
      if (passed === 'YOU') events.push({ type: 'surfaced' });
    }
  }
  const stained = rescue && !s.stained.includes(id) ? [...s.stained, id] : [...s.stained];
  if (rescue) events.push({ type: 'rescued', id });
  const final = s.final || (id === 'LIST' && op === 'sink');
  return { state: { order, stained, final }, events, mid: { ...mid, stained, final } };
}
