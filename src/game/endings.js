// The four endings — the duet (best), the wrong name (mid), the take (the deck)
// and the van (worst) — each decided by what you did, and the near-miss scene that plays when the last scene tries to happen and
// does not.
import * as THREE from 'three';
import { keysPanel } from './panels.js';
import { playBox } from './night.js';
import { audio } from '../audio/engine.js';
import { hum, playArrangement, fadeArrangement } from '../audio/song.js';
import { songStage } from './state.js';
import { tone } from '../audio/synth.js';
import { BLAME } from '../story/script.js';
import { porchScene, porchDone } from './porchScene.js';
// a night whose van you have already seen does not need its accusation at full length
const seenVan = () => { try { return JSON.parse(localStorage.getItem('playback_found'))?.includes('van'); } catch { return false; } };

export const ENDINGS = {
  duet: { name: 'THE DUET', card: 'ANSWERED', note: 'The tape counter does not move. The whine stays gone.', hollow: 'The tape counter does not move. On the fridge the board still says it was something else.' },
  // the deck's ending: you kept him, and what kept him cost the room
  tape: {
    name: 'THE TAKE',
    card: 'KEPT',
    notes: {
      tape: 'The tape has all of him. The room has less of everything else.',
      splice: 'One perfect take, with no seam you can find. He is not in the next room.',
      recLast: 'You pressed REC on the last phrase. The song stops where the red light begins.',
    },
  },
  wrong: { name: 'WRONG NAME', card: 'ANSWER HIM', note: 'One note held a semitone flat, looping under the credits.' },
  // the bad ending: the card says so, and what it says depends on where you were
  van: {
    name: 'VAN EARLY',
    card: 'TOO LATE',
    notes: {
      humming: 'He left humming, because you answered him until the knock. It was not enough, and it was something.',
      quietly: 'He left calmly, at the pace of other people. You heard all of it through a door.',
      calling: 'You heard every word of it a moment late, through headphones. The tape has all of him but the last of him.',
    },
  },
};

const MISS = {
  aids: 'The whine is still in the room. It rides under the last phrase and he loses the thread of you.',
  answers: 'The second verse arrives a bar late, as if he had been waiting for answers that were not given.',
  bin: 'There is one thing he has never heard, and it stays between you like a door.',
  round: 'Somewhere ahead of you, at nine, Dana will read the checklist and look at you, puzzled.',
  rec: 'The red light is on. He hears the click and stops mid-bar.',
  blame: 'He sings it to you anyway. You can hear that you have not said the one true thing, and the verse cannot close around it.',
  wear: 'There is less of the song than there was. Somewhere in the middle of it a note is simply not there.',
};

export async function nearMissScene(g, missing) {
  g.world.focus('piano');
  if (missing.includes('aids')) g.amb.whineLevel = 1;
  await g.narrate('The last scene tries to happen, and does not.');
  if (missing.includes('answers')) await g.sleep(2.5);
  await g.sleep(g.amb.callPhrase(3, { upTo: missing.includes('rec') ? 2 : undefined }));
  await g.narrate(...missing.map((k) => MISS[k]), 'It would have been something else, another night, with one more piece in place. Tonight it is this.');
}

const quiet = (g) => { g.amb.humming = false; };

// ---------- the blame: the van ending's horror beat ----------
// each younger self appears, the screen cuts to a red accusation, and the last
// cut holds a breath longer. then the tears take the picture and the sobs
// carry into the black, where the van is only heard.
const BLAME_FLASHES = ["YOU DIDN'T SAVE HIM.", "YOU'RE TOO LATE.", "WHY DIDN'T YOU ANSWER HIM?"];
const SELVES = [
  { id: 'player8', pos: [-0.85, 0, -1.45], h: 1.05 },
  { id: 'player14', pos: [0.95, 0, -1.15], h: 1.5 },
  { id: 'player', pos: [0.05, 0, -0.6], h: 1.74 },
];
const BLAME_CAM = [0.15, 1.5, 0.95];

