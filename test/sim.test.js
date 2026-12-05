import test from 'node:test';
import assert from 'node:assert/strict';
import { createNight } from '../src/sim/night.js';
import { createBot, playNight } from '../src/sim/bots.js';
import { CMD } from '../src/sim/inputs.js';
import { EV } from '../src/core/bus.js';
import { fidelityStage, hourStage, stageParams, STAGES } from '../src/data/stages.js';
import { POWER, NOISE, FIDELITY, DIRECTOR, MIN_TELEGRAPH } from '../src/data/balance.js';
import { THREATS } from '../src/data/threats.js';
import { scoreRun, rankFor, emptyTally } from '../src/sim/scoring.js';

const DT = 1 / 60;
const only = (ids, level = 20, extra = {}) => ({
  ai: Object.fromEntries(Object.keys(THREATS).map((k) => [k, ids.includes(k) ? level : 0])),
  duels: false, hourSeconds: 3600, ...extra,
});
function night(ids = [], extra = {}, opts = {}) {
  const n = createNight({ seed: 't', mode: 'custom', custom: only(ids, 20, extra), ...opts });
  for (const k of Object.keys(n.director.s.holds)) n.director.s.holds[k] = 0;
  return n;
}
// step until pred(event) or timeout; returns the event and everything seen
function until(n, pred, seconds = 200, each = () => {}) {
  const log = [];
  for (let i = 0; i < seconds / DT; i++) {
    each(n);
    n.step(DT);
    for (const e of n.drain()) { log.push(e); if (pred(e, n)) return { e, log }; }
    if (n.s.phase === 'dead') break;
  }
  return { e: null, log };
}
const run = (n, seconds, each) => until(n, () => false, seconds, each).log;
const isCue = (id) => (e) => e.type === EV.CUE && e.id === id;

test('stage is the worse of the hour and the record', () => {
  assert.deepEqual([100, 85, 84, 70, 55, 40, 20, 19, 0.1].map(fidelityStage), [1, 1, 2, 2, 3, 4, 5, 6, 6]);
  assert.deepEqual([0, 1, 5, 9].map(hourStage), [1, 2, 6, 6]);
  const n = night();
  assert.equal(n.s.stage, 1);
  n.debug.setFidelity(50); n.step(DT);
  assert.equal(n.s.stage, 4);
});

test('stage parameters slide continuously toward the next stage', () => {
  assert.equal(stageParams(1, 100).lp, STAGES[0].lp);
  assert.ok(Math.abs(stageParams(1, 85).lp - STAGES[1].lp) < 1);
  const mid = stageParams(1, 92.5);
  assert.ok(mid.lp < STAGES[0].lp && mid.lp > STAGES[1].lp);
  assert.equal(stageParams(4, 100).lp, STAGES[3].lp, 'an hour-driven stage is not nudged');
  assert.equal(stageParams(6, 1).grain, 1);
});

test('power, noise and fidelity drain at their listed rates', () => {
  const n = night();
  run(n, 60);
  assert.ok(Math.abs(n.s.power - (100 - POWER.idle * 60)) < 0.05);
  assert.ok(Math.abs(n.s.fidelity - (100 - FIDELITY.passivePerMin)) < 0.05);
  const before = n.s.power;
  n.hold({ bolt: true });
  run(n, 10);
  assert.ok(Math.abs(before - n.s.power - (POWER.idle + POWER.bolt) * 10) < 0.05);
  n.hold({ bolt: false });
  run(n, 5);
  assert.equal(n.s.noise, 0);
  n.input({ type: CMD.KNOCK });
  n.step(DT);
  assert.ok(Math.abs(n.s.noise - (NOISE.knock - NOISE.decay * DT)) < 0.01);
});

test('crawler: a burst aimed at the vent sends it back', () => {
  const n = night(['crawler']);
  const { e } = until(n, (x) => x.type === EV.TELEGRAPH && x.threat === 'crawler');
  assert.ok(e && e.lead >= MIN_TELEGRAPH);
  n.input({ type: CMD.SET_AIM, azimuth: THREATS.crawler.bearing });
  n.hold({ feedback: true });
  const out = until(n, (x) => x.type === EV.REPEL, 3);
  assert.equal(out.e?.threat, 'crawler');
  assert.equal(n.threats.crawler.s.pos, 0);
  assert.equal(n.s.fidelity > 99, true);
});

test('crawler: unanswered, it costs 15 fidelity and mutes the left side', () => {
  const n = night(['crawler']);
  n.hold({ feedback: true }); // aimed at the door, not the vent
  const { e } = until(n, (x) => x.type === EV.DAMAGE);
  assert.equal(e.cause, 'crawler');
  assert.equal(e.amount, 15);
  assert.ok(e.time - e.telegraphAt >= MIN_TELEGRAPH - 1e-6);
  assert.ok(n.threats.crawler.s.mute > 19);
});

