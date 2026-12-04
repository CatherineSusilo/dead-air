import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createState, songStage, addWear, addAgitation, checkVan, resolveEnding, nearMisses,
  WEAR, snapshot, restore,
} from '../src/game/state.js';

const at = (h, m = 0) => ((h + 24 - 20) % 24) * 60 + m; // minutes since 8 PM
const mk = (patch) => Object.assign(createState(), patch);

const duet = (patch = {}) => mk({
  answers: 6, aids: true, bin: 'tohim', checklist: 'honest', roundDone: true,
  wear: 30, finale: 'piano', clock: at(2, 55), ...patch,
});

test('song stays clean at wear 0-16 and ends as a drone', () => {
  assert.equal(songStage(0), 1);
  assert.equal(songStage(16), 1);
  assert.equal(songStage(17), 2);
  assert.equal(songStage(50), 4);
  assert.equal(songStage(84), 6);
  assert.equal(songStage(100), 6);
});

test('wear is permanent and capped, agitation recovers and is clamped', () => {
  const s = createState();
  addWear(s, 30); addWear(s, -20);
  assert.equal(s.wear, 30);
  addWear(s, 500);
  assert.equal(s.wear, 100);
  addAgitation(s, -500);
  assert.equal(s.agitation, 0);
  addAgitation(s, 500);
  assert.equal(s.agitation, 100);
});

test('van: asked to come, or high agitation after 1 AM, or round skipped at 2 AM', () => {
  assert.equal(checkVan(mk({ calledVan: true })), true);
  assert.equal(checkVan(mk({ agitation: 95, clock: at(0, 30) })), false);
  assert.equal(checkVan(mk({ agitation: 90, clock: at(1, 0) })), true);
  assert.equal(checkVan(mk({ agitation: 80, clock: at(1, 59), roundDone: false })), false);
  assert.equal(checkVan(mk({ agitation: 75, clock: at(2, 0), roundDone: false })), true);
  assert.equal(checkVan(mk({ agitation: 75, clock: at(2, 0), roundDone: true })), false);
});

test('duet needs every gate', () => {
  assert.equal(resolveEnding(duet()), 'duet');
  for (const patch of [
    { answers: 5 }, { aids: false }, { bin: 'alone' }, { checklist: 'flatter' },
    { roundDone: false }, { wear: 50 }, { recAfterReframe: true }, { finale: 'dawn' },
  ]) assert.notEqual(resolveEnding(duet(patch)), 'duet', JSON.stringify(patch));
});

test('van outranks duet', () => {
  assert.equal(resolveEnding(duet({ vanTriggered: true })), 'van');
});

test('battery: aids, four answers, REC during the last phrase', () => {
  assert.equal(resolveEnding(mk({ aids: true, answers: 4, finale: 'recLast', recAfterReframe: true })), 'battery');
  assert.equal(resolveEnding(mk({ aids: false, answers: 6, finale: 'recLast' })), 'nothing');
  assert.equal(resolveEnding(mk({ aids: true, answers: 3, finale: 'recLast' })), 'nothing');
});

test('wrong name: three answers, her greeting or the bin tape, and answering to Ruth', () => {
  const base = { answers: 3, answeredRuth: true, finale: 'door' };
  assert.equal(resolveEnding(mk({ ...base, mumPlayed: true })), 'wrong');
  assert.equal(resolveEnding(mk({ ...base, bin: 'tohim' })), 'wrong');
  assert.equal(resolveEnding(mk(base)), 'nothing');
  assert.equal(resolveEnding(mk({ ...base, mumPlayed: true, answers: 2 })), 'nothing');
  assert.equal(resolveEnding(mk({ ...base, mumPlayed: true, answeredRuth: false })), 'nothing');
});

test('edit: armed, seam 100, wear 40-69, two messages erased', () => {
  const base = { rec: true, splice: 100, wear: 55, erased: ['mum', 'his'], finale: 'splice' };
  assert.equal(resolveEnding(mk(base)), 'edit');
  assert.equal(resolveEnding(mk({ ...base, wear: 39 })), 'nothing');
  assert.equal(resolveEnding(mk({ ...base, wear: 70 })), 'nothing');
  assert.equal(resolveEnding(mk({ ...base, erased: ['mum'] })), 'nothing');
});

test('archive: armed to the end, wear 70+, answers 0-2, no seamless splice', () => {
  const base = { rec: true, wear: 72, answers: 0, finale: 'tape' };
  assert.equal(resolveEnding(mk(base)), 'archive');
  assert.equal(resolveEnding(mk({ ...base, wear: 69 })), 'nothing');
  assert.equal(resolveEnding(mk({ ...base, answers: 3 })), 'nothing');
  assert.equal(resolveEnding(mk({ ...base, rec: false })), 'nothing');
});

test('near misses name the missing piece', () => {
  assert.deepEqual(nearMisses(duet()), []);
  assert.deepEqual(nearMisses(duet({ aids: false })), ['aids']);
  assert.deepEqual(nearMisses(duet({ answers: 5, bin: 'alone' })), ['answers', 'bin']);
});

test('checkpoint round-trips', () => {
  const s = duet({ erased: ['his'], shelf: ['mug'] });
  const r = restore(snapshot(s));
  assert.deepEqual(r, s);
  r.erased.push('mum');
  assert.deepEqual(s.erased, ['his']);
  assert.equal(restore('not json'), null);
});

test('a careful run can reach edit, archive and duet wear windows', () => {
  const base = WEAR.needle + WEAR.record + WEAR.firstPlay * 3;
  assert.ok(base <= 20, `careful baseline ${base}`);
  const atBench = base + WEAR.armDeck + WEAR.fragment * 2;
  assert.ok(atBench >= 40 && atBench <= 69, `bench wear ${atBench}`);
  assert.ok(base < 50);
});
