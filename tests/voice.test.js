import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, applySort } from '../src/core/list.js';
import { voiceParams } from '../src/audio/voiceParams.js';
import { byId } from '../src/levels/index.js';

const st = (id) => createState(byId[id].lines);

test('T1 voices: sunk wardrobe is under paper, calendar is wrong', () => {
  const s = applySort(st('f1'), 'sink', 'WARDROBE').state;
  assert.equal(voiceParams(s, 'SHOEBOX').gainDb, 0);
  assert.deepEqual(['WARDROBE', 'COAT', 'RUG'].map((id) => voiceParams(s, id).cutoff), [900, 780, 660]);
  assert.equal(voiceParams(s, 'WARDROBE').gainDb, -10);
  assert.equal(voiceParams(s, 'WARDROBE').reverb, 0);
  const c = voiceParams(s, 'CALENDAR');
  assert.ok(c.wrong && c.semitones === -4 && c.wobbleHz === 0.4);
  assert.equal(voiceParams(s, 'IT'), null);
});

test('T3 voices: rescued stairs are clear with a late wrong copy', () => {
  let s = applySort(st('f4'), 'sink', 'BASKET').state;
  s = applySort(s, 'raise', 'STAIRS').state;
  const p = voiceParams(s, 'STAIRS');
  assert.equal(p.cutoff, 20000);
  assert.equal(p.ghostMs, 180);
  assert.ok(voiceParams(s, 'BASKET').wrong); // IT passed the basket on its way back
});

test('T9 voices: lamp real, party wall wrong', () => {
  const s = applySort(st('f3'), 'raise', 'LIGHT').state;
  assert.equal(voiceParams(s, 'LIGHT').wrong, false);
  assert.ok(voiceParams(s, 'PARTYWALL').wrong);
  assert.equal(voiceParams(s, 'ARMCHAIR').cutoff, 900);
});

test('cutoff floors at 300 Hz', () => {
  const lines = ['YOU', ...'abcdefgh'.split(''), 'IT'];
  assert.equal(voiceParams(createState(lines), 'h').cutoff, 300);
});
