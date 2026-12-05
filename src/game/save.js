// Local save: settings, best nights and unlocks. Versioned.

export const SAVE_KEY = 'deadair.v2';
export const SAVE_VERSION = 2;
export const UNLOCK_AFTER_SHIFTS = 3;

export const defaultSettings = () => ({
  master: 0.9, music: 0.9, sfx: 0.9, voice: 0.9,
  subtitles: true, soundCaptions: true, compass: false, mono: false,
  scare: 'full',            // full | reduced | off
  reducedFlashing: false,
  holdToggle: false,
  describeCarrier: false,   // caption what is wrong with a false station
  difficulty: 'normal',
  realMic: false,
  vertexSnap: false,
});

export const defaultSave = () => ({
  version: SAVE_VERSION, settings: defaultSettings(), bests: {},
  unlocks: { endless: false, custom: false }, shifts: 0, wins: 0,
  headphonesDone: false,
});

const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Take whatever was stored and return a valid current save.
export function migrate(raw) {
  const out = defaultSave();
  if (!isObject(raw)) return out;
  if (isObject(raw.settings)) {
    for (const k of Object.keys(out.settings)) {
      if (typeof raw.settings[k] === typeof out.settings[k]) out.settings[k] = raw.settings[k];
    }
  }
  // version 1 kept one flat best score and a volume
  if (raw.version === 1) {
    if (typeof raw.best === 'number') out.bests.short = { score: raw.best, rank: '?', seed: '' };
    if (typeof raw.volume === 'number') out.settings.master = raw.volume;
  } else if (isObject(raw.bests)) out.bests = { ...raw.bests };
  if (Number.isFinite(raw.shifts)) out.shifts = raw.shifts;
  if (Number.isFinite(raw.wins)) out.wins = raw.wins;
  if (isObject(raw.unlocks)) Object.assign(out.unlocks, raw.unlocks);
  out.headphonesDone = raw.headphonesDone === true;
  return applyUnlocks(out);
}

export function applyUnlocks(save) {
  if (save.wins > 0 || save.shifts >= UNLOCK_AFTER_SHIFTS) save.unlocks = { endless: true, custom: true };
  return save;
}

export function recordRun(save, { mode, score, rank, seed, won }) {
  save.shifts++;
  if (won) save.wins++;
  const best = save.bests[mode];
  const isBest = !best || score > best.score;
  if (isBest) save.bests[mode] = { score, rank, seed };
  applyUnlocks(save);
  return isBest;
}

export function createStore(storage) {
  let data;
  try { data = migrate(JSON.parse(storage?.getItem(SAVE_KEY) ?? 'null')); }
  catch { data = defaultSave(); }
  return {
    data,
    write() { try { storage?.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* private window */ } },
  };
}
