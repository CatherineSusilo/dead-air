// 1 AM to 3 AM: the fork and the three places a person might stand. The clock
// runs, and each function resolves with the ending the night arrived at:
// { id, nearMiss? }.
import { WEAR, addAgitation, checkVan, hhmm, nearMisses, resolveEnding } from './state.js';
import { keysPanel, tapPanel, splicePanel, pillPanel, checklistPanel } from './panels.js';
import { musicBox } from './night.js';
import { MESSAGES } from '../story/script.js';

const LAST = hhmm(2, 55);

// decide what the night adds up to. a finale that misses still says why
function conclude(g, finale, { tried = false, extra = [] } = {}) {
  g.s.finale = finale;
  const id = resolveEnding(g.s);
  const nearMiss = tried && id === 'nothing' ? [...extra, ...nearMisses(g.s)] : null;
  return { id, nearMiss };
}

const vanResult = (g, style) => {
  const s = g.s;
  s.vanStyle ??= style ?? (s.rec ? 'calling' : 'quietly');
  s.vanTriggered = true;
  s.finale = 'van';
  return { id: 'van' };
};

export async function fork(g) {
  const s = g.s;
  g.checkpoint();
  g.world.home();
  g.world.view.pose = 'close';
  g.stamp('Choose where to stand.', 1, 0);
  await g.narrate('The room offers you three places to stand.', 'You can go back to the deck, where the red light is, where the work was. You can put everything down and go to the door, where he is. Or you can go to the phone, where there are people whose job this is.', 'None of them is the right one. All of them are somewhere a person might stand at one in the morning.');
  const c = await g.choose([
    { id: 'deck', label: 'The Deck', small: 'Arm the recorder and keep archiving.' },
    { id: 'door', label: 'The Door', small: 'Put the recorder down. Go to the piano and to his door.' },
    { id: 'phone', label: 'The Phone', small: 'Pick up the landline.' },
  ]);
  g.free = true;
  let result;
  if (c === 'deck') result = await deck(g);
  else if (c === 'phone') result = await phone(g);
  else {
    s.route = 'B';
    g.world.focus('piano');
    await g.narrate('You put the recorder down on the lid of the piano, its red light dark. It is surprisingly heavy to put down.', 'The whine has a direction now. It is coming from the sideboard.');
  }
  result ??= await room(g);
  g.free = false;
  return result;
}

// ---------- the room, yours until three ----------
async function room(g) {
  const s = g.s;
  for (;;) {
    if (s.vanTriggered || s.calledVan) return vanResult(g);
    if (s.clock >= hhmm(2) && s.clock < hhmm(2, 50) && !s.plays.check && !s.bin) {
      s.plays.check = 1;
      await g.narrate('At two the house wants its second check, and you give it: ear to the glass, a listening that is half habit now.', 'The Bin tape is in your pocket. You could play it to him. You could keep it, and listen alone, so that only you hear. Or you could put it back in the bin, where you put it the first time.');
    }
    if (s.clock >= hhmm(2, 50) && !s.plays.last) {
      s.plays.last = 1;
      await g.narrate(
        s.checklist === 'honest' ? 'You wrote the word yes, and then, in the margin, because there is a margin: he hums.' : s.checklist === 'flatter' ? 'You ticked the boxes the way you would want them ticked, and put the pencil down on its string.' : 'The checklist still hangs from its string.',
        'It is ten to three. On the other side of the door, he hums the first phrase, and waits. His door, or the piano. What do you do?',
      );
    }
    g.world.home();
    g.ui.objective(s.clock >= hhmm(2, 50) ? 'It is ten to three. What do you do?' : 'The room is yours. Listen to him.');
    const items = [
      { id: 'piano', label: s.answers < 6 ? 'Sit at the piano' : 'Sit at the piano and wait', primary: true },
      { id: 'door', label: 'Go to his door', primary: true },
      !s.aids && { id: 'drawer', label: 'The sideboard drawer, where the whine is' },
      { id: 'recorder', label: s.bin ? 'The deck' : 'The deck, and the tape in your pocket' },
      { id: 'monitor', label: 'Press CALL OUT on the monitor' },
      { id: 'musicbox', label: "Wind Mum's music box" },
      !s.round.curtains && { id: 'curtains', label: 'Draw the curtains' },
      !s.round.lamp && { id: 'lamp', label: 'Switch on the warm lamp' },
      !s.round.mainOff && { id: 'mainswitch', label: 'Switch off the main light' },
      !s.round.cloth && { id: 'tv', label: 'Put the dust cloth over the television' },
      !s.round.radio && { id: 'radio', label: 'Turn the radio down to a click' },
      !s.round.pills && { id: 'pills', label: 'Fill the pill organiser' },
      !s.checklist && { id: 'checklist', label: 'The care-home checklist' },
      { id: 'sofa', label: 'Sit quietly for a while' },
      { id: 'phone', label: 'The telephone' },
      g.world.spill.visible && { id: 'spill', label: 'Step on the loose tape' },
    ].filter(Boolean);
    const id = await g.look(items);
    if (id === 'van' || s.vanTriggered) return vanResult(g);
    const out = await ACTIONS[id]?.(g);
    if (out) return out;
  }
}

