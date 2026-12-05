// Threat rules. Bearings are degrees from the seat, 0 = the desk.

export const THREAT_IDS = ['crawler', 'knocker', 'visitor', 'mimic', 'breather'];

export const THREATS = {
  crawler: {
    source: 'vent', bearing: -55, unlockStage: 1,
    interval: 6,
    positions: ['far', 'mid', 'near', 'grille'],
    loudDb: [-30, -22, -14, -6],
    window: 3.5,
    damage: 15,
    leftMute: 20,
    tutorialAt: 25,
    tutorialWindow: 8,
  },
  knocker: {
    source: 'pipes', bearing: 62, unlockStage: 2,
    interval: 9,
    knocks: [2, 5],
    rhythm: [0.34, 0.34, 0.55, 0.8],
    window: 5,
    lateWindow: 4, lateStage: 3,
    settle: 1.2,
    damage: 6,
    fakeStage: 5, fakeChance: 0.3,
    leakSeconds: 60,
  },
  visitor: {
    source: 'door', bearing: -8, unlockStage: 3,
    interval: 5,
    steps: 5,
    speak: 2.0,
    rattle: 2.5,
    leave: [6, 14],
  },
  mimic: {
    source: 'radio', bearing: 0, unlockStage: 3,
    interval: [25, 45],
    drift: 0.6,
    offset: [0.18, 0.4],
    anomalies: ['reverseBar', 'pitchUp', 'tempoUp', 'whisper', 'dropBeat3', 'organSwap'],
    exposureLimit: 4,
    wrongLock: 2.5,
    expire: 28,
    warnBefore: 9,
    damage: 10,
    boost: 2,
    retreat: 30,
  },
  breather: {
    source: 'behind', bearing: 178, unlockStage: 5,
    interval: 14,
    telegraph: 2.5,
    duckAt: 1.0,          // seconds before the hold
    hold: [4, 7],
    noiseLimit: 45,
    micDb: 8,
    grace: 0.35,
  },
};

// AI level per hour on Normal: 12, 1, 2, 3, 4, 5 AM.
export const AI = {
  crawler:  [3, 5, 7, 9, 11, 13],
  knocker:  [0, 4, 6, 8, 10, 12],
  visitor:  [0, 0, 5, 8, 11, 14],
  mimic:    [0, 0, 4, 7, 10, 13],
  breather: [0, 0, 0, 0, 9, 14],
};
