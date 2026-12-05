// Core audio engine: the context, the mix buses and the shared generators.
import { place, orientListener } from './spatial.js';

class AudioEngine {
  constructor() {
    this.ctx = null;
    this._started = false;
    this.mono = false;
    this.levels = { master: 0.9, music: 0.9, sfx: 0.9, voice: 0.9 };
    this.scareLevel = 1;
  }

  start() {
    if (this._started) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = ctx;
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14;
    this.comp.ratio.value = 8;
    this.comp.connect(ctx.destination);
    this.master = gain(1, this.comp);

    this.musicBus = gain(1, this.master);
    this.sfxBus = gain(1, this.master);
    this.voiceBus = gain(1, this.master);
    this.scareBus = gain(1, this.master);   // stings, scaled by the jumpscare setting
    this.radioBus = gain(1, this.sfxBus);   // static and receiver noise
    this.roomBus = gain(1, this.sfxBus);    // things physically around the seat
    const micFilter = ctx.createBiquadFilter();
    micFilter.type = 'bandpass'; micFilter.frequency.value = 900; micFilter.Q.value = 0.5;
    micFilter.connect(this.sfxBus);
    this.micBus = gain(1, micFilter);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(1.6, 2.2);
    this.revGain = gain(0.28, this.sfxBus);
    this.reverb.connect(this.revGain);
    this.roomBus.connect(this.reverb);

    this.noiseBuf = this._noise(2);
    this._started = true;
    this.setVolumes(this.levels);
    this.setMono(this.mono);
  }

  setVolumes(levels) {
    Object.assign(this.levels, levels);
    if (!this._started) return;
    const t = this.ctx.currentTime, L = this.levels;
    this.master.gain.setTargetAtTime(L.master, t, 0.03);
    this.musicBus.gain.setTargetAtTime(L.music, t, 0.03);
    this.sfxBus.gain.setTargetAtTime(L.sfx, t, 0.03);
    this.voiceBus.gain.setTargetAtTime(L.voice, t, 0.03);
    this.scareBus.gain.setTargetAtTime(L.sfx * this.scareLevel, t, 0.03);
  }

  setScareLevel(v) { this.scareLevel = v; this.setVolumes({}); }

  setMono(on) {
    this.mono = on;
    if (!this._started) return;
    this.master.channelCount = on ? 1 : 2;
    this.master.channelCountMode = on ? 'explicit' : 'max';
  }

  _noise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _impulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  noiseSource(loop = true) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = loop;
    return s;
  }

  // A seat-relative position: connect into `input`, take `output` to a bus.
  panner(bearing, distance = 1) {
    return place(this.ctx, { bearing, distance, mono: this.mono, reverbSend: this.reverb });
  }

  look(yaw) { if (this._started) orientListener(this.ctx, yaw); }

  // post-compressor mix, for the capture mode
  tap() {
    const dest = this.ctx.createMediaStreamDestination();
    this.comp.connect(dest);
    return dest.stream;
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }
  suspend() { if (this.ctx?.state === 'running') this.ctx.suspend(); }
}

export const audio = new AudioEngine();