// the Care Round: small choices that tell a frightened man the day is over
async function round(g, key, sound, apply) {
  const s = g.s;
  if (!s.plays.round) {
    s.plays.round = 1;
    await g.narrate("The thing Dana's sheet calls the Care Round, which you have been doing without knowing it was a round: the curtains drawn against the street, the warm lamp on and the main light off, the dust cloth over the television, the radio turned down to a dead click. And the pills, and the form.", 'It is a quiet that has to be built, like a fire.');
    g.world.focus(key === 'mainOff' ? 'mainswitch' : key === 'cloth' ? 'tv' : key);
  }
  if (sound) await g.sound(sound, {}, 1.2);
  s.round[key] = true;
  apply?.();
  g.advance(3);
  finishRound(g);
}

function finishRound(g) {
  const s = g.s;
  if (!s.roundDone && s.checklist && Object.values(s.round).every(Boolean)) {
    s.roundDone = true;
    g.agitate(-15);
    g.ui.sound('the house settles: lamplight, and nothing talking', 4);
  }
}

const ACTIONS = {
  curtains: (g) => round(g, 'curtains', 'curtains', () => { g.world.view.curtainsClosed = true; }),
  lamp: (g) => round(g, 'lamp', 'lamp', () => { g.world.view.lampOn = true; }),
  mainswitch: (g) => round(g, 'mainOff', 'switchOff', () => { g.world.view.mainOff = true; }),
  tv: (g) => round(g, 'cloth', 'cloth', () => { g.world.view.tvCovered = true; g.amb.tvCovered = true; }),
  radio: (g) => round(g, 'radio', 'radioOff', () => { g.world.view.radioOff = true; g.amb.radioOff = true; }),
  async pills(g) { await pillPanel(g); await round(g, 'pills'); },
  async checklist(g) {
    g.s.checklist = await checklistPanel(g);
    g.advance(5);
    await g.narrate(g.s.checklist === 'honest' ? 'You write the word yes, and then, in the margin, because there is a margin: he hums.' : 'You tick the boxes the way you would want them ticked, and put the pencil down on its string.');
    finishRound(g);
  },

  async sofa(g) {
    g.world.focus('sofa');
    await g.narrate('You sit and do nothing at all. The monitor breathes. It is not wasted time; he can hear that nobody is hurrying.');
    g.agitate(-6);
    g.advance(8);
  },

  async spill(g) {
    await g.sound('reversed', { pan: -0.6 });
    g.agitate(3);
  },

  async monitor(g) {
    await g.sound('buzzer', {}, 1);
    g.agitate(22);
    g.advance(3);
    await g.say('startled', { pan: -0.7 });
    await g.sleep(3);
    await g.say('echo', { pan: -0.2 });
    if (!g.s.plays.echo) {
      g.s.plays.echo = 1;
      await g.narrate("Three seconds later, from the monitor's speaker, in a voice that is yours and fourteen. You do not know how it got onto the speaker.");
    }
  },

  async musicbox(g) { await musicBox(g); g.advance(4); },

  async drawer(g) {
    const s = g.s;
    g.world.view.aidsDrawerOpen = true;
    await g.sound('drawer', { pan: 0.7 });
    if (g.amb.whineLevel === 1) {
      g.amb.whineLevel = 0.8;
      await g.narrate('The drawer with the string and the spare keys. In a flat tin lined with felt, his hearing aids. Both of them are switched on. They have been singing at the dead air for months.', 'You turn them off, and the whine drops by a hair. It does not stop. The cells are almost dead, and a dying cell is what makes them sing. There is a card of new ones under the string.');
    }
    const c = await g.choose([
      { id: 'fit', label: 'Fit the new batteries', small: 'Two tiny clicks.' },
      { id: 'shut', label: 'Leave the drawer shut', small: 'You have a song to get to.' },
    ]);
    if (c === 'fit') {
      await g.sound('batteryClick', {}, 0.5);
      await g.sound('batteryClick', { caption: false }, 0.5);
      s.aids = true;
      g.amb.endWhine();
      g.advance(10);
      await g.narrate('The whine stops. It does not fade. It stops, as a glass stops ringing when you wet your finger, and the room is suddenly larger around you. You hear the clock properly, the fridge, the dry tick of the radiator, your own breath.', 'It will not mend anything. It is only that he has not heard the room properly for a long time, and he will be listening for you tonight.');
    }
    g.world.view.aidsDrawerOpen = false;
  },

  async door(g) {
    const s = g.s;
    g.world.focus('door');
    if (!s.plays.hall) {
      s.plays.hall = 1;
      await g.narrate('The hall is longer than it should be. It always is, at night, when he is not calm. You walk it anyway, and it gets shorter the closer you stay to the door.');
    }
    const c = await g.modal('HIS DOOR', [s.agitation >= 70 ? 'Behind it, a stop-start pace, and the board that gives.' : 'Behind it, he hums the first phrase, and waits.'], [
      { id: 'tap', label: 'Tap twice, softly' },
      s.aids && !s.plays.aidsGiven && { id: 'aids', label: 'Set the aids on the table inside' },
      { id: 'mum', label: "Play Mum's greeting through the monitor, then open the door", disabled: s.erased.includes('mum'), why: 'You erased it.' },
      { id: 'open', label: 'Open the door without a plan' },
      { id: 'floor', label: 'Sit with your back to it until morning' },
      { id: 'back', label: 'Step back' },
    ].filter(Boolean));
    if (c === 'tap') {
      const r = await tapPanel(g);
      if (r === 'soft') {
        await g.sound('taps', { pan: -0.8 });
        g.agitate(-9);
        await goneToHim(g);
      } else if (r === 'rushed') {
        g.agitate(8);
        await g.sound('pacing', { pan: -0.8 });
      }
      g.advance(4);
    }
    if (c === 'aids') {
      s.plays.aidsGiven = 1;
      await g.sound('creak', { pan: -0.7 });
      await goneToHim(g);
      await g.narrate('You open the door an inch, set the aids on the table inside, and shut it again. A moment later, through the wood, a small sound you have not heard in a year: a man putting something in his ear, and breathing out.');
      g.agitate(-8);
      g.advance(6);
    }
    if (c === 'mum') return openDoor(g, { greeting: true });
    if (c === 'open') return openDoor(g, {});
    if (c === 'floor') {
      s.rec = false;
      await g.narrate('You sit down on the floor outside his door with your back against it, and you wait.');
      return conclude(g, 'dawn');
    }
  },

  async piano(g) {
    const s = g.s;
    g.world.focus('piano');
    const c = await g.modal('THE PIANO', [s.answers < 6 ? `You have answered him ${s.answers} time${s.answers === 1 ? '' : 's'}.` : 'You have answered every phrase he gave you.'], [
      s.answers < 6 && { id: 'answer', label: 'Answer his phrase' },
      { id: 'wait', label: 'Wait here for the second verse', title: 'This is the end of the night.' },
      { id: 'back', label: 'Step back' },
    ].filter(Boolean));
    if (c === 'answer') {
      const i = s.answers;
      const r = await keysPanel(g, i, {
        intro: i === 3 ? 'You have never heard the fourth. It is the beginning of the second verse. You listen, and find that your hands do.' : i === 0 ? 'He hums the first phrase.' : 'He goes on. The next phrase.',
      });
      if (r.answered) {
        s.answers += 1;
        g.agitate(-10);
        g.advance(8);
        await goneToHim(g);
      }
    }
    if (c === 'wait') return lastScene(g);
  },

  async recorder(g) {
    const s = g.s;
    g.world.focus('recorder');
    const c = await g.modal('THE DECK', [s.bin ? 'The recorder, dark.' : 'The Bin tape is in your pocket. You have been aware of it all night as a small, dense weight against your hip.'], [
      !s.bin && { id: 'tohim', label: 'Play the Bin tape to him, through the wall' },
      !s.bin && { id: 'alone', label: 'Keep it, and listen alone on headphones' },
      !s.bin && { id: 'thrown', label: 'Put it back in the bin' },
      { id: 'arm', label: 'Arm the recorder and keep archiving' },
      { id: 'back', label: 'Step back' },
    ].filter(Boolean));
    if (c === 'tohim') {
      s.bin = 'tohim';
      await g.sound('clunk', {}, 0.5);
      await g.say('teen', { pan: -0.8 });
      await g.sleep(3);
      await g.say('alright_now', { pan: -0.7 });
      await g.narrate('Not a confession, because you cannot make one on a tape. A fact he has a right to know you know. Then the silence, and from him a small sound that might have been "Alright, love."');
      g.advance(10);
    } else if (c === 'alone') {
      s.bin = 'alone';
      await g.sound('clunk', { gain: 0.5 }, 0.5);
      await g.narrate('You listen to it with the headphones on, so that only you hear. It is not any quieter that way.');
      g.agitate(6);
      g.advance(8);
    } else if (c === 'thrown') {
      s.bin = 'thrown';
      await g.narrate('You put it back in the bin, where you put it the first time. You stand there looking at the lid.');
      g.advance(3);
    } else if (c === 'arm') {
      return deck(g);
    }
  },

  phone: (g) => phone(g),
};

