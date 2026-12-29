// The straight run of the night, 8:04 PM to the reframe: T1 to T5 and the four
// memories. Prose and dialogue follow "PLAYBACK, the story".
import { WEAR } from './state.js';
import { el } from '../ui/ui.js';
import { tunePanel, keysPanel, tapPanel } from './panels.js';
import { MESSAGES, BLAME } from '../story/script.js';
import { playArrangement, pianoNote, boxNote, hum } from '../audio/song.js';
import { tone } from '../audio/synth.js';
import { audio } from '../audio/engine.js';
import * as THREE from 'three';
import { PHRASES, BEAT, phraseNotes } from '../story/lullaby.js';
import { buildPhone } from '../scene/phone.js';
import { CUES } from '../story/cues.js';
import { heartbeat } from '../audio/sfx.js';

const THING = { piano: 'piano', stool: { pos: [-0.15, 1.02, -1.55], look: [0.1, 0.8, -2.5] } };

export async function opening(g) {
  g.stamp('Press the red light on the answering machine.', 20, 4);
  g.ui.sound('the monitor carries his room: hiss, a slow crackle, then the whine, high and steady', 7);
  await g.narrate(
    'The house is quiet by eight.',
    'At nine tomorrow the Elm Court van comes for him. One recorder, one blank tape, tonight. You are going to save his voice.',
  );

  g.world.focus('machine');   // the red light in view while the player is told to press it
  await g.look([{ id: 'machine', label: 'Press the red light on the answering machine', primary: true }]);
  g.time(20, 6);
  await g.sound('tapeStop', { caption: false }, 0.6);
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
  // the player wearing down is on purpose: the first lesson that things here decay, and that the counter on the tape only goes up
  await g.narrate('The player has worn with it: scuffed, smeared, slower. It will not mend. The counter on the tape is what tonight is costing, and nothing tonight turns it back.');
}