test('knocker: the right count repels, the wrong count damages', () => {
  for (const [offset, expected] of [[0, EV.REPEL], [1, EV.DAMAGE]]) {
    const n = night(['knocker']);
    const { e: k } = until(n, isCue('knock'));
    run(n, 1.5);
    for (let i = 0; i < k.count + offset; i++) { n.input({ type: CMD.KNOCK }); run(n, 0.2); }
    const { e } = until(n, (x) => x.type === EV.REPEL || x.type === EV.DAMAGE, 10);
    assert.equal(e.type, expected);
  }
});

test('knocker: answering a false knock costs; silence is correct', () => {
  for (const answer of [true, false]) {
    let found = false;
    for (let seed = 0; seed < 40 && !found; seed++) {
      const n = createNight({ seed: `f${seed}`, mode: 'custom', custom: only(['knocker']), startStage: 5 });
      n.director.s.holds.knocker = 0;
      const { e: k } = until(n, isCue('knock'), 30);
      if (!k?.fake) continue;
      found = true;
      if (answer) { run(n, 1); n.input({ type: CMD.KNOCK }); }
      const { e } = until(n, (x) => x.type === EV.REPEL || x.type === EV.DAMAGE, 12);
      assert.equal(e.type, answer ? EV.DAMAGE : EV.REPEL);
    }
    assert.ok(found, 'a fake knock turns up at stage V');
  }
});

test('visitor: bolted it leaves, unbolted it comes in', () => {
  const a = night(['visitor']);
  until(a, (x) => x.type === EV.TELEGRAPH && x.kind === 'handle');
  a.hold({ bolt: true });
  const left = until(a, (x) => x.type === EV.REPEL, 30);
  assert.equal(left.e?.threat, 'visitor');
  assert.equal(a.s.phase, 'shift');

  const b = night(['visitor']);
  const { e } = until(b, (x) => x.type === EV.DEATH);
  assert.equal(e.cause, 'visitor');
  assert.ok(e.t - e.telegraphAt >= MIN_TELEGRAPH - 1e-6);
});

test('visitor: letting go early brings a second warning before the door opens', () => {
  const n = night(['visitor']);
  until(n, (x) => x.type === EV.TELEGRAPH && x.kind === 'handle');
  n.hold({ bolt: true });
  until(n, isCue('handleHeld'), 5);
  n.hold({ bolt: false });
  const { e } = until(n, (x) => x.type === EV.TELEGRAPH || x.type === EV.DEATH, 20);
  assert.equal(e.type, EV.TELEGRAPH);
});

test('mimic: lock the true carrier to score; dwell on the copy and it costs', () => {
  const a = night(['mimic']);
  until(a, isCue('mimicSpawn'));
  a.input({ type: CMD.SET_FREQ, freq: a.trueFreq() });
  a.input({ type: CMD.LOCK });
  until(a, isCue('mimicLocked'), 1);
  assert.equal(a.s.tally.mimicLocks, 1);
  assert.ok(a.threats.mimic.s.retreat > 29);

  const b = night(['mimic']);
  until(b, isCue('mimicSpawn'));
  b.input({ type: CMD.SET_FREQ, freq: b.mimicFreq() });
  const { e } = until(b, (x) => x.type === EV.DAMAGE, 6);
  assert.equal(e.cause, 'mimic');
  assert.ok(e.time - e.telegraphAt >= 4);
  assert.equal(b.s.mimicBoost, 2);
});

function breathing(extra = {}) {
  for (let seed = 0; seed < 30; seed++) {
    const n = createNight({ seed: `b${seed}`, mode: 'custom', custom: only(['breather']), ...extra });
    n.director.s.holds.breather = 0;
    return n;
  }
}

test('breather: stillness with H survives, any action or no H dies', () => {
  const still = breathing();
  until(still, (x) => x.type === EV.TELEGRAPH && x.threat === 'breather');
  still.hold({ breath: true });
  assert.equal(until(still, (x) => x.type === EV.REPEL || x.type === EV.DEATH, 15).e.type, EV.REPEL);

  const knock = breathing();
  until(knock, (x) => x.type === EV.TELEGRAPH && x.threat === 'breather');
  knock.hold({ breath: true });
  until(knock, isCue('hold'), 4);
  knock.input({ type: CMD.KNOCK });
  assert.equal(until(knock, (x) => x.type === EV.DEATH, 1).e?.cause, 'breather');

  const careless = breathing();
  const { e } = until(careless, (x) => x.type === EV.DEATH, 40);
  assert.equal(e.cause, 'breather');
  assert.ok(e.t - e.telegraphAt >= MIN_TELEGRAPH);

  const mic = breathing();
  mic.s.mic.enabled = true;
  assert.equal(until(mic, (x) => x.type === EV.REPEL || x.type === EV.DEATH, 40).e.type, EV.REPEL);
});

test('power out: bolt dies, the visitor walks in later', () => {
  const n = night();
  n.s.power = 0.001;
  const { e } = until(n, (x) => x.type === EV.POWER_OUT, 2);
  assert.ok(e.entersIn >= 10 && e.entersIn <= 25);
  n.hold({ bolt: true });
  const d = until(n, (x) => x.type === EV.DEATH, 30).e;
  assert.equal(d.cause, 'powerout');
  assert.equal(n.s.bolted, false);
});