// a standing figure, arm raised in accusation, in case the model is not here
function accuser(h) {
  const m = new THREE.MeshBasicMaterial({ color: 0x0a0c0f });
  const g = new THREE.Group();
  const mk = (geo, x, y, z) => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); return b; };
  g.add(
    mk(new THREE.BoxGeometry(h * 0.2, h * 0.44, h * 0.13), 0, h * 0.22, 0),
    mk(new THREE.BoxGeometry(h * 0.28, h * 0.34, h * 0.15), 0, h * 0.61, 0),
    mk(new THREE.SphereGeometry(h * 0.09, 8, 6), 0, h * 0.87, 0),
    mk(new THREE.BoxGeometry(h * 0.06, h * 0.06, h * 0.34), h * 0.12, h * 0.7, h * 0.2),
    mk(new THREE.BoxGeometry(h * 0.05, h * 0.05, h * 0.12), h * 0.12, h * 0.7, h * 0.42),
  );
  return g;
}

async function blameScene(g) {
  quiet(g);
  document.body.classList.remove('van');
  g.world.setEra('now', true);
  g.world.view.pose = 'none';
  g.world.view.doorOpen = false;
  g.world.goTo({ pos: BLAME_CAM, look: [0, 1.1, -1.3] }, true);

  // the selves gather — real models when the manifest has them, dark
  // stand-ins until then. either way they face you, and they point.
  const nodes = SELVES.map((sel) => {
    if (g.world.people?.place(sel.id, sel.pos, BLAME_CAM, 'point')) {
      if (sel.id !== 'player') g.world.people.blurFace(sel.id);   // the younger selves have worn away
      return g.world.people.persons.get(sel.id).root;
    }
    const f = accuser(sel.h);
    f.position.set(...sel.pos);
    f.rotation.y = Math.atan2(BLAME_CAM[0] - sel.pos[0], BLAME_CAM[2] - sel.pos[2]);
    f.visible = false;
    g.world.scene.add(f);
    return f;
  });
  nodes.forEach((n) => { n.visible = false; });

  const k = seenVan() ? 0.6 : 1;
  for (let i = 0; i < SELVES.length; i++) {
    nodes[i].visible = true;
    await g.sleep(0.9 * k);
    await g.ui.flash(BLAME_FLASHES[i], (i === SELVES.length - 1 ? 2.4 : 1.1) * k);
  }
  // they hold the point. the room starts to swim.
  g.ui.sound('three of you, and every hand finds you', 4);
  g.sound('sobs', {}, 4);
  g.world.setBlur(9, 4.5);
  await g.sleep(4.6 * k);
  await g.ui.veil(true);
  g.world.setBlur(0, 0);
  for (const sel of SELVES) g.world.people?.hide(sel.id);
  for (const n of nodes) n.removeFromParent();
}

// bittersweet: the screen goes black and the van is only heard, taking him
async function vanLeaves(g, line) {
  await g.ui.veil(true);
  g.world.setEra('black');
  g.amb.present = false;
  await g.sound('porch', { pan: 0.4 }, 5);
  await g.say('dana_door', { pan: -0.4 });
  await g.narrate(line);
  await g.sound('vanDoor', { pan: 0.5 }, 2.5);
  await g.sound('engine', { pan: 0.5 }, 6);
}

