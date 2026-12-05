import test from 'node:test';
import assert from 'node:assert/strict';
import { createDuel } from '../src/sim/duel/duel.js';
import { decide } from '../src/sim/duel/callerAI.js';
import { createRng } from '../src/core/rng.js';

function ready(seed = 'd', opts = {}) {
  const events = [];
  const d = createDuel(createRng(seed), { emit: (e) => events.push(e), ...opts });
  d.update(10);
  return { d, events };
}
const rig = (d, faces) => {
  d.s.deck = faces.map((live) => ({ live, flipped: false, knownBy: { player: false, caller: false } }));
};

test('every load has at least one LIVE and one BLANK', () => {
  for (let i = 0; i < 300; i++) {
    const { d } = ready(`l${i}`);
    const live = d.s.deck.filter((t) => t.live).length;
    assert.ok(d.s.deck.length >= 2 && d.s.deck.length <= 8);
    assert.ok(live >= 1 && live < d.s.deck.length);
    assert.equal(d.s.items.player.length, 2);
  }
});

test('a BLANK on MONITOR keeps your turn; on TRANSMIT it passes', () => {
  const a = ready().d;
  rig(a, [false, true, false]);
  a.monitor();
  a.update(5);
  assert.equal(a.s.turn, 'player');
  const b = ready().d;
  rig(b, [false, true, false]);
  b.transmit();
  assert.equal(b.s.turn, 'caller');
});

test('a LIVE costs the target a pip, two with Half-Speed', () => {
  const { d } = ready();
  rig(d, [true, false, true]);
  d.s.items.player = ['half'];
  assert.ok(d.useItem('player', 0));
  d.transmit();
  assert.equal(d.s.pips.caller, d.s.max.caller - 2);
});

test('items do what they say', () => {
  const { d, events } = ready();
  rig(d, [true, false, false, true]);
  d.s.items.player = ['splice', 'polarity', 'callin', 'eraser'];
  d.s.items.caller = ['cell', 'gaffer'];
  d.useItem('player', 0);
  assert.equal(d.view('player').known, true);
  assert.equal(d.view('caller').known, null);
  d.useItem('player', 0);
  assert.equal(d.view('player').known, false);
  d.useItem('player', 0);
  assert.ok(events.some((e) => e.kind === 'callIn' && e.position > 1));
  d.useItem('player', 0);
  assert.equal(d.s.deck.length, 3);
});

test('Gaffer Tape makes the other side lose a turn', () => {
  const { d } = ready();
  rig(d, [false, false, true]);
  d.s.items.player = ['gaffer'];
  d.useItem('player', 0);
  d.transmit();
  assert.equal(d.s.turn, 'player');
});

test('Fresh Cell cannot exceed the maximum and is not wasted', () => {
  const { d } = ready();
  d.s.items.player = ['cell'];
  assert.equal(d.useItem('player', 0), false);
  assert.deepEqual(d.s.items.player, ['cell']);
  d.s.pips.player = 1;
  assert.ok(d.useItem('player', 0));
  assert.equal(d.s.pips.player, 2);
});

test('Tuning Fork steals an item and uses it at once', () => {
  const { d } = ready();
  d.s.items.player = ['fork'];
  d.s.items.caller = ['splice'];
  assert.ok(d.useItem('player', 0, 0));
  assert.deepEqual(d.s.items, { player: [], caller: [] });
  assert.equal(d.view('player').known, d.s.deck[0].live);
});

test('the Caller decides from public odds, never from the tape itself', () => {
  for (let i = 0; i < 100; i++) {
    const { d } = ready(`c${i}`);
    const live = d.s.loaded.live, total = d.s.loaded.total;
    const v = d.view('caller');
    assert.equal(v.known, null);
    assert.ok(Math.abs(v.p - live / total) < 1e-9);
    // the same public view gives the same decision whatever the tape really is
    const a = decide(v, createRng('z'));
    d.s.deck[0].live = !d.s.deck[0].live;
    const w = { ...d.view('caller'), p: v.p };
    assert.deepEqual(decide(w, createRng('z')), a);
  }
});

test('the Caller shoots when it knows a tape is LIVE, and flips a known BLANK', () => {
  const base = { p: 0.5, items: [], opponentItems: [], pips: 3, maxPips: 3, opponentSkipping: false, half: false, unheardAhead: 2, bluff: 1 };
  const r = createRng('k');
  assert.equal(decide({ ...base, known: true }, r).type, 'transmit');
  assert.equal(decide({ ...base, known: false }, r).type, 'monitor');
  assert.deepEqual(decide({ ...base, known: false, items: ['polarity'] }, r), { type: 'item', slot: 0, target: undefined });
});

test('every duel ends with a winner', () => {
  for (let i = 0; i < 300; i++) {
    const { d } = ready(`e${i}`, { index: (i % 2) + 1 });
    for (let k = 0; k < 3000 && d.s.phase !== 'over'; k++) {
      if (d.s.phase === 'turn' && d.s.turn === 'player') (i % 3 ? d.transmit() : d.monitor());
      d.update(0.5);
    }
    assert.ok(['player', 'caller'].includes(d.s.winner));
    assert.equal(d.s.max.player, i % 2 ? 4 : 3);
  }
});
