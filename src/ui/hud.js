// The in-shift HUD: clock, battery, noise and the record lamp (never a
// number), the tape rack, the duel table and the Studio Mod picks.

import { el, button, modifier } from './dom.js';
import { EV } from '../core/bus.js';
import { CMD, angleDiff } from '../sim/inputs.js';
import { CLOCK_LABELS, NOISE, TAPES } from '../data/balance.js';
import { THREATS } from '../data/threats.js';
import { STAGE_NAMES, ROMAN } from '../data/stages.js';
import { ITEMS } from '../data/items.js';
import { MODS } from '../data/mods.js';

const PROMPTS = {
  tuner: 'RECEIVER — drag, or [A]/[D] · [F] lock',
  radio: 'RECEIVER — [A]/[D] tune · [F] lock',
  mic: 'MIC — drag, or [Q]/[E] · hold [T] for feedback',
  recorder: 'TAPE DECK — [R] record · [P] play · [TAB] rack',
  door: 'DOOR — hold [SPACE], or hold the click, to bolt it',
  desk: 'DESK — [K] knock · [L] work lamp',
  pipes: 'PIPES — [K] knock back',
  trash: 'something is hissing in the bin — [F]',
};

const TAPE_TEXT = {
  clean: ['CLEAN', 'play it to mend the record, once'],
  lure: ['LURE', 'aim the mic at the vent or door, then play'],
  dirty: ['DIRTY', 'noise, nothing else'],
};

const SOURCES = [['VENT', THREATS.crawler.bearing], ['DOOR', THREATS.visitor.bearing], ['PIPES', THREATS.knocker.bearing], ['GLASS', 28], ['BEHIND', 180]];