// going to him restarts the clock that stopped when he fell
async function goneToHim(g) {
  if (g.s.plays.clock) return;
  g.s.plays.clock = 1;
  g.world.view.clockRunning = true;
  await g.sound('clockTick', { pan: 0.7 }, 1.5);
  g.ui.sound('behind you, on the mantel, a stopped clock ticks once, and then keeps going', 5);
}

async function openDoor(g, { greeting }) {
  const s = g.s;
  s.door = s.clock;
  await goneToHim(g);
  if (greeting) {
    s.mumPlayed = true;
    await g.say('mum_msg', { pan: 0.2 });
    if (s.answers < 3) {
      await g.narrate('You have given him too few answers tonight. He hears her voice, and he does not believe that anyone is at the door.');
      return conclude(g, 'door', { tried: true });
    }
  }
  const ruth = s.answers >= 3 && (greeting || s.bin === 'tohim');
  if (!ruth) {
    await g.sound('creak', { pan: -0.6 });
    await g.narrate('You open the door an inch without knowing what you will say. It is dark in there, and warm, and he does not know yet that it is you.');
    return conclude(g, 'door', { tried: s.answers >= 3 || greeting });
  }
  await g.narrate('Behind the door, quiet. Then the soft sound of a body getting up.');
  await g.sound('shuffle', { pan: -0.8 }, 3);
  await g.sound('creak', { pan: -0.6 });
  g.world.view.pose = 'close';
  await g.narrate('You open the door. The lamp is behind him, and for a moment all of him that you can see is the way he is standing. It is relief. You have waited all night for it.');
  await g.say('ruth', { pan: -0.5 });
  await g.narrate('You could tell him. You could say it is you. You could say your name, which he has not said all night and will not say now. You hold his hands. Her hands, he said. They are warm.');
  const c = await g.choose([
    { id: 'here', label: '"...Here."' },
    { id: 'me', label: 'Gently say it is you' },
  ]);
  if (c === 'here') {
    s.answeredRuth = true;
    await g.say('here');
  } else {
    await g.narrate('You tell him, gently, that it is you. He takes his hands back, politely, to think about it. The door stays open.');
  }
  return conclude(g, 'door');
}