const SCENES = {
  async wrong(g) {
    quiet(g);
    g.world.focus('monitor');   // he is in the room with you; what you have of him is the monitor
    await g.narrate('He begins to hum. You hum with him, and in the third phrase you are a semitone flat, and you do not fix it. You never fix it.');
    if (audio.ctx) {
      // the two of you, him through the door and you beside it, an octave apart
      g.amb.lit(hum('dad', [0, 1, 2], { dest: g.amb.monitorBus, gain: 0.75, gap: 0.4 }));
      await g.sleep(hum('you', [0, 1, 2], { dest: audio.voice, gain: 0.6, gap: 0.4, flat: [2, 2] }) + 0.4);
    }
    await g.narrate('The kindness costs you your name, and you pay it without being asked.');
    if (audio.ctx) tone(audio.song, { freq: 146.8 * Math.pow(2, -1 / 12), type: 'triangle', dur: 20, gain: 0.05, attack: 2 });
    g.ui.sound('one note held a semitone flat, looping under the credits', 6);
    await g.sleep(5);
    await vanLeaves(g, 'He answers to a name that is not yours, and goes gently. Dana says his, once, in the voice she keeps for it.');
  },

  async duet(g) {
    const s = g.s;
    quiet(g);
    g.world.view.pose = 'close';
    g.world.view.recording = false;
    g.world.focus('piano');
    await g.narrate('The deck is dark. Every answer is done. The bin tape played, through the wall, in a voice that was yours.', 'You do not know if he remembers it. You have decided it does not matter.', 'There is a thing to say. You can pick one.');
    const c = await g.choose([
      { id: 'sorry', label: '"I\'m sorry, Dad."', small: 'Quietly.' },
      { id: 'singit', label: '"Sing it."', small: 'Softly.' },
      { id: 'finishit', label: '"Finish it."', small: 'Steadily.' },
    ]);
    s.line = c;
    await g.say(c);
    g.ui.sound('for a long time there is nothing in the monitor but hiss', 4);
    await g.sleep(4);
    await g.narrate('Then, through the door, not hummed but sung, in a voice unused for years and not forgotten:', s.wound > 0 ? 'He begins on the note the music box has lost.' : 'The music box, still whole, plays the first verse under him and waits for him to go on.');
    if (s.wound === 0) playBox(g);
    await heard(g, 'verse2a', 'monitor', { pan: -0.6 });   // he is on the monitor: your head turns to it, then back to the keys
    // what you chose to say is the phrase your hands find: an apology, an invitation, an ending
    await keysPanel(g, { sorry: 3, singit: 4, finishit: 5 }[c], { intro: 'Answer him on the piano. Your hands know the phrase.', canLeave: false });
    await heard(g, 'verse2b', 'monitor', { pan: -0.6 }, false);   // stay on the monitor once he has finished
    g.world.glance('door');   // then turn to his door for the last choice
    await g.choose([{ id: 'voice', label: 'Answer him with your own voice', small: 'Not a hum. Not a recording.' }]);
    await g.say('you_know', { pan: 0.2 });   // the last note, with him: your own voice, not a hum
    await g.narrate('You say the last word with him. It is not much of a voice. It is enough.', 'Through the door the song ends, and neither of you stops it before it is done.');
    g.world.heroes.mend(keepsake(g));
    g.amb.callPhrase(0, { gain: 0.1 });
    if (s.turnedAway) await g.narrate('You closed your door on this song when you were fourteen, and he took it back with him and never sang it again. Tonight he sings it to the door you have opened.');
    await g.narrate({
      me: 'The whiteboard on the fridge says ME. It was the first honest thing you wrote all night, and he is singing to the person who wrote it.',
      rug: 'The whiteboard on the fridge says RUG. A rug did not stop answering him for ten years. He sings anyway.',
      tablet: 'The whiteboard on the fridge says TABLET. A tablet never sat up with him in the night. He sings anyway.',
    }[s.blame] ?? 'He sings anyway.');
    await g.narrate('This is what the hum meant all night. Not "save me". Not "remember me". A man in the next room saying: I am here. Are you?', 'The tape counter does not move. The whine is gone.');
    await g.choose([{ id: 'hum', label: 'Hum them back' }]);
    if (audio.ctx) await g.sleep(hum('you', 0, { dest: audio.voice, gain: 0.6 }));
    // morning: you walk him to the van. the best ending, and the one that lets him go
    await porchScene(g);
  },

  // the deck's ending: no van, no accusation. the tape is perfect, and the
  // house you spent to make it comes apart around you
  async tape(g) {
    const how = g.s.finale;
    quiet(g);
    g.world.focus('recorder');
    g.world.view.recording = false;
    await g.narrate({
      tape: 'You let the tape run. The reels wind from one spool to the other until there is nothing on either but the sound of them turning.',
      splice: 'You play the take you built. It is perfect: every phrase he ever hummed, joined so cleanly that you cannot find a seam.',
      recLast: 'You press REC. Through the wall he hears the click, and stops mid-bar, the way he always stops.',
    }[how]);
    // the room comes apart slowly: the tape unspools a little more every few seconds
    g.sound('reversed', { pan: -0.4 }, 0);
    // one take that never stops and only gets worse: it carries on from the run (or starts if the tape had gone quiet),
    // loops over its own end, and each stage crosses over at the same point in the song
    g.muteDecay = true;
    if (audio.ctx) {
      // from the run it is already playing; otherwise the play key goes down first
      if (!audio.arrangementActive()) await g.sound('clunk', { caption: false }, 0.5);
      playArrangement({ stage: songStage(g.s.wear), loop: true });
    }
    const from = g.s.wear;
    for (let i = 1; i <= 6; i++) {
      const before = songStage(g.s.wear);
      g.wear((100 - from) / 6);
      if (audio.ctx && songStage(g.s.wear) !== before) playArrangement({ stage: songStage(g.s.wear), loop: true });
      if (i === 3) g.ui.sound('his voice on the tape, worn to a thread, and under it the machine counting', 5);
      await g.sleep(4.5);
    }
    g.world.setBlur(6, 6);   // only when the room has nothing left to hold
    await g.sleep(3);
    await g.narrate('Every word of him is on the tape, and the tape is the only place he still is.', 'You do not remember the last thing he said in the next room. You were listening to the machine.');
    await g.sleep(3);
    g.muteDecay = false;
    g.world.setBlur(0, 1);
  },

  // no closing card; after the blame the screen stays black and everything
  // is heard — the sobbing, then the van taking him.
  async van(g) {
    const style = g.s.vanStyle ?? (g.s.rec ? 'calling' : 'quietly');
    g.world.cancelPick(null);
    g.ui.clearAll();
    await blameScene(g);
    document.body.classList.add('van');
    g.world.setEra('black');
    g.amb.present = false;
    await g.sleep(2);
    await g.sound('sobscream', {}, 7);
    if (!g.s.calledVan) {
      // nobody rang: say how the van knew
      g.ui.sound('a pendant alarm clicks, once, through the monitor', 3);
      await g.narrate('He has pulled the cord by his bed, or the night has pulled it for him. Somewhere, a line lights up.');
    }
    await g.sound('porch', { pan: 0.4 }, 5);
    await g.sound('knock', { pan: 0.4 }, 2.5);
    await g.narrate('You let them in. A low voice, the kind one from the phone all week, at the door of his room.');
    await g.say('dana_door', { pan: -0.4 });
    if (style === 'humming') {
      g.world.view.doorOpen = true;
      await g.sound('shuffle', { pan: -0.5 }, 3);
      if (audio.ctx) { g.ui.sound('he comes out slowly, and he is humming: the first phrase, small and tinny on the monitor', 5); await g.sleep(g.amb.lit(hum('dad', 0, { dest: g.amb.monitorBus, gain: 0.8 }))); }
      await g.narrate('Their steps slow to match his. Nobody hurries him. The hum goes with them out the front door and down the three steps.');
    } else if (style === 'calling') {
      await g.sound('pacing', { pan: -0.4 }, 4);
      await g.narrate('Then his steps come toward your door, and stop.');
      await g.sound('taps', { pan: 0 }, 2);
      g.ui.sound('a word, faint, muffled, drawn out, that could be a name', 4);
      await g.sleep(3);
      await g.narrate('You are at the deck with the headphones on. You hear all of it a moment late.');
    } else {
      await g.sound('pacing', { pan: -0.6 }, 4);
      await g.sound('wallSlide', { pan: -0.6 }, 3);
      await g.narrate('He stops at the threshold. He does not hum. Dana says his name, once, in the voice she keeps for it. Then the steps go on, out and down.');
    }
    await g.sound('vanDoor', { pan: 0.5 }, 2.5);
    await g.sound('engine', { pan: 0.5 }, 6);
    await g.narrate({
      humming: 'You were at the piano the whole time. You answered until the knock. It is the only reason he is leaving humming.',
      quietly: 'You sat with your back to his door the whole time. You heard it all.',
      calling: 'You hear the door you never opened.',
    }[style]);
  },
};

