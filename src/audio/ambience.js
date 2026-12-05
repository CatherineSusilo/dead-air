// The present-day room tone: fridge, kitchen clock, road, the monitor's hiss,
// the whine from the drawer, and the hum under it all that is really him.
// Wear shrinks the room: layers drop out one at a time (dead air).
import { audio } from './engine.js';
import { bed } from './synth.js';
import { playPhrase, playArrangement, humNote } from './song.js';
import { songStage } from '../game/state.js';
import { PHRASES } from '../story/lullaby.js';

const WHINE_HZ = 17000;
export const WHINE_CAP = 0.012;   // hard ceiling: most adults can't hear it, so it must never be loud

export class Ambience {
  constructor() {
    this.on = false;
    this.present = true;        // false during flashbacks
    this.monitorOn = true;
    this.humming = true;        // he is there from minute one
    this.humLoud = false;       // after the reframe
    this.whineLevel = 1;        // 1, 0.8 (aids switched off) or 0 (new cells)
    this.tvCovered = false;
    this.radioOff = false;
    this.meter = { hum: 0, whine: 0, hiss: 0 };  // the visual twin
    this.onHum = null;
    this.onDeadAir = null;
    this._dead = false;
    this._humT = 6;
    this._tickT = 0;
    this._nameT = 20;
    this._humUntil = 0;
    this._stage = 1;            // songStage(wear): the hum decays as the tape wears
  }

  start() {
    if (this.on || !audio.ctx) return;
    const c = audio.ctx;
    this.out = c.createGain();
    this.out.connect(audio.room);

    this.road = bed(this.out, { type: 'lowpass', freq: 160, gain: 0 });
    this.static = bed(this.out, { type: 'highpass', freq: 5200, gain: 0 });
    this.monitorBus = c.createGain();
    const band = c.createBiquadFilter();
    band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.35;
    this.monitorBus.connect(band).connect(audio.panned(-0.15, audio.room));
    this.hissBed = bed(this.monitorBus, { type: 'bandpass', freq: 2400, q: 0.4, gain: 0 });

    this.fridgeGain = c.createGain();
    this.fridgeGain.gain.value = 0;
    this.fridgeGain.connect(this.out);
    for (const [f, g] of [[98, 1], [196, 0.3]]) {
      const o = c.createOscillator();
      const og = c.createGain();
      o.frequency.value = f; og.gain.value = g;
      o.connect(og).connect(this.fridgeGain);
      o.start();
    }

    this.whine = c.createOscillator();
    this.whine.frequency.value = WHINE_HZ;
    this.whineGain = c.createGain();
    this.whineGain.gain.value = 0;
    this.whine.connect(this.whineGain).connect(audio.raw);
    this.whine.start();
    this.on = true;
  }

  // a clean cut to the whine: the new battery clicking in
  endWhine() { this.whineLevel = 0; if (this.whineGain) this.whineGain.gain.value = 0; }

  // make the monitor hum a given phrase now (the door route's call). `exact`
  // keeps every note for Answer Keys; otherwise he goes flat as the night wears.
  // he never sings over the lullaby already playing
  callPhrase(i, { gain = 0.17, upTo, exact = false } = {}) {
    if (!this.on || audio.arrangementActive()) return 0;
    let dur;
    if (i === 0 && audio.has('music', 'dad_hum_p1')) {
      playArrangement({ file: 'dad_hum_p1', dest: this.monitorBus, level: 0.5 });
      dur = 5.64;
    } else {
      dur = playPhrase(i, { dest: this.monitorBus, gain, hoarse: 0.35 + this._stage * 0.08, upTo, stage: exact ? 1 : Math.min(this._stage, 4) });
    }
    this._humUntil = audio.now() + dur;
    this._humT = 24;
    this.onHum?.(dur);
    return dur;
  }

  syllable() {
    // the name in the static: one vowel from the earliest take, buried
    if (!this.on) return;
    if (audio.has('voice', 'name_syllable')) {
      audio.buffer(audio.file('voice', 'name_syllable')).then((b) => b && audio.play(b, this.monitorBus, { gain: 0.25 }));
    } else {
      humNote('A4', 0, 0.5, { gain: 0.025, dest: this.monitorBus, low: true, hoarse: 1.4 });
    }
  }

  update(dt, s) {
    if (!this.on) return;
    const stage = songStage(s.wear);
    this._stage = stage;
    const live = this.present ? 1 : 0;
    const silent = stage >= 6;
    this.road.set(live * (stage < 3 ? 0.05 : 0));
    this.fridgeGain.gain.setTargetAtTime(live * (stage < 4 ? 0.016 : 0), audio.now(), 0.5);
    this.static.set(live * (this.tvCovered || this.radioOff ? 0.001 : 0.006 + s.wear * 0.00007));
    this.hissBed.set(live && this.monitorOn ? 0.02 + s.wear * 0.00035 : 0, 0.2);
    audio.setRoomSize(1.8 - (stage - 1) * 0.3 + (s.aids ? 0.35 : 0), 0.3 - (stage - 1) * 0.045 + (s.aids ? 0.08 : 0));

    const whine = live && this.monitorOn ? this.whineLevel : 0;
    this.whineGain.gain.setTargetAtTime(Math.min(WHINE_CAP, WHINE_CAP * whine), audio.now(), 0.05);

    this._tickT -= dt;
    if (this._tickT <= 0) {
      this._tickT = 1;
      if (live && stage < 5) {
        const src = audio.noise(false);
        const f = audio.ctx.createBiquadFilter();
        f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 5;
        const g = audio.ctx.createGain();
        g.gain.setValueAtTime(0.025, audio.now());
        g.gain.exponentialRampToValueAtTime(0.0001, audio.now() + 0.03);
        src.connect(f).connect(g).connect(this.out);
        src.start(); src.stop(audio.now() + 0.05);
      }
    }

    // five low notes, then silence, then five low notes again — but never
    // while the recorded lullaby is already playing
    if (this.humming && live && this.monitorOn && stage < 6 && !audio.arrangementActive()) {
      this._humT -= dt;
      if (this._humT <= 0) {
        let dur;
        if (audio.has('music', 'dad_hum')) {
          dur = playArrangement({ file: 'dad_hum', dest: this.monitorBus, level: this.humLoud ? 0.9 : 0.3 });
        } else {
          const upTo = Math.min(PHRASES[0].length, 5);
          dur = playPhrase(0, { dest: this.monitorBus, gain: this.humLoud ? 0.13 : 0.022, hoarse: 0.3 + stage * 0.08, upTo, stage });
        }
        this._humUntil = audio.now() + dur;
        this._humT = 20 + dur;
        this.onHum?.(dur);
      }
    }

    if (stage >= 6 && live) {
      if (!this._dead) {
        this._dead = true;
        audio.deadAir(3);
        this.onDeadAir?.();
      }
      this._nameT -= dt;
      if (this._nameT <= 0) { this._nameT = 26; this.syllable(); }
    }

    const humNow = audio.now() < this._humUntil;
    const wob = () => 0.7 + Math.random() * 0.3;
    this.meter.hum = humNow ? wob() * (this.humLoud ? 0.9 : 0.35) : 0;
    this.meter.whine = whine * 0.8;
    this.meter.hiss = live && this.monitorOn && !silent ? 0.2 * wob() : 0;
  }
}
