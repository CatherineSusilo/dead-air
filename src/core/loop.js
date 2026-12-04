// Fixed-step simulation clock. frame(elapsedSeconds) runs as many whole steps
// as fit; render gets the leftover fraction for interpolation.

export function createFixedLoop({ step, render = () => {}, dt = 1 / 60, maxFrame = 0.25 }) {
  let acc = 0;
  return {
    dt,
    frame(elapsed) {
      acc += Math.min(Math.max(elapsed, 0), maxFrame);
      let n = 0;
      while (acc >= dt - 1e-9) { step(dt); acc -= dt; n++; }
      render(Math.max(0, acc) / dt);
      return n;
    },
    reset() { acc = 0; },
  };
}
