// PLAYBACK's whole save state, and the rules that read it. Pure: no DOM, no audio.
// The clock is minutes since 8:00 PM (8 PM = 0, 1 AM = 300, 3 AM = 420).

export const hhmm = (h, m = 0) => ((h + 24 - 20) % 24) * 60 + m;

export function clockLabel(clock) {
  const total = (20 * 60 + Math.floor(clock)) % (24 * 60);
  const h24 = Math.floor(total / 60);
  const h = h24 % 12 || 12;
  return `${h}:${String(total % 60).padStart(2, '0')} ${h24 >= 12 ? 'PM' : 'AM'}`;
}

export const WEAR = {
  needle: 3, record: 6, firstPlay: 3, replay: 7, wind: 4, armDeck: 14, fragment: 8,
};

export function createState() {
  return {
    clock: hhmm(20, 4),
    wear: 0,
    agitation: 20,
    answers: 0,
    // flags from the handoff: REC, ERASE, BIN, AIDS, SPLICE, ROUND, BLAME, DOOR
    rec: false,
    recAfterReframe: false,
    erased: [],          // 'mum' | 'his' | 'dana'
    bin: null,           // 'tohim' | 'alone' | 'thrown'
    aids: false,
    splice: 0,           // seam meter, 0-100
    round: { curtains: false, lamp: false, mainOff: false, cloth: false, radio: false, pills: false },
    roundDone: false,
    checklist: null,     // 'honest' | 'flatter'
    blame: null,         // 'me' | 'rug' | 'tablet' | 'none'
    door: null,          // clock minute the door was opened
    // everything else the endings and their closing lines remember
    asked: false,
    waited: null,        // seconds before GO on the fall tape
    turnedAway: false,   // you closed your door on him at fourteen
    hushWait: null,      // seconds before hushing him at fourteen
    wound: 0,
    shelf: [],
    plays: {},
    route: null,
    reframed: false,
    mumPlayed: false,
    fork: null,          // 'deck' | 'door' | 'phone': where you stood at one
    advised: false,
    calledVan: false,
    vanStyle: null,      // 'humming' | 'quietly' | 'calling'
    vanTriggered: false,
    line: null,          // the duet apology
    finale: null,        // 'piano' | 'recLast' | 'door' | 'tape' | 'splice' | 'van' | 'dawn'
  };
}

const clamp = (v) => Math.max(0, Math.min(100, v));

// Wear is permanent: it only ever goes up.
export function addWear(s, n) {
  if (n > 0) s.wear = clamp(s.wear + n);
  return s.wear;
}

export function addAgitation(s, n) {
  s.agitation = clamp(s.agitation + n);
  return s.agitation;
}

// Six song stages follow Wear, not the clock.
export function songStage(wear) {
  if (wear <= 16) return 1;
  if (wear <= 33) return 2;
  if (wear <= 49) return 3;
  if (wear <= 66) return 4;
  if (wear <= 83) return 5;
  return 6;
}

export function checkVan(s) {
  if (s.calledVan || s.vanTriggered) return true;
  if (s.clock >= hhmm(1) && s.agitation >= 90) return true;
  if (s.clock >= hhmm(2) && !s.roundDone && s.agitation >= 75) return true;
  return false;
}

// four endings, all decided by what you DO, never by what you say to him:
// the van comes (you rang, or the night spiralled), you keep him on tape (the
// deck: let it run, splice the perfect take, or press REC on the last phrase),
// you are with him all night and wait at the piano (duet), or you go in
// through his door, which he takes for her (wrong name).
const GATES = {
  van: (s) => s.vanTriggered || s.calledVan,
  tape: (s) => ['tape', 'splice', 'recLast'].includes(s.finale),
  duet: (s) => s.finale === 'piano' && s.answers >= 6 && !s.recAfterReframe && s.aids &&
    s.bin === 'tohim' && s.roundDone && s.checklist === 'honest' && s.wear < 50 && s.blame !== 'none',
  wrong: (s) => s.finale === 'door' && s.answers >= 3,
};

export const ENDING_ORDER = ['van', 'tape', 'duet', 'wrong'];

export function resolveEnding(s) {
  return ENDING_ORDER.find((id) => GATES[id]?.(s)) ?? 'van';
}

// What kept the last scene from being the duet. Empty when nothing did.
export function nearMisses(s) {
  const m = [];
  if (!s.aids) m.push('aids');
  if (s.answers < 6) m.push('answers');
  if (s.bin !== 'tohim') m.push('bin');
  if (!s.roundDone || s.checklist !== 'honest') m.push('round');
  if (s.recAfterReframe) m.push('rec');
  if (s.blame === 'none') m.push('blame');   // "no one": he sings to someone who will not own it
  if (s.wear >= 50) m.push('wear');
  return m;
}

export const snapshot = (s) => JSON.stringify(s);

export function restore(json) {
  try {
    const data = JSON.parse(json);
    return data && typeof data === 'object' ? Object.assign(createState(), data) : null;
  } catch {
    return null;
  }
}
