// Hint ladder, per flat, on the clipboard. The timer resets whenever the solver says you are closer
// to a solution (or you pick up / deliver), and pauses during hunts and menus.
//   45 s  a faint pencil dot beside the next useful line
//   80 s  its SINK / RAISE glyph appears
//  130 s  "leave this flat" is offered
// Early flats may carry their own faster prompt in level.hint = { id, glyph, after } (F1, F3).
// ponytail: the solve runs on the main thread when the state changes; it measures a few ms. Move it to a
// worker if a bigger flat ever makes it show up.
import { solve } from '../core/solver.js';
import { isHunting } from '../core/list.js';

export const LADDER = { dot: 45, glyph: 80, leave: 130 };

export function createHints() {
  let t = 0, best = Infinity, sig = '', step = null, enabled = true;
  const api = {
    set enabled(v) { enabled = v; },
    get step() { return step; },
    get seconds() { return t; },
    reset() { t = 0; },
    // After any change of list, hands or deliveries: re-plan, and reset the timer if we got closer.
    observe(level, flat) {
      const key = flat.st.order.join() + '|' + (flat.held ?? '') + '|' + flat.delivered.join();
      if (key === sig) return;
      sig = key;
      const plan = solve(level, { allowHunts: true, from: flat.solverFrom() });
      step = plan?.path.length ? parse(plan.path[0]) : null;
      const metric = plan ? plan.minSorts * 10 + plan.path.length : Infinity;
      if (metric < best) { best = metric; t = 0; }
    },
    forget() { t = 0; best = Infinity; sig = ''; step = null; },
    // returns what the clipboard should show: { id, glyph?, dot?, pulse?, leave? } or null
    update(dt, level, flat, paused = false) {
      if (!enabled) return null;
      api.observe(level, flat);
      if (paused || isHunting(flat.st)) return null;
      t += dt;
      const h = level.hint;
      if (h && flat.sorts === 0 && t >= h.after) return { id: h.id, glyph: h.glyph, pulse: true };
      if (!step || t < LADDER.dot) return null;
      return { id: step.id, glyph: t >= LADDER.glyph ? step.glyph : null, dot: true, leave: t >= LADDER.leave, exit: step.kind === 'deliver' };
    },
  };
  return api;
}

// 'sink WARDROBE' | 'raise TIN (hunt)' | 'pickup X' | 'deliver X'
function parse(s) {
  const [kind, id] = s.replace(' (hunt)', '').split(' ');
  return { kind, id, glyph: kind === 'sink' || kind === 'raise' ? kind : null };
}