export async function locate(g) {
  g.stamp('Go to the piano.', 21, 10);
  g.world.home();
  await g.look([{ id: 'piano', label: 'Sit at the piano', primary: true }]);
  const hum = g.amb.callPhrase(0);
  g.ui.sound('a hum through a cheap speaker: five notes. Then nothing. Then a second try, hoarser', hum + 4);
  await g.narrate('He hums the first phrase, never the second, and waits. The way to find his phrase is to find the first key.');
  // the tutorial: finding the first key falls into the oldest memory
  g.ui.objective('Find the first key: click the keys, or press A to L.');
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
  const dad = g.world.people?.has('fatherYoung') ? 'fatherYoung' : 'father';
  const P = g.world.people;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // he sits on the right of the bench, at the keys, for the whole memory:
  // turning a seated model to face you spins him off the bench, so his head
  // turns instead. a child's eye makes him big. Mum stays in the kitchen.
  const KEYS = { pos: [-0.2, 0.98, -2.0], look: [-0.1, 0.72, -2.4] };   // leaning in on the bench, close enough for a child's arms
  const HIM = { pos: [-0.22, 1.0, -1.82], look: [0.4, 1.16, -2.05] };
  const you = () => g.world.camera.position.clone();
  const key = (note) => g.world.keyMesh(note)?.getWorldPosition(V(0, 0, 0)).add(V(0, 0.045, 0.11));
  const rest = { Left: V(0.36, 0.8, -2.17), Right: V(0.6, 0.8, -2.17) };
  const stage = () => {
    P?.place(dad, [0.42, 0, -1.95], [0.42, 0.7, -3.5], 'sit');
    P?.size(dad, 1.1);
    P?.rig(dad, { lean: 0.12, look: V(0.4, 0.8, -2.4), hands: { ...rest } });
  };
  await g.flashback('a8', { enter: 'a kettle starting to boil, a radio low in the next room', back: 'the monitor hiss, then the whine, creeping back under everything', cue: 'kettle', backCue: 'fridge', spot: THING.stool, stage }, async () => {
    if (audio.ctx) playArrangement({ file: 'flashback_take', level: 0.3 });
    const talk = async (id) => { P?.rig(dad, { look: you() }); await g.say(id, { pan: -0.4 }); };
    // he plays it: his right hand walks the five keys, each one sounding as
    // it goes down, and he hums the same notes with it, on the beat
    let showing = false;
    const showMe = async () => {
      if (showing || !audio.ctx) return;
      showing = true;
      audio.duckArrangement?.(0.12);
      P?.rig(dad, { look: V(0, 0.8, -2.3), handSpeed: 9 });
      const notes = phraseNotes(0), beats = PHRASES[0].map(([, d]) => d * BEAT);
      const lead = 0.25;   // his hand finds the first key before he starts
      hum('dad40', 0, { at: lead, gain: 0.85 });
      let t = lead;
      notes.forEach((n, i) => { pianoNote(n, t, beats[i], 0.17); t += beats[i]; });
      const t0 = performance.now() / 1000;
      const until = (s) => g.sleep(Math.max(0, t0 + s - performance.now() / 1000));
      t = lead;
      for (let i = 0; i < notes.length; i++) {
        const at = key(notes[i]);
        await until(t - 0.16);
        if (at) P?.rig(dad, { hands: { Right: at.clone().add(V(0, 0.035, 0)) } });   // over the key
        await until(t);
        if (at) P?.rig(dad, { hands: { Right: at } });                               // and down
        const m = g.world.keyMesh(notes[i]);
        if (m) { m.position.y = m.userData.y0 - 0.007; setTimeout(() => { m.position.y = m.userData.y0; }, beats[i] * 800); }
        t += beats[i];
      }
      await until(t + 0.2);
      P?.rig(dad, { hands: { Right: rest.Right }, handSpeed: 5 });
      audio.duckArrangement?.(1);
      showing = false;
    };
    g.world.goTo(HIM);
    await g.narrate('The piano is bigger. Your feet hang above the pedals. Dad beside you, forty and enormous and warm.');
    await talk('a8_right');
    g.world.goTo(KEYS);
    g.ui.sound('he plays the five notes, humming each one low as it sounds', 6);
    await showMe();
    g.world.goTo(HIM);
    await talk('a8_now');
    g.world.goTo(KEYS);
    P?.rig(dad, { look: V(0, 0.8, -2.3) });
    await keysPanel(g, 0, { intro: 'Watch his hand. Five notes.', canLeave: false, fromMonitor: false, demo: showMe });
    await g.say('a8_like', { pan: 0 });
    g.world.goTo(HIM);
    await talk('a8_yours');
    P?.place('mother', [-2.0, 0, 1.35], [-0.3, 1.0, -1.6], null);
    P?.stand('mother');   // she just stands in the kitchen doorway: hands by her sides, head still
    P?.blurFace('mother');   // you do not remember her face: it stays a blurred smear
    g.world.goTo({ pos: KEYS.pos, look: [-2.0, 1.2, 1.35] });
    P?.rig(dad, { look: V(-2.0, 1.4, 1.35) });   // he looks where she is too
    await g.say('a8_mum', { pan: -0.5 });
    g.world.goTo(HIM);
    P?.rig(dad, { look: you() });
    await g.narrate('You are eight, and it is the best sound in the world.');
    await g.say('a8_rest', { pan: 0 });
    await talk('a8_later');
    // and his hand comes over to rest on your head
    P?.rig(dad, { handSpeed: 2.5, hands: { Right: you().add(V(0.04, 0.2, 0.05)) } });
    await g.narrate('He touches your hair.');
    P?.rig(dad, { hands: { Right: rest.Right } });
    await g.sleep(0.8);
  });
}

