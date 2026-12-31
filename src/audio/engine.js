// Core Web Audio graph, plus the manifest of committed audio files. Anything
// not listed in the manifest is synthesized, so the game is complete without
// a single file.

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.manifest = { voice: [], sfx: [], music: [] };
    this._buffers = new Map();
    this._started = false;
  }

  async loadManifest() {
    try {
      const r = await fetch('./audio/manifest.json');
      if (r.ok) Object.assign(this.manifest, await r.json());
    } catch { /* no files yet: synth everything */ }
  }

  start() {
    if (this._started) return;
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    // a gentle limiter: nothing in this game is allowed to jump out at you
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.ratio.value = 8;
    comp.attack.value = 0.005;
    this.deadAirGate = ctx.createGain();
    this.master.connect(comp).connect(this.deadAirGate).connect(ctx.destination);

    // the whine bypasses the limiter and reverb; it is capped where it is made
    this.raw = this.deadAirGate;

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(1.8, 2.4);
    this.revGain = ctx.createGain();
    this.revGain.gain.value = 0.3;
    this.reverb.connect(this.revGain).connect(this.master);

    const bus = (g, wet) => {
      const n = ctx.createGain();
      n.gain.value = g;
      n.connect(this.master);
      if (wet) {
        const send = ctx.createGain();
        send.gain.value = wet;
        n.connect(send).connect(this.reverb);
      }
      return n;
    };
    this.room = bus(1, 0.7);    // sounds physically in the house
    this.song = bus(0.9, 0.5);  // the lullaby
    this.voice = bus(1, 0.2);
    this.noiseBuf = this._noise(3);
    this._started = true;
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
    const len = Math.max(1, Math.floor(rate * seconds));
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // dead air: the room gets smaller as the tape wears
  setRoomSize(seconds, wet) {
    if (!this.ctx) return;
    if (Math.abs((this._roomSize ?? 1.8) - seconds) > 0.05) {
      this._roomSize = seconds;
      this.reverb.buffer = this._impulse(seconds, 2.4);
    }
    this.revGain.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.8);
  }

  // true silence for `seconds`, cut rather than faded
  deadAir(seconds = 3) {
    if (!this.ctx) return;
    const g = this.deadAirGate.gain;
    const t = this.ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.setValueAtTime(0, t + seconds);
    g.linearRampToValueAtTime(1, t + seconds + 0.4);
  }

  noise(loop = true) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = loop;
    return s;
  }

  panned(pan, dest) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(dest);
    return p;
  }

  // a manifest entry is an id (an .mp3) or a file name with its extension
  file(kind, id) {
    const hit = this.manifest[kind]?.find((f) => f === id || f.startsWith(`${id}.`));
    return hit ? `./audio/${kind}/${hit === id ? `${id}.mp3` : hit}` : null;
  }

  has(kind, id) { return this.file(kind, id) !== null; }

  buffer(path) {
    let p = this._buffers.get(path);
    if (!p) {
      p = fetch(path)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((ab) => this.ctx.decodeAudioData(ab))
        .catch(() => null);
      this._buffers.set(path, p);
    }
    return p;
  }

  play(buf, dest, { rate = 1, gain = 1, when = 0, offset = 0 } = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(dest);
    src.start(this.ctx.currentTime + when, offset);
    return src;
  }

  now() { return this.ctx ? this.ctx.currentTime : 0; }
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }

  // the recorded lullaby, tracked so nobody hums or talks over it. `gain` is
  // null for the synth fallback (already scheduled; it can be marked but not
  // ducked).
  setArrangement(gain, level, until, since = 0) { this.arrangement = { gain, level, until, since }; }
  duckArrangement(factor) {
    const a = this.arrangement;
    if (a?.gain) a.gain.gain.setTargetAtTime(a.level * factor, this.now(), 0.25);
  }
  arrangementActive() { return !!this.arrangement && this.now() < this.arrangement.until; }
}

export const audio = new AudioEngine();
