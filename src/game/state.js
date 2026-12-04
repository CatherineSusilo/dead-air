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
    hushWait: null,      // seconds before hushing him at fourteen
    wound: 0,
    shelf: [],
    plays: {},
    route: null,
    reframed: false,
    mumPlayed: false,
    answeredRuth: false,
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

const GATES = {
  van: (s) => s.vanTriggered || s.calledVan,
  duet: (s) => s.finale === 'piano' && s.answers >= 6 && !s.recAfterReframe && s.aids &&
    s.bin === 'tohim' && s.roundDone && s.checklist === 'honest' && s.wear < 50,
  battery: (s) => s.finale === 'recLast' && s.aids && s.answers >= 4,
  wrong: (s) => s.answers >= 3 && s.answeredRuth && (s.mumPlayed || s.bin === 'tohim'),
  edit: (s) => s.rec && s.splice >= 100 && s.wear >= 40 && s.wear <= 69 && s.erased.length >= 2,
  archive: (s) => s.rec && s.wear >= 70 && s.answers <= 2 && s.splice < 100,
};

export const ENDING_ORDER = ['van', 'duet', 'battery', 'wrong', 'edit', 'archive', 'nothing'];

export function resolveEnding(s) {
  return ENDING_ORDER.find((id) => GATES[id]?.(s)) ?? 'nothing';
}

// What kept the last scene from being the duet. Empty when nothing did.
export function nearMisses(s) {
  const m = [];
  if (!s.aids) m.push('aids');
  if (s.answers < 6) m.push('answers');
  if (s.bin !== 'tohim') m.push('bin');
  if (!s.roundDone || s.checklist !== 'honest') m.push('round');
  if (s.recAfterReframe) m.push('rec');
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
