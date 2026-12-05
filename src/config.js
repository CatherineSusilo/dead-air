// Room palette and where things are. Gameplay numbers live in src/data/.

export const PALETTE = {
  concrete: 0x4a4a42,
  concreteDark: 0x35352f,
  floor: 0x2e2d28,
  desk: 0x3d3226,
  metal: 0x3a3d40,
  metalDark: 0x25282b,
  rust: 0x5c3a28,
  green: 0x39503a,
  beige: 0x7a6f56,
  red: 0x7e2f24,
  crtGreen: 0x1a3a1a,
  black: 0x0c0d0c,
};

// Bearings relative to the seat, degrees, 0 = straight ahead at the desk.
export const SOURCES = {
  vent:  { bearing: -55 },
  pipes: { bearing: 62 },
  door:  { bearing: -8 },
};