const keepsake = (g) => g.s.shelf.slice(0, 1).map((id) => (id === 'photo' ? 'photoShelf' : id));

// what you did, in the order you did it: the card says why the night ended this way
const FORK_WORD = { deck: 'You began at the deck', door: 'You began at his door', phone: 'You began at the phone' };
const FINALE_WORD = {
  piano: 'and ended at the piano with the red light dark',
  recLast: 'and ended by pressing REC on the last phrase',
  door: 'and ended by going in through his door',
  tape: 'and ended by letting the tape run',
  splice: 'and ended by playing the perfect take',
  dawn: 'and ended on the floor outside his door',
  van: 'and the van came',
};
export const trail = (s) => [
  `${FORK_WORD[s.fork] ?? 'You began at the fork'} ${FINALE_WORD[s.finale] ?? 'and the night ran out'}.`,
  `Answered him ${Math.min(s.answers, 6)} of 6 · hearing aids ${s.aids ? 'fitted' : 'left in the drawer'} · the room ${s.roundDone ? 'settled' : 'unsettled'} · the Bin tape ${{ tohim: 'played to him', alone: 'heard alone', thrown: 'thrown back' }[s.bin] ?? 'never played'}.`,
].join(' ');

export const FOUND = 'playback_found';
export function found() {
  try { return (JSON.parse(localStorage.getItem(FOUND)) ?? []).filter((id) => ENDINGS[id]); } catch { return []; }
}
function remember(id) {
  try { localStorage.setItem(FOUND, JSON.stringify([...new Set([...found(), id])])); } catch { /* private window */ }
}