export async function musicBox(g, { memory = false } = {}) {
  g.world.focus('musicbox');
  await g.sound('boxWind', { pan: 0.6 });
  g.s.wound += 1;
  g.wear(WEAR.wind);
  if (memory) {
    const spot = { pos: [1.4, 0.98, -1.75], look: [2.7, 1.2, -1.05] };   // an eight-year-old's eye
    // she is the one talking: stood by the mantel, beside her box
    // in front of the fireplace, not in it: its face is at x 2.53, and she is about 0.2 deep
    const stage = () => { const P = g.world.people; P?.place('mother', [2.0, 0, -1.05], spot.pos, null); P?.stand('mother'); P?.blurFace('mother'); };
    await g.flashback('a8', { enter: 'a small key turning, metal on metal', back: 'the monitor hiss, then the whine, creeping back', cue: 'boxWind', spot, stage }, async () => {
      // she acts what she says: every look and reach follows the line it is on
      const P = g.world.people, V = (x, y, z) => new THREE.Vector3(x, y, z);
      const box = g.world.r.heroes.musicbox.getWorldPosition(V(0, 0, 0));
      const you = g.world.camera.position.clone();
      const ear = () => P?.persons.get('mother')?.root.getObjectByName('Head')?.getWorldPosition(V(0, 0, 0)).add(V(0.1, 0.03, 0.12));
      const mum = (opts) => P?.rig('mother', { lean: 0, ...opts });   // lean 0: the head and spine go back to rest every frame, so the head only ever goes where a line sends it
      const boxLen = playBox(g, { whole: true });   // in the memory the comb is whole
      const t0 = performance.now();
      // "Twenty-five little teeth. One for every note.": she shows you the comb
      mum({ look: box.clone().add(V(0, 0.08, 0)), hands: { Right: box.clone().add(V(0, 0.09, 0.05)) } });
      // "Your dad picked them out himself, if you can believe it.": she turns to you, hand down
      g.later(() => mum({ look: you, hands: { Right: null } }), 4.6);
      // "He sat up one whole evening with a tuning fork.": a hand to her ear, holding it up
      g.later(() => { const e = ear(); if (e) mum({ look: box.clone().add(V(0, 0.2, 0)), hands: { Right: e } }); }, 7.6);
      await g.say('box_teeth', { pan: 0.3 });
      mum({ look: box.clone().add(V(0, 0.08, 0)), hands: { Right: null } });   // the tune stops halfway: you both look at the box
      await g.narrate('You count the notes as they come. The tune stops halfway.');
      mum({ look: you });   // "Where's the rest?": she looks down at you
      await g.say('box_where');
      mum({ look: V(box.x, 2.9, box.z - 0.1) });   // "She smiles at the ceiling, as if the rest were up there."
      await g.narrate('She smiles at the ceiling, as if the rest were up there.');
      mum({ look: you });   // "That's your dad's. He keeps it.": back to you
      await g.say('box_keeps', { pan: 0.3 });
      // the box plays out to its last note before the memory goes
      await g.sleep(Math.max(0, boxLen + 0.6 - (performance.now() - t0) / 1000));
    });
  }
  // tonight's box, after the memory's: you hear what the winding cost
  g.world.focus('musicbox');
  await g.sleep(playBox(g) + 0.4);
  const flat = boxFlat(g.s.wound);
  await g.narrate(g.s.wound >= 4 ? 'The second verse is gone from the box for good. The only copy left is in him.'
    : flat <= 2 ? 'Two teeth from the end of the comb lie flat now.'
    : `${{ 4: 'Four', 6: 'Six', 8: 'Eight' }[flat] ?? 'Ten'} teeth from the end of the comb lie flat now, and the spring runs slower.`);
}

// teeth flattened by winding: two more each time, from the end of what it plays
const boxFlat = (wound) => Math.min(12, wound * 2);

// The comb has a tooth for every note, and the box plays the first verse and
// stops halfway. Each winding flattens two teeth from the end of that run —
// a flat tooth only knocks — and the tired spring drags the tune slower and a
// little flat, worst at the end. returns seconds
export function playBox(g, { whole = false } = {}) {
  if (!audio.ctx) return 3;
  const notes = [0, 1, 2].flatMap((i) => PHRASES[i]);
  const wound = whole ? 0 : g.s.wound;
  const flat = whole ? 0 : boxFlat(wound);
  const slow = 1 + wound * 0.07;
  let t = 0;
  notes.forEach(([n, d], k) => {
    const late = k / notes.length;   // the spring is weakest at the end
    const dur = d * BEAT * slow * (1 + late * wound * 0.06);
    if (k >= notes.length - flat) tone(audio.song, { freq: 140 + Math.random() * 40, at: t, dur: 0.05, gain: 0.05, attack: 0.001 });
    else boxNote(n, t, 0.12 * (1 - late * wound * 0.05), audio.song, -wound * 6 * late);
    t += dur;
  });
  return t;   // all of it: whoever waits on the box waits until the last tooth
}

