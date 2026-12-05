// The macro director: breathing room and fairness on top of the threats.

import { DIRECTOR } from '../data/balance.js';

export function createDirector(rng) {
  const s = { menace: 0, highT: 0, calmT: 0, suppressT: 0, boost: null, holds: {}, lethal: [] };

  return {
    s,
    // newly woken threats sit still while the player hears about them
    hold(id, seconds = DIRECTOR.newThreatHold) { s.holds[id] = seconds; },
    held: (id) => (s.holds[id] || 0) > 0,
    movesAllowed: (id) => s.suppressT <= 0 && !((s.holds[id] || 0) > 0),
    boostFor: (id) => (s.boost?.id === id ? DIRECTOR.boost : 0),

    // Two lethal windows never open within a few seconds of each other.
    lethalClear: (at) => s.lethal.every((t) => Math.abs(at - t) >= DIRECTOR.lethalGap),
    claimLethal(at) {
      if (!this.lethalClear(at)) return false;
      s.lethal.push(at);
      if (s.lethal.length > 8) s.lethal.shift();
      return true;
    },

    update(dt, { finals, holding, awake, emit }) {
      for (const id of Object.keys(s.holds)) s.holds[id] -= dt;
      const hot = holding || finals >= 2;
      s.menace = Math.min(100, Math.max(0, s.menace + (hot ? DIRECTOR.menaceRise : -DIRECTOR.menaceFall) * dt));

      if (s.suppressT > 0) s.suppressT -= dt;
      s.highT = s.menace > DIRECTOR.menaceHigh ? s.highT + dt : 0;
      if (s.highT >= DIRECTOR.menaceHighFor) {
        s.highT = 0;
        s.suppressT = rng.float(...DIRECTOR.suppress);
        emit({ kind: 'release', seconds: s.suppressT });
      }

      if (s.boost && (s.boost.t -= dt) <= 0) s.boost = null;
      s.calmT = s.menace < DIRECTOR.calmBelow ? s.calmT + dt : 0;
      if (s.calmT >= DIRECTOR.calmFor && awake.length) {
        s.calmT = 0;
        s.boost = { id: rng.pick(awake), t: DIRECTOR.boostFor };
        emit({ kind: 'boost', id: s.boost.id });
      }
    },
  };
}
