import { UI, el, btn } from './ui/ui.js';
import { World } from './scene/world.js';
import { Director, CHECKPOINT, AUTOSAVE } from './game/director.js';
import { Ambience } from './audio/ambience.js';
import { audio } from './audio/engine.js';
import { onCaption } from './audio/sfx.js';
import { onLine } from './audio/voice.js';
import { SHELF } from './story/shelf.js';
import { createState, restore, hhmm } from './game/state.js';
import { opening, tune, locate, record, play, found as foundTape, SCENES } from './game/night.js';
import { fork, resumeRoom } from './game/free.js';
import { runEnding, ENDINGS, found } from './game/endings.js';

const $ = (sel) => document.querySelector(sel);
const SETTINGS = 'playback_settings';

const ui = new UI();
const world = new World($('#stage'), ui);
const amb = new Ambience();
let g = new Director({ world, ui, amb });

onCaption((text, sec) => ui.sound(text, sec));
onLine((who, text, dur) => ui.caption(who, text, dur));
amb.onHum = (dur) => world.glimpse(dur + 0.6);   // he shows on the glass while he hums
amb.onDeadAir = () => ui.sound('three seconds of dead air: no fridge, no clock, no road, nothing', 4);

// the title screen only credits what this build actually ships
const manifest = audio.loadManifest();
Promise.all([manifest, world.heroes.load(), world.people.load()]).then(() => {
  const audioFiles = Object.values(audio.manifest).some((list) => list.length);
  const models = world.heroes.loaded > 0 || world.people.loaded > 0;
  $('#title .credit').textContent = [
    audioFiles ? 'All voices are AI-designed and fictional. Nobody is cloned. Voices, sound and music made with ElevenLabs.' : 'Placeholder build: every sound is synthesized in your browser, and no voices have been recorded yet.',
    !models ? 'Objects are stand-in shapes.' : world.heroes.loaded < 12 ? 'Some 3D objects are made with Meshy; the rest are stand-in shapes.' : world.people.loaded ? '3D objects, characters, the figure at the door and the pictures made with Meshy.' : '3D objects, the figure at the door and the pictures made with Meshy.',
    'Nothing is generated while you play.',
  ].join(' ');
});

// ---------- settings ----------
const settings = (() => {
  const base = { gentle: false, still: matchMedia('(prefers-reduced-motion: reduce)').matches, big: false };
  try { return Object.assign(base, JSON.parse(localStorage.getItem(SETTINGS))); } catch { return base; }
})();
const LABELS = { gentle: 'Gentle mode', still: 'Reduce motion', big: 'Large captions' };
function applySettings() {
  world.settings.gentle = settings.gentle;
  world.settings.still = settings.still;
  world.postfx.calm(settings.gentle);
  document.body.classList.toggle('big', settings.big);
  document.body.classList.toggle('still', settings.still);   // CSS stills the ending's glitch too
  for (const b of document.querySelectorAll('button[data-setting]')) b.setAttribute('aria-pressed', String(settings[b.dataset.setting]));
}
function toggles() {
  return Object.entries(LABELS).map(([key, label]) => {
    const b = btn(label, () => {
      settings[key] = !settings[key];
      try { localStorage.setItem(SETTINGS, JSON.stringify(settings)); } catch { /* private window */ }
      applySettings();
    });
    b.dataset.setting = key;
    return b;
  });
}
$('#title .settings').append(...toggles());
const menu = el('div', { id: 'menu', hidden: true }, ...toggles());
$('#hud').append(menu);
$('#menu-btn').onclick = () => { menu.hidden = !menu.hidden; };
applySettings();

// ---------- title ----------
// behind the title, the room at night: the lamp on, his shape close on the glass
world.goTo({ pos: [0.9, 1.45, 1.9], look: [-2.6, 1.3, -0.7] }, true);
Object.assign(world.view, { pose: 'close', lampOn: true });

// the shelf: a photo of each object (renders of the hero models) on a strip of tape
const picked = new Set();
$('#shelf div').append(...SHELF.map((item) => {
  const b = btn('', () => {
    if (picked.has(item.id)) picked.delete(item.id);
    else if (picked.size < 3) picked.add(item.id);
    b.setAttribute('aria-pressed', String(picked.has(item.id)));
    $('#begin').disabled = picked.size !== 3;
    $('#begin small').textContent = picked.size === 3 ? 'Eight o\u2019clock. The van comes at nine tomorrow.' : `Pick ${3 - picked.size} more from the shelf.`;
  });
  b.append(el('img', { src: `./ui/shelf_${item.id}.jpg`, alt: '' }), el('span', { textContent: item.label }));
  b.dataset.id = item.id;
  b.setAttribute('aria-pressed', 'false');
  return b;
}));

const saved = () => { try { return restore(localStorage.getItem(CHECKPOINT)); } catch { return null; } };
const autosaved = () => {
  try {
    const d = JSON.parse(localStorage.getItem(AUTOSAVE));
    return d?.state ? { beat: d.beat, state: Object.assign(createState(), d.state) } : null;
  } catch { return null; }
};
$('#resume').hidden = !saved();
$('#continue').hidden = !autosaved();
const ids = found();
$('#found').textContent = ids.length ? `Found ${ids.length} of 4: ${ids.map((id) => ENDINGS[id]?.name).filter(Boolean).join(', ')}` : '';

