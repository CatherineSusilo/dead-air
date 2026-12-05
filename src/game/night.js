// The straight run of the night, 8:04 PM to the reframe: T1 to T5 and the four
// memories. Prose and dialogue follow "PLAYBACK, the story".
import { WEAR } from './state.js';
import { el } from '../ui/ui.js';
import { tunePanel, keysPanel, tapPanel } from './panels.js';
import { MESSAGES, BLAME } from '../story/script.js';
import { playPhrase, playArrangement } from '../audio/song.js';
import { audio } from '../audio/engine.js';
import { PHRASES, BEAT } from '../story/lullaby.js';
import { buildPhone } from '../scene/phone.js';

const THING = { piano: 'piano', stool: { pos: [-0.15, 1.02, -1.55], look: [0.1, 0.8, -2.5] } };

export async function opening(g) {
  g.stamp('Press the red light on the answering machine.', 20, 4);
  g.ui.sound('the monitor carries his room: hiss, a slow crackle, then the whine, high and steady', 7);
  await g.narrate(
    'The house is quiet by eight.',
    'At nine tomorrow the Elm Court van comes for him. One recorder, one blank tape, tonight. You are going to save his voice.',
  );

  await g.look([{ id: 'machine', label: 'Press the red light on the answering machine', primary: true }]);
  g.time(20, 6);
  await g.sound('tapeStop', {}, 0.6);
  await g.say('dana_msg', { pan: 0.2 });
  g.ui.sound('under the hiss, something hums. Low, patient', 5);
  await g.narrate("Five times today. The machine holds three things: Dana's message, his old greeting, and Mum's — the one he never changed.");
}

export async function tune(g) {
  g.stamp("Start with Mum's record.", 20, 40);
  g.world.home();
  await g.look([{ id: 'recordplayer', label: "Cue Mum's record", primary: true }]);
  await g.narrate("A home-cut acetate, the label in Mum's handwriting. Forty seconds of him humming, because she asked and he went red to the ears.");
  await tunePanel(g);
  await g.narrate('It is the best the song will ever sound. Every needle drop thins the groove a little.');
}

export async function locate(g) {
  g.stamp('Lift the needle and go to the piano.', 21, 10);
  g.world.home();
  await g.look([{ id: 'piano', label: 'Sit at the piano', primary: true }]);
  const hum = g.amb.callPhrase(0);
  g.ui.sound('a hum through a cheap speaker: five notes. Then nothing. Then a second try, hoarser', hum + 4);
  await g.narrate('He hums the first phrase, never the second, and waits. The way to find his phrase is to find the first key.');
  // the tutorial: finding the first key falls into the oldest memory
  await keysPanel(g, 0, { find: true, findOnly: true, canLeave: false, intro: 'Find the first key.' });
  await ageEight(g);
  g.stamp('Play his phrase.', 21, 12);
  g.world.focus('piano', true);
  await g.narrate('The piano is exactly the right size again, which feels like a small unfairness.');
  await keysPanel(g, 0, { canLeave: false, intro: 'He hums it again. Play his phrase.' });
  await g.sound('taps', { pan: -0.8 });
  await g.narrate('The first time he has answered you all night.', "You don't really remember what it's supposed to sound like. Maybe the music box does.");
  await musicBox(g, { memory: true });
}