test('spare fuse restores power once', () => {
  const n = night();
  n.s.mods.add('spareFuse');
  n.s.power = 0.001;
  run(n, 1);
  assert.ok(n.s.power > 14);
  assert.equal(n.s.powerOut, null);
});

test('tapes: a clean reel recorded early restores fidelity once', () => {
  const n = night();
  n.input({ type: CMD.RECORD });
  run(n, 8.2);
  assert.equal(n.tapes.s.reels[0].kind, 'clean');
  n.debug.setFidelity(60);
  n.input({ type: CMD.PLAY });
  n.step(DT);
  assert.ok(Math.abs(n.s.fidelity - 66) < 0.05);
  assert.equal(n.tapes.s.reels.length, 0);
});

test('tapes: a lure played at the vent pushes the crawler back', () => {
  const n = night(['crawler'], {}, {});
  until(n, (x) => x.type === EV.CUE && x.id === 'crawl');
  n.input({ type: CMD.RECORD });
  run(n, 8.2);
  assert.equal(n.tapes.s.reels[0].kind, 'lure');
  const pos = n.threats.crawler.s.pos;
  n.input({ type: CMD.SET_AIM, azimuth: THREATS.crawler.bearing });
  n.input({ type: CMD.PLAY });
  n.step(DT);
  assert.equal(n.threats.crawler.s.pos, pos - 1);
});

test('same seed and same inputs replay the same night', () => {
  const go = () => {
    const n = createNight({ seed: 'replay', mode: 'short' });
    const bot = createBot('competent', 'replay');
    const log = [];
    while (!['dead', 'won'].includes(n.s.phase) && n.s.t < 900) {
      bot.act(n); n.step(DT);
      for (const e of n.drain()) log.push(`${e.type}:${e.t.toFixed(2)}:${e.id || e.threat || e.kind || ''}`);
    }
    return log;
  };
  const a = go();
  assert.ok(a.length > 20);
  assert.deepEqual(a, go());
});

test('fairness holds across 200 seeded nights', () => {
  for (let i = 0; i < 200; i++) {
    const n = createNight({ seed: `fair-${i}`, mode: 'short', difficulty: i % 4 === 0 ? 'hard' : 'normal' });
    const bot = createBot(['oracle', 'competent', 'novice'][i % 3], `fair-${i}`);
    const lethal = [];
    let phase = '', held = false;
    while (!['dead', 'won'].includes(n.s.phase) && n.s.t < 900) {
      bot.act(n);
      n.step(DT);
      const v = n.threats.visitor.s, h = n.threats.breather.holding();
      if (v.phase === 'rattle' && phase !== 'rattle') lethal.push(n.s.t + v.timer);
      if (h && !held) lethal.push(n.s.t);
      phase = v.phase; held = h;
      assert.ok(n.finals() <= DIRECTOR.maxFinal, `seed ${i}: ${n.finals()} threats at the last step`);
      for (const e of n.drain()) {
        if (e.type === EV.DAMAGE) assert.ok(e.time - e.telegraphAt >= MIN_TELEGRAPH - 0.05, `seed ${i}: ${e.cause} damage without warning`);
        if (e.type === EV.DEATH) assert.ok(e.at - e.telegraphAt >= MIN_TELEGRAPH - 0.05, `seed ${i}: ${e.cause} death without warning`);
      }
    }
    lethal.sort((a, b) => a - b);
    for (let k = 1; k < lethal.length; k++) {
      assert.ok(lethal[k] - lethal[k - 1] >= DIRECTOR.lethalGap - 0.05, `seed ${i}: lethal windows ${(lethal[k] - lethal[k - 1]).toFixed(2)}s apart`);
    }
  }
});

test('a perfect bot can reach 6 AM and a duel changes the night', () => {
  const n = playNight(createNight({ seed: 'win', mode: 'short' }), createBot('oracle', 'win'));
  assert.equal(n.s.phase, 'won');
  assert.equal(n.s.tally.hours, 6);
  assert.equal(n.s.tally.duelsPlayed, 2);
});

test('endless goes past 6 AM', () => {
  const n = createNight({ seed: 'e', mode: 'endless' });
  n.debug.win();
  n.step(DT);
  assert.equal(n.s.hour, 6);
  assert.notEqual(n.s.phase, 'won');
});

test('score and rank', () => {
  const t = { ...emptyTally(), hours: 6, duelsWon: 2, repels: 20, mimicLocks: 3, cleanHours: 2, perfectKnocks: 4 };
  assert.equal(scoreRun(t, 50), 6000 + 1000 + 3000 + 2000 + 200 + 450 + 600);
  assert.deepEqual([16500, 14000, 11000, 8000, 4000, 100].map((v) => rankFor(v, 'short')), ['S', 'A', 'B', 'C', 'D', 'F']);
  assert.deepEqual([21000, 18000, 14000, 10000, 5000, 100].map((v) => rankFor(v, 'full')), ['S', 'A', 'B', 'C', 'D', 'F']);
});
