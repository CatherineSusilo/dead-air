// Bot players. They drive the sim through the same inputs a person uses.
//   oracle     sees everything, instantly, and never slips
//   competent  follows the rules with human reaction and one ear at a time
//   novice     reacts late and guesses

import { createRng } from '../core/rng.js';
import { THREATS } from '../data/threats.js';
import { TUNER, NOISE } from '../data/balance.js';
import { CMD, emptyHeld, angleDiff } from './inputs.js';
import { decide } from './duel/callerAI.js';

export const BOTS = {
  oracle: {
    react: [0, 0], tap: 0.12, knockSlip: 0, spotFake: 1, spotMimic: 1, listen: 0.2,
    freeze: 1, bolt: 1, ear: Infinity, tapes: true, bluff: 0, items: 1,
  },
  competent: {
    react: [0.6, 1.2], tap: 0.28, knockSlip: 0.1, spotFake: 0.7, spotMimic: 0.84, listen: 2.2,
    freeze: 0.9806, bolt: 0.9855, ear: 1, tapes: true, bluff: 0.08, items: 0.8,
  },
  novice: {
    react: [1.1, 2.4], tap: 0.38, knockSlip: 0.2, spotFake: 0.4, spotMimic: 0.62, listen: 3,
    freeze: 0.945, bolt: 0.96, ear: 1, tapes: false, bluff: 0.5, items: 0.3,
  },
};

const MOD_TASTE = [
  'spareFuse', 'cleanHead', 'dustCover', 'heavyBolt', 'longCord', 'thermos',
  'ferriteCore', 'perfectPitch', 'cueLight', 'spareReel',
];

