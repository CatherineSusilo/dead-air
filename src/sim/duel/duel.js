// "Last Request": cassette roulette with the Caller. Pure and dt-driven.
import { DUEL, ITEM_IDS } from '../../data/items.js';
import { decide } from './callerAI.js';

const other = (side) => (side === 'player' ? 'caller' : 'player');
const SETTLE = 1.1; // seconds after a shot before anyone may act

export function createDuel(rng, { index = 1, bluff = 0.15, emit = () => {} } = {}) {
  const cfg = DUEL.duels[Math.min(2, index)];
  const s = {
    index, rounds: cfg.rounds, round: 0,
    pips: { player: cfg.nerve, caller: cfg.composure },
    max: { player: cfg.nerve, caller: cfg.composure },
    deck: [], loaded: { live: 0, total: 0 }, spent: { live: 0, blank: 0 },
    items: { player: [], caller: [] },
    skip: { player: false, caller: false },
    half: false, turn: 'player', phase: 'reveal', timer: 0, winner: null,
  };

  function load() {
    s.round++;
    const total = rng.int(...DUEL.load);
    const live = rng.int(1, total - 1);
    const faces = Array.from({ length: total }, (_, i) => i < live);
    s.deck = rng.shuffle(faces).map((l) => ({ live: l, flipped: false, knownBy: { player: false, caller: false } }));
    s.loaded = { live, total };
    s.spent = { live: 0, blank: 0 };
    const deal = s.round === 1 ? DUEL.dealFirst : DUEL.dealLater;
    for (const side of ['player', 'caller']) {
      for (let i = 0; i < deal && s.items[side].length < DUEL.maxItems; i++) s.items[side].push(rng.pick(ITEM_IDS));
    }
    s.half = false;
    s.skip = { player: false, caller: false };
    // in the second duel the Caller opens every even load
    s.turn = s.index > 1 && s.round % 2 === 0 ? 'caller' : 'player';
    s.phase = 'reveal';
    s.timer = DUEL.revealSeconds;
    emit({ kind: 'load', round: s.round, live, total });
  }

  function finish(winner) {
    s.winner = winner;
    s.phase = 'over';
    emit({ kind: 'over', winner });
  }

  function nextRound() {
    const { player, caller } = s.pips;
    if (s.round >= s.rounds && player !== caller) return finish(player > caller ? 'player' : 'caller');
    load(); // more loads; past the last round this is sudden death
  }

  function pass() {
    const next = other(s.turn);
    if (s.skip[next]) { s.skip[next] = false; emit({ kind: 'skipped', side: next }); return; }
    s.turn = next;
  }

  function settle() {
    s.phase = 'settle';
    s.timer = SETTLE;
  }

  function discard() {
    const tape = s.deck.shift();
    s.spent[tape.live ? 'live' : 'blank']++;
    return tape;
  }

  function fire(side, target) {
    const tape = discard();
    let dmg = 0;
    if (tape.live) {
      dmg = s.half ? 2 : 1;
      s.half = false;
      s.pips[target] = Math.max(0, s.pips[target] - dmg);
    }
    emit({ kind: 'shot', side, target, live: tape.live, dmg });
    if (s.pips[target] <= 0) return finish(other(target));
    if (tape.live || target !== side) pass();
    if (!s.deck.length) return nextRound();
    settle();
  }

  function apply(side, id, targetSlot) {
    const cur = s.deck[0];
    const foe = other(side);
    switch (id) {
      case 'splice':
        cur.knownBy[side] = true;
        emit({ kind: 'preview', side, live: cur.live });
        return true;
      case 'eraser': {
        const t = discard();
        emit({ kind: 'ejected', side, live: t.live });
        if (!s.deck.length) nextRound();
        return true;
      }
      case 'polarity':
        cur.live = !cur.live;
        cur.flipped = !cur.flipped;
        emit({ kind: 'flipped', side });
        return true;
      case 'half':
        if (s.half) return false;
        s.half = true;
        emit({ kind: 'halfSpeed', side });
        return true;
      case 'gaffer':
        if (s.skip[foe]) return false;
        s.skip[foe] = true;
        emit({ kind: 'taped', side });
        return true;
      case 'cell':
        if (s.pips[side] >= s.max[side]) return false;
        s.pips[side]++;
        emit({ kind: 'cell', side });
        return true;
      case 'callin': {
        const ahead = s.deck.map((t, i) => [t, i]).slice(1).filter(([t]) => !t.knownBy[side]);
        if (!ahead.length) return false;
        const [t, i] = rng.pick(ahead);
        t.knownBy[side] = true;
        emit({ kind: 'callIn', side, position: i + 1, live: t.live });
        return true;
      }
      default:
        return false;
    }
  }

  function useItem(side, slot, targetSlot) {
    if (s.phase !== 'turn' || s.turn !== side) return false;
    const id = s.items[side][slot];
    if (!id) return false;
    if (id === 'fork') {
      const foe = other(side);
      let j = targetSlot ?? s.items[foe].findIndex((i) => i !== 'fork');
      if (j < 0 || !s.items[foe][j] || s.items[foe][j] === 'fork') return false;
      const [stolen] = s.items[foe].splice(j, 1);
      s.items[side].splice(slot, 1);
      emit({ kind: 'stole', side, item: stolen });
      apply(side, stolen);
      return true;
    }
    // remove first so a new round's deal cannot shift the slot under us
    s.items[side].splice(slot, 1);
    emit({ kind: 'item', side, item: id });
    if (apply(side, id)) return true;
    s.items[side].splice(slot, 0, id);
    return false;
  }

  const act = (side, target) => {
    if (s.phase !== 'turn' || s.turn !== side) return false;
    fire(side, target === 'self' ? side : other(side));
    return true;
  };

  // Odds from `side`'s point of view, using only what is public or heard.
  function odds(side) {
    const cur = s.deck[0];
    if (!cur) return 0;
    if (cur.knownBy[side]) return cur.live ? 1 : 0;
    const unheard = s.deck.filter((t) => !t.knownBy[side]);
    const original = unheard.filter((t) => t.live !== t.flipped).length / unheard.length;
    return cur.flipped ? 1 - original : original;
  }

  function view(side) {
    const cur = s.deck[0];
    const foe = other(side);
    return {
      known: cur?.knownBy[side] ? cur.live : null,
      p: odds(side),
      items: s.items[side].slice(),
      opponentItems: s.items[foe].slice(),
      pips: s.pips[side],
      maxPips: s.max[side],
      opponentSkipping: s.skip[foe],
      half: s.half,
      unheardAhead: s.deck.slice(1).filter((t) => !t.knownBy[side]).length,
      bluff,
    };
  }

  load();

  return {
    s, view, odds,
    monitor: (side = 'player') => act(side, 'self'),
    transmit: (side = 'player') => act(side, 'other'),
    useItem,
    update(dt) {
      if (s.phase === 'over') return;
      s.timer -= dt;
      if (s.phase === 'reveal' || s.phase === 'settle') {
        if (s.timer <= 0) { s.phase = 'turn'; s.timer = DUEL.thinkSeconds; emit({ kind: 'turn', side: s.turn }); }
        return;
      }
      if (s.turn !== 'caller' || s.timer > 0) return;
      s.timer = DUEL.thinkSeconds;
      const move = decide(view('caller'), rng);
      if (move.type === 'monitor') act('caller', 'self');
      else if (move.type === 'transmit') act('caller', 'other');
      else if (!useItem('caller', move.slot, move.target)) s.items.caller.splice(move.slot, 1);
    },
  };
}