// ---------- the last phrase, at the piano ----------
async function lastScene(g) {
  const s = g.s;
  g.ui.objective('');
  g.world.focus('piano');
  if (s.clock < LAST) { s.clock = LAST; g.advance(0); }
  if (s.vanTriggered) return vanResult(g);
  const len = g.amb.callPhrase(0);
  await g.sleep(len);
  await g.narrate(
    'You sit at the piano and wait, and he hums.',
    'First verse, three phrases. You answer. Fourth, fifth, and you answer.',
    s.answers < 6 ? 'You are not sure of the notes. He waits for you a bar longer than he should.' : 'Your hands know them now.',
  );
  if (s.answers < 6) await g.sleep(3);
  await g.sleep(g.amb.callPhrase(5));
  await g.narrate("The sixth phrase is the last of it. He hums it, very quietly, and the monitor's light is a thin green line, and under your right hand, where the recorder sits on the lid, the red button is exactly where your thumb falls.", 'You could have all of this. You could keep it.');
  const c = await g.choose([
    { id: 'rec', label: 'Press REC' },
    { id: 'dark', label: 'Leave the red light dark' },
  ]);
  if (c === 'rec') {
    s.rec = true;
    s.recAfterReframe = true;
    g.wear(WEAR.record);
    await g.sound('clunk', {}, 0.5);
    return conclude(g, 'recLast', { tried: true });
  }
  s.rec = false;
  return conclude(g, 'piano', { tried: true });
}

