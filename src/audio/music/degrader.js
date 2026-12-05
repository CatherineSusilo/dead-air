// The record. Looper → tape → filters → saturation → room, plus the smear of
// grains, the drone and noise of the late stages and the rare clear flash.
// A second, lighter chain carries the false station.

import { createLooper } from './looper.js';
import { stageParams, mixParams, STAGES, FLASH } from '../../data/stages.js';

export const dbToGain = (db) => (db <= -79 ? 0 : Math.pow(10, db / 20));

export const STAGE_RAMP = 6;
export const MAX_GRAINS = 24;

// Pure: stage parameters to node values.
export function nodeValues(p) {
  const wet = Math.min(0.9, p.wet);
  const ir = p.irSeconds >= 8 ? 8 : p.irSeconds >= 6 ? 6 : 2;
  return {
    lp: p.lp, hp: p.hp,
    dry: 1 - wet * 0.55,
    wet: { 2: ir === 2 ? wet : 0, 6: ir === 6 ? wet : 0, 8: ir === 8 ? wet : 0 },
    freeze: Math.min(0.6, p.freeze * 0.8),
    melody: dbToGain(p.melodyDb),
    drone: dbToGain(p.droneDb),
    noise: dbToGain(p.noiseDb),
    direct: 1 - Math.min(1, p.grain) * 0.65,
    grainGain: Math.min(1, p.grain) * 0.5,
    tape: {
      wowMs: p.wowMs, wowHz: p.wowHz, wowRandom: p.wowRandom,
      flutterMs: p.flutterMs, flutterHz: p.flutterHz,
      hold: 1 + Math.max(0, p.grain - 0.2) * 3,
      sat: p.sat, crackle: p.crackle, hiss: dbToGain(p.hissDb) * 0.5,
    },
  };
}

export async function loadTapeWorklet(ctx) {
  if (!ctx.audioWorklet) return false;
  try {
    await ctx.audioWorklet.addModule(new URL('../worklets/tape-processor.js', import.meta.url));
    return true;
  } catch (e) {
    console.warn('tape worklet unavailable, using the delay-line fallback', e.message);
    return false;
  }
}

function noiseBuffer(ctx, seconds = 2) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function impulse(ctx, seconds, decay) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

const gain = (ctx, v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
const filter = (ctx, type, f) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = 0.5; return n; };

// Wow and flutter on a DelayNode, for browsers without the worklet.
function fallbackTape(ctx) {
  const input = ctx.createGain();
  const delay = ctx.createDelay(0.1);
  delay.delayTime.value = 0.02;
  input.connect(delay);
  const lfo = (hz) => {
    const o = ctx.createOscillator(), d = ctx.createGain();
    o.frequency.value = hz; d.gain.value = 0;
    o.connect(d).connect(delay.delayTime); o.start();
    return { rate: o.frequency, depth: d.gain };
  };
  const wow = lfo(0.5), flutter = lfo(6.2);
  const output = gain(ctx, 1);
  delay.connect(output);
  const hiss = ctx.createBufferSource();
  hiss.buffer = noiseBuffer(ctx); hiss.loop = true;
  const hissGain = gain(ctx, 0.004, output);
  const hp = filter(ctx, 'highpass', 2500);
  hiss.connect(hp).connect(hissGain); hiss.start();
  return {
    input, output,
    set(v, t, tc) {
      wow.rate.setTargetAtTime(v.wowHz, t, tc);
      wow.depth.setTargetAtTime(v.wowMs / 1000, t, tc);
      flutter.rate.setTargetAtTime(v.flutterHz, t, tc);
      flutter.depth.setTargetAtTime(v.flutterMs / 1000, t, tc);
      hissGain.gain.setTargetAtTime(v.hiss * 0.5, t, tc);
    },
  };
}

