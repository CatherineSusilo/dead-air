// Bar-aware playback. Each bar the seeded looper decides: play on, repeat,
// skip, shatter into fragments, or drop out. The false station follows the
// very same decisions and differs only by its one anomaly.

export const FADE = 0.015;
export const LOOKAHEAD = 0.1;

export const emptyLoopState = () => ({ bar: -1, queue: [], fresh: 0 });

// Pure. Returns { kind, bar, segments: [{offset, dur, at, gain}] } where
// offsets and times are in buffer seconds and `at` is relative to the slot.
export function decideBar(rng, p, st, { bars, barSeconds }) {
  let kind = 'next';
  let bar;
  if (st.queue.length) {
    bar = st.queue.shift();
    kind = 'repeat';
  } else if (st.bar >= 0 && st.fresh >= 2 && rng.chance(p.repeatP)) {
    const n = Math.min(st.fresh, rng.int(p.repeatBars[0], p.repeatBars[1]));
    const times = Math.max(1, rng.int(p.repeatTimes[0], p.repeatTimes[1]) - 1);
    const phrase = Array.from({ length: n }, (_, i) => (st.bar - n + 1 + i + bars) % bars);
    for (let k = 0; k < times; k++) st.queue.push(...phrase);
    bar = st.queue.shift();
    kind = 'repeat';
    st.fresh = 0;
  } else {
    let step = 1;
    if (st.bar >= 0 && rng.chance(p.skipP * 0.5)) { step = rng.int(2, 4); kind = 'skip'; }
    bar = (st.bar + step) % bars;
    st.fresh++;
  }
  if (kind !== 'repeat') st.bar = bar;

  let segments = [{ offset: bar * barSeconds, dur: barSeconds, at: 0, gain: 1 }];
  if (kind !== 'repeat' && rng.chance(p.fragmentP * 0.6)) {
    kind = 'fragment';
    segments = [];
    for (let t = 0; t < barSeconds - 0.05;) {
      const dur = Math.min(barSeconds - t, rng.float(0.08, 0.4));
      const offset = rng.float(0, bars * barSeconds - dur);
      segments.push({ offset, dur, at: t, gain: rng.chance(0.18) ? 0 : 1 });
      t += dur;
    }
  } else if (rng.chance(Math.min(0.9, p.dropoutRate * barSeconds))) {
    const gap = rng.float(p.dropMin, p.dropMax) / 1000;
    const start = rng.float(0.1, Math.max(0.11, barSeconds - gap - 0.1));
    const base = segments[0].offset;
    segments = [
      { offset: base, dur: start, at: 0, gain: 1 },
      { offset: base + start + gap, dur: Math.max(0.05, barSeconds - start - gap), at: start + gap, gain: 1 },
    ];
    if (kind === 'next') kind = 'dropout';
  }
  return { kind, bar, segments };
}

// Pure. The one thing wrong with the false station.
export function applyAnomaly(anomaly, decision, count, { bars, barSeconds, beats }, strength = 1) {
  const out = {
    slot: barSeconds, rate: 1, reversed: false, whisper: 0, melody: 'melody',
    segments: decision.segments.map((s) => ({ ...s })),
  };
  switch (anomaly) {
    case 'reverseBar':
      if (count % 2 === 1) {
        out.reversed = true;
        out.segments = [{ offset: (bars - 1 - decision.bar) * barSeconds, dur: barSeconds, at: 0, gain: 1 }];
      }
      break;
    case 'pitchUp':
      out.rate = Math.pow(2, (100 * strength) / 1200);
      break;
    case 'tempoUp': { // faster without a pitch change: each bar is cut short
      const k = 1 + 0.06 * strength;
      out.slot = barSeconds / k;
      out.segments = out.segments
        .filter((s) => s.at < out.slot)
        .map((s) => ({ ...s, dur: Math.min(s.dur, out.slot - s.at) }));
      break;
    }
    case 'whisper':
      out.whisper = 0.5 * strength;
      break;
    case 'dropBeat3': {
      const cut = (barSeconds / beats) * (beats - 1);
      out.segments = out.segments
        .filter((s) => s.at < cut)
        .map((s) => ({ ...s, dur: Math.min(s.dur, cut - s.at) }));
      break;
    }
    case 'organSwap':
      out.melody = 'organ';
      break;
  }
  return out;
}

