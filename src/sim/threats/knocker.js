// PIPES. It knocks a count; knock the same count back. Late in the night some
// knocks are the false station, and the right answer is silence.
import { THREATS } from '../../data/threats.js';
import { DIRECTOR } from '../../data/balance.js';

const C = THREATS.knocker;

export function createKnocker(rng) {
  const s = { event: null, t: 0, leaks: [] };

  function begin(x) {
    const n = rng.int(...C.knocks);
    const fake = x.stage >= C.fakeStage && rng.chance(C.fakeChance);
    const beats = [0];
    for (let i = 1; i < n; i++) beats.push(beats[i - 1] + rng.pick(C.rhythm));
    const pattern = beats[n - 1] + 0.2;
    const window = x.lead(x.stage >= C.lateStage ? C.lateWindow : C.window);
    s.event = { n, fake, beats, pattern, window, t: 0, answers: 0, firstAt: null, lastAt: 0, since: x.now };
    x.cue('knock', { count: n, beats, fake });
    x.telegraph('knocker', 'knock', pattern + window, { fake });
  }

  function resolve(x) {
    const e = s.event;
    s.event = null;
    s.t = 0;
    const correct = e.fake ? e.answers === 0 : e.answers === e.n;
    if (correct) {
      x.repel('knocker');
      if (!e.fake && e.firstAt <= e.pattern + e.window / 2) x.perfectKnock();
      x.cue('knockQuiet');
      return;
    }
    s.leaks.push(C.leakSeconds);
    x.damage(C.damage, 'knocker', e.since);
    x.cue('knockFail', { fake: e.fake, answers: e.answers, count: e.n });
  }

  return {
    id: 'knocker', s,
    atFinal: () => !!s.event,
    audible: () => !!s.event,
    leaks: () => s.leaks.length,
    thaw() {
      const e = s.event;
      if (e) e.t = Math.min(e.t, e.pattern + e.window - DIRECTOR.thaw);
    },

    update(dt, x) {
      s.leaks = s.leaks.map((v) => v - dt).filter((v) => v > 0);
      const e = s.event;
      if (e) {
        e.t += dt;
        const settled = e.answers > 0 && e.t - e.lastAt >= C.settle && (e.fake || e.answers >= e.n);
        if (e.t >= e.pattern + e.window || (settled && x.now - e.since >= 2.5)) resolve(x);
        return;
      }
      s.t += dt;
      if (s.t < C.interval) return;
      s.t -= C.interval;
      const roll = rng.d20() <= x.level('knocker');
      if (roll && x.movesAllowed('knocker') && x.canFinal()) begin(x);
    },

    knock() {
      const e = s.event;
      if (!e) return;
      e.answers++;
      if (e.firstAt === null) e.firstAt = e.t;
      e.lastAt = e.t;
    },
  };
}
