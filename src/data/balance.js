// Every shared tunable. Starting values from the spec; changes are logged in
// docs/DECISIONS.md.

export const SHIFT_HOURS = 6;
export const HOUR_SECONDS = { full: 180, short: 90 };
export const CLOCK_LABELS = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM'];
// Endless keeps counting round the clock
export const clockLabel = (hour) => CLOCK_LABELS[hour] || `${((hour + 11) % 12) + 1} ${hour % 24 < 12 ? 'AM' : 'PM'}`;

export const FIDELITY = {
  start: 100,
  passivePerMin: 1.0,
  duelWin: 15,
  duelLoss: 25,
  duelLossFloor: 5,     // losing a duel is never death
  splice: 6,
  warnAt: 15,
};

export const POWER = {
  start: 100,
  idle: 0.02,           // per second
  bolt: 0.2,
  lamp: 0.10,
  record: 0.05,
  burst: 2,             // each
  burstFerrite: 1.4,
  lure: 2,
  fuseRestore: 15,
  outVisitor: [10, 25], // seconds until it walks in
};

// The old ATTENTION meter, now Noise.
export const NOISE = {
  max: 100,
  decay: 5,
  knock: 6,
  bolt: 10,
  burst: 12,
  dirtyPlay: 4,
  micPerDb: 3,          // opt-in mic: noise per dB over baseline
  smearStage: 4,
  smearMult: 1.5,
  tiers: [22, 45, 68, 88],
};

export const TUNER = {
  min: 84.0,
  max: 92.0,
  base: 87.4,
  speed: 0.8,           // MHz per second
  fineSpeed: 0.2,
  width: 0.3,           // clarity falls to zero this far from a carrier
  lockTol: 0.08,
  driftStage: 2,
  driftAmp: 0.22,
  driftPeriod: 75,
};

export const MIC = {
  speed: 85,            // degrees per second
  burstHold: 1.0,
  aimWindow: 20,
  aimWindowLong: 30,    // Long Cord
};

export const TAPES = {
  slots: 6,
  seconds: 8,
  lureCooldown: 12,
  onStationShare: 0.75, // of the recording, to count as the true station
};

export const DIRECTOR = {
  maxFinal: 2,
  lethalGap: 4,
  newThreatHold: 25,
  menaceRise: 12,
  menaceFall: 6,
  menaceHigh: 70,
  menaceHighFor: 25,
  suppress: [8, 12],
  calmBelow: 15,
  calmFor: 40,
  boost: 3,
  boostFor: 20,
  thaw: 2.5,            // a frozen threat resumes with at least this long
};

export const MIN_TELEGRAPH = 2.5;

export const SCORE = {
  hour: 1000,
  perFidelity: 20,
  duel: 1500,
  repel: 100,
  perfectKnock: 50,
  mimicLock: 150,
  cleanHour: 300,
};

// A Full Shift pays out more (more to repel, more fidelity left to a good player),
// so each length has its own ladder. S is a clean win. See docs/BALANCE.md.
export const RANKS = {
  short: [['S', 16500], ['A', 14000], ['B', 11000], ['C', 8000], ['D', 4000], ['F', 0]],
  full:  [['S', 21000], ['A', 18000], ['B', 14000], ['C', 10000], ['D', 5000], ['F', 0]],
};
