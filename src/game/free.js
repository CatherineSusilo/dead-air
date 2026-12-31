// 1 AM to 3 AM: the fork and the three places a person might stand. The clock
// runs, and each function resolves with the ending the night arrived at:
// { id, nearMiss? }.
import { WEAR, addAgitation, checkVan, hhmm, nearMisses, resolveEnding, songStage } from './state.js';
import { keysPanel, tapPanel, splicePanel, pillPanel, checklistPanel } from './panels.js';
import { musicBox } from './night.js';
import { MESSAGES } from '../story/script.js';
import { audio } from '../audio/engine.js';
import { playArrangement } from '../audio/song.js';
import { hearingAids } from '../scene/kit.js';
import { cue } from '../audio/sfx.js';
import { FAST } from '../ui/ui.js';

const LAST = hhmm(2, 55);

// decide what the night adds up to. a finale that misses still says why
function conclude(g, finale, { tried = false, extra = [] } = {}) {
  g.s.finale = finale;
  const id = resolveEnding(g.s);
  const nearMiss = tried && id === 'van' ? [...extra, ...nearMisses(g.s)] : null;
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
  g.autosave('fork');
  g.world.home();
  g.world.view.pose = 'close';
  g.stamp('Choose where to stand.', 1, 0);
  await g.narrate('The room offers three places to stand: the deck, where the work was. The door, where he is. Or the phone.');
  const c = await g.choose([
    { id: 'deck', label: 'The Deck', small: 'Keep him on tape. It is not the same as answering him.' },
    { id: 'door', label: 'The Door', small: 'Leave the recorder be. Answer him while he can hear you.' },
    { id: 'phone', label: 'The Phone', small: 'The night line. Or the number on the fridge, if the night is done.' },
  ]);
  g.free = true;
  s.fork = c;
  let result;
  if (c === 'deck') result = await deck(g);
  else if (c === 'phone') result = await phone(g);
  else {
    s.route = 'B';
    g.world.focus('piano');
    await g.narrate('You leave the recorder where it is, dark on the sideboard, and turn your back on it. It is harder to leave than it was to carry.', 'The whine has a direction now. The sideboard drawer.');
  }
  result ??= await room(g);
  g.free = false;
  return result;
}


// pick the free hours back up (after a reload) without replaying the fork
export async function resumeRoom(g) {
  g.free = true;
  g.world.view.pose = 'close';
  const result = await room(g);
  g.free = false;
  return result;
}

// ---------- the Care Round, by ear ----------
// Four things in the room are making a sound that frightens him, and the
// monitor carries it, one at a time. Hear which, click what makes it, and it
// stops. A wrong guess costs a little calm. Nothing here is a list: the room
// tells you what is wrong.
const TROUBLES = [
  { key: 'cloth', id: 'tv', pan: -0.7, cue: 'troubleTv' },
  { key: 'radio', id: 'radio', pan: -0.2, cue: 'troubleRadio' },
  { key: 'mainOff', id: 'mainswitch', pan: 0.6, cue: 'troubleLight' },
  { key: 'curtains', id: 'curtains', pan: 0.8, cue: 'troubleDraught' },
];

// whichever has not been quieted yet, in the order this night's draw gave
const orderOf = (s) => (s.plays.order ??= TROUBLES.map((t) => t.key).sort(() => Math.random() - 0.5));
const troubleNow = (s) => { const k = orderOf(s).find((key) => !s.round[key]); return TROUBLES.find((t) => t.key === k); };

// what is still open, as the room would put it: it follows the night, so it never goes stale
function hubObjective(s) {
  if (s.clock >= hhmm(2, 50)) return 'It is ten to three. What do you do?';
  const open = [];
  if (troubleNow(s)) open.push('something in the room is frightening him: listen, then click what is making the sound');
  else if (!s.round.pills || !s.checklist) open.push('the pills and the form');
  if (!s.aids) open.push('the whine in the monitor');
  if (s.answers < 6) open.push(`answer him at the piano (${s.answers} of 6)`);
  if (!s.bin) open.push('the tape from the kitchen drawer');
  return open.length ? `Still open: ${open.join('; ')}.` : 'The house is settled. Sit at the piano and wait for the second verse, or go to his door.';
}

