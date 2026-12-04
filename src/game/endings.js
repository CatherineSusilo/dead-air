// The seven endings, and the near-miss scene that plays when the last scene
// tries to happen and does not.
import { keysPanel } from './panels.js';
import { playBox } from './night.js';
import { audio } from '../audio/engine.js';
import { playPhrase, playArrangement, humNote } from '../audio/song.js';
import { tone } from '../audio/synth.js';
import { BLAME } from '../story/script.js';

export const ENDINGS = {
  archive: { name: 'THE ARCHIVE', card: 'SAVED HIM' },
  edit: { name: 'THE EDIT', card: 'SAVED HIM', note: 'Printed beside a flawless waveform.' },
  nothing: { name: 'NOTHING', card: 'ANSWER HIM' },
  wrong: { name: 'WRONG NAME', card: 'ANSWER HIM' },
  battery: { name: 'THE BATTERY', card: 'ANSWER HIM' },
  duet: { name: 'THE DUET', card: 'ANSWERED', note: 'The tape counter stays at zero. The whine stays gone.' },
  van: { name: 'VAN EARLY', card: null },
};

const MISS = {
  aids: 'The whine is still in the room. It rides under the last phrase and he loses the thread of you.',
  answers: 'The second verse arrives a bar late, as if he had been waiting for answers that were not given.',
  bin: 'There is one thing he has never heard, and it stays between you like a door.',
  round: 'Somewhere ahead of you, at nine, Dana will read the checklist and look at you, puzzled.',
  rec: 'The red light is on. He hears the click and stops mid-bar.',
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

const SCENES = {
  async archive(g) {
    g.world.view.recording = true;
    g.world.view.pose = 'away';
    g.world.focus('recorder');
    await g.narrate('You keep the red light on.', 'By three you hold a reel full of him, in the sense that a drawer is full of a person\'s keys.');
    g.s.wear = Math.max(g.s.wear, 90);
    await g.sound('clunk', {}, 0.6);
    await g.sleep(g.amb.callPhrase(0, { upTo: 3 }) * 0.6);
    await g.narrate('You play it back. Mostly it is hiss. The pad is gone, the bass is gone, the bright mix is a thing you could describe and nothing more.', 'The one clear voice on the tape is your own. Fourteen, embarrassed, perfect — never replayed, so it never wore:');
    quiet(g);
    await g.say('teen', { pan: 0 });
    g.amb.present = false;
    g.silence();
    g.ui.sound('the room tone falls away, cut, not faded: three seconds of dead air', 3);
    await g.sleep(3.4);
    if (audio.ctx) playArrangement({ stage: 6 });
    await g.narrate('At nine you will give the tape to Dana and tell her he is all on there. She will hold it the way you hold something that is being asked to be a person.');
  },

  async edit(g) {
    g.world.focus('recorder');
    quiet(g);
    await g.narrate('Sixty. Eighty. A joint you cannot see. Ninety-two. A last nudge, a tick of silence closed, and the meter reads a hundred.');
    await g.sound('razor', {}, 0.8);
    if (audio.ctx) { playArrangement({ stage: 1, level: 0.9 }); }
    g.ui.sound('a whole lullaby with no wrong note, and one slow breath at each join', 10);
    await g.narrate('You press play.', 'It is perfect. A whole lullaby with no wrong note. He never sang it like that, not once.');
    await g.narrate('The tell is the same breath repeated at each join.', 'Behind the door he is asleep, humming in his sleep, a few feet away. You are not listening.');
  },

  async nothing(g) {
    const s = g.s;
    quiet(g);
    g.world.focus('door');
    g.world.view.pose = 'none';
    g.world.view.recording = false;
    g.ui.sound('the monitor hiss ducks away. Under it, quiet and slow, the sound of him asleep', 6);
    await g.narrate(
      s.roundDone ? 'You finish the Round. You sit on the floor outside his door, your back against it, and wait.' : 'The list is not finished. You sit outside his door anyway, and wait.',
      'It is a good sound. Only a person breathing in a room.',
    );
    g.amb.monitorOn = false;
    g.world.view.dawn = true;
    g.world.setEra('dawn');
    g.time(6, 40);
    await g.sound('birds', { pan: 0.6 }, 4);
    await g.narrate(
      s.door !== null ? 'You opened the door late. The dawn comes anyway, with the first sparse birds.' : 'You do not open the door. The dawn comes anyway, with the first sparse birds.',
      'You did nothing wrong tonight, and nothing right. You are not sure which is worse to be able to say.',
      s.wound < 4 && 'On the mantel the music box still has most of its teeth.',
    );
  },

  async wrong(g) {
    quiet(g);
    g.world.focus('door');
    await g.narrate('He begins to hum. You hum with him, and in the third phrase you are a semitone flat, and you do not fix it. You never fix it.');
    if (audio.ctx) {
      let t = playPhrase(0, { gain: 0.15 });
      t += playPhrase(1, { at: t + 0.3, gain: 0.15 }) + 0.3;
      t += playPhrase(2, { at: t + 0.3, gain: 0.15, flatAt: 2 }) + 0.3;
      await g.sleep(t);
    }
    await g.narrate('The kindness costs you your name, and you pay it without being asked.');
    if (audio.ctx) tone(audio.song, { freq: 146.8 * Math.pow(2, -1 / 12), type: 'triangle', dur: 20, gain: 0.05, attack: 2 });
    g.ui.sound('one note held a semitone flat, looping under the credits', 8);
  },

  async battery(g) {
    g.world.view.recording = true;
    quiet(g);
    g.world.focus('recorder');
    await g.sound('batteryClick', {}, 0.7);
    await g.narrate('The aids are in, the whine is gone, the room is open to the smallest sound.', 'He stops. Mid-bar, on the fifth note.');
    g.silence();
    await g.sleep(3.2);
    await g.narrate('Silence. Your thumb on the button feels like a thing that is not yours.', 'Then he goes on, in a voice that has lost none of its warmth. He finishes the song anyway. He never minds.');
    g.ui.sound('the last phrase comes through the monitor, whole', 5);
    await g.sleep(g.amb.callPhrase(5, { gain: 0.2 }));
    await g.narrate('You listen with your thumb still on the red button.', 'The tape kept the whole song except one bar — the bar the click cost. The bar you could not keep because you were keeping it.', 'You got both. You learn which one stopped him.');
    g.world.heroes.mend(keepsake(g));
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
    await g.say('verse2a', { pan: -0.6 });
    await keysPanel(g, 3, { intro: 'Answer him on the piano. Your hands know the phrase.', canLeave: false });
    await g.say('verse2b', { pan: -0.6 });
    await g.choose([{ id: 'voice', label: 'Answer him with your own voice', small: 'Not a hum. Not a recording.' }]);
    g.ui.caption('You', 'know.', 3);
    if (audio.ctx) humNote('C4', 0, 2.2, { gain: 0.16, low: false });
    await g.sleep(3);
    await g.narrate('You say the last word with him. It is not much of a voice. It is enough.', 'Through the door the song ends, and neither of you stops it before it is done.');
    g.world.heroes.mend(keepsake(g));
    await g.narrate('This is what the hum meant all night. Not "save me". Not "remember me". A man in the next room saying: I am here. Are you?', 'The tape counter stays at zero. The whine is gone. He is humming again, very quietly, the first five notes.');
    await g.choose([{ id: 'hum', label: 'Hum them back' }]);
    if (audio.ctx) await g.sleep(playPhrase(0, { gain: 0.12, low: false }));
  },

  // no closing card; the screen stays black and everything is heard
  async van(g) {
    const style = g.s.vanStyle ?? 'quietly';
    g.world.cancelPick(null);
    g.ui.clearAll();
    document.body.classList.add('van');
    await g.ui.veil(true, 'The screen goes black and stays black. What follows is only what you can hear.');
    g.world.setEra('black');
    g.amb.present = false;
    await g.sleep(3);
    g.ui.veilEl.querySelector('p').textContent = '';
    await g.sound('porch', { pan: 0.4 }, 5);
    await g.sound('knock', { pan: 0.4 }, 2.5);
    await g.narrate('You let them in. A low voice, the kind one from the phone all week, at the door of his room.');
    await g.say('dana_door', { pan: -0.4 });
    if (style === 'humming') {
      g.world.view.doorOpen = true;
      await g.sound('shuffle', { pan: -0.5 }, 3);
      if (audio.ctx) { g.ui.sound('he comes out slowly, and he is humming: the first phrase, from the hall', 5); await g.sleep(playPhrase(0, { gain: 0.2 })); }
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

export const FOUND = 'playback_found';
export function found() {
  try { return JSON.parse(localStorage.getItem(FOUND)) ?? []; } catch { return []; }
}
function remember(id) {
  try { localStorage.setItem(FOUND, JSON.stringify([...new Set([...found(), id])])); } catch { /* private window */ }
}

// play an ending and its closing card. resolves 'fork' or 'again'
export async function runEnding(g, { id, nearMiss }) {
  g.free = false;
  g.world.cancelPick(null);
  g.ui.clearAll();
  g.ui.objective('');
  if (nearMiss?.length) await nearMissScene(g, nearMiss);
  await SCENES[id](g);
  remember(id);

  const e = ENDINGS[id];
  const box = document.querySelector('#ending');
  const add = (tag, props) => { const n = Object.assign(document.createElement(tag), props); box.append(n); return n; };
  box.replaceChildren();
  box.dataset.ending = id;
  add('p', { className: 'stamp', textContent: `ENDING ${found().length} OF 7 FOUND` });
  add('h2', { textContent: e.name });
  if (e.card) {
    if (g.s.blame) add('p', { textContent: BLAME[g.s.blame].tail });
    add('p', { className: 'card', textContent: e.card });
    if (e.note) add('p', { className: 'note', textContent: e.note });
  }
  const row = add('div', { className: 'row' });
  return new Promise((res) => {
    const button = (label, value) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: label, onclick: () => { box.hidden = true; res(value); } });
      b.dataset.id = value;
      row.append(b);
    };
    button('Back to the fork', 'fork');
    button('Start over', 'again');
    g.ui.veil(false);
    box.hidden = false;
  });
}
