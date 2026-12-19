// Dijkstra over (order, stained, held, delivered, zone). A sort costs 10000, a hunt start 100 more,
// sinking a lamp 1 more (so hints prefer sinking something else), pickup/delivery/walking 0:
// fewest sorts, then fewest hunts, then the least odd route.
// ponytail: the player is only tracked as a component of walkable zones; walking is free.
import { createState, isHunting, canSort, applySort } from './list.js';
import { reachableZones, zoneSolid, canPickUp, canDeliver } from './logic.js';

const SORT = 10000, HUNT = 100, LAMP = 1;
const kindOf = (level) => Object.fromEntries(level.lines.map((l) => [l.id, l.kind]));

const canon = (level, s, zone) => [...reachableZones(level, s, zone)].sort()[0];

const keyOf = (w) => [
  w.state.order.join(), [...w.state.stained].sort().join(), w.held ?? '',
  [...w.done].sort().join(), w.zone, Object.values(w.at).join(),
].join('|');

function solved(level, w) {
  if (level.marked.length) return level.marked.every((m) => w.done.includes(m));
  return reachableZones(level, w.state, w.zone).has(level.exit);
}

function* moves(level, w, allowHunts) {
  const kind = kindOf(level);
  const comp = [...reachableZones(level, w.state, w.zone)];
  for (const item of level.marked) {
    if (w.done.includes(item)) continue;
    const opts = { held: w.held, at: w.at[item] };
    if (canPickUp(level, w.state, item, w.zone, opts)) yield [{ ...w, held: item }, 0, `pickup ${item}`];
  }
  if (w.held && canDeliver(level, w.state, w.held, w.zone, { held: w.held })) {
    yield [{ ...w, held: null, done: [...w.done, w.held] }, 0, `deliver ${w.held}`];
  }
  for (const id of w.state.order) {
    for (const op of ['sink', 'raise']) {
      if (!canSort(w.state, op, id, {}).ok) continue;
      const { state, events } = applySort(w.state, op, id);
      const hunt = events.some((e) => e.type === 'surfaced');
      if (hunt && !allowHunts) continue;
      for (const z of comp) {
        if (!zoneSolid(level, state, z)) continue; // you would fall: the sort is undone for free
        let { held, at } = w;
        if (held && op === 'sink' && (id === held || id === 'HANDS')) { at = { ...at, [held]: z }; held = null; }
        yield [{ ...w, state, held, at, zone: canon(level, state, z) }, SORT + (hunt ? HUNT : 0) + (op === 'sink' && kind[id] === 'lamp' ? LAMP : 0), `${op} ${id}${hunt ? ' (hunt)' : ''}`];
      }
    }
  }
}

export function solve(level, { allowHunts = true, from = null, maxSorts = 6 } = {}) {
  const start = from ?? {
    state: createState(level.lines), held: null, done: [], at: { ...level.items },
    zone: level.entry,
  };
  start.zone = canon(level, start.state, start.zone);
  const best = new Map(), prev = new Map(), heap = [];
  const push = (cost, w) => {
    heap.push([cost, w]);
    for (let i = heap.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]]; i = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        let m = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      }
    }
    return top;
  };
  best.set(keyOf(start), 0);
  push(0, start);
  while (heap.length) {
    const [cost, w] = pop();
    const k = keyOf(w);
    if (cost > best.get(k)) continue;
    if (solved(level, w)) {
      const path = [];
      for (let p = k; prev.has(p);) { const [pk, act] = prev.get(p); path.unshift(act); p = pk; }
      return { minSorts: Math.floor(cost / SORT), hunts: Math.floor((cost % SORT) / HUNT), path };
    }
    for (const [nw, c, act] of moves(level, w, allowHunts)) {
      const nc = cost + c;
      if (nc >= (maxSorts + 1) * SORT) continue;
      const nk = keyOf(nw);
      if (nc < (best.get(nk) ?? Infinity)) { best.set(nk, nc); prev.set(nk, [k, act]); push(nc, nw); }
    }
  }
  return null;
}
