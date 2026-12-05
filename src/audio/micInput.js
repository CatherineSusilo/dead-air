// Optional real microphone. Off by default. Only a loudness number is worked
// out, in this page: nothing is recorded, stored or sent anywhere.

export const CALIBRATE_SECONDS = 5;

export const rmsToDb = (rms) => 20 * Math.log10(Math.max(rms, 1e-6));

export function createMicInput() {
  let ctx = null, stream = null, analyser = null, data = null;
  let baseline = null;
  let samples = null;

  function level() {
    if (!analyser) return -120;
    analyser.getFloatTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
    return rmsToDb(Math.sqrt(sum / data.length));
  }

  return {
    get enabled() { return !!analyser && baseline !== null; },
    get calibrating() { return samples !== null; },
    async open(audioCtx) {
      if (analyser) return true;
      if (!navigator.mediaDevices?.getUserMedia) return false;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } });
      } catch {
        return false;
      }
      ctx = audioCtx;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      data = new Float32Array(analyser.fftSize);
      ctx.createMediaStreamSource(stream).connect(analyser); // never routed to the speakers
      return true;
    },
    // five quiet seconds set the floor
    calibrate() {
      baseline = null;
      samples = [];
      return new Promise((resolve) => {
        const timer = setInterval(() => {
          if (!analyser) { clearInterval(timer); samples = null; return resolve(null); }
          samples.push(level());
          if (samples.length >= CALIBRATE_SECONDS * 20) {
            clearInterval(timer);
            samples.sort((a, b) => a - b);
            baseline = samples[Math.floor(samples.length * 0.7)];
            samples = null;
            resolve(baseline);
          }
        }, 50);
      });
    },
    // dB over the calibrated quiet room
    over() { return this.enabled ? Math.max(0, level() - baseline) : 0; },
    close() {
      stream?.getTracks().forEach((t) => t.stop());
      stream = analyser = null;
      baseline = null;
    },
  };
}
