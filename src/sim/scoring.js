import { SCORE, RANKS } from '../data/balance.js';

export const emptyTally = () => ({
  hours: 0, cleanHours: 0, duelsWon: 0, duelsPlayed: 0, repels: 0, perfectKnocks: 0, mimicLocks: 0,
});

export function scoreRun(tally, fidelity) {
  return Math.round(
    tally.hours * SCORE.hour +
    Math.max(0, fidelity) * SCORE.perFidelity +
    tally.duelsWon * SCORE.duel +
    tally.repels * SCORE.repel +
    tally.perfectKnocks * SCORE.perfectKnock +
    tally.mimicLocks * SCORE.mimicLock +
    tally.cleanHours * SCORE.cleanHour,
  );
}

export const rankFor = (score, length = 'short') => (RANKS[length] || RANKS.short).find(([, min]) => score >= min)[0];
