// Every spoken line. Ids that already have an ElevenLabs file in public/voice/
// keep it; the rest use the synthesized voice until scripts/gen-voice.mjs runs.
// The subtitle always carries the words.

const A = (text, extra = {}) => ({ speaker: 'STATION CONTROL', cls: 'src-a', timbre: 'A', text, ...extra });
const B = (text) => ({ speaker: 'STRANGER', cls: 'src-b', timbre: 'B', text });
const thing = (text, speaker = '???') => ({ speaker, cls: 'src-x', timbre: 'X', text });

export const LINES = {
  // recorded (public/voice): the text is what the file says
  a_greeting: A('Good evening, technician. This is station control. Shift begins oh-three-hundred. Expect sporadic traffic.'),
  a_tune:     A('Calibration required. Tune the receiver to eighty-seven point four megahertz.'),
  a_lock:     A('Band check confirmed. Log all anomalous traffic. Reminder: the facility is automated. You are alone on site.'),
  a_mictask:  A('Anomalous mechanical resonance detected in sub-level one. Locate the source using the directional microphone.'),
  a_micdone:  A('Source confirmed. Ventilation housing, west wall. Resonance logged. No personnel are present on site.'),
  a_rectask:  A('Standing order twelve C. Record a minimum of two seconds of traffic, and play it back for analysis.'),
  a_recdone:  A('Recording accepted. A secondary layer was detected. It is classified as tape artifact. Disregard.'),
  a_pest:     A('Advisory. Audio-reactive pest mitigation is active in ventilation. Minimize transmission noise.'),
  a_hoax:     A('Dispose of recovered media. Trust only facility traffic.'),
  a_mimic:    thing('This is station control. Remain at your post. Open the door, technician.', 'AT THE DOOR'),
  b_outside:  B("It's outside your door now. Stay quiet. Stay absolutely quiet. Don't make another sound."),
  b_tape:     B('If anyone finds this — day nine, I think. They sealed sub-level three, and station control kept answering. It repeats things. It learned my voice off the tapes. Do not answer it. Do not record it. Whatever it asks — keep the door shut.'),
  x_mimicb:   thing("It's me. The technician. Open the door. I'm so cold out here.", 'AT THE DOOR'),
  x_door:     thing('thank you for listening'),
  end_thanks: A('Task complete. Thank you for your cooperation.'),
  end_onemore: A('One more thing. Please stop making noise.', { corrupt: 0.6 }),
  end_rec:    thing('You can stop recording now.'),
  end_room:   thing("I'm already in the room."),

  // not recorded yet: synthesized voice until scripts/gen-voice.mjs runs
  s_open:      A('This is Station Control. You run the last broadcast. While the waltz plays, they dance. Keep it playing until six.'),
  s_crawlerOk: A('Good. When it reaches the grille, aim, and hold the feedback until it leaves.'),
  s_knock:     A('Something is knocking on the pipes. Answer it. Knock back the same count, no more, no fewer.'),
  s_door:      A('There is someone in the corridor. When the handle moves, hold the bolt, and do not let go.'),
  s_mimic:     A('A second carrier is copying this station. One thing in its song is wrong. Find the true one and lock it.'),
  s_smear:     A('The record is smearing. It will not hide you as well. Every sound counts for more.'),
  s_deadair:   A('The record is almost gone. Stay with it.'),
  s_duel:      A('Last request. It wants the song. Play it for the song.'),
  s_power:     A('Battery exhausted. I am sorry. Listen to the end of it.'),

  // the thing in the corridor, wearing Control's voice
  v_itsme:    thing("It's me. Open up.", 'AT THE DOOR'),
  v_relief:   thing('Station control. Your relief has arrived. Please unbolt.', 'AT THE DOOR'),

  // the Caller, behind the glass
  c_01: thing('Good evening. I have a request.', 'THE CALLER'),
  c_02: thing('Play me something I remember.', 'THE CALLER'),
  c_03: thing('You count them so carefully.', 'THE CALLER'),
  c_04: thing('One of us is on this tape.', 'THE CALLER'),
  c_05: thing('Put it in your own ears. Go on.', 'THE CALLER'),
  c_06: thing('That one was blank. Lucky.', 'THE CALLER'),
  c_07: thing('I know what comes next.', 'THE CALLER'),
  c_08: thing('Do you?', 'THE CALLER'),
  c_09: thing('My turn.', 'THE CALLER'),
  c_10: thing('Hold still for this one.', 'THE CALLER'),
  c_11: thing('You heard me in there.', 'THE CALLER'),
  c_12: thing('The song is thinner now.', 'THE CALLER'),
  c_13: thing('I will keep your place.', 'THE CALLER'),
  c_14: thing('That stung. Again.', 'THE CALLER'),
  c_15: thing('Who taught you that?', 'THE CALLER'),
  c_16: thing('Skip me, then. I can wait.', 'THE CALLER'),
  c_17: thing('Your hands are shaking the reel.', 'THE CALLER'),
  c_18: thing('We have all night.', 'THE CALLER'),
  c_19: thing('Take it. It was a lovely song.', 'THE CALLER'),
  c_20: thing('Mine now.', 'THE CALLER'),

  // under the false station
  m_01: thing('this one is the real one', 'CARRIER'),
  m_02: thing('stay on this frequency', 'CARRIER'),
};

export const DOOR_LINES = ['v_itsme', 'a_mimic', 'x_mimicb', 'v_relief'];
export const CALLER = {
  open: ['c_01', 'c_02', 'c_18'], load: ['c_03', 'c_04', 'c_12'], playerSelf: ['c_05', 'c_17'],
  blank: ['c_06', 'c_08', 'c_15'], turn: ['c_07', 'c_09', 'c_10'], hitPlayer: ['c_11', 'c_20'],
  hitCaller: ['c_14', 'c_15'], skipped: ['c_16'], playerLost: ['c_13', 'c_19'],
};
// one rule per newly woken threat
export const UNLOCK_LINES = { crawler: 'a_pest', knocker: 's_knock', visitor: 's_door', mimic: 's_mimic', breather: 'end_onemore' };
export const STAGE_LINES = { 2: 'a_rectask', 4: 's_smear', 6: 's_deadair' };

// Legacy names for the old six-task director; removed with it.
export const SYS = {
  boot: ['MERIDIAN RELAY FACILITY — SUB-LEVEL 1', 'TERMINAL 7 — NIGHT SHIFT 03:12', 'ALL SYSTEMS NOMINAL'],
};
export const X = {
  whisper1: 'i can do the voice too',
  whisper2: 'the more you listen, the closer i get',
  whisper3: 'you have such a quiet room',
  door: LINES.x_door.text,
};
export const TAPE = { line: LINES.b_tape.text, hiddenLine: 'i am still down here. it wears me now.' };
