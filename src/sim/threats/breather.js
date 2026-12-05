// BEHIND. When it breathes at your neck, do nothing at all.
import { THREATS } from '../../data/threats.js';

const C = THREATS.breather;

export function createBreather(rng) {
  const s = { phase: 'away', t: 0, timer: 0, since: 0, ducked: false, grace: 0, length: 0 };

  return {
    id: 'breather', s,
    atFinal: () => s.phase !== 'away',
    holding: () => s.phase === 'hold',
    active: () => s.phase !== 'away',
    audible: () => s.phase !== 'away',
    thaw() {},

    update(dt, x) {
      if (s.phase === 'away') {
        s.t += dt;
        if (s.t < C.interval) return;
        s.t -= C.interval;
        const roll = rng.d20() <= x.level('breather');
        if (!roll || !x.movesAllowed('breather') || !x.canFinal() || x.doorBusy()) return;
        const lead = x.lead(C.telegraph);
        // never arrive on top of noise the player cannot possibly shed in time
        if (x.noise - 5 * lead > C.noiseLimit - 5 || !x.director.lethalClear(x.now + lead)) return;
        x.director.claimLethal(x.now + lead);
        Object.assign(s, { phase: 'coming', timer: lead, since: x.now, ducked: false });
        x.telegraph('breather', 'approach', lead);
        return;
      }
      if (s.phase === 'coming') {
        s.timer -= dt;
        if (!s.ducked && s.timer <= C.duckAt) { s.ducked = true; x.cue('duck'); }
        if (s.timer <= 0) {
          s.length = Math.max(2, rng.float(...C.hold) - (x.hasMod('thermos') ? 1 : 0));
          Object.assign(s, { phase: 'hold', timer: s.length, grace: C.grace });
          x.cue('hold', { seconds: s.length });
        }
        return;
      }
      s.timer -= dt;
      s.grace -= dt;
      if (x.pressed() || (s.grace <= 0 && x.stirring())) { x.kill('breather', s.since); return; }
      if (s.timer <= 0) {
        s.phase = 'away';
        s.t = 0;
        x.repel('breather');
        x.cue('breatherLeaves');
        x.thaw();
      }
    },
  };
}