async function ageEight(g) {
  await g.flashback('a8', { enter: 'a kettle starting to boil, a radio low in the next room', back: 'the monitor hiss, then the whine, creeping back under everything', cue: 'kettle', backCue: 'fridge', spot: THING.stool }, async () => {
    if (audio.ctx) playArrangement({ file: 'flashback_take', level: 0.3 });
    const dad = g.world.people?.has('fatherYoung') ? 'fatherYoung' : 'father';
    // he sits on the right of the bench, at the keys, for the whole memory:
    // turning a seated model to face you spins him off the bench. the camera
    // looks at him instead. Mum is in the kitchen until she calls through.
    const KEYS = { pos: [-0.2, 0.98, -2.0], look: [-0.1, 0.72, -2.4] };   // leaning in on the bench, close enough for a child's arms
    const HIM = { pos: [-0.3, 1.05, -1.65], look: [0.45, 1.05, -2.1] };
    g.world.people?.place(dad, [0.42, 0, -1.95], [0.42, 0.7, -3.5], 'sit');
    g.world.goTo(HIM);
    await g.narrate('The piano is bigger. Your feet hang above the pedals. Dad beside you, forty and enormous and warm.');
    await g.say('a8_right', { pan: -0.4 });
    g.world.goTo(KEYS);
    if (audio.ctx) {
      g.ui.sound('he hums them low, rolling each one off his thumb', 6);
      await g.sleep(audio.has('music', 'dad_hum_p1') ? playArrangement({ file: 'dad_hum_p1' }) : playPhrase(0, { hoarse: 0 }));
    }
    g.world.goTo(HIM);
    await g.say('a8_now', { pan: -0.4 });
    g.world.goTo(KEYS);
    await keysPanel(g, 0, { intro: 'Watch his hand. Five notes.', canLeave: false, fromMonitor: false, humFile: audio.has('music', 'dad_hum_p1') ? 'dad_hum_p1' : null, answerVoice: 'piano' });
    await g.say('a8_like', { pan: 0 });
    g.world.goTo(HIM);
    await g.say('a8_yours', { pan: -0.4 });
    g.world.people?.place('mother', [-2.0, 0, 1.35], [-0.3, 1.0, -1.6], null);
    g.world.goTo({ pos: KEYS.pos, look: [-2.0, 1.2, 1.35] });
    await g.say('a8_mum', { pan: -0.5 });
    g.world.goTo(HIM);
    await g.narrate('You are eight, and it is the best sound in the world.');
    await g.say('a8_rest', { pan: 0 });
    await g.say('a8_later', { pan: -0.4 });
    await g.narrate('He touches your hair.');
    g.world.people?.hide(dad);
    g.world.people?.hide('mother');
  });
}

export async function musicBox(g, { memory = false } = {}) {
  g.world.focus('musicbox');
  await g.sound('boxWind', { pan: 0.6 });
  g.s.wound += 1;
  g.wear(WEAR.wind);
  if (memory) {
    const spot = { pos: [1.35, 1.12, -1.75], look: [2.7, 1.3, -1.05] };
    await g.flashback('a8', { enter: 'a small key turning, metal on metal', back: 'the monitor hiss, then the whine, creeping back', cue: 'boxWind', spot }, async () => {
      // she is the one talking: stood by the mantel, beside her box
      g.world.people?.place('mother', [2.35, 0, -0.75], spot.pos, null);
      playBox(g);
      await g.say('box_teeth', { pan: 0.3 });
      await g.narrate('You count the notes as they come. The tune stops halfway.');
      await g.say('box_where');
      await g.narrate('She smiles at the ceiling, as if the rest were up there.');
      await g.say('box_keeps', { pan: 0.3 });
      g.world.people?.hide('mother');
    });
  } else {
    await g.sleep(playBox(g));
  }
  await g.narrate(g.s.wound >= 4 ? 'The second verse is gone from the box for good. The only copy left is in him.' : 'Two teeth from the end of the comb lie flat now.');
}

// the box can only play the teeth it still has
export function playBox(g) {
  if (!audio.ctx) return 3;
  const left = Math.max(0, 25 - g.s.wound * 2);
  let seen = 0, t = 0;
  for (let i = 0; i < 3 && seen < left; i++) {
    playPhrase(i, { voice: 'box', at: t, upTo: left - seen, gain: 0.12 });
    seen += PHRASES[i].length;
    t += PHRASES[i].reduce((sum, [, d]) => sum + d, 0) * BEAT + 0.2;
  }
  return Math.min(8, t);
}

