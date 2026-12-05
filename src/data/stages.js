// The six stages of the record: what it sounds like and what wakes up.
// I–III are the same song stuck in loops; IV–VI are smeared fragments.

const S = (o) => ({
  lp: 11000, hp: 40, wowMs: 0.4, wowHz: 0.5, flutterMs: 0.05, flutterHz: 6,
  crackle: 2, hissDb: -42, wet: 0.15, irSeconds: 2, freeze: 0,
  repeatP: 0, repeatBars: [1, 1], repeatTimes: [1, 1], skipP: 0, fragmentP: 0,
  dropoutRate: 0, dropMin: 0, dropMax: 0, cents: 0, grain: 0, sat: 0,
  melodyDb: 0, droneDb: -80, noiseDb: -60, flash: 0, wowRandom: 0,
  ...o,
});

export const STAGE_NAMES = ['Clear Signal', 'Repeating', 'Skipping', 'Smearing', 'Fragments', 'Dead Air'];
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export const STAGES = [
  S({}),
  S({ lp: 7500, hp: 60, wowMs: 0.9, wowHz: 0.45, flutterMs: 0.1, crackle: 4, hissDb: -36, wet: 0.25,
      repeatP: 0.25, repeatBars: [2, 2], repeatTimes: [2, 2], dropoutRate: 0.02, dropMin: 80, dropMax: 200, sat: 0.05 }),
  S({ lp: 5000, hp: 150, wowMs: 1.6, wowHz: 0.35, flutterMs: 0.2, crackle: 7, hissDb: -30, wet: 0.4,
      repeatP: 0.5, repeatTimes: [2, 4], skipP: 0.2, dropoutRate: 0.05, dropMin: 150, dropMax: 400, cents: -15,
      grain: 0.1, sat: 0.1 }),
  S({ lp: 3200, hp: 250, wowMs: 3.0, wowHz: 0.25, wowRandom: 1, flutterMs: 0.4, crackle: 10, hissDb: -24,
      wet: 0.6, irSeconds: 6, repeatP: 0.7, repeatTimes: [2, 4], skipP: 0.3, fragmentP: 0.25,
      dropoutRate: 0.12, dropMin: 200, dropMax: 1000, cents: -60, grain: 0.4, sat: 0.3 }),
  S({ lp: 2000, hp: 300, wowMs: 5.0, wowHz: 0.25, wowRandom: 1, flutterMs: 0.6, crackle: 12, hissDb: -20,
      wet: 0.8, irSeconds: 8, freeze: 0.6, repeatP: 0.7, repeatTimes: [2, 4], skipP: 0.35, fragmentP: 0.55,
      dropoutRate: 0.14, dropMin: 200, dropMax: 1000, cents: -60, grain: 0.75, sat: 0.35,
      melodyDb: -12, droneDb: -14, noiseDb: -18, flash: 1 }),
  S({ lp: 1200, hp: 300, wowMs: 6.0, wowHz: 0.2, wowRandom: 1, flutterMs: 0.7, crackle: 12, hissDb: -18,
      wet: 0.85, irSeconds: 8, freeze: 0.75, repeatP: 0.6, repeatTimes: [2, 3], skipP: 0.3, fragmentP: 0.8,
      dropoutRate: 0.18, dropMin: 300, dropMax: 1000, cents: -80, grain: 1.0, sat: 0.4,
      melodyDb: -24, droneDb: -10, noiseDb: -12 }),
];

export const FLASH = { every: [20, 40], seconds: 2, db: -6 };

// Lowest fidelity that still counts as stage I..V (anything above zero is VI).
export const FIDELITY_FLOORS = [85, 70, 55, 40, 20, 0];

export function fidelityStage(f) {
  const i = FIDELITY_FLOORS.findIndex((floor) => f >= floor);
  return i < 0 ? 6 : i + 1;
}

export const hourStage = (hour) => Math.min(6, hour + 1);

export const STAGE_CARDS = {
  2: 'NEW: answer the pipes — knock back the same count [K]',
  3: 'NEW: the door [hold SPACE] and a false station [tune, then F]',
  4: 'NEW: the song hides you less — every noise counts for more',
  5: 'NEW: something behind you — do nothing while it breathes [hold H]',
  6: 'DEAD AIR IS CLOSE — everything is awake',
};

const lerp = (a, b, t) => a + (b - a) * t;

// DSP parameters for a stage, nudged toward the next one as fidelity runs
// down inside the stage, so the record decays continuously.
export function stageParams(stage, fidelity = 100) {
  const i = Math.min(6, Math.max(1, stage)) - 1;
  const base = STAGES[i];
  const next = STAGES[i + 1];
  if (!next || fidelityStage(fidelity) !== i + 1) return { ...base };
  const top = i === 0 ? 100 : FIDELITY_FLOORS[i - 1];
  const t = Math.min(1, Math.max(0, (top - fidelity) / (top - FIDELITY_FLOORS[i])));
  return mixParams(base, next, t);
}

export function mixParams(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    const x = a[k], y = b[k];
    if (k === 'irSeconds') out[k] = x;                       // impulse length switches, never slides
    else if (Array.isArray(x)) out[k] = (t < 0.5 ? x : y).slice();
    else if (k === 'lp' || k === 'hp') out[k] = x * Math.pow(y / x, t); // even in octaves
    else out[k] = lerp(x, y, t);
  }
  return out;
}
