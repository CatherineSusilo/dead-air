import { build as wardrobe } from './wardrobe.js';
import { build as shoebox } from './shoebox.js';
import { build as coat } from './coat.js';
import { build as rug } from './rug.js';
import { build as calendar } from './calendar.js';
import { build as crate } from './crate.js';
import { build as it } from './it.js';

// The only place that knows how a model is made: swap an entry to swap the model.
const BUILDERS = { wardrobe, shoebox, coat, rug, calendar, crate, it };

export const modelIds = Object.keys(BUILDERS);
export function getModel(id) {
  const b = BUILDERS[id];
  if (!b) throw new Error(`no model "${id}"`);
  return b();
}
