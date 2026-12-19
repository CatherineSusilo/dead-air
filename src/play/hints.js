// F1 prompts only for now (the full 45 / 80 / 130 s ladder is M6).
// Idle with no sort: the WARDROBE line and its Q glyph pulse after 15 s.
export function createHints() {
  let idle = 0, enabled = true;
  return {
    set enabled(v) { enabled = v; },
    reset() { idle = 0; },
    update(dt, level, sorts) {
      idle += dt;
      if (!enabled || level.id !== 'f1' || sorts > 0 || idle < 15) return null;
      return { id: 'WARDROBE', glyph: 'sink' };
    },
  };
}