export function createHud({ root, command }) {
  const hud = el('div', 'hud', root);
  const corner = el('div', 'clockbox', hud);
  const clock = el('div', 'clock', corner);
  const stage = el('div', 'stage', corner);
  const seedLine = el('div', 'seed', corner);

  const meters = el('div', 'meters', hud);
  const meter = (label, cls) => {
    const row = el('div', `meter ${cls}`, meters);
    el('span', 'label', row, label);
    return el('span', 'gauge', row);
  };
  const lamp = el('i', 'lamp', meter('RECORD', 'record'));
  const batt = meter('BATTERY', 'battery');
  const cells = Array.from({ length: 12 }, () => el('i', 'cell', batt));
  const noise = meter('NOISE', 'noise');
  const noiseFill = el('i', 'fill', noise);
  for (const t of NOISE.tiers) el('i', 'tick', noise).style.left = `${t}%`;
  const readout = el('div', 'readout', meters);

  const mods = el('div', 'mods', hud);
  const rack = el('div', 'rack', hud);
  const hint = el('div', 'hover', hud);
  el('div', 'crosshair', hud);

  const duelBox = el('div', 'duel', root);
  const modBox = el('div', 'modpick', root);

  const cache = {};
  const changed = (key, value) => (cache[key] === value ? false : ((cache[key] = value), true));
  let rackOpen = false, forkSlot = null, log = [];

  function drawRack(night) {
    const t = night.tapes.s;
    const cap = TAPES.slots + (night.hasMod('spareReel') ? 1 : 0);
    const sig = [rackOpen, t.selected, cap, !!t.rec, ...t.reels.map((r) => `${r.id}${r.kind}${r.cooldown > 0 ? 'c' : ''}`)].join('|');
    if (!changed('rack', sig)) return;
    rack.innerHTML = '';
    modifier(rack, 'open', rackOpen);
    el('div', 'title', rack, rackOpen ? 'TAPE RACK — [1–7] select · [P] play · [TAB] close' : 'TAPES [TAB]');
    const list = el('div', 'slots', rack);
    for (let i = 0; i < cap; i++) {
      const r = t.reels[i];
      const slot = el('div', `slot ${r ? r.kind : 'empty'}`, list);
      modifier(slot, 'selected', r && i === t.selected);
      modifier(slot, 'cooling', r && r.cooldown > 0);
      if (rackOpen) {
        el('b', '', slot, `${i + 1} ${r ? TAPE_TEXT[r.kind][0] : '—'}`);
        if (r) el('span', '', slot, TAPE_TEXT[r.kind][1]);
      } else el('b', '', slot, r ? TAPE_TEXT[r.kind][0][0] : '·');
      if (r) slot.addEventListener('click', () => command({ type: CMD.SELECT, slot: i }));
    }
  }

  const pips = (n, max) => '●'.repeat(n) + '○'.repeat(Math.max(0, max - n));

  function describe(e) {
    const who = (side) => (side === 'player' ? 'You' : 'The Caller');
    const kind = (live) => (live ? 'LIVE' : 'BLANK');
    switch (e.kind) {
      case 'load': return `Load ${e.round}: ${e.live} LIVE, ${e.total - e.live} BLANK. Shuffled.`;
      case 'shot': return `${who(e.side)} ${e.side === e.target ? 'monitored' : 'transmitted'}: ${kind(e.live)}${e.dmg ? ` (−${e.dmg} to ${e.target === 'player' ? 'you' : 'the Caller'})` : ''}`;
      case 'preview': return e.side === 'player' ? `You hear it: ${kind(e.live)}.` : 'The Caller listens to the current tape.';
      case 'callIn': return e.side === 'player' ? `A whisper: tape ${e.position} is ${kind(e.live)}.` : 'The Caller takes a call.';
      case 'ejected': return `${who(e.side)} erased a ${kind(e.live)} tape.`;
      case 'flipped': return `${who(e.side)} flipped the polarity.`;
      case 'halfSpeed': return `${who(e.side)} set half speed: next LIVE hits for 2.`;
      case 'taped': return `${who(e.side)} taped ${e.side === 'player' ? 'the Caller' : 'your hands'}: a turn will be lost.`;
      case 'cell': return `${who(e.side)} took a fresh cell: +1.`;
      case 'item': return `${who(e.side)} used ${ITEMS[e.item].name}.`;
      case 'stole': return `${who(e.side)} stole ${ITEMS[e.item].name}.`;
      case 'skipped': return `${who(e.side)} ${e.side === 'player' ? 'lose' : 'loses'} the turn.`;
      default: return null;
    }
  }

  function useSlot(night, n) {
    const d = night.duel;
    if (!d) return;
    if (forkSlot !== null) {
      if (d.s.items.caller[n] && d.s.items.caller[n] !== 'fork') { command({ type: CMD.ITEM, slot: forkSlot, target: n }); forkSlot = null; }
      else forkSlot = null;
    } else if (d.s.items.player[n] === 'fork' && d.s.items.caller.some((i) => i !== 'fork')) forkSlot = n;
    else if (d.s.items.player[n]) command({ type: CMD.ITEM, slot: n });
    cache.duel = null;
  }

  function drawDuel(night) {
    const d = night.duel;
    modifier(duelBox, 'show', night.s.phase === 'duel' && d);
    if (!d || night.s.phase !== 'duel') { cache.duel = null; return; }
    const q = d.s;
    const mine = q.phase === 'turn' && q.turn === 'player';
    if (!mine) forkSlot = null;
    const sig = [q.round, q.phase, q.turn, q.pips.player, q.pips.caller, q.deck.length, q.items.player, q.items.caller, log.length, log[log.length - 1], forkSlot, q.half, q.deck[0]?.knownBy.player, q.deck[0]?.live].join('|');
    if (!changed('duel', sig)) return;
    duelBox.innerHTML = '';
    const head = el('div', 'duel-head', duelBox);
    el('span', 'you', head, `NERVE ${pips(q.pips.player, q.max.player)}`);
    el('span', 'title', head, `LAST REQUEST ${q.index === 2 ? 'II' : 'I'} · load ${q.round}/${q.rounds}${q.round > q.rounds ? ' · sudden death' : ''}`);
    el('span', 'them', head, `${pips(q.pips.caller, q.max.caller)} COMPOSURE`);
    const status = q.phase === 'reveal' ? `THIS LOAD: ${q.loaded.live} LIVE · ${q.loaded.total - q.loaded.live} BLANK — remember it`
      : forkSlot !== null ? 'TUNING FORK — pick one of the Caller’s items'
      : mine ? `YOUR TURN · ${q.deck.length} tape${q.deck.length === 1 ? '' : 's'} left${q.deck[0]?.knownBy.player ? ` · current is ${q.deck[0].live ? 'LIVE' : 'BLANK'}` : ''}${q.half ? ' · half speed' : ''}`
      : q.turn === 'caller' ? 'The Caller considers…' : '…';
    el('div', 'duel-status', duelBox, status);
    el('div', 'duel-log', duelBox, log.slice(-2).join('  ·  '));
    const theirs = el('div', 'items theirs', duelBox);
    q.items.caller.forEach((id, i) => {
      const b = button(`${ITEMS[id].name}`, theirs, () => useSlot(night, i), 'item');
      b.disabled = forkSlot === null || id === 'fork';
      b.title = ITEMS[id].text;
    });
    const own = el('div', 'items', duelBox);
    q.items.player.forEach((id, i) => {
      const b = button('', own, () => useSlot(night, i), 'item');
      el('b', '', b, `${i + 1} ${ITEMS[id].name}`);
      el('span', '', b, ITEMS[id].text);
      b.disabled = !mine || forkSlot !== null;
    });
    const acts = el('div', 'duel-actions', duelBox);
    for (const [label, sub, type] of [['[M] MONITOR', 'into your own ears · blank keeps your turn', CMD.MONITOR], ['[X] TRANSMIT', 'through the glass at the Caller', CMD.TRANSMIT]]) {
      const b = button('', acts, () => command({ type }), 'act');
      el('b', '', b, label);
      el('span', '', b, sub);
      b.disabled = !mine;
    }
  }

  function drawMods(night) {
    const open = night.s.phase === 'modpick';
    modifier(modBox, 'show', open);
    if (!open) { cache.modpick = null; return; }
    if (!changed('modpick', night.s.modOptions.join())) return;
    modBox.innerHTML = '';
    el('h2', '', modBox, 'YOU WON THE SONG BACK');
    el('p', '', modBox, 'Keep one for the rest of the night.');
    const row = el('div', 'cards', modBox);
    night.s.modOptions.forEach((id, i) => {
      const b = button('', row, () => command({ type: CMD.PICK_MOD, id }), 'card');
      el('b', '', b, `[${i + 1}] ${MODS[id].name}`);
      el('span', '', b, MODS[id].text);
    });
  }

  return {
    show(on) { modifier(hud, 'show', on); if (!on) { modifier(duelBox, 'show', false); modifier(modBox, 'show', false); } },
    reset() { rackOpen = false; forkSlot = null; log = []; for (const k of Object.keys(cache)) delete cache[k]; },
    get rackOpen() { return rackOpen; },
    toggleRack(on = !rackOpen) { rackOpen = on; },
    useSlot,
    hover(type) {
      const text = PROMPTS[type] || '';
      if (changed('hover', text)) { hint.textContent = text; modifier(hint, 'show', text); }
    },
    on(e) {
      if (e.type === EV.DUEL_START) { log = []; rackOpen = false; }
      if (e.type === EV.DUEL) { const line = describe(e); if (line) log.push(line); }
    },
    update(night) {
      const s = night.s;
      const label = s.hour < 6 ? CLOCK_LABELS[s.hour] : `${((s.hour - 1) % 12) + 1} ${s.hour < 12 ? 'AM' : 'PM'}`;
      if (changed('clock', label)) clock.textContent = label;
      if (changed('stage', s.stage)) stage.textContent = `RECORD ${ROMAN[s.stage - 1]} · ${STAGE_NAMES[s.stage - 1].toUpperCase()}`;
      if (changed('seed', `${s.mode}${s.seed}`)) seedLine.textContent = `${s.mode.toUpperCase()} · SEED ${s.seed}`;

      const glow = Math.round(Math.max(0.05, s.fidelity / 100) * 40) / 40;
      if (changed('lamp', glow)) { lamp.style.opacity = String(0.15 + glow * 0.85); lamp.style.boxShadow = `0 0 ${2 + glow * 16}px #ffb040`; }
      const lit = Math.ceil((s.power / 100) * 12);
      if (changed('batt', lit)) cells.forEach((c, i) => { modifier(c, 'on', i < lit); modifier(c, 'low', lit <= 3); });
      const n = Math.round(s.noise);
      if (changed('noise', n)) { noiseFill.style.width = `${n}%`; modifier(noise.parentElement, 'loud', n > THREATS.breather.noiseLimit); }
      const near = SOURCES.find(([, b]) => angleDiff(s.azimuth, b) <= night.aimWindow());
      const text = `RECEIVER ${s.freq.toFixed(2)} MHz · MIC ${Math.round(s.azimuth)}°${near ? ` ▸ ${near[0]}` : ''}${s.bolted ? ' · BOLTED' : ''}${s.lamp ? ' · LAMP' : ''}`;
      if (changed('readout', text)) readout.textContent = text;
      const m = [...s.mods].map((id) => MODS[id].name).join(' · ');
      if (changed('mods', m)) mods.textContent = m;
      drawRack(night);
      drawDuel(night);
      drawMods(night);
    },
  };
}
