// Tiny pub/sub. Event names the sim publishes are listed in EV.

export function createBus() {
  const m = new Map();
  return {
    on(ev, fn) {
      if (!m.has(ev)) m.set(ev, []);
      m.get(ev).push(fn);
      return () => this.off(ev, fn);
    },
    off(ev, fn) {
      const list = m.get(ev);
      if (list) m.set(ev, list.filter((f) => f !== fn));
    },
    emit(ev, ...a) { (m.get(ev) || []).forEach((f) => f(...a)); },
    clear() { m.clear(); },
  };
}

export const bus = createBus();

export const EV = Object.freeze({
  STAGE: 'stage',            // {stage, prev, reason}
  HOUR: 'hour',              // {hour}
  UNLOCK: 'unlock',          // {id}
  TELEGRAPH: 'telegraph',    // {threat, kind, time, lead}
  CUE: 'cue',                // {id, ...} a sound/caption moment with no stakes
  DAMAGE: 'damage',          // {amount, cause, time, telegraphAt}
  REPEL: 'repel',            // {threat}
  DEATH: 'death',            // {cause}
  WIN: 'win',
  POWER_OUT: 'powerOut',     // {entersIn}
  DUEL_START: 'duelStart',
  DUEL: 'duel',              // {kind, ...} everything inside a duel
  DUEL_END: 'duelEnd',       // {won}
  MODS: 'modChoice',         // {options}
  MOD: 'modTaken',           // {id}
  TAPE: 'tape',              // {kind, tape}
  ACTION: 'action',          // {type} a player action the sim accepted
  DIRECTOR: 'director',      // {kind}
});