// ---------- the room, yours until three ----------
async function room(g) {
  let ticker = null;
  const sound = () => {
    const t = troubleNow(g.s);
    if (!t || g.ui.busy()) return;
    cue(t.cue, { pan: t.pan });   // the cue's own caption goes on screen with it
  };
  ticker = setInterval(sound, FAST ? 800 : 9000);
  setTimeout(sound, FAST ? 200 : 1500);
  try { return await roomLoop(g); } finally { clearInterval(ticker); }
}

async function roomLoop(g) {
  const s = g.s;
  for (;;) {
    if (s.vanTriggered || s.calledVan) return vanResult(g);
    g.autosave();
    if (s.clock >= hhmm(2) && s.clock < hhmm(2, 50) && !s.plays.check && !s.bin) {
      s.plays.check = 1;
      await g.narrate('At two the house wants its second check.', 'You have the Bin tape from the kitchen drawer. Play it to him, keep it, or put it back in the bin.');
    }
    if (s.clock >= hhmm(2, 50) && !s.plays.last) {
      s.plays.last = 1;
      const hum = g.amb.callPhrase(0, { gain: 0.15 });
      g.ui.sound('he hums, and waits', hum + 2);
      await g.narrate(
        s.checklist === 'honest' ? 'You wrote yes, and in the margin: he hums.' : s.checklist === 'flatter' ? 'You ticked the boxes the way you would want them ticked.' : 'The checklist still hangs from its string.',
        'Ten to three.',
      );
    }
    g.world.home();
    g.ui.objective(hubObjective(s));
    g.ui.todo(null);
    const items = [
      { id: 'piano', label: s.answers < 6 ? 'Sit at the piano' : 'Sit at the piano and wait', primary: true },
      { id: 'door', label: 'Go to his door', primary: true },
      !s.aids && { id: 'drawer', label: 'The sideboard drawer' },
      { id: 'recorder', label: 'The deck' },
      { id: 'monitor', label: 'Press CALL OUT on the monitor', minor: true },
      { id: 'musicbox', label: "Wind Mum's music box", minor: true },
      !s.round.curtains && { id: 'curtains', label: 'The curtains' },
      !s.round.mainOff && { id: 'mainswitch', label: 'The ceiling light' },
      !s.round.cloth && { id: 'tv', label: 'The television' },
      !s.round.radio && { id: 'radio', label: 'The radio' },
      // the paperwork waits until the room has been quieted: the room speaks first
      !troubleNow(s) && !s.round.pills && { id: 'pills', label: 'Fill the pill organiser' },
      !troubleNow(s) && !s.checklist && { id: 'checklist', label: 'The care-home checklist' },
      { id: 'sofa', label: 'Sit quietly for a while', minor: true },
      { id: 'phone', label: 'The telephone', minor: true },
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
  const now = troubleNow(s);
  if (!s.plays.round) {
    s.plays.round = 1;
    await g.narrate('Something in the room is frightening him, a sound he cannot place. The monitor carries it. Listen for where it comes from, and quiet it.');
  }
  // a guess: the sound that is playing is the one to find
  if (TROUBLES.some((t) => t.key === key) && now && now.key !== key) {
    g.agitate(2);
    g.ui.sound('that is not it. The sound is still there. Listen again', 4);
    return;
  }
  if (sound) await g.sound(sound, {}, 1.2);
  s.round[key] = true;
  if (key === 'mainOff') { s.round.lamp = true; g.world.view.lampOn = true; g.ui.sound('the warm lamp comes on by itself in the dark: a softer light, a softer hum', 4); }
  apply?.();
  g.agitate(-4);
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

// what the room says when the last scene is about to happen without it
const READY = {
  aids: 'He cannot hear you over the whine. Something in the sideboard drawer is still singing at the dark.',
  answers: 'You have not answered him enough. There are phrases he has hummed that you have not met.',
  bin: 'There is a tape in the kitchen drawer that he has never heard.',
  round: 'The house is not settled: a sound in the room, the pills or the form.',
};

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
    await g.narrate(g.s.checklist === 'honest' ? 'You write yes, and in the margin: he hums.' : 'You tick the boxes the way you would want them ticked.');
    finishRound(g);
  },

  async sofa(g) {
    g.world.focus('sofa');
    await g.narrate('You sit and do nothing at all. He can hear that nobody is hurrying.');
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
      await g.narrate('Three seconds later, from the speaker, in a voice that is yours and fourteen.');
    }
  },

  async musicbox(g) { await musicBox(g); g.advance(4); },

  async drawer(g) {
    const s = g.s;
    g.world.view.aidsDrawerOpen = true;
    await g.sound('drawer', { pan: 0.7 });
    if (g.amb.whineLevel === 1) {
      g.amb.whineLevel = 0.8;
      g.ui.sound('the whine drops a hair, and does not stop', 4);
      await g.narrate('His hearing aids lie in a felt tin, both still switched on and shut in the dark, so they ring at themselves. It is the whine you have been hearing through the monitor all night. They have been singing at the dead air for months.', 'You switch them off, and it thins. The old cells are spent. New ones wait under the string.');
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
      g.ui.sound('the whine does not fade. It stops', 4);
      await g.narrate('The room is suddenly larger around you. He has not heard it properly for a long time. Tonight he will be listening for you.');
    }
    g.world.view.aidsDrawerOpen = false;
  },

  async door(g) {
    const s = g.s;
    g.world.focus('door');
    if (!s.plays.hall) {
      s.plays.hall = 1;
      await g.narrate('The hall is longer than it should be. It always is, when he is not calm. It gets shorter the closer you stay.');
    }
    if (s.agitation < 70) g.amb.callPhrase(0, { gain: 0.12 });
    const c = await g.modal('HIS DOOR', [
      s.agitation >= 70 ? 'Behind it, a stop-start pace, and the board that gives.' : 'Behind it, he hums the first phrase, and waits.',
      ...(s.answers < 3 ? ['He has not heard you answer him yet tonight. A voice at the door, now, would be a stranger\'s.'] : []),
    ], [
      { id: 'tap', label: 'Tap twice, softly' },
      s.aids && !s.plays.aidsGiven && { id: 'aids', label: 'Give the aids to him' },
      { id: 'mum', label: "Play Mum's greeting through the monitor, then open the door", disabled: s.erased.includes('mum'), why: 'You erased it.' },
      { id: 'open', label: 'Open the door without a plan' },
      { id: 'floor', label: 'Sit with your back to it until morning' },
      { id: 'back', label: 'Step back' },
    ].filter(Boolean));
    if (c === 'tap') {
      let r = await tapPanel(g);
      // two more goes before he settles or does not: nothing but a little calm is lost
      for (let tries = 0; r && r !== 'soft' && tries < 2; tries++) {
        g.agitate(r === 'hard' ? 4 : 1);
        await g.sound('wallSlide', { pan: -0.8 }, 1.2);
        await g.narrate(r === 'hard' ? 'Too hard. Behind the glass the shape flinches. Softly, like you are not really there.' : 'Not quite. Two taps, with a breath between them.');
        r = await tapPanel(g);
      }
      if (r === 'soft') {
        await g.sound('taps', { pan: -0.8 });
        g.agitate(-9);
        await goneToHim(g);
      } else if (r) {
        g.agitate(4);
        await g.sound('pacing', { pan: -0.8 });
      }
      g.advance(4);
    }
    if (c === 'aids') {
      s.plays.aidsGiven = 1;
      await giveAids(g);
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

  // you stay on the stool: answering, listening and waiting all happen here,
  // and walking back to the middle of the room is its own choice
  async piano(g) {
    const s = g.s;
    g.world.focus('piano');
    for (;;) {
      if (s.vanTriggered || s.calledVan) return;
      // the clock's own beats (the second check, ten to three) belong to the room
      if (s.clock >= hhmm(2, 50) || (s.clock >= hhmm(2) && !s.plays.check && !s.bin)) return;
      const c = await g.modal('THE PIANO', [
        s.answers < 6 ? `You have answered him ${s.answers} time${s.answers === 1 ? '' : 's'}.` : 'You have answered every phrase he gave you.',
        ...(s.answers < 6 ? ['Mum used to say the first verse had six phrases.'] : []),
      ], [
        s.answers < 6 && { id: 'answer', label: 'Answer his phrase' },
        { id: 'wait', label: 'Wait here for the second verse', title: 'This is the end of the night.' },
        { id: 'back', label: 'Go back to the middle of the room' },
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
        continue;
      }
      if (c === 'wait') {
        // the last scene ends the night: before it, say once what still is not in place
        const missing = nearMisses(s).filter((k) => READY[k] && (k !== 'round' || !s.roundDone) && (k !== 'bin' || !s.bin) && (k !== 'aids' || !s.aids));
        const key = missing.join();
        if (missing.length && s.plays.warnedFor !== key) {
          s.plays.warnedFor = key;
          await g.narrate('Something in the house is not in place yet.', ...missing.map((k) => READY[k]));
          const w = await g.choose([
            { id: 'go', label: 'Wait for the second verse anyway', small: 'This is the end of the night.' },
            { id: 'not', label: 'Not yet', small: 'There is still time.' },
          ]);
          if (w === 'not') continue;
        }
        return lastScene(g);
      }
      return;   // back to the middle of the room
    }
  },

  async recorder(g) {
    const s = g.s;
    g.world.focus('recorder');
    const c = await g.modal('THE DECK', [s.bin ? 'The recorder, dark.' : 'The Bin tape, from the kitchen drawer. You have been aware of it since, as a small, dense weight against your hip.'], [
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
      await g.narrate('Not a confession — a fact he has a right to know you know.');
      g.advance(10);
    } else if (c === 'alone') {
      s.bin = 'alone';
      await g.sound('clunk', { gain: 0.5 }, 0.5);
      await g.narrate('You listen on headphones, so only you hear. It is not quieter that way.');
      g.agitate(6);
      g.advance(8);
    } else if (c === 'thrown') {
      s.bin = 'thrown';
      await g.narrate('You put it back in the bin, where you put it the first time.');
      g.advance(3);
    } else if (c === 'arm') {
      return deck(g);
    }
  },

  phone: (g) => phone(g),
};

// the aids, handed over: you hold them out on your palm at his door, and he
// opens it and comes out to you in his slippers, takes them, looks at them,
// and goes back in
async function giveAids(g) {
  const w = g.world, P = w.people;
  w.cinematic(true);
  w.focus('door');
  await w.arrived();
  const V = (x, y, z) => w.camera.position.clone().set(x, y, z);
  // his path keeps off the door's hinge side, where the open leaf stands
  const doorX = w.r.door.getWorldPosition(V(0, 0, 0)).x, z = -0.6;
  const aids = hearingAids();
  w.r.drawer.userData.aids.visible = false;   // out of the tin, into your hand
  w.hands.offer(aids);
  await g.narrate('You hold them out on your open hand, the way you would hold out something to a bird.');
  // he is inside, coming: the door, then him
  P.place('father', [doorX - 1.3, 0, z], [doorX + 2, 1.5, z], 'walk');
  w.view.doorOpen = true;
  await g.sound('creak', { pan: -0.7 }, 0.6);
  await goneToHim(g);
  const cam = w.camera.position;
  await P.walkTo('father', [doorX + 0.75, 0, z], { speed: 0.7, face: [cam.x, 0, cam.z] });
  // he reaches for your hand, slowly, and takes them off your palm
  const held = aids.getWorldPosition(V(0, 0, 0));
  P.rig('father', { look: held, handSpeed: 1.6, hands: { Right: held } });
  await g.sleep(1.8);
  // into his hand, and his fingers close over them (out of sight in his fist)
  aids.removeFromParent();
  w.hands.offer(null);
  // and holds them up close to look at them
  const f = P.persons.get('father').root.position;
  const look = V(f.x + 0.28, 1.28, f.z + 0.04);
  P.rig('father', { look, hands: { Right: look.clone().setY(1.2) } });
  await g.narrate('He takes them off your palm with two fingers, carefully, as if they might still be hot, and looks at them in his hand for a long time.');
  P.rig('father', null);
  await P.walkTo('father', [doorX - 1.3, 0, z], { speed: 0.7 });
  // the door shuts on him before he goes: out of the doorway, he's gone
  w.view.doorOpen = false;
  await g.sound('creak', { pan: -0.7, caption: false }, 1.2);
  P.hide('father');
  g.ui.sound('through the wood: something going into his ear, and a breath out', 4);
  await g.sleep(2);
  w.cinematic(false);
}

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
  }
  // he has to know your voice from the piano before a door means anything
  if (s.answers < 3) {
    g.world.view.doorOpen = true;
    await g.sound('creak', { pan: -0.6 });
    await g.narrate(greeting ? 'He hears her voice and does not believe anyone is there.' : 'You open the door an inch. It is dark in there, and warm, and he does not know yet that it is you.', 'He has not heard you answer him tonight. A voice at the door, now, would be a stranger\'s. You close it, and go back to the piano.');
    g.world.view.doorOpen = false;
    g.agitate(8);
    return null;
  }
  await g.sound('shuffle', { pan: -0.8, caption: false }, 3);
  g.ui.sound('behind the door, quiet. Then a body getting up', 3);
  g.world.view.doorOpen = true;
  await g.sound('creak', { pan: -0.6 });
  g.world.view.pose = 'close';
  await g.narrate('You open the door. The lamp is behind him; all of him you can see is the way he is standing. It is relief.');
  await g.say('ruth', { pan: -0.5 });
  await g.narrate('You hold his hands. Her hands, he says. You go in to him, and you let him be right.');
  await g.say('here');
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
    'You sit at the piano and wait.',
    'First verse, three phrases. You answer. Fourth, fifth — you answer.',
    s.answers < 6 ? 'You are not sure of the notes. He waits a bar longer than he should.' : 'Your hands know them now.',
  );
  if (s.answers < 6) await g.sleep(3);
  await g.sleep(g.amb.callPhrase(5));
  await g.narrate('The sixth phrase is the last of it. Under your right hand, on the lid, the red button sits exactly where your thumb falls.', 'You could keep all of this.');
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
    await g.narrate('You choose the machine. It has never once asked you to say anything.');
    await g.look([{ id: 'rec:rec', label: 'Press REC', primary: true }]);
  }
  s.rec = true;
  s.recAfterReframe = true;
  g.wear(first ? WEAR.armDeck : WEAR.record);
  g.world.view.recording = true;
  await g.sound('clunk', {}, 0.5);
  if (first) {
    s.route = 'A';
    g.advance(5);
    await g.narrate('You hold the speaker to the microphone like a shell to an ear. A tape is a polite way of waiting.', 'Each minute takes something. The room shrinks.');
  }
  const leave = async () => {
    s.rec = false;
    g.world.view.recording = false;
    await g.sound('tapeStop', {}, 0.6);
    await g.narrate('You stop the tape. The red light goes out.');
    s.route = 'B';
    return null;
  };

  // only so much tape: more room means another message
  if (s.erased.length < 2 && !s.plays.askedErase) {
    s.plays.askedErase = 1;
    await g.narrate('Only so much tape. More room lives in the machine, in what is still on it.');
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
      await g.erase(c);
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
  if (!s.round.cloth) {
    g.ui.sound('the static has started to carry a syllable. A half-sound, almost a name', 6);
    g.say('name_syllable', { pan: 0.6, gain: 0.5, quiet: true });
  }
  await g.narrate(
    'The middle of the night is a long hall.',
    'On the mantel, the family photograph has changed. The faces have gone smooth, like pebbles.',
    s.round.cloth && 'The television is under its cloth. The syllable in the static does not care.',
    'A loop of brown tape in your lap that you did not unspool. You are saving him so thoroughly that you are wearing him away.',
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
    // hours of tape wind from one spool onto the other; his voice on it drifts
    // further off the tune the longer it runs
    g.ui.objective('The tape runs.');
    let stage = songStage(s.wear);
    g.muteDecay = true;
    await g.sound('clunk', { caption: false }, 0.5);   // the play key goes down, then the music
    if (audio.ctx) playArrangement({ stage });
    while (s.wear < 72) {
      g.wear(4);
      g.advance(4);
      const st = songStage(s.wear);
      if (st !== stage) {
        stage = st;
        if (audio.ctx) playArrangement({ stage });
        g.ui.sound('his voice on the tape drifts a little further off', 4);
      }
      g.ui.sound('the reels turn; something drops out of the room', 1.5);
      await g.sleep(1.3);
      if (s.vanTriggered) { g.muteDecay = false; return vanResult(g); }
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
      'The receiver weighs more than it should.',
      noNumber ? 'The sticker says NIGHT LINE and nothing else. The number was in the message you erased.' : "The sticker says NIGHT LINE, and a number in Dana's writing.",
      "Beside it, in pencil on the wallpaper, Mum's old number.",
      s.advised && 'Dana told you to keep the lights low and sit near the door. You are standing at a phone.',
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
        await g.narrate('No greeting follows. You erased that. You put the receiver down very softly, as if it could hear.');
      } else {
        await g.narrate('Then, from the machine on the sideboard, a click — and her voice.');
        await g.say('mum_msg', { pan: 0.6 });
        await g.narrate('You listen to the end, say nothing at the beep, and put the receiver down.');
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
  await g.say('you_bitofboth');
  await g.narrate('You have no good answer to that.');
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
    await g.narrate('You write it on the back of your hand. The quiet that costs nothing.');
    return null;
  }
  await g.say('dana_come', { pan: 0.3 });
  s.calledVan = true;
  s.vanTriggered = true;
  s.route = 'C';
  await g.narrate('Forty minutes, she says, as if it were a small thing. You put the receiver down very carefully.');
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
  const len = g.amb.callPhrase(0, { gain: 0.2 });
  g.ui.sound('the hum comes: five notes and a wait, a little louder, a little less patient. The whine builds under it', len + 3);
  await g.narrate('You put the receiver down and let the night run.');
  if (s.clock < hhmm(1, 40)) { s.clock = hhmm(1, 40); g.ui.clock('1:40 AM'); }
  await g.choose([{ id: 'callout', label: 'Press CALL OUT', small: 'You cannot stand it.' }]);
  await g.sound('buzzer', {}, 1);
  addAgitation(s, 30);
  await g.say('startled', { pan: -0.7 });
  await g.sleep(3);
  await g.say('echo', { pan: -0.1 });
  await g.sound('pacing', { pan: -0.8 }, 3);
  addAgitation(s, 30);   // nobody goes to him while it runs
  s.clock = Math.max(s.clock, hhmm(2));
  g.ui.clock('2:00 AM');
  // the van still answers only to the handoff's rules
  if (!checkVan(s)) {
    s.route = 'B';
    await g.narrate('You wait it out. By two the pacing slows, and the hum comes back.');
    return null;
  }
  await g.narrate('At two, he pulls the pendant alarm by his bed. You hear the click of it through the monitor. Somewhere, a line lights up.');
  await g.choose([{ id: 'wait', label: 'Wait' }]);
  return vanResult(g, 'calling');
}
