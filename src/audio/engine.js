// Audio context, compressor, impulse reverb, the eight buses and world-space HRTF panners.
// Sliders: master, effects, voices. Effects = player, ui, room. Voices = real, sunk, its, it, reader.

const BUSES = ['real', 'sunk', 'its', 'it', 'player', 'ui', 'reader', 'room'];
const EFFECT_BUSES = new Set(['player', 'ui', 'room']);

class Engine {
  constructor() { this.ctx = null; this.bus = {}; this.vol = { master: 0.9, effects: 1, voices: 1 }; this.mono = false; }

  start(inject = null) {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = (this.ctx = inject ?? new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain(); this.master.gain.value = this.vol.master;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6; comp.knee.value = 12;
    this.master.connect(comp).connect(ctx.destination);
    this.effects = ctx.createGain(); this.voices = ctx.createGain();
    this.effects.gain.value = this.vol.effects; this.voices.gain.value = this.vol.voices;
    this.effects.connect(this.master); this.voices.connect(this.master);
    for (const n of BUSES) { const g = (this.bus[n] = ctx.createGain()); g.connect(EFFECT_BUSES.has(n) ? this.effects : this.voices); }
    // the flat's reverb: only lines that are real (and WALLS real) send into it
    this.revIn = ctx.createGain();
    this.reverb = ctx.createConvolver(); this.reverb.buffer = this._impulse(1.6, 2.2);
    this.revReturn = ctx.createGain(); this.revReturn.gain.value = 0.5;
    this.revIn.connect(this.reverb).connect(this.revReturn).connect(this.bus.room);
    this.noiseBuf = this._noise(2);
    this.setMono(this.mono);
  }

  setMono(on) {
    this.mono = on;
    if (!this.master) return;
    this.master.channelCount = on ? 1 : 2; this.master.channelCountMode = on ? 'explicit' : 'max';
  }
  setVolume(which, v) { this.vol[which] = v; const n = this[which]; if (n) n.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }

  _noise(sec) {
    const len = Math.floor(this.ctx.sampleRate * sec), b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  _impulse(sec, decay) {
    const len = Math.floor(this.ctx.sampleRate * sec), b = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** decay; }
    return b;
  }
  noiseSource(loop = true) { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = loop; return s; }

  // A world-space HRTF panner. pos = [x, y, z] or a Vector3.
  spatial(pos, { ref = 1, rolloff = 1.2 } = {}) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = rolloff; p.maxDistance = 40;
    this.place(p, pos);
    return p;
  }
  place(p, pos) {
    const [x, y, z] = Array.isArray(pos) ? pos : [pos.x, pos.y, pos.z];
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
  }
  setListener(pos, fwd, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else { l.setPosition(pos.x, pos.y, pos.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
  }
  // a new flat gets a clean graph: nothing from the last one keeps sounding
  reset() { this.ctx?.close?.(); this.ctx = null; this.bus = {}; this.start(); }
  // Surfacing: everything cuts for `sec`, then returns.
  duck(sec) { const g = this.master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.02); g.setTargetAtTime(this.vol.master, t + sec, 0.15); }
  pause() { this.ctx?.suspend(); }
  resume() { this.ctx?.resume(); }
}

export const audio = new Engine();
export const db = (d) => 10 ** (d / 20);
