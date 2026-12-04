// The straight run of the night, 8:04 PM to the reframe: T1 to T5 and the four
// memories. Prose and dialogue follow "PLAYBACK, the story".
import { WEAR } from './state.js';
import { el } from '../ui/ui.js';
import { tunePanel, keysPanel, tapPanel } from './panels.js';
import { MESSAGES, BLAME } from '../story/script.js';
import { playPhrase } from '../audio/song.js';
import { audio } from '../audio/engine.js';
import { PHRASES, BEAT } from '../story/lullaby.js';

const THING = { piano: 'piano', stool: { pos: [-0.15, 1.02, -1.55], look: [0.1, 0.8, -2.5] } };

export async function opening(g) {
  g.stamp('Press the red light on the answering machine.', 20, 4);
  await g.narrate(
    'The house keeps its own weather at night. By eight o\'clock the radiators have stopped ticking and the street has gone down to the sound of one car, far off, deciding not to come this way.',
    'You are in the living room because it is the only room with the whole night in it. Everything the house knows about your father is in this room, and it has all started to smell faintly of dust and warm plastic.',
    "On top of the piano sits the baby monitor. Under the hiss there is a thin, high whine that you stopped hearing an hour ago and now cannot stop hearing.",
    '~ the monitor: hiss, a slow crackle, then the whine, high and steady',
    'Tomorrow at nine a van from Elm Court will come for him. Tonight is the last night he sleeps in this house.',
    'You have one recorder, one blank tape and seven hours. You are going to save his voice.',
  );

  await g.look([{ id: 'machine', label: 'Press the red light on the answering machine', primary: true }]);
  g.time(20, 6);
  await g.sound('tapeStop', {}, 0.6);
  await g.say('dana_msg', { pan: 0.2 });
  await g.narrate(
    "You have heard it five times today. You still glance at the door when she says unsettled, as though he might have been listening from the other side.",
    "The machine holds exactly three things, and you know them by heart. Dana's message. His own greeting, recorded the year he retired. And Mum's, which he never could bring himself to change.",
    'Under the hiss, so quiet you would miss it if you were not afraid of missing things, something hums. Low, tuneless, patient. You decide it is interference. You have a lot to do.',
  );
}

export async function tune(g) {
  g.stamp("Start with Mum's record.", 20, 40);
  g.world.home();
  await g.look([{ id: 'recordplayer', label: "Cue Mum's record", primary: true }]);
  await g.narrate("The disc on the platter is not a real record. It is a home-cut acetate, the label in Mum's round handwriting. Forty seconds of her husband humming, because she asked him to and he went red to the ears.");
  await tunePanel(g);
  await g.narrate("It is the best the song will ever sound. You do not know that yet. You only notice that every time the needle drops the groove gets a little thinner.");
}

export async function locate(g) {
  g.stamp('Lift the needle and go to the piano.', 21, 10);
  g.world.home();
  await g.look([{ id: 'piano', label: 'Sit at the piano', primary: true }]);
  g.amb.callPhrase(0);
  await g.narrate(
    '~ a hum through a cheap speaker, one phrase, five notes',
    'Then nothing. Then, after a while, a second try at the same five notes, a little hoarser. He hums only the first phrase, never the second, and then he waits.',
    'The keys are cold. You know these notes, you have always known them, but your hands have forgotten how to be hands. The way to find his phrase is to find the first key.',
  );
  // the tutorial: finding the first key falls into the oldest memory
  await keysPanel(g, 0, { find: true, findOnly: true, canLeave: false, intro: 'Find the first key.' });
  await ageEight(g);
  g.stamp('Play his phrase.', 21, 12);
  g.world.focus('piano', true);
  await g.narrate('The piano is exactly the right size again, which feels like a small unfairness.');
  await keysPanel(g, 0, { canLeave: false, intro: 'He hums it again. Play his phrase.' });
  await g.narrate(
    'You play his phrase. Five notes. Your answer comes out of the piano as a hum of your own, and it hangs in the room next to his.',
    'A pause. Then, through the door, two very soft taps. Slower than the ones you would have made. Yes.',
  );
  await g.sound('taps', { pan: -0.8 });
  await g.narrate('It is the first time he has answered you all night.', "On the mantel the music box waits, Mum's wind-up box with its comb of twenty-five little teeth. You could check the tune against it. You could also just trust your hands.");
  const c = await g.choose([
    { id: 'wind', label: "Wind Mum's music box and check the tune", small: 'Each winding costs teeth.' },
    { id: 'trust', label: 'Leave it. Trust your hands.' },
  ]);
  if (c === 'wind') await musicBox(g, { memory: true });
}

