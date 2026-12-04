// Tiny state machine. states: { name: { enter, update, exit, to: [names] } }.
// `to` guards transitions; leave it out to allow any.

export function createFsm(states, initial, ctx = {}) {
  let current = null;
  const fsm = {
    get state() { return current; },
    is: (name) => current === name,
    can(name) {
      if (!states[name]) return false;
      const allow = current && states[current].to;
      return !allow || allow.includes(name);
    },
    go(name, payload) {
      if (!states[name]) throw new Error(`unknown state: ${name}`);
      if (!fsm.can(name)) return false;
      const prev = current;
      if (prev) states[prev].exit?.(ctx, name);
      current = name;
      states[name].enter?.(ctx, payload, prev);
      return true;
    },
    update(dt) { states[current]?.update?.(ctx, dt); },
  };
  fsm.go(initial);
  return fsm;
}