export function createBot(kind, seed = 'bot') {
  const p = BOTS[kind];
  if (!p) throw new Error(`unknown bot: ${kind}`);
  const rng = createRng(`${seed}/${kind}`);
  const seen = new Map(); // stimulus key -> { at, plan }
  let mode = null;        // what the one free ear is working on
  let duelWait = 0;

  // A stimulus becomes known only after a reaction delay.
  function notice(key, present, now, plan = () => ({})) {
    if (!present) { seen.delete(key); return null; }
    let m = seen.get(key);
    if (!m) { m = { at: now + rng.float(...p.react), plan: plan() }; seen.set(key, m); }
    return now >= m.at ? m.plan : null;
  }

  function turnTo(held, s, bearing) {
    const d = ((bearing - s.azimuth + 540) % 360) - 180;
    held.rotate = Math.abs(d) < 3 ? 0 : Math.sign(d);
    return angleDiff(s.azimuth, bearing) < 12;
  }

  function dialTo(held, s, f) {
    const d = f - s.freq;
    if (Math.abs(d) < 0.015) return true;
    held.tune = Math.sign(d);
    held.fine = Math.abs(d) < 0.08;
    return false;
  }

  function duelMove(night) {
    const d = night.duel;
    if (!d || d.s.phase !== 'turn' || d.s.turn !== 'player') { duelWait = 0; return; }
    if (duelWait === 0) duelWait = night.s.t + 0.4;
    if (night.s.t < duelWait) return;
    duelWait = 0;
    const view = d.view('player');
    if (p.react[0] === 0) view.known = d.s.deck[0].live; // the oracle reads the tape
    view.p = view.known === null ? view.p : view.known ? 1 : 0;
    view.bluff = p.bluff;
    if (!rng.chance(p.items)) view.items = [];
    const move = decide(view, rng);
    if (move.type === 'monitor') night.input({ type: CMD.MONITOR });
    else if (move.type === 'transmit') night.input({ type: CMD.TRANSMIT });
    else {
      const slot = d.s.items.player.indexOf(view.items[move.slot]);
      night.input({ type: CMD.ITEM, slot, target: move.target });
    }
  }

  return {
    kind,
    act(night) {
      const s = night.s;
      if (s.phase === 'duel') { night.hold(emptyHeld()); duelMove(night); return; }
      if (s.phase === 'modpick') {
        night.input({ type: CMD.PICK_MOD, id: MOD_TASTE.find((m) => s.modOptions.includes(m)) });
        return;
      }
      if (s.phase !== 'shift') return;

      const { crawler, knocker, visitor, mimic, breather } = night.threats;
      const now = s.t;
      const held = emptyHeld();

      // 1. stillness beats everything
      const still = notice('breath', breather.active(), now, () => ({ ok: rng.chance(p.freeze) }));
      if (still?.ok) {
        held.breath = true;
        night.hold(held);
        return;
      }

      // 2. the door
      const door = notice('door', visitor.atDoor(), now, () => ({ ok: rng.chance(p.bolt) }));
      if (door?.ok) held.bolt = p.react[0] === 0 ? ['rattle', 'holding', 'testing'].includes(visitor.s.phase) : true;

      // 3. one other job at a time
      const grille = notice('grille', crawler.atFinal(), now);
      const event = knocker.s.event;
      const knock = notice(`knock${event?.since ?? ''}`, !!event, now, () => ({
        n: !event ? 0
          : event.fake
            ? (rng.chance(p.spotFake) ? 0 : event.n)
            : event.n + (rng.chance(p.knockSlip) ? (rng.chance(0.5) ? 1 : -1) : 0),
        next: 0, done: 0,
      }));
      const m = mimic.s.active;
      const radio = notice(`mimic${m?.since ?? ''}`, !!m, now, () => ({ right: rng.chance(p.spotMimic), heard: 0 }));

      if (grille) {
        mode = 'vent';
        if (turnTo(held, s, THREATS.crawler.bearing)) held.feedback = !s.burstSpent;
      }
      // knocking takes one finger, so a quick player can do it alongside
      if (knock && (!grille || p.ear > 1) && event && knock.done < knock.n && event.t >= event.pattern * 0.6 && now >= knock.next) {
        night.input({ type: CMD.KNOCK });
        knock.done++;
        knock.next = now + p.tap;
      }
      if (!grille && radio && m) {
        mode = 'radio';
        const goal = radio.right ? night.trueFreq() : m.freq;
        if (dialTo(held, s, goal)) {
          radio.heard += 1 / 60;
          if (radio.heard >= p.listen) {
            night.input({ type: CMD.LOCK });
            radio.heard = 0;
            radio.right = true; // a wrong lock sounds wrong; try the other one
          }
        }
      }

      // 4. quiet moments: stay on station, keep the rack useful
      const quiet = !grille && !m && !visitor.atDoor() && !event && !breather.active() && s.noise < NOISE.tiers[1];
      if (quiet) {
        if (p.tapes) {
          const reels = night.tapes.s.reels;
          const clean = reels.findIndex((r) => r.kind === 'clean');
          if (clean >= 0 && s.fidelity <= 93 && night.tapes.s.playing <= 0 && !night.tapes.s.rec) {
            night.input({ type: CMD.SELECT, slot: clean });
            night.input({ type: CMD.PLAY });
          } else if (s.stage <= 2 && reels.length < 4 && !night.tapes.s.rec && s.power > 25) {
            if (dialTo(held, s, night.trueFreq())) night.input({ type: CMD.RECORD });
          }
          const dirty = reels.findIndex((r) => r.kind === 'dirty');
          if (reels.length >= night.tapes.capacity({ hasMod: night.hasMod }) && dirty >= 0) {
            night.input({ type: CMD.SELECT, slot: dirty });
            night.input({ type: CMD.PLAY });
          }
        }
        if (mode !== 'rest' && Math.abs(s.freq - night.trueFreq()) > TUNER.lockTol) dialTo(held, s, night.trueFreq());
      }
      night.hold(held);
    },
  };
}

// Run one night to its end. Returns the finished night.
export function playNight(night, bot, { dt = 1 / 60, limit = 3600 } = {}) {
  while (night.s.phase !== 'dead' && night.s.phase !== 'won' && night.s.t < limit) {
    bot.act(night);
    night.step(dt);
    night.drain();
  }
  return night;
}