export async function record(g) {
  g.stamp('Check on him.', 22, 0);
  g.world.home();
  await g.look([{ id: 'door', label: 'Listen at his door', primary: true }]);
  // his shape follows the sounds: far off and faint, walking left; a hand on
  // the wallpaper as he goes; then he turns, comes to the door and stands
  const sil = g.world.r.sil;
  g.world.view.pose = 'none';
  sil.act('steps');
  await g.sound('shuffle', { pan: -0.8 }, 4.2);
  await g.narrate('That is him, calm. Two more sounds to learn.');
  sil.act('wall');
  await g.sound('wallSlide', { pan: -0.8, caption: false }, 3.8);
  g.ui.sound('a hand sliding on the wallpaper: he is looking for the door', 4);
  const close = sil.act('approach');
  await g.sound('pacing', { pan: -0.8, caption: false }, 4.5);
  g.ui.sound('a stop-start pace: restless', 3);
  await close;
  await g.narrate('Beyond the glass, a shape stands very still.');
  // and back into the room, until he is gone
  await sil.act('leave');
  await g.narrate('Then it is not there.');

  g.stamp('Go back to the deck.');
  await g.look([{ id: 'recorder', label: 'Go to the recorder', primary: true }]);
  await g.narrate('The last blank micro-cassette in the house is inside the answering machine. If you want tape, something already on it has to go.');
  g.stamp('Which message do you tape over?', 22, 20);
  g.world.focus('machine');
  const gone = await g.choose(Object.entries(MESSAGES).map(([id, m]) => ({ id, label: `Erase ${m.label}`, small: m.note })));
  g.s.erased.push(gone);
  await g.erase(gone);
  await g.narrate({
    mum: "Her laugh goes first, then her voice, then the pause where she asked if it was recording. The house has a silence in it now that it never had before.",
    his: 'Ten years of "you\'ve reached this number" go out in four seconds. You tell yourself the worn dub is the same man.',
    dana: 'The machine does not ask whether you are sure. The number was on the tape, and you tell yourself you will remember it.',
  }[gone]);

  g.world.focus('recorder');
  g.ui.objective('Press REC.');
  await g.look([{ id: 'rec:rec', label: 'Press REC', primary: true }]);
  g.ui.objective('Go to his door.');
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.record);
  g.world.view.recording = true;
  // the recorder stays where it is, on the sideboard, still running; you go
  // and stand at his door, and he comes to the glass when he hears you
  g.world.focus('door');
  g.world.view.pose = 'stand';
  await g.sleep(1.4);
  await g.say('isthatyou', { pan: -0.3 });
  await g.narrate('You leave the recorder running on the sideboard and go to his door. Behind you its red light holds, taking in the hall.');
  g.world.view.pose = 'away';
  await g.narrate('Beyond the frosted glass, the shape turns its back to you.');
  const ask = await g.choose([{ id: 'ask', label: 'Ask him your name' }, { id: 'hum', label: 'Let him hum' }]);
  if (ask === 'ask') {
    g.s.asked = true;
    g.agitate(8);
    // you ask it at his door; the shape turns back to you
    await g.say('you_askname');
    g.world.view.pose = 'stand';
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
  g.world.view.pose = 'none';
}