export async function record(g) {
  g.stamp('Check on him.', 22, 0);
  g.world.home();
  await g.look([{ id: 'door', label: 'Listen at his door', primary: true }]);
  g.world.view.pose = 'stand';
  await g.sound('shuffle', { pan: -0.8 }, 4);
  await g.narrate('That is him, calm. Two more sounds to learn.');
  await g.sound('wallSlide', { pan: -0.8, caption: false }, 3.5);
  g.ui.sound('a hand sliding on the wallpaper: he is looking for the door', 4);
  await g.sound('pacing', { pan: -0.8, caption: false }, 4.5);
  g.ui.sound('a stop-start pace: restless', 3);
  await g.narrate('Beyond the glass, a shape stands very still. Then it is not there.');
  g.world.view.pose = 'none';

  g.stamp('Go back to the deck.');
  await g.look([{ id: 'recorder', label: 'Take up the recorder', primary: true }]);
  await g.narrate('The last blank micro-cassette in the house is inside the answering machine. If you want tape, something already on it has to go.');
  g.stamp('Which message do you tape over?', 22, 20);
  g.world.focus('machine');
  const gone = await g.choose(Object.entries(MESSAGES).map(([id, m]) => ({ id, label: `Erase ${m.label}`, small: m.note })));
  g.s.erased.push(gone);
  await g.sound('erase', { pan: 0.5 });
  await g.narrate({
    mum: "Her laugh goes first, then her voice, then the pause where she asked if it was recording. The house has a silence in it now that it never had before.",
    his: 'Ten years of "you\'ve reached this number" go out in four seconds. You tell yourself the worn dub is the same man.',
    dana: 'The machine does not ask whether you are sure. The number was on the tape, and you tell yourself you will remember it.',
  }[gone]);

  g.world.focus('recorder');
  await g.look([{ id: 'rec:rec', label: 'Press REC', primary: true }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.record);
  g.world.view.recording = true;
  g.world.view.pose = 'sit';
  await g.say('isthatyou', { pan: -0.3 });
  await g.narrate('You look at your hands on the deck.');
  g.world.view.pose = 'away';
  g.world.focus('door');
  await g.narrate('Beyond the frosted glass, the shape turns its back to you.');
  g.world.focus('recorder');
  const ask = await g.choose([{ id: 'ask', label: 'Ask him your name' }, { id: 'hum', label: 'Let him hum' }]);
  if (ask === 'ask') {
    g.s.asked = true;
    g.agitate(8);
    await g.say('you_askname');
    await g.say('mine', { pan: -0.3 });
    await g.narrate('A good answer. The last time the question will be easy.');
  } else {
    await g.narrate('You say nothing, and the red light holds.');
    const len = g.amb.callPhrase(0);
    g.ui.sound('he hums: the first phrase, and a second go, and something that might be the third', len + 3);
    await g.sleep(len);
    await g.sleep(g.amb.callPhrase(2));
    g.agitate(-4);
    await g.narrate('A wrong note in the third, small as a pebble in a shoe. It was not wrong when he was fifty.');
  }
  await g.sound('tapeStop', {}, 0.6);
  g.world.view.recording = false;
  g.world.view.pose = 'sit';
}

export async function play(g) {
  g.stamp('Play the tapes in the shoebox.', 23, 15);
  g.world.home();
  await g.narrate('Two tapes in the shoebox. The first is a micro-cassette in your own handwriting: FUNERAL WEEK.');
  await g.look([{ id: 'recorder', label: 'Put FUNERAL WEEK in the deck', primary: true }]);
  await g.narrate('Before you press play, the monitor interrupts.');
  await g.say('lid', { pan: -0.3 });
  const k = g.world.r.kettle.position;
  g.world.goTo({ pos: [k.x + 1.0, 1.45, k.z - 0.5], look: [k.x, k.y + 0.1, k.z] });
  await g.narrate('You go and check the lid on a kettle that is not on. It is the sort of thing he would have laughed at too.');
  g.world.focus('recorder');
  await g.look([{ id: 'rec:play', label: 'Press play', primary: true }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.firstPlay);
  await funeralWeek(g, 1);

  const again = await g.choose([
    { id: 'again', label: 'Rewind it and listen again', small: 'You cannot help yourself.' },
    { id: 'next', label: 'Leave it. Take out the second tape.' },
  ]);
  if (again === 'again') {
    g.wear(WEAR.replay);
    g.ui.sound('the hall murmur: "Aun…", "the cass…", "…"', 6);
    await g.sound('funeral', { caption: false }, 5);
    await g.narrate('This time the nouns are going. Still voices, still human, worn down to the shape of words. Every replay loses a little.');
  }

  g.stamp('The second tape has a strip of masking tape across it. Tues.', 23, 32);
  await g.look([{ id: 'rec:play', label: 'Play the tape marked Tues', primary: true }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.firstPlay);
  await theFall(g);
  g.world.view.doorAjar = false;
  await whiteboard(g);
}

async function funeralWeek(g) {
  // after the funeral, the living room: he sits on the sofa with the dust
  // sheet half dragged off it, and comes apart. you stand by its arm, then
  // sit down beside him
  const STAND = { pos: [0.75, 1.15, 1.8], look: [-0.85, 0.8, 2.35] };
  const BESIDE = { pos: [0.02, 0.92, 2.15], look: [-0.85, 0.8, 2.2] };
  await g.flashback('a11', { enter: 'a hall after a funeral: low murmurs, a cough, a teacup on a saucer', back: 'the tape clicks off', cue: 'funeral', backCue: 'tapeStop', spot: STAND }, async () => {
    g.ui.sound('low voices through the kitchen wall: "Auntie", "the casserole", "Ruth"', 8);
    await g.sound('funeral', { pan: 0.7, caption: false }, 3);
    const dad11 = g.world.people?.has('fatherYoung') ? 'fatherYoung' : 'father';
    g.world.people?.place(dad11, [-0.85, 0, 2.35], [-0.85, 1, 0], 'sit');
    g.world.people?.grieve(dad11, 'face');
    await g.narrate('The house is all dust sheets and boxes. Rain on the windows. He has dragged the sheet half off the sofa and sits there, smaller than the man at the piano, his face in his hands.');
    await g.say('a11_cant', { pan: -0.4 });
    await g.narrate('You are eleven. You stand by the arm of the sofa. You have no idea what a person says, so you say the only thing you have.');
    await g.say('a11_try');
    // he takes his hands from his face to try
    g.world.people?.grieve(dad11, 'knees');
    await g.say('a11_alright', { pan: -0.4 });
    await g.say('a11_sings', { pan: -0.4, quiet: true });
    if (audio.ctx) {
      g.ui.sound('the third phrase falls apart in his mouth, and he stops', 5);
      const t = playPhrase(2, { hoarse: 1, gain: 0.15, upTo: 2 });
      await g.sleep(t + 1);
    }
    g.world.people?.grieve(dad11, 'face');
    g.world.goTo(BESIDE);
    await g.narrate('You sit down on the sofa beside him and say nothing. It is the best thing you ever did.');
    g.world.people?.grieve(dad11, null);
    g.world.people?.hide(dad11);
  });
}

async function theFall(g) {
  const sofa = { pos: [-0.4, 1.15, 1.95], look: [-1.1, 0.75, 0.2] };
  await g.flashback('fall', { enter: 'a mantel clock ticking in a silent room', back: 'the tape runs on into hiss', cue: 'clockTick', spot: sofa }, async () => {
    // your phone in your hands, the feed scrolling itself
    g.world.hands.holdPhone(buildPhone());
    g.sound('clockTick', { pan: 0.7 }, 0);
    await g.narrate('Headphones on, phone in hand, thumb moving on its own. The recorder on the arm of the sofa, taking in everything. You are not really listening.');
    await g.say('rug', { pan: 0 });
    await g.narrate('You say it into your phone, and then you forget it.');
    await g.sound('thud', { pan: -0.8 }, 1.2);
    g.sound('clockTick', { pan: 0.7, gain: 1.4, caption: false }, 0);
    g.ui.sound('a person\'s weight settling on carpet. Then only the clock', 5);
    const start = performance.now();
    const counter = setInterval(() => g.ui.objective(String(Math.floor((performance.now() - start) / 1000))), 250);
    const first = await g.choose([
      { id: 'go', label: 'GO' },
      { id: 'wait', label: 'Stay where you are for a moment. Count.', small: 'One, two, three...' },
    ]);
    let counted = 0;
    if (first === 'wait') {
      for (const word of ['One.', 'Two.', 'Three.']) {
        g.ui.caption('You', word, 1);
        await g.sleep(1);
        counted++;
      }
      await g.choose([{ id: 'go', label: 'GO' }]);
    }
    clearInterval(counter);
    g.world.hands.holdPhone(null);
    g.s.waited = Math.max(counted + (counted ? 1 : 0), Math.round((performance.now() - start) / 1000), 1);
    g.ui.objective('');
    g.world.focus('door');
    g.world.view.doorAjar = true;
    await g.narrate(g.s.waited >= 5
      ? `You count. Your body has not got the message yet. By ${g.s.waited} the clock has the whole room, and you are standing in the hall in socks.`
      : 'You are in the hall before you have decided to move.',
    'His door is open an inch. The tape has no pictures, so you do not look in.');
    await g.say('down', { pan: -0.6 });
    await g.narrate(
      'He is not badly hurt. The mantel clock stopped at the minute it happened. It will not start again until you go to him.',
      'You sink down at his door and look at the floorboards. They keep going out of focus.',
    );
    // down at the door, vision going to water — the tape ends here because you did
    g.world.crouch();
    g.sound('sobs', { pan: 0 }, 4.4);
    g.world.setBlur(7, 4);
    await g.sleep(4.6);
  });
}

async function whiteboard(g) {
  g.stamp('Listen at his door.', 0, 5);
  await g.look([{ id: 'door', label: 'Listen at his door', primary: true }]);
  g.world.view.pose = 'reach';
  await g.sound('wallSlide', { pan: -0.8 }, 3.4);
  await g.narrate('You tap twice, the way you would knock on someone you did not want to wake.');
  // learning the knock: rushing or hitting too hard costs a little; stepping back is allowed
  let knock = await tapPanel(g);
  for (let tries = 0; knock && knock !== 'soft'; tries++) {
    g.agitate(knock === 'hard' ? 8 : tries ? 0 : 5);
    await g.sound('wallSlide', { pan: -0.8 }, 1.5);
    if (knock === 'hard') {
      g.world.view.pose = 'away';
      await g.narrate('Too hard. It bangs through the hall like something falling. Behind the glass, the shape flinches from the door.', 'Two taps, softly. Like you are not really there.');
      g.world.view.pose = 'reach';
    } else {
      await g.narrate('Not quite. The hand keeps moving. Two taps, with a breath between them.');
    }
    knock = await tapPanel(g);
  }
  if (knock === 'soft') {
    await g.narrate('The hand stops.');
    await g.sound('taps', { pan: -0.8 });
    g.agitate(-6);
  } else {
    await g.narrate('You take your hand away. After a while the sliding stops by itself.');
  }
  g.world.view.pose = 'sit';

  g.stamp('The whiteboard on the fridge.');
  await g.look([{ id: 'whiteboard', label: 'Look at the whiteboard', primary: true }]);
  const grid = el('div', { className: 'board' }, ...[
    'Voice memo: "Note to self. Rug."',
    'Yellow slip: new evening tablet, started last week.',
    'Dana\'s note: "Unwitnessed fall. No injury noted."',
    'Photograph: the living-room clock, stopped at 9:47.',
    `A sticky note in your writing that you do not remember writing: "${g.s.waited} second${g.s.waited === 1 ? '' : 's'}".`,
  ].map((t) => el('div', { textContent: t })));
  const pick = await g.modal('THE WHITEBOARD', [grid, 'There is a marker in the tray. The board has room for one line. What caused it?'],
    Object.entries(BLAME).map(([id, b]) => ({ id, label: b.label })));
  g.s.blame = pick;
  g.world.r.boardTex.redraw({ me: 'ME', rug: 'RUG', tablet: 'TABLET', none: 'NO ONE' }[pick]);
  await g.sound('marker', { pan: -0.6 }, 0.6);
}

export async function found(g) {
  g.stamp('Find a pencil to write the date on the Tues tape.', 0, 40);
  g.world.home();
  await g.look([{ id: 'kitchendrawer', label: 'Look in the kitchen drawer', primary: true }]);
  await g.sound('drawer', { pan: -0.6 });
  await g.narrate('Under the takeaway menus: a micro-cassette in a sandwich bag. In his handwriting: BIN. KEEP.', 'You threw this away at fourteen. He took it out of the bin.');
  await g.look([{ id: 'recorder', label: 'Carry it to the deck and press play', primary: true }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.firstPlay);
  await ageFourteen(g);
  await reframe(g);
}

async function ageFourteen(g) {
  // you are at the door of your own room, your friends behind you; he is
  // across in the kitchen with his back to you, at the kettle
  const doorway = { pos: [-1.8, 1.4, 2.7], look: [-2.55, 1.15, 1.65] };
  const dad = g.world.people?.has('fatherYoung') ? 'fatherYoung' : 'father';
  const at = [-2.25, 0, 1.72], kettle = [-2.68, 1.0, 1.7];
  await g.flashback('a14', { enter: 'teenagers laughing behind a wall, a television on', back: 'the fridge hum, and then the whine, tearing through it', cue: 'friends', backCue: 'fridge', spot: doorway }, async () => {
    g.sound('friends', { pan: 0.3, caption: false }, 0);
    g.world.people?.place(dad, at, kettle, 'idle');
    await g.narrate('The tube light makes everyone look ill. He is at the kettle, sleeves rolled, humming. He has not noticed the laughter through the wall.');
    if (audio.ctx) {
      g.ui.sound('he hums the first phrase, then the second, close and unembarrassed', 10);
      await g.sleep(audio.has('music', 'dad_hum') ? playArrangement({ file: 'dad_hum' }) * 0.8 : playPhrase(0, { gain: 0.16 }));
    }
    await g.narrate('On the other side of the wall, your friends go quiet. They can hear him.', 'You are fourteen, and your face is burning.');
    const start = performance.now();
    await g.choose([{ id: 'hush', label: 'Hush him', small: 'You can wait as long as you like. It cannot be changed.' }]);
    g.s.hushWait = Math.round((performance.now() - start) / 1000);
    await g.say('teen', { pan: 0 });
    await g.narrate('A beat. Then, gently:');
    g.world.people?.place(dad, at, doorway.pos, 'idle');
    await g.say('a14_love', { pan: -0.5 });
    await g.say('a14_alright', { pan: -0.6 });
    g.world.people?.place(dad, at, kettle, 'idle');
    await g.sound('fridge', { pan: -0.6 }, 3);
    await g.narrate('He pours the tea. He never sings that song again.');
    g.world.people?.hide(dad);
  });
}

async function reframe(g) {
  g.stamp('The hum.', 0, 58);
  g.world.focus('monitor');
  g.amb.whineLevel = 0.25;     // the whine ducks, the hum rises
  g.amb.humLoud = true;
  const len = g.amb.callPhrase(0, { gain: 0.22 });
  g.ui.sound('the whine ducks. The hum under it rises: five low notes, and silence, and five low notes again', len + 4);
  await g.sleep(len);
  await g.narrate('You decided it was interference at eight o\'clock, and kept deciding it.', 'It is him. It has always been him. Humming the first phrase, and waiting for the answer, while you recorded the wait.');
  await g.say('second', { pan: -0.4 });
  g.amb.callPhrase(0);
  g.world.view.pose = 'close';
  g.world.focus('door');
  await g.narrate('On the frosted glass the shape stands close, and for the first time all night it does not go away.');
  g.amb.whineLevel = 1;
  // nothing before 1 AM may decide the van by itself
  g.s.agitation = Math.min(g.s.agitation, 60);
  g.s.reframed = true;
  g.time(1, 0);
}
