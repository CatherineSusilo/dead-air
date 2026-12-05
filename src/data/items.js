// Duel items. Names and art are our own.
export const ITEMS = {
  splice:   { name: 'Splice Block',   text: 'hear half a second of the current tape' },
  eraser:   { name: 'Bulk Eraser',    text: 'eject and reveal the current tape' },
  polarity: { name: 'Polarity Switch', text: 'flip LIVE and BLANK' },
  half:     { name: 'Half-Speed',     text: 'the next LIVE deals 2' },
  gaffer:   { name: 'Gaffer Tape',    text: 'the other side skips a turn' },
  cell:     { name: 'Fresh Cell',     text: '+1 pip' },
  callin:   { name: 'Call-In Line',   text: 'a whisper names one tape further down' },
  fork:     { name: 'Tuning Fork',    text: "steal one of the Caller's items and use it" },
};
export const ITEM_IDS = Object.keys(ITEMS);

export const DUEL = {
  revealSeconds: 3,
  thinkSeconds: 1.4,
  maxItems: 4,
  load: [2, 8],
  dealFirst: 2,
  dealLater: 3,
  duels: {
    1: { rounds: 2, nerve: 3, composure: 3, bluffScale: 1 },
    2: { rounds: 3, nerve: 4, composure: 4, bluffScale: 1 },
  },
};