export async function play(g) {
  g.stamp('Play the tapes in the shoebox.', 23, 15);
  g.world.home();
  await g.narrate('Two tapes in the shoebox. The first is a micro-cassette in your own handwriting: FUNERAL WEEK.');
  await g.look([{ id: 'recorder', label: 'Put FUNERAL WEEK in the deck', primary: true }]);
  await g.narrate('Before you press play, the monitor interrupts.');
  await g.say('lid', { pan: -0.3, stay: true });   // heard from the deck
  const k = g.world.r.kettle.position;
  g.world.goTo({ pos: [k.x + 1.0, 1.45, k.z - 0.5], look: [k.x, k.y + 0.1, k.z] });
  await g.world.arrived();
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
  const dad11 = g.world.people?.has('fatherYoung') ? 'fatherYoung' : 'father';
  const stage = () => {
    g.world.people?.place(dad11, [-0.85, 0, 2.42], [-0.85, 1, 0], 'sit');
    g.world.people?.grieve(dad11, 'face');
  };
  await g.flashback('a11', { enter: 'a hall after a funeral: low murmurs, a cough, a teacup on a saucer', back: 'the tape clicks off', cue: 'funeral', backCue: 'tapeStop', spot: STAND, stage }, async () => {
    await g.sound('funeral', { pan: 0.7, caption: false }, 3);
    await g.narrate('The house is all dust sheets and boxes. Rain on the windows. He has dragged the sheet half off the sofa and sits there, smaller than the man at the piano, his face in his hands.');
    await g.say('a11_cant', { pan: -0.4 });
    await g.narrate('You are eleven. You stand by the arm of the sofa. You have no idea what a person says, so you say the only thing you have.');
    // you were eleven, and you asked a grieving man to sing for you. it cannot be unasked
    await g.choose([{ id: 'try', label: '"Please. Please, try again."', small: 'You were eleven. It cannot be changed.' }]);
    await g.say('a11_try');
    // he takes his hands from his face to try
    g.world.people?.grieve(dad11, 'knees');
    await g.say('a11_alright', { pan: -0.4 });
    // he hums it, the notes right and the voice shaking, and the third
    // phrase falls apart after two notes
    if (audio.ctx) {
      g.ui.caption('Dad', '(he hums it, catching on the third line)', 12);
      const c = audio.ctx, shake = c.createGain(), lfo = c.createOscillator(), depth = c.createGain();
      lfo.frequency.value = 5.5; depth.gain.value = 0.28; shake.gain.value = 0.72;
      lfo.connect(depth).connect(shake.gain);
      shake.connect(audio.panned(-0.4, audio.voice));
      lfo.start();
      const t = hum('dad40', [0, 1, 2], { dest: shake, gain: 0.8, gap: 0.7, upTo: 2 });
      g.later(() => g.ui.sound('the third phrase falls apart in his mouth, and he stops', 4), t - 1.5);
      await g.sleep(t + 1.2);
      lfo.stop();
    }
    g.world.people?.grieve(dad11, 'face');
    g.world.goTo(BESIDE);
    await g.narrate('You sit down on the sofa beside him and say nothing. It is the best thing you ever did.');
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
    // the seconds you take, large and in the middle of the screen: this is the number he lies there for
    document.body.classList.add('counting');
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
    }
    clearInterval(counter);
    document.body.classList.remove('counting');
    // your heart, quick from the start, quicker with every step to his door
    const heart = heartbeat(112);
    heart.to(138, 4);
    g.world.hands.holdPhone(null);
    g.s.waited = Math.max(counted + (counted ? 1 : 0), Math.round((performance.now() - start) / 1000), 1);
    g.ui.objective('');
    // up off the sofa and down the hall: the words wait until you're there
    g.world.focus('door');
    g.world.view.doorAjar = true;
    await g.world.arrived(8);
    await g.narrate(g.s.waited >= 5
      ? `You count. Your body has not got the message yet. By ${g.s.waited} the clock has the whole room, and you are standing in the hall in socks.`
      : 'You are in the hall before you have decided to move.',
    'His door is open an inch. The tape has no pictures, so you do not look in.');
    heart.to(150, 3);
    await g.say('down', { pan: -0.6 });
    await g.narrate('He is not badly hurt. The mantel clock stopped at the minute it happened. It will not start again until you go to him.');
    heart.stop();   // it is gone before the sobbing comes
    await g.sleep(0.6);
    // down at the door as the line says it: the knees go, and it comes out of
    // you, ugly and wet. the tears well and run until there is nothing but
    // water — the tape ends here because you did
    g.world.crouch();
    g.sound('breakdown', { pan: 0 }, 0);   // the whole of it plays out before the tape ends
    const until = performance.now() / 1000 + CUES.breakdown.sec - 0.6;
    g.later(() => g.ui.caption('You', "I'm sorry, Dad.", 2.5), 6.7);   // where the words come in the take
    g.world.sob(1);
    g.world.tears.start(16);
    g.world.setBlur(1.5, 3);
    await g.narrate('You sink down at his door and look at the floorboards. They keep going out of focus.');
    g.world.setBlur(4, 5);
    await g.sleep(5);
    g.world.setBlur(8, 6);
    await g.sleep(Math.max(2, until - performance.now() / 1000 - 3));
    g.world.sob(0.4);   // it ebbs, the last sniffs
    await g.sleep(3);
  });
}

async function whiteboard(g) {
  g.world.view.doorAjar = false;
  g.stamp('Listen at his door.', 0, 5);
  await g.look([{ id: 'door', label: 'Listen at his door', primary: true }]);
  g.world.view.pose = 'reach';
  await g.sound('wallSlide', { pan: -0.8 }, 3.4);
  await g.narrate('You tap twice, the way you would knock on someone you did not want to wake.');
  // learning the knock: rushing or hitting too hard costs a little; stepping back is allowed
  g.ui.objective('');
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
  g.world.view.pose = 'none';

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
  // a second after the board closes it answers back; nobody moves until it's gone
  await g.sleep(1);
  await (pick === 'me' ? g.ui.flashFault(6) : g.ui.flashGlitch('REALLY?', 2));
}

