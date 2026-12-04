// PLACEHOLDER MELODY. The handoff says the team writes the real lullaby: an
// original 25-note tune in six phrases (5,4,4,4,4,4). This stand-in keeps that
// shape so Answer Keys, the music-box teeth and the note drops all work; swap
// the notes here and nothing else needs to change.
// 3/4 at 66 BPM. Durations are in beats.

export const BPM = 66;
export const BEAT = 60 / BPM;

export const FREQ = {
  C3: 130.81, F3: 174.61, G3: 196.0, A3: 220.0,
  C4: 261.63, 'C#4': 277.18, D4: 293.66, E4: 329.63, F4: 349.23, 'F#4': 369.99,
  G4: 392.0, A4: 440.0, 'A#4': 466.16, B4: 493.88, C5: 523.25, D5: 587.33,
};

// The keys the player can answer on.
export const KEYBOARD = [
  { note: 'C4', key: 'a' }, { note: 'D4', key: 's' }, { note: 'E4', key: 'd' },
  { note: 'F4', key: 'f' }, { note: 'G4', key: 'g' }, { note: 'A4', key: 'h' },
  { note: 'B4', key: 'j' }, { note: 'C5', key: 'k' }, { note: 'D5', key: 'l' },
];

export const PHRASES = [
  [['E4', 1], ['G4', 1], ['A4', 1], ['G4', 1.5], ['E4', 1.5]],
  [['F4', 1], ['A4', 2], ['G4', 1], ['D4', 2]],
  [['E4', 1], ['F4', 2], ['D4', 1], ['C4', 2]],
  [['G4', 1], ['C5', 2], ['B4', 1], ['A4', 2]],
  [['A4', 1], ['G4', 2], ['E4', 1], ['G4', 2]],
  [['F4', 1], ['E4', 2], ['D4', 1], ['C4', 3]],
];

// One chord root per phrase, for the pad and bass stems.
export const CHORDS = [
  ['C4', 'E4', 'G4'], ['D4', 'F4', 'A4'], ['C4', 'E4', 'G4'],
  ['C4', 'E4', 'A4'], ['C4', 'E4', 'G4'], ['D4', 'F4', 'G4'],
];
export const BASS = ['C3', 'F3', 'C3', 'A3', 'C3', 'G3'];

export const NOTE_COUNT = PHRASES.reduce((n, p) => n + p.length, 0);

export const phraseNotes = (i) => PHRASES[i].map(([n]) => n);

export const phraseSeconds = (i) => PHRASES[i].reduce((t, [, d]) => t + d, 0) * BEAT;

// What survives of one phrase at a given song stage (1-6). Stage 2 gains one
// wrong note, 4 skips notes, 5 keeps three notes in all, 6 keeps none.
export function degradePhrase(i, stage) {
  const notes = PHRASES[i].map(([n, d]) => ({ n, d }));
  if (stage >= 6) return [];
  if (stage === 5) return i === 0 ? notes.slice(0, 3) : [];
  if (stage >= 2 && i === 1) notes[2].n = 'F#4';
  if (stage >= 4) return notes.map((x, k) => (k % 3 === 2 ? { ...x, n: null } : x));
  return notes;
}

// Stage 3 on: the loop shortens.
export function phraseOrder(stage) {
  if (stage <= 2) return [0, 1, 2];
  if (stage <= 4) return [0, 1];
  if (stage === 5) return [0];
  return [];
}
