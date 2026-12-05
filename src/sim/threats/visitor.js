// DOOR. Footsteps down the corridor, a voice, the handle. Hold the bolt.
import { THREATS } from '../../data/threats.js';
import { DIRECTOR } from '../../data/balance.js';

const C = THREATS.visitor;

export function createVisitor(rng) {
  const s = { step: 0, phase: 'corridor', t: 0, timer: 0, leave: 0, since: 0 };

  function reset() { Object.assign(s, { step: 0, phase: 'corridor', t: 0, timer: 0, leave: 0 }); }

  function arrive(x) {
    s.step = C.steps;
    s.phase = 'speaking';
    s.timer = C.speak;
    s.leave = rng.float(...C.leave);
    x.cue('visitorVoice');
  }

  function rattle(x) {
    const lead = x.lead(C.rattle);
    if (!x.director.lethalClear(x.now + lead) || x.breathing()) return; // wait for a clear moment
    x.director.claimLethal(x.now + lead);
    s.phase = 'rattle';
    s.timer = lead;
    s.since = x.now;
    x.telegraph('visitor', 'handle', lead);
  }

  return {
    id: 'visitor', s,
    atFinal: () => s.step >= C.steps,
    atDoor: () => s.step >= C.steps,
    audible: () => s.step >= 2,
    thaw() { if (s.phase === 'rattle') s.timer = Math.max(s.timer, DIRECTOR.thaw); },

    update(dt, x) {
      switch (s.phase) {
        case 'corridor': {
          s.t += dt;
          if (s.t < C.interval) return;
          s.t -= C.interval;
          const roll = rng.d20() <= x.level('visitor');
          if (!roll || !x.movesAllowed('visitor')) return;
          if (s.step === C.steps - 1) { if (x.canFinal() && !x.breathing()) arrive(x); return; }
          s.step++;
          x.cue('step', { step: s.step });
          return;
        }
        case 'speaking':
          s.timer -= dt;
          if (s.timer <= 0) rattle(x);
          return;
        case 'rattle':
          s.timer -= dt;
          if (s.timer > 0) return;
          if (!x.bolted()) { x.kill('visitor', s.since); return; }
          s.phase = 'holding';
          x.cue('handleHeld');
          return;
        case 'holding':
          if (x.bolted()) {
            s.leave -= dt;
            if (s.leave <= 0) { reset(); x.repel('visitor'); x.cue('visitorLeaves'); }
          } else {
            s.phase = 'testing';
            s.timer = 0.4;
          }
          return;
        case 'testing':
          if (x.bolted()) { s.phase = 'holding'; return; }
          s.timer -= dt;
          if (s.timer <= 0) rattle(x);
      }
    },

    pushBack(x) {
      if (s.step === 0) return false;
      const step = s.step - 1;
      reset();
      s.step = step;
      x.cue('step', { step, back: true });
      return true;
    },
  };
}
