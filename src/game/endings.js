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
    await g.narrate('You keep the red light on.', 'It is so easy. It asks for nothing. Hours of tape wind from one spool onto the other, and by three o\'clock you hold a reel full of him, in the sense that a drawer is full of a person\'s keys.');
    g.s.wear = Math.max(g.s.wear, 90);
    await g.sound('clunk', {}, 0.6);
    await g.sleep(g.amb.callPhrase(0, { upTo: 3 }) * 0.6);
    await g.narrate('You play it back. Mostly it is hiss. Somewhere inside the hiss there might be a hum. The pad is long gone. The bass is gone. The bright mix you tuned out of Mum\'s record at eight o\'clock is a thing you could describe to someone, and nothing more.', 'The one clear voice on the tape is your own. Fourteen years old, embarrassed, perfect, because you never once replayed it and so it never wore:');
    quiet(g);
    await g.say('teen', { pan: 0 });
    g.amb.present = false;
    g.silence();
    g.ui.sound('the room tone falls away, cut, not faded: three seconds of dead air', 3);
    await g.sleep(3.4);
    if (audio.ctx) playArrangement({ stage: 6 });
    await g.narrate('You will carry the tape to the van at nine and give it to Dana, and tell her he is all on there. She will be kind about it. She will hold it carefully, the way you hold something that is being asked to be a person.');
  },

  async edit(g) {
    g.world.focus('recorder');
    quiet(g);
    await g.narrate('Sixty. Eighty. A joint you cannot see. Ninety-two. A last nudge, a tick of silence closed, and the meter reads a hundred.');
    await g.sound('razor', {}, 0.8);
    if (audio.ctx) { playArrangement({ stage: 1, level: 0.9 }); }
    g.ui.sound('a whole lullaby with no wrong note, and one slow breath at each join', 10);
    await g.narrate('You press play.', 'It is perfect. Five notes, five notes, four, four, four, a whole lullaby with no wrong note. He never sang it like that, not once. It is better than he was.');
    await g.narrate('The tell is in the room tone, and only if you listen for it. Every fragment carries the same breath at its join: one slow breath, taken three times, three seams.', 'Behind the door he is asleep. He has been asleep since two. You have made something he did not make, and you have it in your hand, and he is a few feet away, humming in his sleep, and you are not listening.');
  },

  async nothing(g) {
    const s = g.s;
    quiet(g);
    g.world.focus('door');
    g.world.view.pose = 'none';
    g.world.view.recording = false;
    await g.narrate(
      s.roundDone ? 'You finish the Round. The pills are in their lids. The checklist hangs from its string. You sit down on the floor outside his door with your back against it, and you wait.' : 'The list is not finished. You sit down on the floor outside his door with your back against it anyway, and you wait.',
      '~ the monitor hiss ducks away to nothing. Under it, quiet and slow, through the nose, the sound of him asleep',
      'It is a good sound. It has no song in it. It is only a person breathing in a room.',
    );
    g.amb.monitorOn = false;
    g.world.view.dawn = true;
    g.world.setEra('dawn');
    g.time(6, 40);
    await g.sound('birds', { pan: 0.6 }, 4);
    await g.narrate(
      s.door !== null ? 'You opened the door late. The dawn comes anyway, with the first sparse birds, one and then another, as if they were checking.' : 'You do not open the door. The dawn comes anyway, with the first sparse birds, one and then another, as if they were checking.',
      'You did nothing wrong tonight, and you did nothing right. You are not sure which of those is the worse thing to be able to say.',
      s.wound < 4 && 'On the mantel the music box still has most of its teeth.',
    );
  },

  async wrong(g) {
    quiet(g);
    g.world.focus('door');
    await g.narrate('He begins to hum. You hum with him, the first phrase, then the second, and somewhere in the third you are one semitone flat, and you do not fix it. You never fix it. It is the sweetest sound in the house.');
    if (audio.ctx) {
      let t = playPhrase(0, { gain: 0.15 });
      t += playPhrase(1, { at: t + 0.3, gain: 0.15 }) + 0.3;
      t += playPhrase(2, { at: t + 0.3, gain: 0.15, flatAt: 2 }) + 0.3;
      await g.sleep(t);
    }
    await g.narrate('The kindness costs you your own name, and you pay it without being asked.');
    if (audio.ctx) tone(audio.song, { freq: 146.8 * Math.pow(2, -1 / 12), type: 'triangle', dur: 20, gain: 0.05, attack: 2 });
    g.ui.sound('one note held a semitone flat, looping under the credits', 8);
  },

  async battery(g) {
    g.world.view.recording = true;
    quiet(g);
    g.world.focus('recorder');
    await g.narrate('It is a small, dry, mechanical sound, a tiny door shutting in a quiet room, and it carries. The aids are in. The whine is gone. The room is open to the smallest sound, and the click goes right through it and into his ear.', 'He stops. Mid-bar, on the fifth note, as if someone had put a hand across his mouth.');
    g.silence();
    await g.sleep(3.2);
    await g.narrate('The room is silent. You feel your thumb on the button as a thing that is not yours.', 'Then, after a moment, in a voice that has not lost any of its warmth, he goes on. He finishes the song anyway. He does not mind. He never minds.');
    g.ui.sound('the last phrase comes through the monitor, whole', 5);
    await g.sleep(g.amb.callPhrase(5, { gain: 0.2 }));
    await g.narrate('You listen to it with your thumb still on the red button and understand what you have done, and what you have not.', 'At nine, in the credits, the tape plays. You hear the whole first verse, and the whole second, and a hole where the last bar should be. Then the credits play the missing bar, live, from the other side of the wall: the part you could not keep because you were keeping it.', 'You got both. You learn which one stopped him.');
    g.world.heroes.mend(keepsake(g));
  },

  async duet(g) {
    const s = g.s;
    quiet(g);
    g.world.view.pose = 'close';
    g.world.view.recording = false;
    g.world.focus('piano');
    await g.narrate('The deck is dark. Every answer is done. The bin tape has played, through the wall, into his room, in a voice that was yours. And then the silence, and then, from him, a small sound that might have been "Alright, love."', 'You do not know if he remembers it. You have decided that does not matter.', 'There is a thing to say. Three of them are in your hands, and you can pick one.');
    const c = await g.choose([
      { id: 'sorry', label: '"I\'m sorry, Dad."', small: 'Quietly.' },
      { id: 'singit', label: '"Sing it."', small: 'Softly.' },
      { id: 'finishit', label: '"Finish it."', small: 'Steadily.' },
    ]);
    s.line = c;
    await g.say(c);
    g.ui.sound('for a long time there is nothing in the monitor but hiss', 4);
    await g.sleep(4);
    await g.narrate('Then, through the door and through the wall, not hummed but sung, in a voice that has not been used for years and has not forgotten how to be used, a voice rusted but whole:', s.wound > 0 ? 'He begins on the note the music box has lost. You hear it in the first line, the same note that was the first dead tooth on the comb, and he sings it.' : 'The music box on the mantel is whole, still, and it plays the first verse under him with its small bright teeth, and waits for him to go on.');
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
    await g.narrate('This is what the hum meant all night. It was not "save me" or "remember me". It was a man in the next room saying: I am here. Are you?', 'The tape counter on the deck stays at zero. The whine is gone. The room is large and warm and dark, and he is humming again, very quietly, to himself, the first five notes.');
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
    await g.narrate('You let them in. You hear a low voice, the one that has been kind to you on the phone all week, at the door of his room.');
    await g.say('dana_door', { pan: -0.4 });
    if (style === 'humming') {
      await g.sound('shuffle', { pan: -0.5 }, 3);
      if (audio.ctx) { g.ui.sound('he comes out slowly, and he is humming: the first phrase, from the hall', 5); await g.sleep(playPhrase(0, { gain: 0.2 })); }
      await g.narrate("The team's steps slow to match his. Nobody hurries him. They walk the length of the hall at his pace, and the hum goes with them, out through the front door and down the three steps.");
    } else if (style === 'calling') {
      await g.sound('pacing', { pan: -0.4 }, 4);
      await g.narrate('Then his steps come toward your door, and stop.');
      await g.sound('taps', { pan: 0 }, 2);
      g.ui.sound('a word, faint, muffled, drawn out, that could be a name', 4);
      await g.sleep(3);
      await g.narrate('You are at the deck with the headphones on. You hear all of it through the headphones, a moment late.');
    } else {
      await g.sound('pacing', { pan: -0.6 }, 4);
      await g.sound('wallSlide', { pan: -0.6 }, 3);
      await g.narrate('He stops at the threshold. You can hear him standing there. He does not hum. He does not say anything. Dana says his name, only that, once, in the voice she keeps for it, and after a long moment the steps go on. Out through the front door, down the three steps.');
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