let running = false;
async function wake() {
  if (running) return false;
  running = true;
  audio.start();
  audio.resume();
  await manifest;
  amb.start();
  $('#title').hidden = true;
  ui.show();
  return true;
}

// put the house back the way it was at some saved moment
function reset(state) {
  ui.clearAll();
  ui.veil(false);
  world.cinematic(false);
  document.body.classList.remove('van');
  $('#ending').hidden = true;
  world.heroes.unmend();
  amb._dead = state.wear >= 84;
  amb.monitorOn = true;
  world._clockExtra = 0;
  world.spillAmount = 0;
  g.free = false;
  g = new Director({ world, ui, amb });
  g.s = state;
  g.dress();
  window.__da.g = g;
}

async function fromFork(resume = false) {
  for (let first = true; ; first = false) {
    const result = resume && first ? await resumeRoom(g) : await fork(g);
    try { localStorage.removeItem(AUTOSAVE); } catch { /* private window */ }   // the night is over: nothing to continue
    const next = await runEnding(g, result);
    const back = next === 'fork' && saved();
    if (!back) { location.reload(); return; }
    reset(back);
  }
}

const BEATS = [opening, tune, locate, record, play, foundTape];
async function runBeats(from = 0) {
  for (let i = from; i < BEATS.length; i++) {
    g.autosave(i);   // the state as the scene starts, so a reload replays it cleanly
    await BEATS[i](g);
  }
}

$('#begin').onclick = async () => {
  if (!(await wake())) return;
  g.s.shelf = [...picked];
  g.dress();
  amb.whineLevel = 1;
  ui.clock('8:04 PM');
  world.setEra('now', true);
  await runBeats();
  await fromFork();
};

$('#continue').onclick = async () => {
  const save = autosaved();
  if (!save || !(await wake())) return;
  reset(save.state);
  if (save.beat === 'room') return fromFork(true);
  if (typeof save.beat === 'number') {
    amb.whineLevel = save.state.aids ? 0 : 1;
    await runBeats(save.beat);
  }
  await fromFork();
};

$('#resume').onclick = async () => {
  const state = saved();
  if (!state || !(await wake())) return;
  reset(state);
  await fromFork();
};

// ---------- debug menu (localhost, or ?debug) ----------
// jump to any scene; it plays on from there like the real night
if (['localhost', '127.0.0.1'].includes(location.hostname) || new URLSearchParams(location.search).has('debug')) {
  const night = [['Opening', [opening, tune, locate, record, play, foundTape]], ['Tune the radio', [tune, locate, record, play, foundTape]], ['Locate', [locate, record, play, foundTape]], ['Record', [record, play, foundTape]], ['Shoebox tapes', [play, foundTape]]];
  const memories = [['Funeral week', [SCENES.funeral, SCENES.fall, SCENES.door, foundTape]], ['Tuesday (the fall)', [SCENES.fall, SCENES.door, foundTape]], ['Listen at his door', [SCENES.door, foundTape]], ['Age fourteen', [SCENES.fourteen, SCENES.reframe, foundTape]], ['The reframe', [SCENES.reframe, foundTape]], ['Found tape', [foundTape]]];
  const later = [['The fork', []], ...['van', 'duet', 'wrong', 'tape'].map((id) => [`Ending: ${id}`, id])];
  const jump = async (steps, label) => {
    if (!(await wake())) return;
    const state = Object.assign(createState(), { shelf: picked.size === 3 ? [...picked] : ['flatcap', 'mug', 'photo'], reframed: label === 'The fork' || typeof steps === 'string', erased: ['dana'], blame: 'rug', waited: 3 });
    if (label === 'The fork' || typeof steps === 'string') Object.assign(state, { clock: hhmm(1), wear: 21, fork: 'deck', finale: { van: 'van', duet: 'piano', wrong: 'door', tape: 'tape' }[steps] ?? null });
    reset(state);
    amb.whineLevel = 1;
    ui.clock(label === 'The fork' || typeof steps === 'string' ? '1:00 AM' : '8:04 PM');
    world.setEra('now', true);
    if (typeof steps === 'string') {
      const next = await runEnding(g, { id: steps });
      if (next !== 'fork') { location.reload(); return; }
    } else for (const beat of steps) await beat(g);
    await fromFork();
  };
  const group = (title, rows) => el('section', {}, el('h3', { textContent: title }), ...rows.map(([label, steps]) => btn(label, () => jump(steps, label))));
  const panel = el('div', { id: 'dbg', hidden: true }, group('The night', night), group('Memories', memories), group('After', later));
  const toggle = btn('DEBUG', () => { panel.hidden = !panel.hidden; }, { id: 'dbg-btn' });
  $('#title').append(toggle, panel);
}

// ---------- the loop ----------
let last = performance.now();
let t = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  t += dt;
  g.update(dt);
  amb.update(dt, g.s);
  amb.listen(world.camera);
  if (running) ui.meter(amb.meter);
  world.update(dt, t, g.s, amb);
  world.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// a way in for testing: jump straight to 1 AM with a given night behind you
window.__da = {
  g,
  world,
  amb,
  async fork(overrides = {}) {
    const state = Object.assign(createState(), { clock: hhmm(1), wear: 21, reframed: true, shelf: ['flatcap', 'mug', 'photo'], erased: ['dana'], blame: 'rug', waited: 3 }, overrides);
    if (!(await wake())) return;
    reset(state);
    fromFork();
  },
};