// play an ending and its closing card (the van's too). resolves 'fork' or 'again'
// his line, while you stay where you are: half a second in, your head turns to where it comes from, and back after
async function heard(g, id, where, opts, returns = true) {
  const back = g.world.here();
  const said = g.say(id, { ...opts, stay: true });
  await g.sleep(0.5);
  g.world.glance(where);
  await said;
  if (returns) g.world.goTo(back);
}

export async function runEnding(g, { id, nearMiss }) {
  g.free = false;
  g.world.cancelPick(null);
  g.world.cinematic(true);   // the ending drives every shot until it lets go
  g.ui.clearAll();
  g.ui.objective('');
  if (nearMiss?.length) await nearMissScene(g, nearMiss);
  await SCENES[id](g);
  remember(id);

  // the last frame holds, full screen, and the picture breaks up over it:
  // torn slices of the same frame knocked sideways, colour-split bands,
  // dropouts, dither and scanlines. read straight after a render, so the
  // drawing buffer still has the frame
  const e = ENDINGS[id];
  g.world.render();
  const still = g.world.renderer.domElement.toDataURL('image/jpeg', 0.85);
  if (id === 'duet') porchDone(g);
  const box = document.querySelector('#ending');
  const add = (tag, props, parent = box) => { const n = Object.assign(document.createElement(tag), props); parent.append(n); return n; };
  box.replaceChildren();
  box.dataset.ending = id;
  add('img', { className: 'still', src: still, alt: '' });
  for (let i = 1; i <= 5; i++) add('img', { className: `slice s${i}`, src: still, alt: '' });
  for (let i = 1; i <= 3; i++) add('i', { className: `drop d${i}` });
  add('i', { className: 'grain' });
  add('p', { className: 'found', textContent: `ENDING ${found().length} OF 4 FOUND` });
  const words = add('div', { className: 'words' });
  add('h2', { textContent: e.name }, words);
  if (e.card) add('p', { className: 'card', textContent: e.card }, words);
  const note = id === 'tape' ? e.notes[g.s.finale] : id === 'van' ? e.notes[g.s.vanStyle ?? (g.s.rec ? 'calling' : 'quietly')] : id === 'duet' && g.s.blame !== 'me' ? e.hollow : e.note;
  if (note) add('p', { className: 'note', textContent: note }, words);
  add('p', { className: 'trail', textContent: trail(g.s) }, words);
  if (g.s.blame && id === 'van') add('p', { className: 'caption', textContent: `[ ${BLAME[g.s.blame].tail} ]` });
  const row = add('nav', { className: 'row', ariaLabel: 'After the night' });
  return new Promise((res) => {
    const button = (label, value) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', onclick: () => { box.hidden = true; if (audio.ctx) fadeArrangement(1.2); res(value); } });
      b.append(Object.assign(document.createElement('span'), { className: 'k', textContent: '•', ariaHidden: 'true' }), label);
      b.dataset.id = value;
      row.append(b);
    };
    button('Rewind to the fork', 'fork');
    button('Start over', 'again');
    g.ui.veil(false);
    box.hidden = false;
  });
}
