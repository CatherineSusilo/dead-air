// One night: meters, clock, stages, threats, tapes, duels and scoring.
// No browser APIs. The same seed and the same inputs replay the same night.

import { createRng } from '../core/rng.js';
import { EV } from '../core/bus.js';
import {
  SHIFT_HOURS, HOUR_SECONDS, FIDELITY, POWER, NOISE, TUNER, MIC, DIRECTOR, MIN_TELEGRAPH,
} from '../data/balance.js';
import { THREATS, THREAT_IDS, AI } from '../data/threats.js';
import { DIFFICULTY, MODES, ENDLESS, DUEL_HOURS } from '../data/modes.js';
import { fidelityStage, hourStage } from '../data/stages.js';
import { MOD_IDS } from '../data/mods.js';
import { CMD, emptyHeld, angleDiff } from './inputs.js';
import { createDirector } from './director.js';
import { createCrawler } from './threats/crawler.js';
import { createKnocker } from './threats/knocker.js';
import { createVisitor } from './threats/visitor.js';
import { createMimic } from './threats/mimic.js';
import { createBreather } from './threats/breather.js';
import { createTapes } from './tapes.js';
import { createDuel } from './duel/duel.js';
import { emptyTally, scoreRun, rankFor } from './scoring.js';

const FACTORY = {
  crawler: createCrawler, knocker: createKnocker, visitor: createVisitor,
  mimic: createMimic, breather: createBreather,
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createNight({
  seed = 'dead-air', mode = 'short', difficulty = 'normal', custom = null, tutorial = false, startStage = 1,
  anomalies, // limit the false station to what the loaded music can express
} = {}) {
  const rng = createRng(seed);
  const diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
  const modeDef = MODES[mode] || MODES.short;
  const hourSeconds = custom?.hourSeconds || HOUR_SECONDS[modeDef.hour];
  const endless = mode === 'endless';
  const threats = Object.fromEntries(THREAT_IDS.map((id) => [id, FACTORY[id](rng.fork(id), id === 'mimic' ? anomalies : undefined)]));
  const director = createDirector(rng.fork('director'));
  const duelRng = rng.fork('duel');
  const nightRng = rng.fork('night');
  const tapes = createTapes();

  const s = {
    seed: String(seed), mode, difficulty, hourSeconds,
    phase: 'shift',
    t: 0, shift: 0, hour: 0, hourT: 0,
    fidelity: FIDELITY.start, power: POWER.start, noise: 0,
    stage: 0, stageFloor: Math.max(1, startStage),
    freq: TUNER.base, azimuth: -8, driftT: 0,
    held: emptyHeld(), lamp: false, bolted: false, charge: 0, burstSpent: false,
    mic: { enabled: false, over: 0 },
    mods: new Set(), modOptions: null, fuseUsed: false,
    powerOut: null, mimicBoost: 0, awake: new Set(),
    hourDamaged: false, lastDamage: null, death: null, warned: false,
    tally: emptyTally(), history: [], markers: [], sampleT: 0,
  };

  let events = [];
  let queue = [];
  let pressed = false;
  let duel = null;

  const emit = (type, data = {}) => events.push({ type, t: s.t, ...data });
  const cue = (id, data = {}) => emit(EV.CUE, { id, ...data });
  const mark = (kind, label) => s.markers.push({ t: s.shift, f: s.fidelity, kind, label });
  const hasMod = (id) => s.mods.has(id);

  const drift = () => (s.stage >= TUNER.driftStage
    ? TUNER.driftAmp * Math.sin((s.driftT / TUNER.driftPeriod) * Math.PI * 2) : 0);
  const trueFreq = () => TUNER.base + drift() + threats.mimic.offset();

  function level(id) {
    if (!s.awake.has(id) || custom?.enabled?.[id] === false) return 0;
    let base;
    if (custom?.ai) base = custom.ai[id] ?? 0;
    else if (endless && s.hour >= SHIFT_HOURS) base = AI[id][5] + ENDLESS.aiPerHour * (s.hour - 5);
    else base = AI[id][Math.min(s.hour, 5)];
    let v = base * diff.ai;
    if (s.stage >= 6) v += 2;
    if (id === 'mimic') v += s.mimicBoost;
    v += director.boostFor(id);
    return clamp(Math.round(v), 0, 20);
  }

  function addNoise(v) {
    s.noise = Math.min(NOISE.max, s.noise + v * (s.stage >= NOISE.smearStage ? NOISE.smearMult : 1));
  }

  function die(cause, telegraphAt, source = cause) {
    if (s.phase === 'dead' || s.phase === 'won') return;
    s.phase = 'dead';
    s.death = { cause, source, time: s.shift, hour: s.hour, at: s.t, telegraphAt };
    mark('death', cause);
    emit(EV.DEATH, s.death);
  }

  function damage(amount, cause, telegraphAt) {
    if (s.phase !== 'shift') return;
    s.fidelity = Math.max(0, s.fidelity - amount);
    s.hourDamaged = true;
    s.lastDamage = { cause, telegraphAt };
    mark('damage', cause);
    emit(EV.DAMAGE, { amount, cause, time: s.t, telegraphAt });
    if (s.fidelity <= 0) die('deadair', telegraphAt, cause);
  }

  const restore = (v) => { s.fidelity = Math.min(100, s.fidelity + v); };

  function spend(v) {
    if (s.power <= 0) return;
    s.power = Math.max(0, s.power - v);
    if (s.power > 0) return;
    if (hasMod('spareFuse') && !s.fuseUsed) {
      s.fuseUsed = true;
      s.power = POWER.fuseRestore;
      cue('spareFuse');
      return;
    }
    s.powerOut = { t: nightRng.float(...POWER.outVisitor), since: s.t };
    s.bolted = false;
    s.lamp = false;
    mark('power', 'power out');
    emit(EV.POWER_OUT, { entersIn: s.powerOut.t });
    emit(EV.TELEGRAPH, { threat: 'visitor', kind: 'powerOut', time: s.t, lead: s.powerOut.t });
  }

  const finals = () => THREAT_IDS.filter((id) => threats[id].atFinal()).length;
  const aimWindow = () => (hasMod('longCord') ? MIC.aimWindowLong : MIC.aimWindow);

  // everything a threat may see or do
  const x = {
    director,
    get now() { return s.t; },
    get hour() { return s.hour; },
    get stage() { return s.stage; },
    get noise() { return s.noise; },
    get power() { return s.power; },
    get freq() { return s.freq; },
    get tutorial() { return tutorial; },
    get telegraphMult() { return diff.telegraph; },
    level, hasMod, trueFreq, drift, cue, addNoise, damage, restore, spend,
    lead: (base) => Math.max(MIN_TELEGRAPH, base * diff.telegraph),
    telegraph: (threat, kind, lead, extra) => emit(EV.TELEGRAPH, { threat, kind, time: s.t, lead, ...extra }),
    movesAllowed: (id) => director.movesAllowed(id),
    canFinal: () => finals() < DIRECTOR.maxFinal,
    kill: (cause, telegraphAt) => die(cause, telegraphAt),
    repel(threat) { s.tally.repels++; emit(EV.REPEL, { threat }); },
    perfectKnock() { s.tally.perfectKnocks++; cue('perfectKnock'); },
    mimicLock() { s.tally.mimicLocks++; mark('lock', 'mimic locked out'); },
    boostMimic() { s.mimicBoost += THREATS.mimic.boost; },
    bolted: () => s.bolted,
    breathing: () => threats.breather.active(),
    doorBusy: () => threats.visitor.atDoor(),
    pressed: () => pressed,
    stirring() {
      const h = s.held;
      if (h.tune || h.rotate || h.feedback || h.bolt) return true;
      if (s.noise > THREATS.breather.noiseLimit) return true;
      return s.mic.enabled ? s.mic.over > THREATS.breather.micDb : !h.breath;
    },
    thaw: () => THREAT_IDS.forEach((id) => threats[id].thaw()),
    aimedAt: (bearing) => angleDiff(s.azimuth, bearing) <= aimWindow(),
    pushBack: (id) => threats[id].pushBack(x),
    onTrueStation: () => Math.abs(s.freq - trueFreq()) <= TUNER.lockTol * 1.5,
    threatAudible: () =>
      THREAT_IDS.some((id) => (id === 'crawler' || id === 'visitor' || threats[id].atFinal()) && threats[id].audible()),
    tape: (kind, tape, hit) => emit(EV.TAPE, { kind, tape: tape && { ...tape }, hit }),
  };

  function updateStage() {
    const byHour = endless && s.hour >= SHIFT_HOURS
      ? ENDLESS.stages[(s.hour - SHIFT_HOURS) % ENDLESS.stages.length]
      : hourStage(s.hour);
    const stage = Math.min(6, Math.max(byHour, fidelityStage(s.fidelity), s.stageFloor));
    if (stage !== s.stage) {
      const prev = s.stage;
      s.stage = stage;
      emit(EV.STAGE, { stage, prev });
      if (stage > prev) mark('stage', `stage ${stage}`);
    }
    // once woken a threat stays awake, even if a duel win restores the song
    for (const id of THREAT_IDS) {
      if (s.awake.has(id) || (!custom && s.stage < THREATS[id].unlockStage)) continue;
      s.awake.add(id);
      director.hold(id);
      emit(EV.UNLOCK, { id });
    }
  }

  function startDuel() {
    const index = s.tally.duelsPlayed + 1;
    duel = createDuel(duelRng.fork(`n${index}`), {
      index, bluff: diff.bluff, emit: (e) => emit(EV.DUEL, e),
    });
    s.phase = 'duel';
    s.bolted = false;
    s.charge = 0;
    mark('duel', 'the Caller');
    emit(EV.DUEL_START, { index });
  }

  function endDuel() {
    const won = duel.s.winner === 'player';
    s.tally.duelsPlayed++;
    duel = null;
    if (won) {
      s.tally.duelsWon++;
      restore(FIDELITY.duelWin);
      const free = MOD_IDS.filter((m) => !s.mods.has(m));
      s.modOptions = nightRng.shuffle(free).slice(0, 3);
      s.phase = s.modOptions.length ? 'modpick' : 'shift';
    } else {
      s.fidelity = Math.max(Math.min(s.fidelity, FIDELITY.duelLossFloor), s.fidelity - FIDELITY.duelLoss);
      s.stageFloor = Math.min(6, s.stage + 1);
      s.hourDamaged = true;
      s.phase = 'shift';
    }
    mark(won ? 'duelWon' : 'duelLost', won ? 'duel won' : 'duel lost');
    emit(EV.DUEL_END, { won });
    if (s.modOptions && s.phase === 'modpick') emit(EV.MODS, { options: s.modOptions });
    x.thaw();
    updateStage();
  }

  function advanceHour() {
    s.tally.hours++;
    if (!s.hourDamaged) s.tally.cleanHours++;
    if (hasMod('cleanHead')) restore(5);
    s.hour++;
    s.hourT = 0;
    s.hourDamaged = false;
    s.mimicBoost = 0;
    mark('hour', `hour ${s.hour}`);
    emit(EV.HOUR, { hour: s.hour });
    if (!endless && s.hour >= SHIFT_HOURS) {
      s.phase = 'won';
      mark('win', '6 AM');
      emit(EV.WIN, {});
      return;
    }
    updateStage();
    const due = endless ? s.hour % ENDLESS.duelEvery === 0 : DUEL_HOURS.includes(s.hour);
    if (due && custom?.duels !== false) startDuel();
  }

  function command(c) {
    if (s.phase === 'modpick') {
      if (c.type === CMD.PICK_MOD && s.modOptions.includes(c.id)) {
        s.mods.add(c.id);
        s.modOptions = null;
        s.phase = 'shift';
        emit(EV.MOD, { id: c.id });
      }
      return;
    }
    if (s.phase === 'duel') {
      if (c.type === CMD.MONITOR) duel.monitor();
      else if (c.type === CMD.TRANSMIT) duel.transmit();
      else if (c.type === CMD.ITEM) duel.useItem('player', c.slot, c.target);
      return;
    }
    if (s.phase !== 'shift') return;
    switch (c.type) {
      case CMD.KNOCK: threats.knocker.knock(); addNoise(NOISE.knock); break;
      case CMD.RECORD: tapes.record(x); break;
      case CMD.PLAY: tapes.play(x); break;
      case CMD.SELECT: tapes.select(c.slot); break;
      case CMD.LOCK: threats.mimic.lock(x); break;
      case CMD.LAMP: if (!s.powerOut) s.lamp = !s.lamp; break;
      case CMD.SET_FREQ: s.freq = clamp(c.freq, TUNER.min, TUNER.max); break;
      case CMD.SET_AIM: s.azimuth = ((c.azimuth + 540) % 360) - 180; break;
      default: return;
    }
    emit(EV.ACTION, { action: c.type });
  }

  function controls(dt) {
    const h = s.held;
    if (h.tune) s.freq = clamp(s.freq + h.tune * (h.fine ? TUNER.fineSpeed : TUNER.speed) * dt, TUNER.min, TUNER.max);
    if (h.rotate) s.azimuth = ((s.azimuth + h.rotate * MIC.speed * dt + 540) % 360) - 180;

    const bolt = h.bolt && !s.powerOut;
    if (bolt && !s.bolted) { addNoise(NOISE.bolt); emit(EV.ACTION, { action: 'bolt' }); }
    if (!bolt && s.bolted) emit(EV.ACTION, { action: 'unbolt' });
    s.bolted = bolt;

    if (!h.feedback) { s.charge = 0; s.burstSpent = false; return; }
    if (s.burstSpent || s.power <= 0) return;
    s.charge += dt;
    if (s.charge < MIC.burstHold) return;
    s.burstSpent = true;
    s.charge = 0;
    spend(hasMod('ferriteCore') ? POWER.burstFerrite : POWER.burst);
    addNoise(NOISE.burst);
    const aimed = x.aimedAt(THREATS.crawler.bearing);
    emit(EV.ACTION, { action: 'burst', aimed });
    threats.crawler.burst(x, aimed);
  }

  function shiftStep(dt) {
    controls(dt);

    let drain = POWER.idle;
    if (s.bolted) drain += POWER.bolt * (hasMod('heavyBolt') ? 0.75 : 1);
    if (s.lamp) drain += POWER.lamp;
    spend(drain * dt);

    s.noise = Math.max(0, s.noise - NOISE.decay * dt);
    if (s.mic.enabled && s.mic.over > 0) s.noise = Math.max(s.noise, Math.min(NOISE.max, s.mic.over * NOISE.micPerDb));

    const wear = (FIDELITY.passivePerMin / 60) * (hasMod('dustCover') ? 0.7 : 1);
    s.fidelity = Math.max(0, s.fidelity - wear * dt);
    if (s.fidelity <= 0) die('deadair', s.lastDamage?.telegraphAt ?? 0, s.lastDamage?.cause ?? 'wear');
    if (!s.warned && s.fidelity < FIDELITY.warnAt) { s.warned = true; cue('recordFailing'); }
    if (s.fidelity > FIDELITY.warnAt + 5) s.warned = false;
    if (s.phase !== 'shift') return;

    updateStage();
    const holding = threats.breather.holding();
    director.update(dt, {
      finals: finals(), holding,
      awake: THREAT_IDS.filter((id) => s.awake.has(id) && level(id) > 0),
      emit: (e) => emit(EV.DIRECTOR, e),
    });

    if (!threats.mimic.atFinal()) s.driftT += dt;

    if (s.powerOut) {
      s.powerOut.t -= dt;
      if (s.powerOut.t <= 0) die('powerout', s.powerOut.since);
    } else {
      // while it breathes, nothing else in the building moves
      for (const id of holding ? ['breather'] : THREAT_IDS) {
        if (s.phase !== 'shift') break;
        threats[id].update(dt, x);
      }
    }
    if (s.phase !== 'shift') return;
    tapes.update(dt, x);

    s.shift += dt;
    s.hourT += dt;
    s.sampleT += dt;
    if (s.sampleT >= 2) { s.sampleT = 0; s.history.push({ t: s.shift, f: s.fidelity }); }
    if (s.hourT >= s.hourSeconds && !threats.breather.active()) advanceHour();
  }

  s.history.push({ t: 0, f: s.fidelity });
  updateStage();

  return {
    s, threats, director, tapes,
    get duel() { return duel; },
    level, trueFreq, finals, hasMod, aimWindow,
    mimicFreq: () => threats.mimic.s.active?.freq ?? null,
    clarity: (carrier) => (carrier === null ? 0 : Math.max(0, 1 - Math.abs(s.freq - carrier) / TUNER.width)),
    input(cmd) { queue.push(cmd); },
    hold(patch) { Object.assign(s.held, patch); },
    step(dt) {
      if (s.phase === 'dead' || s.phase === 'won') { queue = []; return; }
      s.t += dt;
      const inbox = queue;
      queue = [];
      pressed = inbox.length > 0;
      for (const c of inbox) command(c);
      if (s.phase === 'duel') {
        duel.update(dt);
        s.noise = Math.max(0, s.noise - NOISE.decay * dt);
        if (duel.s.phase === 'over') endDuel();
      } else if (s.phase === 'shift') {
        shiftStep(dt);
      }
      pressed = false;
    },
    drain() { const out = events; events = []; return out; },
    score() { const v = scoreRun(s.tally, s.fidelity); return { score: v, rank: rankFor(v, MODES[s.mode]?.hour) }; },
    // debug helpers
    debug: {
      setStage(n) { s.stageFloor = clamp(n, 1, 6); s.stage = 0; updateStage(); },
      setFidelity(f) { s.fidelity = clamp(f, 0, 100); },
      wake(id) { s.awake.add(id); director.s.holds[id] = 0; },
      spawn(id) {
        this.wake(id);
        if (id === 'crawler') { threats.crawler.s.pos = 2; threats.crawler.s.t = 99; s.stageFloor = Math.max(s.stageFloor, 1); }
        if (id === 'knocker') threats.knocker.s.t = 99;
        if (id === 'visitor') { threats.visitor.s.step = 4; threats.visitor.s.t = 99; }
        if (id === 'mimic') { threats.mimic.s.retreat = 0; threats.mimic.s.next = 0; }
        if (id === 'breather') threats.breather.s.t = 99;
      },
      setHour(h) { s.hour = clamp(h, 0, 5); s.hourT = 0; updateStage(); },
      endHour() { s.hourT = s.hourSeconds; },
      duel() { if (s.phase === 'shift') startDuel(); },
      win() { s.hour = SHIFT_HOURS - 1; s.hourT = s.hourSeconds; },
      die(cause = 'visitor') { die(cause, s.t - MIN_TELEGRAPH); },
    },
  };
}
