import test from 'node:test';
import assert from 'node:assert/strict';
import { decideBar, applyAnomaly, emptyLoopState } from '../src/audio/music/looper.js';
import { nodeValues, dbToGain } from '../src/audio/music/degrader.js';
import { SCORE, BARS, BAR_SECONDS, BEATS } from '../src/audio/music/proceduralWaltz.js';
import { STAGES, stageParams, mixParams } from '../src/data/stages.js';
import { THREATS } from '../src/data/threats.js';
import { createRng } from '../src/core/rng.js';

const track = { bars: BARS, barSeconds: BAR_SECONDS, beats: BEATS };
function stream(seed, stage, n = 400) {
  const rng = createRng(seed), st = emptyLoopState();
  return Array.from({ length: n }, () => decideBar(rng, STAGES[stage - 1], st, track));
}
const count = (list, kind) => list.filter((d) => d.kind === kind).length;

test('every bar of the waltz holds three beats', () => {
  assert.equal(SCORE.length, 16);
  for (const [, ...notes] of SCORE) assert.equal(notes.reduce((a, [, b]) => a + b, 0), BEATS);
});

test('looper decisions are deterministic per seed', () => {
  assert.deepEqual(stream('a', 4), stream('a', 4));
  assert.notDeepEqual(stream('a', 4), stream('b', 4));
});

test('stage I plays straight through; later stages loop, then shatter', () => {
  const one = stream('s', 1);
  assert.equal(count(one, 'next'), one.length);
  assert.deepEqual(one.slice(0, 18).map((d) => d.bar), [...Array(16).keys(), 0, 1]);
  assert.ok(count(stream('s', 2), 'repeat') > 20);
  assert.ok(count(stream('s', 3), 'repeat') > count(stream('s', 2), 'repeat'));
  assert.equal(count(stream('s', 3), 'fragment'), 0);
  assert.ok(count(stream('s', 6), 'fragment') > count(stream('s', 4), 'fragment'));
});

test('segments stay inside their slot and the buffer', () => {
  for (const stage of [1, 2, 3, 4, 5, 6]) {
    for (const d of stream('seg', stage)) {
      for (const s of d.segments) {
        assert.ok(s.at >= 0 && s.at + s.dur <= BAR_SECONDS + 1e-6);
        assert.ok(s.offset >= 0 && s.offset < BARS * BAR_SECONDS + 1e-6);
      }
    }
  }
});

test('each anomaly changes the copy in its own way', () => {
  const d = stream('n', 1, 4)[3];
  const base = JSON.stringify(applyAnomaly(null, d, 1, track));
  const shapes = THREATS.mimic.anomalies.map((a) => JSON.stringify(applyAnomaly(a, d, 1, track)));
  for (const s of shapes) assert.notEqual(s, base);
  assert.equal(new Set(shapes).size, shapes.length);
  assert.ok(applyAnomaly('tempoUp', d, 1, track).slot < BAR_SECONDS);
  assert.equal(applyAnomaly('tempoUp', d, 1, track).rate, 1, 'tempo changes without pitch');
  assert.ok(applyAnomaly('pitchUp', d, 1, track, 1.5).rate > applyAnomaly('pitchUp', d, 1, track).rate);
  assert.equal(applyAnomaly('reverseBar', d, 2, track).reversed, false);
  const cut = applyAnomaly('dropBeat3', d, 1, track).segments.at(-1);
  assert.ok(cut.at + cut.dur <= (BAR_SECONDS * 2) / 3 + 1e-6);
});

test('node values follow the stage table', () => {
  const one = nodeValues(STAGES[0]), six = nodeValues(STAGES[5]);
  assert.equal(one.lp, 11000);
  assert.equal(six.lp, 1200);
  assert.ok(one.drone === 0 && one.noise < 0.002 && one.grainGain === 0);
  assert.ok(six.grainGain > 0 && six.melody < dbToGain(-20) * 1.5);
  assert.ok(nodeValues(STAGES[4]).freeze > 0 && nodeValues(STAGES[4]).freeze < 1);
});

test('parameter interpolation is monotonic between stages', () => {
  let last = Infinity;
  for (let f = 100; f >= 85; f -= 1) {
    const lp = stageParams(1, f).lp;
    assert.ok(lp <= last);
    last = lp;
  }
  const half = mixParams(STAGES[0], STAGES[1], 0.5);
  assert.ok(half.crackle > 2 && half.crackle < 4);
});
