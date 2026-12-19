// Shared constants + tiny event bus.

export const PALETTE = {
  ink: 0x0b0d0a, wall: 0x8a7f5a, green: 0x4e5a3c, lino: 0x6b4a3a, concrete: 0x6f6e66,
  sodium: 0xe0a040, fluor: 0xc8d6b0, paper: 0xd9d2b8, pencil: 0x2b2f33, fog: 0x1a1d17,
  itInk: 0x13110f, itRim: 0x3a2a4a,
};

export const FEEL = {
  eye: 1.6, fov: 70, moveSpeed: 2.2, accel: 12, brake: 16, bobAmp: 0.03, bobHz: 1.8,
  sortSeconds: 0.45, itClimbDelay: 0.2,
};

// width/height is the internal resolution; fog and ambient are starting values to tune.
export const RENDER = { width: 320, height: 240, fogNear: 2, fogFar: 9, ambient: 0.08 };

export const bus = {
  _m: new Map(),
  on(ev, fn) { (this._m.get(ev) ?? this._m.set(ev, []).get(ev)).push(fn); },
  off(ev, fn) { const l = this._m.get(ev); if (l) this._m.set(ev, l.filter((f) => f !== fn)); },
  emit(ev, ...a) { (this._m.get(ev) || []).slice().forEach((f) => f(...a)); },
};