// ---------- the Deck ----------
async function deck(g) {
  const s = g.s;
  const first = !s.recAfterReframe;
  s.route ??= 'A';
  g.world.focus('recorder');
  g.ui.objective('The deck.');
  if (first) {
    await g.narrate('You choose the machine. Of course you do. It has never once asked you to say anything.');
    await g.choose([{ id: 'rec', label: 'Press REC' }]);
  }
  s.rec = true;
  s.recAfterReframe = true;
  g.wear(first ? WEAR.armDeck : WEAR.record);
  g.world.view.recording = true;
  await g.sound('clunk', {}, 0.5);
  if (first) {
    s.route = 'A';
    g.advance(5);
    await g.narrate("You press REC again and hold the monitor's speaker against the microphone like a shell against an ear. A tape is a polite way of waiting. You have a lot of patience tonight.", 'Each minute takes something. The reverb in the room shrinks. The warm pad that sat under his song in the record is gone, and the bass is following.');
  }
  const leave = async () => {
    s.rec = false;
    g.world.view.recording = false;
    await g.sound('tapeStop', {}, 0.6);
    await g.narrate('You stop the tape. The red light goes out. The room is still there.');
    s.route = 'B';
    return null;
  };

  // only so much tape: more room means another message
  if (s.erased.length < 2 && !s.plays.askedErase) {
    s.plays.askedErase = 1;
    await g.narrate('There is only so much tape. If you want to keep going, there is only one place to find more: the machine, and what is still on it.');
    g.world.focus('machine');
    const left = Object.entries(MESSAGES).filter(([id]) => !s.erased.includes(id));
    const c = await g.choose([
      ...left.map(([id, m]) => ({ id, label: `Erase ${m.label}`, small: m.note })),
      { id: 'keep', label: 'Keep what is left on the machine', small: 'Work with the fragments you already have.' },
      { id: 'stop', label: 'Stop the tape and go to him' },
    ]);
    if (c === 'stop') return leave();
    if (c !== 'keep') {
      s.erased.push(c);
      await g.sound('erase', { pan: 0.5 });
    }
  }

  // two erased messages make room for two more fragments
  while (s.erased.length >= 2 && (s.plays.fragments ?? 0) < 2) {
    if (s.vanTriggered) return vanResult(g);
    const n = s.plays.fragments ?? 0;
    g.world.focus('recorder');
    const r = await g.choose([{ id: 'frag', label: `Record the ${n ? 'second' : 'first'} new fragment` }, { id: 'stop', label: 'Stop the tape and go to him' }]);
    if (r === 'stop') return leave();
    await g.sleep(g.amb.callPhrase(n));
    g.wear(WEAR.fragment);
    g.advance(18);
    s.plays.fragments = n + 1;
  }

  if (s.vanTriggered) return vanResult(g);
  if (s.clock < hhmm(2, 10)) { s.clock = hhmm(2, 10); g.advance(0); }
  if (s.vanTriggered) return vanResult(g);
  await g.narrate(
    'The middle of the night is a long hall.',
    'On the mantel, the family photograph has changed. You are fairly sure it has. The faces have gone smooth, like pebbles.',
    s.round.cloth ? 'The television is under its cloth. The syllable in the static does not care.' : "The television's static has started to carry a syllable in it, a half-sound, almost a name.",
    'You find a loop of brown tape in your lap that you did not unspool. You replay his hum to check that it is still there. Each time it is a little less him. You are saving him so thoroughly that you are wearing him away.',
  );
  for (;;) {
    if (s.vanTriggered) return vanResult(g);
    g.world.focus('recorder');
    const room4 = (s.plays.fragments ?? 0) >= 2;
    const c = await g.choose([
      { id: 'bench', label: 'Open the Splice Bench', small: 'Build the one perfect take.', disabled: !room4, why: 'Needs a second message erased.' },
      { id: 'run', label: 'Leave the red light on and let the tape run' },
      { id: 'stop', label: 'Stop the tape and go to him' },
    ]);
    if (c === 'stop') return leave();
    if (c === 'bench') {
      if (await splicePanel(g) === 'play') return conclude(g, 'splice', { tried: true });
      continue;
    }
    // hours of tape wind from one spool onto the other
    g.ui.objective('The tape runs.');
    while (s.wear < 72) {
      g.wear(4);
      g.advance(4);
      g.ui.sound('the reels turn; something drops out of the room', 1.5);
      await g.sleep(1.3);
      if (s.vanTriggered) return vanResult(g);
    }
    return conclude(g, 'tape', { tried: s.answers > 2 });
  }
}