export function reverseBuffer(ctx, buf) {
  const out = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const a = buf.getChannelData(c), b = out.getChannelData(c);
    for (let i = 0, n = a.length; i < n; i++) b[i] = a[n - 1 - i];
  }
  return out;
}

// Schedules bars on audio-context time. `main` and `copy` are
// { backing, melody, whisper? } destination nodes.
export function createLooper(ctx, track, { rng, main, copy = null, params }) {
  const st = emptyLoopState();
  const reversed = {};
  const live = new Set();
  let nextTime = null;
  let copyNext = null;
  let anomaly = null;
  let strength = 1;
  let count = 0;
  let position = 0; // buffer seconds of the bar now sounding, for the grain layer

  function play(buffer, dest, at, offset, dur, rate, gain) {
    if (!buffer || gain <= 0 || dur <= 0.02) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + FADE);
    const end = at + dur / rate;
    g.gain.setValueAtTime(gain, Math.max(at + FADE, end));
    g.gain.linearRampToValueAtTime(0, Math.max(at + FADE, end) + FADE);
    src.connect(g).connect(dest);
    src.start(at, Math.max(0, offset % buffer.duration));
    src.stop(Math.max(at + FADE, end) + FADE + 0.01);
    live.add(src);
    src.onended = () => { live.delete(src); g.disconnect(); };
  }

  function rev(name) {
    if (!reversed[name] && track.stems[name]) reversed[name] = reverseBuffer(ctx, track.stems[name]);
    return reversed[name];
  }

  function scheduleCopy(decision, at, rate) {
    const a = applyAnomaly(anomaly, decision, count, track, strength);
    for (const s of a.segments) {
      const r = rate * a.rate;
      const t = at + s.at / rate;
      const dur = Math.min(s.dur, (a.slot - s.at)) * a.rate;
      play(a.reversed ? rev('backing') : track.stems.backing, copy.backing, t, s.offset, dur, r, s.gain);
      const mel = track.stems[a.melody] || track.stems.melody;
      play(a.reversed ? rev('melody') : mel, copy.melody, t, s.offset, dur, r, s.gain);
    }
    if (a.whisper && copy.whisper) copy.whisper(at, a.slot / rate, a.whisper);
    return a.slot / rate;
  }

  function scheduleBar(at) {
    const p = params();
    const decision = decideBar(rng, p, st, track);
    const rate = Math.pow(2, p.cents / 1200);
    for (const s of decision.segments) {
      play(track.stems.backing, main.backing, at + s.at / rate, s.offset, s.dur, rate, s.gain);
      play(track.stems.melody, main.melody, at + s.at / rate, s.offset, s.dur, rate, s.gain);
    }
    position = decision.bar * track.barSeconds;
    count++;
    if (anomaly && copy) {
      const start = copyNext === null || copyNext < at - 0.5 ? at : copyNext;
      // a fast copy drifts ahead of the true bar grid; re-seat it when it gets far off
      const dur = scheduleCopy(decision, Math.abs(start - at) > 0.6 ? at : start, rate);
      copyNext = (Math.abs(start - at) > 0.6 ? at : start) + dur;
    }
    return track.barSeconds / rate;
  }

  return {
    get position() { return position; },
    scheduleUntil(horizon) {
      if (nextTime === null || nextTime < ctx.currentTime - 0.5) nextTime = ctx.currentTime + 0.05;
      while (nextTime < horizon) nextTime += scheduleBar(nextTime);
    },
    tick() { this.scheduleUntil(ctx.currentTime + LOOKAHEAD); },
    setAnomaly(a, k = 1) { anomaly = a; strength = k; copyNext = null; count = 0; },
    stop() {
      for (const s of live) { try { s.stop(); } catch { /* already stopped */ } }
      live.clear();
    },
  };
}