async function ageEight(g) {
  await g.flashback('a8', { enter: 'a kettle starting to boil, a spoon in a cup, a radio low in the next room', back: 'the monitor hiss, then the whine, creeping back under everything', spot: THING.stool }, async () => {
    g.sound('kettle', { pan: 0.8, caption: false }, 0);
    await g.narrate('The piano is bigger. Everything is bigger. Your feet hang a long way above the pedals, and the stool smells of the lemon polish Mum will not let anyone use on the lid.', 'Dad is beside you, forty years old and enormous and warm, in the cardigan with the elbow gone.');
    await g.say('a8_right', { pan: -0.4 });
    await g.narrate('He hums them low, rolling each one off his thumb.');
    if (audio.ctx) await g.sleep(playPhrase(0, { hoarse: 0 }));
    await g.say('a8_now', { pan: -0.4 });
    await keysPanel(g, 0, { title: 'DAD\'S PIANO', intro: 'Watch his hand. Five notes.', canLeave: false, fromMonitor: false });
    await g.say('a8_like', { pan: 0 });
    await g.say('a8_yours', { pan: -0.4 });
    await g.say('a8_mum', { pan: 0.8 });
    await g.narrate('You swing your feet. You are eight, and it is the best sound in the world.');
    await g.say('a8_rest', { pan: 0 });
    await g.say('a8_later', { pan: -0.4 });
    await g.narrate('He looks at the keys for a while. Then he touches your hair.');
  });
}