// ---------- the Phone ----------
async function phone(g) {
  const s = g.s;
  g.world.focus('phone');
  g.ui.objective('The landline.');
  await g.sound('dialTone', { pan: 0.3 }, 1.6);
  const noNumber = s.erased.includes('dana');
  if (!s.plays.phone) {
    s.plays.phone = 1;
    s.route ??= 'C';
    await g.narrate(
      'The corded phone sits where it has always sat, on the little table under the coats, and the receiver weighs more than it should. Dial tone, a low flat note that sounds like a held breath.',
      noNumber ? 'The sticker by the phone says NIGHT LINE and nothing else. The number was in the message you erased, and the sticker has peeled where the number used to be.' : "The sticker by the phone says NIGHT LINE, and a number in Dana's round writing.",
      "Beside the phone, in pencil on the wallpaper, there is a second number. It is Mum's, from the years before mobile phones.",
      s.advised && 'Dana has already told you to keep the lights low and the radio off, and to sit near the door. You are not doing that. You are standing at a phone.',
    );
  }
  for (;;) {
    if (s.vanTriggered) return vanResult(g);
    g.world.focus('phone');
    const c = await g.choose([
      { id: 'line', label: 'Dial the night line', disabled: noNumber, why: 'The number is gone.' },
      { id: 'old', label: "Dial Mum's old number" },
      { id: 'run', label: 'Put the receiver down and let the night run' },
      { id: 'back', label: 'Hang up and go back to the room' },
    ]);
    if (c === 'back') {
      await g.sound('receiver', { pan: 0.3 }, 0.6);
      s.route = s.route === 'C' ? 'B' : s.route;
      return null;
    }
    if (c === 'old') {
      await g.sound('dialling', { pan: 0.3 }, 2);
      await g.sound('deadNumber', { pan: 0.3 }, 1.8);
      if (s.erased.includes('mum')) {
        await g.narrate('No greeting follows. You erased that, and the machine has nothing to give you. You put the receiver down very softly, as if it could hear.');
      } else {
        await g.narrate('Then, from somewhere that is not the phone, from the machine on the sideboard, a click, and her voice.');
        await g.say('mum_msg', { pan: 0.6 });
        await g.narrate('You listen all the way to the end. You say nothing at the beep, and put the receiver down.');
      }
      g.advance(6);
    }
    if (c === 'line') {
      const out = await nightLine(g);
      if (out !== undefined) return out;
    }
    if (c === 'run') return letItRun(g);
  }
}

