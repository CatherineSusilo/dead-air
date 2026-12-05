// The tape rack. R records eight seconds of whatever is on air.
import { TAPES, POWER, FIDELITY, NOISE } from '../data/balance.js';
import { THREATS } from '../data/threats.js';

export function createTapes() {
  const s = { reels: [], selected: 0, rec: null, playing: 0, nextId: 1 };
  const capacity = (x) => TAPES.slots + (x.hasMod('spareReel') ? 1 : 0);

  function finish(x) {
    const r = s.rec;
    s.rec = null;
    const onStation = r.onStation / r.t >= TAPES.onStationShare;
    const kind = r.heardThreat ? 'lure' : (onStation && r.stage <= 2 ? 'clean' : 'dirty');
    const tape = { id: s.nextId++, kind, cooldown: 0, hour: x.hour };
    s.reels.push(tape);
    s.selected = s.reels.length - 1;
    x.tape('recorded', tape);
  }

  return {
    s,
    capacity,
    record(x) {
      if (s.rec) return;
      if (s.reels.length >= capacity(x)) return x.tape('full');
      if (x.power <= 0) return;
      s.rec = { t: 0, onStation: 0, heardThreat: false, stage: x.stage };
      x.tape('recording');
    },
    select(slot) { if (slot >= 0 && slot < s.reels.length) s.selected = slot; },

    play(x) {
      const tape = s.reels[s.selected];
      if (!tape || s.rec || s.playing > 0) return x.tape('refused', tape);
      if (tape.kind === 'lure' && (tape.cooldown > 0 || x.power <= 0)) return x.tape('refused', tape);
      s.playing = 3;
      if (tape.kind === 'clean') {
        x.restore(FIDELITY.splice);
      } else if (tape.kind === 'lure') {
        tape.cooldown = TAPES.lureCooldown;
        x.spend(POWER.lure);
        let hit = null;
        if (x.aimedAt(THREATS.crawler.bearing) && x.pushBack('crawler')) hit = 'crawler';
        else if (x.aimedAt(THREATS.visitor.bearing) && x.pushBack('visitor')) hit = 'visitor';
        x.tape('lure', tape, hit);
      } else {
        x.addNoise(NOISE.dirtyPlay);
      }
      x.tape('played', tape);
      if (tape.kind !== 'lure') {
        s.reels.splice(s.selected, 1);
        s.selected = Math.max(0, Math.min(s.selected, s.reels.length - 1));
      }
    },

    update(dt, x) {
      if (s.playing > 0) s.playing -= dt;
      for (const r of s.reels) if (r.cooldown > 0) r.cooldown -= dt;
      const r = s.rec;
      if (!r) return;
      if (x.power <= 0) { s.rec = null; return x.tape('aborted'); }
      r.t += dt;
      x.spend(POWER.record * dt);
      if (x.onTrueStation()) r.onStation += dt;
      if (x.threatAudible()) r.heardThreat = true;
      if (r.t >= TAPES.seconds) finish(x);
    },
  };
}
