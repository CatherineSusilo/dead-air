// RADIO. The station moves and a copy appears beside it, playing the same song
// with one thing wrong. Find the true carrier by ear and lock it.
import { THREATS } from '../../data/threats.js';
import { TUNER } from '../../data/balance.js';

const C = THREATS.mimic;

export function createMimic(rng, anomalies = C.anomalies) {
  const s = { next: 0, retreat: 0, active: null, shift: 0 };
  s.next = rng.float(...C.interval);

  const clampF = (f) => Math.min(TUNER.max - 0.1, Math.max(TUNER.min + 0.1, f));

  // Neither carrier is placed where the dial already sits, and which one is
  // nearer is a coin toss, so position alone never gives the copy away.
  function place(tuned) {
    for (let i = 0; i < 40; i++) {
      const truth = clampF(TUNER.base + rng.float(-C.drift, C.drift));
      const copy = clampF(truth + rng.float(...C.offset) * (rng.chance(0.5) ? 1 : -1));
      if (Math.abs(truth - copy) >= C.offset[0] - 1e-9 &&
          Math.abs(truth - tuned) > 0.12 && Math.abs(copy - tuned) > 0.12) return { truth, copy };
    }
    return { truth: clampF(TUNER.base + 0.4), copy: clampF(TUNER.base - 0.1) };
  }

  function end(x) {
    s.active = null;
    s.next = rng.float(...C.interval);
    x.cue('mimicGone');
  }

  function fooled(x) {
    const since = s.active.since;
    x.damage(C.damage, 'mimic', since);
    x.boostMimic();
    x.cue('mimicHit');
    end(x);
  }

  return {
    id: 'mimic', s,
    atFinal: () => !!s.active,
    audible: () => !!s.active,
    thaw() { if (s.active) s.active.age = Math.min(s.active.age, s.active.expire - C.warnBefore); },
    // how far the true station has moved from its home frequency
    offset: () => s.shift,

    update(dt, x) {
      const a = s.active;
      if (a) {
        a.age += dt;
        const f = x.freq, truth = x.trueFreq();
        const onCopy = Math.abs(f - a.freq) <= TUNER.lockTol * 1.5 && Math.abs(f - a.freq) < Math.abs(f - truth);
        a.onCopy = onCopy;
        if (onCopy) {
          if (!a.heard) { a.heard = true; x.cue('mimicHeard'); }
          a.exposure += dt;
        }
        if (!a.warned && a.age >= a.expire - C.warnBefore) { a.warned = true; x.telegraph('mimic', 'taking', C.warnBefore); }
        if ((a.exposure > C.exposureLimit && x.now - a.since >= 2.5) || a.age >= a.expire) fooled(x);
        return;
      }
      if (s.retreat > 0) { s.retreat -= dt; return; }
      s.next -= dt;
      if (s.next > 0) return;
      s.next = rng.float(...C.interval);
      const roll = rng.d20() <= x.level('mimic');
      if (!roll || !x.movesAllowed('mimic') || !x.canFinal()) return;
      const { truth, copy } = place(x.freq);
      s.shift = truth - TUNER.base - x.drift();
      s.active = {
        freq: copy, anomaly: rng.pick(anomalies), age: 0, exposure: 0,
        expire: C.expire * Math.max(1, x.telegraphMult), since: x.now, heard: false, warned: false, onCopy: false,
      };
      x.cue('mimicSpawn', { anomaly: s.active.anomaly });
      x.telegraph('mimic', 'carriers', s.active.expire);
    },

    // F pressed
    lock(x) {
      const a = s.active;
      if (!a) return;
      const f = x.freq;
      if (Math.abs(f - x.trueFreq()) <= TUNER.lockTol) {
        s.active = null;
        s.retreat = C.retreat;
        s.next = rng.float(...C.interval);
        x.mimicLock();
        x.cue('mimicLocked');
      } else if (Math.abs(f - a.freq) <= TUNER.lockTol * 1.5) {
        a.exposure += C.wrongLock;
        x.cue('mimicLaugh');
      } else {
        x.cue('lockEmpty');
      }
    },
  };
}