function tapeStage(ctx, worklet) {
  if (!worklet) return fallbackTape(ctx);
  const node = new AudioWorkletNode(ctx, 'tape-processor', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
  return {
    input: node, output: node,
    set(v, t, tc) { for (const [k, val] of Object.entries(v)) node.parameters.get(k)?.setTargetAtTime(val, t, tc); },
  };
}

function chain(ctx, worklet, out) {
  const premix = gain(ctx, 1);
  const backing = gain(ctx, 1, premix);
  const melody = gain(ctx, 1, premix);
  const tape = tapeStage(ctx, worklet);
  const direct = gain(ctx, 1, tape.input);
  premix.connect(direct);
  const hp = filter(ctx, 'highpass', 40), lp = filter(ctx, 'lowpass', 11000);
  tape.output.connect(hp).connect(lp).connect(out);
  return { premix, backing, melody, tape, direct, hp, lp };
}

export function createDegrader(ctx, track, { rng, destination, copyDestination, worklet = true }) {
  const out = gain(ctx, 1);          // degraded sum
  const clean = gain(ctx, 0);        // the clear flash bypasses everything
  const degraded = gain(ctx, 1);
  const ducker = gain(ctx, 1);
  const splitter = ctx.createChannelSplitter(2), merger = ctx.createChannelMerger(2);
  const left = gain(ctx, 1), right = gain(ctx, 1);
  out.connect(degraded).connect(ducker);
  clean.connect(ducker);
  ducker.channelCount = 2; ducker.channelCountMode = 'explicit';
  ducker.connect(splitter);
  splitter.connect(left, 0).connect(merger, 0, 0);
  splitter.connect(right, 1).connect(merger, 0, 1);
  merger.connect(destination);

  const dry = gain(ctx, 1, out);
  const send = gain(ctx, 1);
  const main = chain(ctx, worklet, send);
  main.premix.connect(clean);
  const shaper = ctx.createWaveShaper();
  send.connect(shaper);
  shaper.connect(dry);

  const wetBus = gain(ctx, 1, out);
  const rooms = {};
  for (const [secs, decay] of [[2, 2.2], [6, 2.6], [8, 1.4]]) {
    const conv = ctx.createConvolver();
    conv.buffer = impulse(ctx, secs, decay);
    const g = gain(ctx, 0, conv);
    shaper.connect(g);
    conv.connect(wetBus);
    rooms[secs] = g;
  }
  // "freeze": the room tail feeds itself, always below unity
  const hold = ctx.createDelay(2); hold.delayTime.value = 1.3;
  const feedback = gain(ctx, 0, hold);
  wetBus.connect(hold);
  const holdTone = filter(ctx, 'lowpass', 1500);
  hold.connect(holdTone);
  holdTone.connect(feedback);
  const holdOut = gain(ctx, 0, out);
  holdTone.connect(holdOut);

  const grains = gain(ctx, 0, main.hp);
  const drone = gain(ctx, 0, out);
  for (const f of [43.7, 44.4, 65.9]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lpf = filter(ctx, 'lowpass', 240);
    o.connect(lpf).connect(gain(ctx, 0.35, drone)); o.start();
  }
  const noise = gain(ctx, 0, out);
  const nz = ctx.createBufferSource(); nz.buffer = noiseBuffer(ctx); nz.loop = true;
  const band = filter(ctx, 'bandpass', 900);
  nz.connect(band).connect(gain(ctx, 0.5, noise)); nz.start();

  // the false station: same bars, one anomaly, through its own tape
  const copyOut = gain(ctx, 0, copyDestination || destination);
  const copy = chain(ctx, worklet, copyOut);
  const whisper = (at, dur, level) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 1); src.loop = true;
    const f = filter(ctx, 'bandpass', 2300); f.Q.value = 4;
    const g = gain(ctx, 0, copyOut);
    // syllables
    for (let t = 0.05; t < dur - 0.1; t += 0.17 + ((t * 7.3) % 0.12)) {
      g.gain.setValueAtTime(0.001, at + t);
      g.gain.linearRampToValueAtTime(level * 0.5, at + t + 0.05);
      g.gain.linearRampToValueAtTime(0.001, at + t + 0.14);
      f.frequency.setValueAtTime(1500 + ((t * 977) % 1600), at + t);
    }
    src.connect(f).connect(g);
    src.start(at); src.stop(at + dur);
  };

  let params = { ...STAGES[0] };
  let stage = 1;
  let fidelity = 100;
  let rampLeft = 0;
  let satNow = -1;
  const looper = createLooper(ctx, track, {
    rng: rng.fork('looper'), main, copy: { backing: copy.backing, melody: copy.melody, whisper }, params: () => params,
  });

  function setSat(s) {
    if (Math.abs(s - satNow) < 0.02) return;
    satNow = s;
    const n = 512, curve = new Float32Array(n), drive = 1 + s * 2.5;
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      // unity gain for quiet signal: wear squashes the peaks, it never turns the record up
      curve[i] = s <= 0.001 ? x : Math.tanh(x * drive) / drive;
    }
    shaper.curve = curve;
  }

  function setTargets(p, rampSec = STAGE_RAMP) {
    params = p;
    const v = nodeValues(p);
    const t = ctx.currentTime;
    const tc = Math.max(0.01, rampSec / 4);
    const to = (param, val) => { param.cancelScheduledValues(t); param.setTargetAtTime(val, t, tc); };
    for (const c of [main, copy]) {
      to(c.lp.frequency, v.lp); to(c.hp.frequency, v.hp); to(c.melody.gain, v.melody);
      c.tape.set(v.tape, t, tc);
    }
    to(main.direct.gain, v.direct);
    to(dry.gain, v.dry);
    for (const s of [2, 6, 8]) to(rooms[s].gain, v.wet[s]);
    to(feedback.gain, v.freeze);
    to(holdOut.gain, v.freeze);
    to(drone.gain, v.drone * 0.5);
    to(noise.gain, v.noise);
    to(grains.gain, v.grainGain);
    setSat(p.sat);
  }

  // grains: short Hann-windowed slices of the same recording, smeared in time
  let grainAt = 0;
  let voices = 0;
  const windowCurve = Float32Array.from({ length: 33 }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / 32));
  const grainRng = rng.fork('grains');
  function scheduleGrains(horizon) {
    if (params.grain <= 0.02) { grainAt = horizon; return; }
    if (grainAt < ctx.currentTime) grainAt = ctx.currentTime;
    const offline = typeof ctx.startRendering === 'function';
    while (grainAt < horizon) {
      const dur = grainRng.float(0.08, 0.2);
      if (offline || voices < MAX_GRAINS) {
        const buf = grainRng.chance(params.melodyDb < -6 ? 0.25 : 0.5) ? track.stems.melody : track.stems.backing;
        if (buf) {
          const src = ctx.createBufferSource(); src.buffer = buf;
          src.playbackRate.value = Math.pow(2, params.cents / 1200);
          const g = ctx.createGain(); g.gain.value = 0;
          g.gain.setValueCurveAtTime(windowCurve, grainAt, dur);
          src.connect(g).connect(grains);
          const offset = (looper.position + grainRng.float(-2, 2) + buf.duration) % buf.duration;
          src.start(grainAt, offset, dur + 0.01);
          voices++;
          src.onended = () => { voices--; g.disconnect(); };
        }
      }
      grainAt += 0.11 / Math.max(0.15, params.grain);
    }
  }

  // Stage V: now and then, two seconds of the song as it used to be
  const flashRng = rng.fork('flash');
  let flashIn = flashRng.float(...FLASH.every);
  function flash(seconds = FLASH.seconds) {
    const t = ctx.currentTime;
    clean.gain.cancelScheduledValues(t);
    degraded.gain.cancelScheduledValues(t);
    clean.gain.setTargetAtTime(dbToGain(FLASH.db), t, 0.08);
    degraded.gain.setTargetAtTime(0.12, t, 0.08);
    clean.gain.setTargetAtTime(0, t + seconds, 0.2);
    degraded.gain.setTargetAtTime(1, t + seconds, 0.2);
  }

  setTargets(params, 0.04);

  return {
    looper,
    get params() { return params; },
    setTargets,
    // lerp this stage toward the next, 0..1
    setFidelityBlend(t, ramp = 1) {
      const a = STAGES[stage - 1], b = STAGES[stage];
      setTargets(b ? mixParams(a, b, t) : { ...a }, ramp);
    },
    follow(nextStage, nextFidelity) {
      const changed = nextStage !== stage;
      if (!changed && Math.abs(nextFidelity - fidelity) < 0.5) return;
      stage = nextStage;
      fidelity = nextFidelity;
      if (changed) rampLeft = STAGE_RAMP;
      setTargets(stageParams(stage, fidelity), Math.max(1, rampLeft));
    },
    // dt-driven housekeeping; call often
    update(dt) {
      rampLeft = Math.max(0, rampLeft - dt);
      if (params.flash > 0.5) {
        flashIn -= dt;
        if (flashIn <= 0) { flashIn = flashRng.float(...FLASH.every); flash(); }
      }
    },
    schedule(horizon = ctx.currentTime + 0.1) { looper.scheduleUntil(horizon); scheduleGrains(horizon); },
    flash,
    setAnomaly: (a, strength) => looper.setAnomaly(a, strength),
    copyLevel(v) { copyOut.gain.setTargetAtTime(v, ctx.currentTime, 0.06); },
    level(v, tc = 0.06) {
      out.gain.setTargetAtTime(v, ctx.currentTime, tc);
      main.premix.gain.setTargetAtTime(1, ctx.currentTime, tc);
    },
    duck(db, tc = 0.2) { ducker.gain.setTargetAtTime(dbToGain(db), ctx.currentTime, tc); },
    cut(tc = 0.02) {
      ducker.gain.setTargetAtTime(0, ctx.currentTime, tc);
      copyOut.gain.setTargetAtTime(0, ctx.currentTime, tc);
    },
    muteLeft(on) { left.gain.setTargetAtTime(on ? 0 : 1, ctx.currentTime, 0.08); },
    stop() { looper.stop(); },
  };
}
