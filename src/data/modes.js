export const DIFFICULTY = {
  gentle: { label: 'Gentle', ai: 0.7, telegraph: 1.5, bluff: 0.3 },
  normal: { label: 'Normal', ai: 1.0, telegraph: 1.0, bluff: 0.15 },
  hard:   { label: 'Hard',   ai: 1.2, telegraph: 0.8, bluff: 0.05 },
};

export const MODES = {
  short:   { label: 'Short Shift', hour: 'short', blurb: 'About 11 minutes. Recommended.' },
  full:    { label: 'Full Shift', hour: 'full', blurb: 'About 23 minutes.' },
  endless: { label: 'Endless "Dead Air"', hour: 'short', blurb: 'No 6 AM. It only gets worse.', locked: true },
  daily:   { label: 'Daily Broadcast', hour: 'short', blurb: 'Same night for everyone today.' },
  custom:  { label: 'Custom Night', hour: 'short', blurb: 'Set every threat yourself.', locked: true },
};

export const ENDLESS = { aiPerHour: 2, stages: [5, 6], duelEvery: 2 };
export const DUEL_HOURS = [2, 4];

export function dailySeed(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}`;
}
