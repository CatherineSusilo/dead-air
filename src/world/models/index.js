import { build as wardrobe } from './wardrobe.js';
import { build as shoebox } from './shoebox.js';
import { build as coat } from './coat.js';
import { build as rug } from './rug.js';
import { build as calendar } from './calendar.js';
import { build as crate } from './crate.js';
import { build as it } from './it.js';
import { build as fridge } from './fridge.js';
import { build as kettle } from './kettle.js';
import { build as table } from './table.js';
import { build as chair } from './chair.js';
import { build as bin } from './bin.js';
import { build as towel } from './towel.js';
import { build as bed } from './bed.js';
import { build as clock } from './clock.js';
import { build as armchair } from './armchair.js';
import { build as curtain } from './curtain.js';
import { build as washstand } from './washstand.js';
import { build as sofa } from './sofa.js';
import { build as netcurtain } from './netcurtain.js';
import { build as television } from './television.js';
import { build as sewingtin } from './sewingtin.js';
import { build as suitcase } from './suitcase.js';
import { build as basket } from './basket.js';
import { build as coatrack } from './coatrack.js';
import { build as mirror } from './mirror.js';
import { build as hatbox } from './hatbox.js';
import { build as pram } from './pram.js';
import { build as chute } from './chute.js';

// The only place that knows how a model is made: swap an entry to swap the model.
const BUILDERS = { wardrobe, shoebox, coat, rug, calendar, crate, it, fridge, kettle, table, chair, bin, towel, bed, clock, armchair, curtain, washstand, sofa, netcurtain, television, sewingtin, suitcase, basket, coatrack, mirror, hatbox, pram, chute };

export const modelIds = Object.keys(BUILDERS);
export function getModel(id) {
  const b = BUILDERS[id];
  if (!b) throw new Error(`no model "${id}"`);
  return b();
}
