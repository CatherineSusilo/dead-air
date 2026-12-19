// Early flats prompt fast (level.hint = line, glyph, seconds). The full 45 / 80 / 130 s ladder is M6.
export function createHints() {
  let idle = 0, enabled = true;
  return {
    set enabled(v) { enabled = v; },
    reset() { idle = 0; },
    update(dt, level, sorts) {
      idle += dt;
      const h = level.hint;
      if (!enabled || !h || sorts > 0 || idle < h.after) return null;
      return { id: h.id, glyph: h.glyph };
    },
  };
}
