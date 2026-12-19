// Progress and settings in localStorage key `lotl.v1`. Storage can throw (embeds, private mode):
// every access is guarded and the game keeps working from memory.
export const KEY = 'lotl.v1';
const fresh = () => ({ cleared: [], skipped: [], endings: [], settings: {} });
let memory = fresh();

export function load() {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) memory = { ...fresh(), ...JSON.parse(raw) };
  } catch { /* keep what we have in memory */ }
  return memory;
}

export function save(patch = {}) {
  memory = { ...memory, ...patch };
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(memory)); } catch { /* memory only */ }
  return memory;
}

export const markCleared = (id) => save({ cleared: [...new Set([...memory.cleared, id])] });
export const markSkipped = (id) => save({ skipped: [...new Set([...memory.skipped, id])] });
export const markEnding = (kind) => save({ endings: [...new Set([...memory.endings, kind])] });
export const nextToPlay = (ids) => ids.find((id) => !memory.cleared.includes(id) && !memory.skipped.includes(id));
export const reset = () => { memory = fresh(); try { globalThis.localStorage?.removeItem(KEY); } catch { /* ignore */ } };
