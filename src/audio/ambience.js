// The present-day room tone: fridge, kitchen clock, road, the monitor's hiss,
// the whine from the drawer, and the hum under it all that is really him.
// Wear shrinks the room: layers drop out one at a time (dead air).
import { audio } from './engine.js';
import { bed } from './synth.js';
import { humNote, hum, humRun, loadHums } from './song.js';
import { songStage } from '../game/state.js';

const WHINE_HZ = 17000;
const MONITOR_AT = [-0.55, 1.4, -2.66];   // the baby monitor on the piano, in room coordinates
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
    // everything the monitor carries comes out of the monitor itself: a small
    // plastic speaker on the piano, so it is placed in the room (turn your head
    // and it stays where it is), thin and a little overdriven, riding a radio
    // link that wavers and drops out. it should sound like interference
    this.monitorBus = c.createGain();
    const hp = c.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 260; hp.Q.value = 0.7;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3300; lp.Q.value = 0.9;
    const drive = c.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) { const x = (i / (curve.length - 1)) * 2 - 1; curve[i] = Math.tanh(3.2 * x) * 0.9; }
    drive.curve = curve;
    const flutter = c.createGain();
    flutter.gain.value = 0.86;
    const lfo = c.createOscillator(), lfoDepth = c.createGain();
    lfo.frequency.value = 6.3; lfoDepth.gain.value = 0.11;
    lfo.connect(lfoDepth).connect(flutter.gain);
    lfo.start();
    this.linkGain = c.createGain();   // dips for a moment when the link drops
    // placed by hand, not by the browser's 3D panner (too gentle to notice): where the
    // monitor is relative to your head sets the pan, the level and how muffled it is
    this.speakerLP = c.createBiquadFilter();
    this.speakerLP.type = 'lowpass'; this.speakerLP.frequency.value = 3300; this.speakerLP.Q.value = 0.7;
    this.speakerGain = c.createGain();
    this.speakerPan = c.createStereoPanner();
    this.monitorBus.connect(hp).connect(lp).connect(drive).connect(flutter).connect(this.linkGain).connect(this.speakerLP).connect(this.speakerGain).connect(this.speakerPan).connect(audio.room);
    this.hissBed = bed(this.monitorBus, { type: 'bandpass', freq: 2400, q: 0.4, gain: 0 });
    // his hum has a fader of its own, so it can drop out when he talks
    this.humBus = c.createGain();
    this.humBus.connect(this.monitorBus);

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
    loadHums();
  }

  // a clean cut to the whine: the new battery clicking in
  endWhine() { this.whineLevel = 0; if (this.whineGain) this.whineGain.gain.value = 0; }

  // make the monitor hum a given phrase now (the door route's call), in his
  // own voice on the notes. he never sings over the lullaby already playing
  callPhrase(i, { gain = 0.17, upTo } = {}) {
    if (!this.on || audio.arrangementActive() || this.talking()) return 0;
    this.humBus.gain.setTargetAtTime(1, audio.now(), 0.05);
    const dur = hum('dad', i, { dest: this.humBus, gain: (gain / 0.17) * 0.6, upTo });
    this._humUntil = audio.now() + dur;
    this._humT = 24;
    this.onHum?.(dur);
    return dur;
  }

  // a hum scheduled straight onto the monitor bus: light it for as long as it runs
  lit(dur) {
    this._humUntil = Math.max(this._humUntil, audio.now() + dur);
    this.onHum?.(dur);
    return dur;
  }

  // he is talking for the next `sec` seconds: no humming over himself, and a
  // hum already going fades out from under the words
  speaking(sec) {
    if (!this.on) return;
    this._quietUntil = audio.now() + sec;   // the latest word on it wins
    this.humBus.gain.setTargetAtTime(0, audio.now(), 0.12);
    this._humUntil = Math.min(this._humUntil, audio.now());
  }
  talking() { return audio.now() < (this._quietUntil ?? 0); }

  syllable() {
    // the name in the static: one vowel from the earliest take, buried
    if (!this.on) return;
    if (audio.has('voice', 'name_syllable')) {
      audio.buffer(audio.file('voice', 'name_syllable')).then((b) => b && audio.play(b, this.monitorBus, { gain: 0.25 }));
    } else {
      humNote('A4', 0, 0.5, { gain: 0.025, dest: this.monitorBus, low: true, hoarse: 1.4 });
    }
  }

  // the player's head: where the monitor is, relative to it, is what is heard.
  // straight ahead it is clear and centred; off to one side it swings hard to
  // that ear; behind you it is dull and low, the way a sound is through the back
  // of your own head
  listen(cam) {
    if (!this.on) return;
    const e = cam.matrixWorld.elements, p = cam.position, now = audio.now();
    const vx = MONITOR_AT[0] - p.x, vy = MONITOR_AT[1] - p.y, vz = MONITOR_AT[2] - p.z;
    const d = Math.hypot(vx, vy, vz) || 1;
    const right = (vx * e[0] + vy * e[1] + vz * e[2]) / d;      // + : to your right
    const ahead = (-vx * e[8] - vy * e[9] - vz * e[10]) / d;    // + : in front of you
    const front = 0.5 + 0.5 * ahead;                            // 0 behind .. 1 dead ahead
    this.speakerPan.pan.setTargetAtTime(Math.max(-1, Math.min(1, right * 1.25)), now, 0.04);
    this.speakerLP.frequency.setTargetAtTime(500 + 2800 * front * front, now, 0.05);
    this.speakerGain.gain.setTargetAtTime(2 * (0.3 + 0.7 * front) / (1 + 0.45 * Math.max(0, d - 1)), now, 0.05);   // x2: the drop with distance would otherwise make him too quiet from the middle of the room
  }

  // a short scrap of static on the monitor's own link
  _burst(sec, gain) {
    const c = audio.ctx, src = audio.noise(false), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 2600; f.Q.value = 1.2;
    g.gain.setValueAtTime(gain, audio.now());
    g.gain.exponentialRampToValueAtTime(0.0001, audio.now() + sec);
    src.connect(f).connect(g).connect(this.monitorBus);
    src.start(audio.now(), Math.random() * 2); src.stop(audio.now() + sec + 0.02);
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
    if (this.humming && live && this.monitorOn && stage < 6 && !audio.arrangementActive() && !this.talking()) {
      this._humT -= dt;
      if (this._humT <= 0) {
        // he rarely gets all the way through: the first phrase, two, the
        // whole first verse, or he loses it partway — each one sung through
        // in one breath, never the same one twice running
        const runs = ['p0', 'run0x', 'run01', 'run01', 'run012', 'run01x'].filter((r) => r !== this._lastRun);
        const run = (this._lastRun = runs[Math.floor(Math.random() * runs.length)]);
        const gain = this.humLoud ? 0.9 : 0.35;
        this.humBus.gain.setTargetAtTime(1, audio.now(), 0.05);
        const dur = (run !== 'p0' && humRun(run, { dest: this.humBus, gain })) || hum('dad', 0, { dest: this.humBus, gain });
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
    // interference on the link: more of it while he hums, more as the tape wears;
    // now and then the link drops out for a breath
    if (live && this.monitorOn) {
      const load = (humNow ? 1 : 0.35) * (1 + s.wear / 60);
      if (Math.random() < dt * 2.2 * load) this._burst(0.02 + Math.random() * 0.05, 0.05 + Math.random() * 0.05);
      if (humNow && Math.random() < dt * 0.9 * (1 + s.wear / 80)) {
        const t = audio.now(), len = 0.05 + Math.random() * 0.09;
        this.linkGain.gain.cancelScheduledValues(t);
        this.linkGain.gain.setValueAtTime(1, t);
        this.linkGain.gain.linearRampToValueAtTime(0.12, t + 0.012);
        this.linkGain.gain.linearRampToValueAtTime(1, t + len);
      }
    }
    const wob = () => 0.7 + Math.random() * 0.3;
    this.meter.hum = humNow ? wob() * (this.humLoud ? 0.9 : 0.35) : 0;
    this.meter.whine = whine * 0.8;
    this.meter.hiss = live && this.monitorOn && !silent ? 0.2 * wob() : 0;
  }
}
