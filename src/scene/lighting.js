// Lamp flicker, driven by whether the lamp's line is real (a sunk lamp is exactly 0).
// Lights are never toggled or added at runtime: a changed light count recompiles materials.

export function lampLevel(kind, t) {
  if (kind === 'fluorescent') {
    // hum flicker plus a slow dropout every few seconds
    const drop = Math.sin(t * 1.3) > 0.985 ? 0.25 : 1;
    return (1 + Math.sin(t * 57) * 0.02 + Math.sin(t * 23) * 0.015) * drop;
  }
  return 1 + Math.sin(t * 31) * 0.03; // sodium bulb
}

export const lampIntensity = (base, real, kind, t, flicker = true) =>
  real ? base * (flicker ? lampLevel(kind, t) : 1) : 0;
