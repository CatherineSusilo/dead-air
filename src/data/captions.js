// Directional sound captions: what, and where from.
export const BEARING_WORDS = (b) => {
  const a = Math.abs(b);
  if (a > 150) return 'behind you';
  const side = b < 0 ? 'left' : 'right';
  if (a < 10) return 'ahead';
  if (a < 35) return `front, slightly ${side}`;
  if (a < 80) return `front-${side}`;
  return side;
};

export const SOUND = (what, source, bearing) => `[${what} — ${source}, ${BEARING_WORDS(bearing)}]`;

export const CRAWL_WORDS = ['scraping, far off', 'scraping', 'scraping, close', 'grille rattling'];

export const UNLOCK_CARDS = {
  crawler: 'NEW: the vent — aim the mic [Q]/[E] and hold [T]',
  knocker: 'NEW: answer the pipes — knock back the same count [K]',
  visitor: 'NEW: the door — hold [SPACE] when the handle moves',
  mimic: 'NEW: a false station — tune to the true song [A]/[D], lock it [F]',
  breather: 'NEW: it breathes behind you — touch nothing, hold [H]',
};

export const DEATHS = {
  visitor: ['THE DOOR OPENED', 'The handle was tried and the bolt was not held.'],
  breather: ['IT WAS BEHIND YOU', 'It was breathing. Something moved.'],
  powerout: ['LIGHTS OUT', 'The battery ran dry before six.'],
  deadair: ['DEAD AIR', 'The record wore through.'],
};

export const CAUSE_NAMES = { crawler: 'the vent', knocker: 'the pipes', mimic: 'the false station', wear: 'wear' };