async function nightLine(g) {
  const s = g.s;
  await g.sound('dialling', { pan: 0.3 }, 2);
  await g.say('dana_pickup', { pan: 0.3 });
  await g.narrate('She is not asleep. Nobody on the night line is.');
  await g.say('dana_who', { pan: 0.3 });
  await g.narrate('You have no good answer to that. You say it is a bit of both.');
  await g.say('dana_honest', { pan: 0.3 });
  const c = await g.choose([
    { id: 'advice', label: 'Ask for advice', disabled: s.advised, why: 'You already asked.' },
    { id: 'come', label: 'Ask them to come now' },
  ]);
  if (c === 'advice') {
    s.advised = true;
    await g.say('dana_advice', { pan: 0.3 });
    await g.sound('receiver', { pan: 0.3 }, 0.6);
    g.agitate(-25);
    g.advance(8);
    s.route = 'B';
    await g.narrate('You write it on the back of your hand. The room is quieter by the time you put the receiver down. It is the kind of quiet that costs nothing, which is the best kind.');
    return null;
  }
  await g.say('dana_come', { pan: 0.3 });
  s.calledVan = true;
  s.vanTriggered = true;
  s.route = 'C';
  await g.narrate('She tells you forty minutes. She says it as if forty minutes were a small thing. You put the receiver down very carefully, as if it might wake something.');
  await g.sound('receiver', { pan: 0.3 }, 0.6);
  g.ui.objective('Forty minutes.');
  const wait = await g.choose([
    { id: 'humming', label: 'Go to the piano and answer his hum until the knock' },
    { id: 'quietly', label: 'Sit on the floor with your back to his door' },
    { id: 'calling', label: 'Go back to the deck and listen to him through the tape' },
  ]);
  if (wait === 'humming') {
    g.world.focus('piano');
    const r = await keysPanel(g, 0, { intro: 'He hums. You answer, until the knock.', canLeave: false });
    if (r.answered) s.answers = Math.max(s.answers, 3);
  } else if (wait === 'quietly') {
    g.world.focus('door');
    await g.sound('shuffle', { pan: -0.8 }, 3);
  } else {
    g.world.focus('recorder');
    s.rec = true;
    await g.sound('clunk', {}, 0.5);
  }
  s.vanStyle = wait;
  return vanResult(g);
}

async function letItRun(g) {
  const s = g.s;
  s.route = 'C';
  await g.sound('receiver', { pan: 0.3 }, 0.6);
  g.world.focus('monitor');
  g.amb.callPhrase(0, { gain: 0.2 });
  await g.narrate('You put the receiver down and let the night run.', 'It runs. The monitor hisses. The hum comes, five notes, and the wait, and five notes again, a little louder each time, a little less patient. The whine builds under it.');
  if (s.clock < hhmm(1, 40)) { s.clock = hhmm(1, 40); g.ui.clock('1:40 AM'); }
  await g.choose([{ id: 'callout', label: 'Press CALL OUT', small: 'You cannot stand it.' }]);
  await g.sound('buzzer', {}, 1);
  addAgitation(s, 30);
  await g.say('startled', { pan: -0.7 });
  await g.sleep(3);
  await g.say('echo', { pan: -0.1 });
  await g.narrate('You do not know how it got onto the speaker. You do not stop to ask. In the hall behind you a stop-start pace begins, back and forth, a floorboard complaining where it always has.');
  await g.sound('pacing', { pan: -0.8 }, 3);
  addAgitation(s, 30);   // nobody goes to him while it runs
  s.clock = Math.max(s.clock, hhmm(2));
  g.ui.clock('2:00 AM');
  // the van still answers only to the handoff's rules
  if (!checkVan(s)) {
    s.route = 'B';
    await g.narrate('You wait it out. The house you made quiet holds. By two the pacing slows, and the hum comes back, five notes, and the wait.');
    return null;
  }
  await g.narrate('At two, he pulls the cord on the pendant alarm by his bed, the one Elm Court gave him. You hear the click of it through the monitor. Somewhere, a line lights up.');
  await g.choose([{ id: 'wait', label: 'Wait' }]);
  return vanResult(g, 'calling');
}