export async function musicBox(g, { memory = false } = {}) {
  g.world.focus('musicbox');
  await g.sound('boxWind', { pan: 0.6 });
  g.s.wound += 1;
  g.wear(WEAR.wind);
  if (memory) {
    await g.flashback('a8', { enter: 'a small key turning, metal on metal', back: 'the monitor hiss, then the whine, creeping back', spot: { pos: [1.6, 1.12, -1.55], look: [2.85, 1.25, -1.55] } }, async () => {
      playBox(g);
      await g.say('box_teeth', { pan: 0.3 });
      await g.narrate('You count the notes as they come. You are eight, and you have counted, and the tune stops halfway.');
      await g.say('box_where');
      await g.narrate('She smiles at the ceiling, as if the rest were up there.');
      await g.say('box_keeps', { pan: 0.3 });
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
  await g.narrate('That is him, calm. You have learned the sound tonight, and you will learn two more. A hand sliding slowly along wallpaper means he is looking for the door and cannot find it. A stop-start pace, with a creak where the board gives, means he is restless.', 'Beyond the glass, a shape stands very still and then is not there.');
  g.world.view.pose = 'none';

  g.stamp('Go back to the deck.');
  await g.look([{ id: 'recorder', label: 'Take up the recorder', primary: true }]);
  await g.narrate('A recorder the size of a paperback, with a red button that clunks. What you do not have is tape. There is one blank micro-cassette left in the house, and it is inside the answering machine. If you want to save him, something already on it has to go.');
  g.stamp('Which message do you tape over?', 22, 20);
  g.world.focus('machine');
  const gone = await g.choose(Object.entries(MESSAGES).map(([id, m]) => ({ id, label: `Erase ${m.label}`, small: m.note })));
  g.s.erased.push(gone);
  await g.sound('erase', { pan: 0.5 });
  await g.narrate({
    mum: "You erase Mum's greeting. Her laugh goes first, then her voice, then the small question mark of a pause where she asked whether it was recording. The house now has a silence in it that it has never had before.",
    his: 'You erase his old greeting. Ten clear, steady years of "you\'ve reached this number" go out of the machine in four seconds. You put the worn dub in its place, hiss and all, and tell yourself it is the same man.',
    dana: "You erase Dana's voicemail. The machine does not ask whether you are sure. The number she mentioned was on the tape, and the tape is yours now, and you tell yourself that you will remember it.",
  }[gone]);

  g.world.focus('recorder');
  await g.choose([{ id: 'rec', label: 'Press REC' }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.record);
  g.world.view.recording = true;
  g.world.view.pose = 'sit';
  await g.say('isthatyou', { pan: -0.3 });
  await g.narrate('You look at your hands on the deck. Beyond the frosted glass, the shape turns its back to you.');
  g.world.view.pose = 'away';
  const ask = await g.choose([{ id: 'ask', label: 'Ask him your name' }, { id: 'hum', label: 'Let him hum' }]);
  if (ask === 'ask') {
    g.s.asked = true;
    g.agitate(8);
    await g.narrate('You lean to the monitor and ask, as lightly as you can, whether he remembers your name.');
    await g.say('mine', { pan: -0.3 });
    await g.narrate("It is a good answer. It is also the last time the question will be easy. He never says your name, tonight or after.");
  } else {
    await g.narrate('You say nothing, and the red light holds.');
    const len = g.amb.callPhrase(0);
    g.ui.sound('he hums: the first phrase, and a second go, and something that might be the third', len + 3);
    await g.sleep(len);
    await g.sleep(g.amb.callPhrase(2));
    g.agitate(-4);
    await g.narrate('In the third there is a wrong note, small as a pebble in a shoe. You wince, and then you realise that it was not wrong when he was fifty.');
  }
  await g.sound('tapeStop', {}, 0.6);
  g.world.view.recording = false;
  g.world.view.pose = 'sit';
}

export async function play(g) {
  g.stamp('Play the tapes in the shoebox.', 23, 15);
  g.world.home();
  await g.narrate('There are two tapes in the shoebox to play back. The first is the old one, a micro-cassette in your own handwriting, from before you could have known what it was for. FUNERAL WEEK.');
  await g.look([{ id: 'recorder', label: 'Put FUNERAL WEEK in the deck', primary: true }]);
  await g.narrate('Before you press play, the monitor interrupts you.');
  await g.say('lid', { pan: -0.3 });
  await g.narrate('He is not upset. He is gentle about it, the way he is gentle about everything lately, as if losing a word were a small, polite accident. You go and check that the lid is on a kettle that is not on. Then you laugh, once, alone, because it is the sort of thing he would have laughed at too.');
  await g.choose([{ id: 'play', label: 'Press play' }]);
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
    await g.narrate('The first time through, you could pick things out of the murmur: Auntie. The casserole. Ruth. This time the nouns are going. They are still voices, still human, still sorrowful, but the words have been worn down to the shape of words. Every time you replay a tape, it loses a little.');
  }

  g.stamp('The second tape has a strip of masking tape across it. Tues.', 23, 32);
  await g.choose([{ id: 'tues', label: 'Play the tape marked Tues' }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.firstPlay);
  await theFall(g);
  await whiteboard(g);
}

async function funeralWeek(g) {
  await g.flashback('a11', { enter: 'a hall after a funeral, low murmurs, a cough, a teacup on a saucer', back: 'the tape clicks off', spot: { pos: [-1.3, 1.15, -0.4], look: [-3.4, 0.85, -0.8] } }, async () => {
    g.ui.sound('low voices through the kitchen wall: "Auntie", "the casserole", "Ruth"', 8);
    await g.sound('funeral', { pan: 0.7, caption: false }, 3);
    await g.narrate("Everything in the house is under a dust sheet or in a box. The hall is cold. He is sitting at the bottom of the stairs with his hands between his knees. He is not the man from the piano. He is smaller, and he keeps looking at his hands.");
    await g.say('a11_cant', { pan: -0.4 });
    await g.narrate('You are eleven. You hold on to the banister. You have no idea what a person says.');
    await g.say('a11_try');
    await g.narrate('Small and steady. And then, because it is the only other thing you have:');
    await g.say('a11_please');
    await g.say('a11_alright', { pan: -0.4 });
    if (audio.ctx) {
      g.ui.sound('he hums. The first phrase. The second. On the third his voice cracks, and he stops', 14);
      let t = playPhrase(0, { hoarse: 0.3, gain: 0.17 });
      t += playPhrase(1, { at: t + 0.3, hoarse: 0.4, gain: 0.17 }) + 0.3;
      t += playPhrase(2, { at: t + 0.3, hoarse: 1, gain: 0.15, upTo: 2 });
      await g.sleep(t + 1);
    }
    await g.narrate('You sit down on the stair beside him. You do not say anything. It is the best thing you ever did.');
  });
}

async function theFall(g) {
  const sofa = { pos: [-0.4, 1.05, 2.15], look: [-1.1, 0.75, 0.2] };
  await g.flashback('fall', { enter: 'a mantel clock ticking in a silent room', back: 'the tape runs on into hiss', spot: sofa }, async () => {
    g.sound('clockTick', { pan: 0.7 }, 0);
    await g.narrate('You are on the sofa with the headphones on and the laptop warm against your knees. The recorder runs on the arm of the sofa, taking in the room, taking in the monitor, taking in everything. You are not really listening.');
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
    g.s.waited = Math.max(counted + (counted ? 1 : 0), Math.round((performance.now() - start) / 1000), 1);
    g.ui.objective('');
    g.world.focus('door');
    await g.narrate(g.s.waited >= 5
      ? `You count. You do not decide to count. It is only that your body has not got the message from the sound yet. By ${g.s.waited} the clock has taken the whole room, and you are standing in the hall in socks with the headphones round your neck.`
      : 'You are in the hall before you have decided to move. Socks on wood, the headphones round your neck.',
    'His door is open an inch. You do not look in, because it is the tape, and the tape has no pictures.');
    await g.say('down', { pan: -0.6 });
    await g.narrate("That is all. He is not badly hurt. He says so himself in a moment, and Dana's note will say the same. The mantel clock stopped at the minute it happened, and tonight it is still stopped there. It will not start again until you go to him.");
  });
}

async function whiteboard(g) {
  g.stamp('Listen at his door.', 0, 5);
  await g.look([{ id: 'door', label: 'Listen at his door', primary: true }]);
  g.world.view.pose = 'reach';
  await g.sound('wallSlide', { pan: -0.8 }, 3.4);
  await g.narrate('A hand on the wall, feeling its way along. He is looking for the door. You tap twice, gently, the way you would knock on someone you did not want to wake.');
  // learning the knock: rushing costs a little, once; stepping back is allowed
  let knock = await tapPanel(g);
  for (let tries = 0; knock === 'rushed'; tries++) {
    if (!tries) g.agitate(5);
    await g.sound('wallSlide', { pan: -0.8 }, 1.5);
    await g.narrate('Too quick, or too many. The hand keeps moving. Two taps, with a breath between them.');
    knock = await tapPanel(g);
  }
  if (knock === 'soft') {
    await g.sound('taps', { pan: -0.8 });
    g.agitate(-6);
    await g.narrate('The hand stops. Two taps come back, very soft.');
  } else {
    await g.narrate('You take your hand away from the wood. After a while the sliding stops by itself.');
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
  await g.narrate("At the back, under the takeaway menus: a micro-cassette in a sandwich bag. On the label, in his handwriting, a careful capital hand that you know like your own: BIN. KEEP.", 'You know what it is before you read it. You threw this tape away when you were fourteen. He took it out of the bin.');
  await g.look([{ id: 'recorder', label: 'Carry it to the deck and press play', primary: true }]);
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.firstPlay);
  await ageFourteen(g);
  await reframe(g);
}

async function ageFourteen(g) {
  const kitchen = { pos: [-0.8, 1.4, 1.1], look: [-2.8, 1.0, 1.6] };
  await g.flashback('a14', { enter: 'teenagers laughing in the next room, a television on, indistinct voices behind a wall', back: 'the fridge hum, and then the whine, tearing through it', spot: kitchen }, async () => {
    g.sound('friends', { pan: 0.8, caption: false }, 0);
    await g.narrate('The kitchen light is the long flat tube that makes everyone look ill. Through the wall your friends are laughing at something on the TV.', 'He is at the kettle, in his work shirt with the sleeves rolled. He has not noticed the laughter. He is humming.');
    if (audio.ctx) {
      g.ui.sound('he hums the first phrase, then the second, close and unembarrassed', 10);
      const t = playPhrase(0, { gain: 0.16 });
      await g.sleep(t + playPhrase(1, { at: t + 0.3, gain: 0.16 }) * 0.7);
    }
    await g.narrate("On the other side of the wall, your friends go quiet. They can hear him.", "You are fourteen, and your face is burning, and there is one thing you can do.");
    const start = performance.now();
    await g.choose([{ id: 'hush', label: 'Hush him', small: 'You can wait as long as you like. It cannot be changed.' }]);
    g.s.hushWait = Math.round((performance.now() - start) / 1000);
    await g.say('teen', { pan: 0 });
    await g.narrate('A beat. Then, gently, so gently that it takes you years to hear it properly:');
    await g.say('a14_love', { pan: -0.5 });
    await g.narrate('And then, quieter, to the kettle:');
    await g.say('a14_alright', { pan: -0.6 });
    await g.sound('fridge', { pan: -0.6 }, 3);
    await g.narrate('He pours the tea. He does not hum again. He never sings that song again. The next time you hear it is on a record of your mother\'s, and the time after that is tonight.');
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
  await g.narrate('You have been hearing this hum for five hours. You decided at eight o\'clock that it was interference, and you kept deciding it.', 'It is him. It has always been him. He is standing at the other side of the door, humming the first phrase of the song, and then waiting for the answer, and you have spent the whole night recording the wait.');
  await g.say('second', { pan: -0.4 });
  g.amb.callPhrase(0);
  g.world.view.pose = 'close';
  g.world.focus('door');
  await g.narrate('On the frosted glass, the shape stands very close, and for the first time all night it does not go away.');
  g.amb.whineLevel = 1;
  // nothing before 1 AM may decide the van by itself
  g.s.agitation = Math.min(g.s.agitation, 60);
  g.s.reframed = true;
  g.time(1, 0);
}
