// Sound cues. `caption` is the visual twin shown on screen; `prompt` and `sec`
// are what an ElevenLabs Sound Effects take should be generated from. Until a
// file exists, audio/sfx.js synthesizes the cue.

const C = (caption, prompt, sec) => ({ caption, prompt, sec });

export const CUES = {
  needle: C('a needle lands with a soft thump', 'vinyl record needle dropping onto a spinning record, soft thump then gentle surface crackle', 2),
  clunk: C('the deck button clicks down', 'cassette tape deck play button pressed, short crisp plastic mechanical click with a soft spring release, close, quiet, no impact', 1),
  tapeStop: C('the tape clicks off', 'cassette tape player stop button click, motor winding down', 1),
  erase: C('the tape wipes to nothing', 'magnetic tape erasing, short rising whirr and hiss that cuts out', 2),
  taps: C('two soft taps', 'two slow soft knuckle taps on a wooden interior door, quiet house at night', 2),
  tap1: C('a soft tap', 'single soft knuckle tap on a wooden interior door, quiet house at night', 1),
  hardKnock: C('a hard knock, too loud', 'single hard loud knuckle knock on a wooden interior door, sharp bang, startling', 1),
  // sobs and sobscream are TTS takes in the player's own designed voice
  // (docs/audio-log.json), not sound effects: don't remake them with `sfx`
  sobs: C('soft sobs, your own', 'a young woman crying quietly to herself, soft restrained sobs, close, intimate', 5),
  breakdown: C('ugly, wet sobs and sniffing that will not stop, your own', 'the player, down on the floor at his door, sobbing uncontrollably: hitching breaths, wet sniffs, "I\'m sorry, Dad" (TTS take, see docs/audio-log.json)', 17),
  sobscream: C('sobs breaking into a muffled scream', 'a young woman sobbing hard, grief breaking into a short muffled scream through clenched teeth, then ragged crying, close, intimate', 8),
  shuffle: C('slippers on a wooden floor, an even shuffle', 'elderly person in soft slippers walking slowly on a wooden floor, even gentle shuffle with pauses', 5),
  wallSlide: C('a hand sliding slowly along wallpaper', 'dry hand sliding slowly along textured wallpaper, quiet room', 4),
  pacing: C('restless pacing, a floorboard creaking', 'restless uneven pacing in a small room, stops and starts, one creaking floorboard', 5),
  thud: C('a heavy thud from the next room', 'heavy adult body tripping over a rug and falling hard onto carpeted floor, loud muffled thump with a skid, heard through a wall', 1.5),
  kettle: C('a kettle starting to boil, a spoon in a cup', 'kitchen kettle beginning to boil, a teaspoon stirring in a ceramic cup, faint radio in next room', 6),
  funeral: C('rain on the windows, low murmurs, a teacup on a saucer', 'quiet murmuring relatives in a cold house after a funeral, steady rain falling against the windows, one soft cough, a teacup rattling on a saucer, indistinct words', 10),
  clockTick: C('a mantel clock ticking in a silent room', 'old mantel clock ticking loudly in a completely silent living room', 6),
  friends: C('teenagers laughing behind a wall', 'group of teenagers laughing in the next room with a television on, muffled through a wall', 6),
  fridge: C('a fridge, steady, close', 'kitchen refrigerator humming steadily, close, nothing else', 6),
  boxWind: C('a small key turning, metal on metal', 'winding the key of a small old music box, four metallic ratchet turns', 3),
  batteryClick: C('a small plastic click', 'tiny plastic hearing aid battery door clicking shut, very close', 0.7),
  curtains: C('heavy curtains drawn along a rail', 'heavy curtains being drawn closed along a metal rail', 2.5),
  lamp: C('a lamp switch', 'old table lamp switch clicking on, single click', 0.6),
  switchOff: C('the main light clicks off', 'wall light switch clicking off, single click', 0.6),
  cloth: C('a dust cloth settling', 'large cotton dust cloth being thrown over furniture and settling softly', 2),
  radioOff: C('a radio clicks off', 'old radio dial turned down to a dead click', 1),
  lid: C('a pill organiser lid clicks', 'plastic weekly pill organiser lid clicking open and shut, small tablets rattling', 1.5),
  buzzer: C('a cheap intercom buzzer, loud', 'harsh cheap intercom buzzer, short, close', 1),
  dialTone: C('dial tone, a low flat note', 'old landline telephone dial tone, steady', 3),
  dialling: C('the dial turns', 'rotary telephone dialling several digits', 3),
  deadNumber: C('three rising notes, then silence', 'three rising telephone tones of a number not in service, then silence', 2),
  receiver: C('the receiver goes down', 'heavy corded telephone receiver set down gently on its cradle', 1),
  porch: C('two pairs of shoes on a short path, three steps up', 'two people in sturdy shoes walking up a short concrete path and three porch steps at night, quiet street', 6),
  knock: C('three polite knocks on the front door', 'three polite knocks on a wooden front door', 2),
  vanDoor: C("a van's side door slides open, and shuts", 'van sliding side door opening then closing, quiet street at night', 3),
  engine: C('an engine pulls away, fading down a quiet street', 'small van engine idling then pulling away and fading down a quiet residential street', 8),
  birds: C('first birds at dawn, distant, sparse', 'very first sparse birdsong at dawn, distant, quiet suburb', 8),
  razor: C('a razor through tape, a click, a soft scrub', 'razor blade cutting magnetic tape, short sharp click and soft tape scrub', 1),
  drawer: C('the drawer slides open', 'wooden sideboard drawer opening, small objects shifting', 1.5),
  marker: C('a marker cap clicks', 'whiteboard marker cap clicking off', 0.6),
  reversed: C('a reversed murmur under your foot', 'reversed unintelligible soft human murmur, tape played backwards, gentle', 2),
  creak: C('a door eases open', 'old interior wooden door easing open slowly, soft creak', 2),
  // the Care Round: the four sounds in the room that frighten him, one at a time on the monitor
  troubleTv: C('a thin electric hiss, high and to the left: a screen with nobody watching', 'old CRT television static hiss with a faint electrical whine in a dark living room at night, steady, close, no voices, no music', 4),
  troubleRadio: C('voices that are almost words, a radio turned low in the next room', 'small radio murmuring quiet indistinct late-night talk voices in the next room, muffled through a wall, no clear words, steady', 4),
  troubleLight: C('a harsh buzz from the ceiling, steady, with a flicker in it', 'old ceiling fluorescent light fixture buzzing harshly with a slight flicker, steady electrical buzz, quiet room', 4),
  troubleDraught: C('a cold draught in the window, the glass ticking in its frame', 'cold draught whistling softly through a loose window frame, glass rattling lightly in its frame, night, quiet', 4),
};