export async function found(g) {
  g.stamp('Look in the kitchen drawer.', 0, 40);
  g.world.home();
  await g.look([{ id: 'kitchendrawer', label: 'Look in the kitchen drawer for a pencil', primary: true }]);
  g.world.view.kdrawerOpen = true;
  await g.sound('drawer', { pan: -0.6 });
  await g.narrate('You go through the kitchen drawer for a pencil: rubber bands, a dead battery, takeaway menus. Under the menus your fingers find something else.', 'A micro-cassette in a sandwich bag. In his handwriting: BIN. KEEP.', 'You threw this away at fourteen. He took it out of the bin.');
  g.stamp('Play the tape from the drawer.');
  await g.look([{ id: 'recorder', label: 'Carry it to the deck and press play', primary: true }]);
  g.world.view.kdrawerOpen = false;
  await g.sound('clunk', {}, 0.5);
  g.wear(WEAR.firstPlay);
  await ageFourteen(g);
  g.world.view.doorAjar = false;
  await reframe(g);
}

async function ageFourteen(g) {
  // you are at the door of your own room, your friends behind you; he is
  // across in the kitchen with his back to you, at the kettle
  const doorway = { pos: [-1.8, 1.4, 2.7], look: [-2.55, 1.15, 1.65] };
  // he is in his fifties here: greying, heavier, in a cardigan
  const dad = ['father50', 'fatherYoung', 'father'].find((id) => g.world.people?.has(id)) ?? 'father';
  const at = [-2.25, 0, 1.72], kettle = [-2.68, 1.0, 1.7];
  const stage = () => {
    g.world.people?.place(dad, at, kettle, 'idle');
    g.world.people?.rig(dad, { lean: 0.04, look: new THREE.Vector3(-2.68, 1.0, 1.7), hands: { Right: new THREE.Vector3(-2.62, 1.22, 1.68), Left: new THREE.Vector3(-2.5, 0.96, 1.9) } });
  };
  await g.flashback('a14', { enter: 'teenagers laughing behind a wall, a television on', back: 'the fridge hum, and then the whine, tearing through it', cue: 'friends', backCue: 'fridge', spot: doorway, stage }, async () => {
    g.sound('friends', { pan: 0.3, caption: false }, 0);
    // standing straight at the stove: one hand on the kettle, one on the
    // stove top, eyes on the kettle while he hums
    const P = g.world.people;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const atKettle = () => {
      P?.turnTo(dad, kettle);
      P?.rig(dad, { lean: 0.04, look: V(-2.68, 1.0, 1.7), hands: { Right: V(-2.62, 1.22, 1.68), Left: V(-2.5, 0.96, 1.9) } });
    };
    atKettle();
    await g.narrate('The tube light makes everyone look ill. He is at the kettle, sleeves rolled, humming. He has not noticed the laughter through the wall.');
    if (audio.ctx) {
      g.ui.sound('he hums the first phrase, then the second, close and unembarrassed', 10);
      await g.sleep(hum('dad40', [0, 1], { dest: audio.panned(-0.5, audio.voice), gain: 0.8, gap: 0.5 }));
    }
    await g.narrate('On the other side of the wall, your friends go quiet. They can hear him.', 'You are fourteen, and your face is burning.');
    const start = performance.now();
    await g.choose([{ id: 'hush', label: 'Hush him', small: 'You can wait as long as you like. It cannot be changed.' }]);
    g.s.hushWait = Math.round((performance.now() - start) / 1000);
    await g.say('teen', { pan: 0 });
    await g.narrate('A beat. Then, gently:');
    // he turns round to you, letting go of the kettle
    P?.turnTo(dad, doorway.pos);
    P?.rig(dad, { lean: 0.02, look: V(...doorway.pos), handSpeed: 3, hands: { Right: 'side', Left: 'side' } });
    await g.say('a14_love', { pan: -0.5 });
    await g.say('a14_alright', { pan: -0.6 });
    atKettle();
    await g.sound('fridge', { pan: -0.6 }, 3);
    await g.narrate('He pours the tea. He never sings that song again.');
    // and you go back to your friends. the door closes on the humming
    await g.choose([{ id: 'door', label: 'Go back to your friends', small: 'You close your bedroom door. It cannot be changed.' }]);
    g.s.turnedAway = true;
    await g.sound('fridge', { pan: -0.6, caption: false }, 1.5);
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
  await g.narrate('You decided it was interference at eight o\'clock, and kept deciding it.');
  await g.ui.flash('LISTEN TO HIM.', 2);   // the same red on black as the blame
  await g.narrate('It is him. It has always been him. Humming the first phrase, and waiting for the answer, while you recorded the wait.');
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

// inner scenes, for the title screen's debug menu to jump straight into
export const SCENES = { funeral: funeralWeek, fall: theFall, door: whiteboard, fourteen: ageFourteen, reframe };
