// Sample-level tape damage: wow and flutter through a modulated fractional
// delay, sample-and-hold rate reduction, soft saturation, crackle and hiss.

const BASE = 0.02; // seconds of centre delay

class TapeProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, defaultValue, minValue, maxValue) =>
      ({ name, defaultValue, minValue, maxValue, automationRate: 'k-rate' });
    return [
      p('wowMs', 0.4, 0, 12), p('wowHz', 0.5, 0.05, 6), p('wowRandom', 0, 0, 1),
      p('flutterMs', 0.05, 0, 2), p('flutterHz', 6.2, 4, 10),
      p('hold', 1, 1, 12), p('sat', 0, 0, 1), p('crackle', 2, 0, 40), p('hiss', 0.008, 0, 0.5),
    ];
  }

  constructor() {
    super();
    this.size = Math.ceil(sampleRate * 0.08);
    this.ring = [new Float32Array(this.size), new Float32Array(this.size)];
    this.write = 0;
    this.wow = 0; this.flutter = 0;
    this.wander = 0; this.wanderTo = 0;
    this.held = [0, 0]; this.holdCount = 0;
    this.click = 0; this.clickLp = 0;
    this.pink = [0, 0, 0];
    this.seed = 12345;
  }

  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  process(inputs, outputs, params) {
    const input = inputs[0];
    const output = outputs[0];
    const v = (n) => params[n][0];
    const wowMs = v('wowMs'), flutterMs = v('flutterMs'), rnd = v('wowRandom');
    const dWow = v('wowHz') / sampleRate, dFlutter = v('flutterHz') / sampleRate;
    const hold = v('hold'), sat = v('sat'), hiss = v('hiss');
    const clickP = v('crackle') / sampleRate;
    const decay = Math.exp(-1 / (sampleRate * 0.002));
    const lp = 1 - Math.exp((-2 * Math.PI * 5000) / sampleRate);
    const drive = 1 + sat * 4;

    for (let i = 0; i < output[0].length; i++) {
      this.wow = (this.wow + dWow) % 1;
      this.flutter = (this.flutter + dFlutter) % 1;
      if (this.rand() < dWow * 3) this.wanderTo = this.rand() * 2 - 1;
      this.wander += (this.wanderTo - this.wander) * dWow * 4;
      const mod = wowMs * ((1 - rnd * 0.6) * Math.sin(2 * Math.PI * this.wow) + rnd * this.wander)
        + flutterMs * Math.sin(2 * Math.PI * this.flutter);
      const delay = Math.max(1, (BASE + mod / 1000) * sampleRate);

      if (this.rand() < clickP) this.click = (this.rand() * 2 - 1) * (0.08 + this.rand() * 0.22);
      this.clickLp += (this.click - this.clickLp) * lp;
      this.click *= decay;

      const white = this.rand() * 2 - 1;
      const k = this.pink;
      k[0] = 0.99765 * k[0] + white * 0.099046;
      k[1] = 0.963 * k[1] + white * 0.2965164;
      k[2] = 0.57 * k[2] + white * 1.0526913;
      const noise = (k[0] + k[1] + k[2] + white * 0.1848) * 0.2;

      this.holdCount += 1;
      const sampleNow = this.holdCount >= hold;
      if (sampleNow) this.holdCount -= hold;

      for (let c = 0; c < output.length; c++) {
        const ring = this.ring[c & 1];
        const src = input.length ? input[c % input.length] : null;
        ring[this.write] = src ? src[i] : 0;
        let r = this.write - delay;
        if (r < 0) r += this.size;
        const a = Math.floor(r), f = r - a;
        let s = ring[a] * (1 - f) + ring[(a + 1) % this.size] * f;
        if (sampleNow) this.held[c & 1] = s;
        s = this.held[c & 1];
        if (sat > 0) s = Math.tanh(s * drive) / Math.tanh(drive) * (1 - sat * 0.25);
        output[c][i] = s + this.clickLp + noise * hiss;
      }
      this.write = (this.write + 1) % this.size;
    }
    return true;
  }
}

registerProcessor('tape-processor', TapeProcessor);
