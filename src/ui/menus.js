// Title, headphone check, pause, custom night, how to play and credits.

import { el, button } from './dom.js';
import { MODES, DIFFICULTY } from '../data/modes.js';
import { THREAT_IDS, THREATS } from '../data/threats.js';
import { HOUR_SECONDS } from '../data/balance.js';
import { UNLOCK_AFTER_SHIFTS } from '../game/save.js';

export const PITCH = 'You run the last broadcast of a dead station. While the waltz plays, the things in the static dance instead of hunt. The record is wearing out.';
export const GOAL = 'KEEP IT PLAYING UNTIL 6 AM';
export const CONTENT_NOTE = 'Content note: horror themes, sudden loud sounds, flickering light, and themes of memory loss. Settings can soften all of the sudden things.';

export const CONTROLS = [
  ['Mouse', 'look around'], ['A / D', 'tune the receiver (Shift: fine)'], ['F', 'lock a station / interact'],
  ['Q / E', 'turn the microphone'], ['T (hold)', 'microphone feedback'], ['K', 'knock back'],
  ['Space (hold)', 'bolt the door'], ['H (hold)', 'hold your breath'], ['R / P', 'record / play a tape'],
  ['Tab', 'tape rack'], ['L', 'work lamp'], ['M / X, 1–4', 'duel: monitor / transmit, items'], ['Esc', 'pause'],
];

const THREAT_RULES = [
  ['THE VENT', 'Scraping on your left. When the grille rattles, aim the mic at it and hold T.'],
  ['THE PIPES', 'Knocks on your right. Knock back the same count with K. A knock through a radio is a fake: stay silent.'],
  ['THE DOOR', 'Footsteps, a voice, then the handle. Hold Space until it leaves.'],
  ['THE FALSE STATION', 'A copy of your song with one thing wrong. Tune to the true one and press F.'],
  ['BEHIND YOU', 'It breathes at your neck. Touch nothing. Hold H.'],
];

function controlCard(parent) {
  const t = el('div', 'controls', parent);
  for (const [k, v] of CONTROLS) { el('b', '', t, k); el('span', '', t, v); }
}

export function showTitle(root, { store, params, onStart, onCustom, onSettings, onHow, onCredits }) {
  root.innerHTML = '';
  const box = el('div', 'panel title', root);
  el('h1', '', box, 'DEAD AIR');
  el('div', 'subtitle-line', box, 'THE LAST SET');
  el('p', 'pitch', box, PITCH);
  el('p', 'goal', box, GOAL);

  const unlocked = store.data.unlocks;
  const modes = el('div', 'modes', box);
  for (const id of ['short', 'full', 'daily', 'endless', 'custom']) {
    const def = MODES[id];
    const locked = def.locked && !unlocked[id];
    const b = button('', modes, () => (id === 'custom' ? onCustom() : onStart({ mode: id })), `mode ${id === 'short' ? 'primary' : ''}`);
    el('b', '', b, def.label.toUpperCase());
    const best = store.data.bests[id];
    el('span', '', b, locked ? `locked: win once, or play ${UNLOCK_AFTER_SHIFTS} shifts` : best ? `best ${best.rank} · ${best.score.toLocaleString('en-US')}` : def.blurb);
    b.disabled = !!locked;
    b.dataset.mode = id;
  }

  const options = el('div', 'row options', box);
  const diff = el('select', '', el('label', '', options, 'Difficulty '));
  for (const [id, d] of Object.entries(DIFFICULTY)) el('option', '', diff, d.label).value = id;
  diff.value = store.data.settings.difficulty;
  diff.addEventListener('change', () => { store.data.settings.difficulty = diff.value; store.write(); });
  const seed = el('input', 'seed-input', el('label', '', options, 'Seed '));
  seed.placeholder = 'random';
  seed.maxLength = 16;
  seed.value = params.seed || '';
  seed.addEventListener('input', () => { params.seed = seed.value.trim(); });

  const row = el('div', 'row', box);
  button('HOW TO PLAY', row, onHow);
  button('SETTINGS', row, onSettings);
  button('CREDITS', row, onCredits);
  el('p', 'note', box, 'HEADPHONES RECOMMENDED. Everything that hunts you can be heard.');
  el('p', 'note content', box, CONTENT_NOTE);
  modes.querySelector('button').focus();
}

const DIRECTIONS = [['left', 'LEFT', -90], ['right', 'RIGHT', 90], ['behind', 'BEHIND', 180]];

export function showHeadphones(root, { ping, done }) {
  root.innerHTML = '';
  const box = el('div', 'panel headphones', root);
  el('h2', '', box, 'PUT YOUR HEADPHONES ON');
  el('p', '', box, 'Three pings. Click where each one came from.');
  const status = el('p', 'status', box, '');
  const row = el('div', 'row', box);
  const order = DIRECTIONS.slice().sort(() => Math.random() - 0.5);
  let i = 0, right = 0, waiting = false;
  const play = () => ping(order[i][2]);
  for (const [id, label] of DIRECTIONS) {
    const b = button(label, row, () => {
      if (waiting || i >= order.length) return;
      const ok = id === order[i][0];
      right += ok;
      status.textContent = ok ? 'Yes.' : `That one was ${order[i][1]}. Front and back are hard; the captions will help.`;
      waiting = true;
      i++;
      setTimeout(() => {
        waiting = false;
        if (!box.isConnected) return;
        if (i < order.length) { status.textContent = `Ping ${i + 1} of 3`; play(); }
        else {
          status.textContent = `${right} of 3. ${right === 3 ? 'Good ears.' : 'The sound compass in Settings shows directions too.'}`;
          row.remove(); foot.remove();
          button('BEGIN THE SHIFT', box, done, 'btn primary').focus();
        }
      }, ok ? 700 : 1900);
    });
    b.dataset.dir = id;
  }
  const foot = el('div', 'row', box);
  button('PLAY AGAIN', foot, () => { if (i < order.length) play(); });
  button('SKIP', foot, done);
  setTimeout(() => { if (box.isConnected) { status.textContent = 'Ping 1 of 3'; play(); } }, 700);
}

export function showPause(root, { resume, restart, quit, settings }) {
  root.innerHTML = '';
  const box = el('div', 'panel pause', root);
  el('h2', '', box, 'PAUSED');
  controlCard(box);
  const row = el('div', 'row', box);
  button('RESUME', row, resume, 'btn primary').focus();
  button('SETTINGS', row, settings);
  button('RESTART', row, restart);
  button('MAIN MENU', row, quit);
}

export function showHow(root, back) {
  root.innerHTML = '';
  const box = el('div', 'panel how', root);
  el('h2', '', box, 'HOW TO SURVIVE THE NIGHT');
  el('p', '', box, 'Listen. Work out which thing is moving. Answer it. Every hour the record wears and a new rule joins. At 2 AM and 4 AM something asks to duel you for the song.');
  const list = el('div', 'rules', box);
  for (const [name, text] of THREAT_RULES) { el('b', '', list, name); el('span', '', list, text); }
  controlCard(box);
  button('BACK', box, back, 'btn primary').focus();
}

export function showCustom(root, { start, back }) {
  root.innerHTML = '';
  const box = el('div', 'panel custom', root);
  el('h2', '', box, 'CUSTOM NIGHT');
  const config = { ai: {}, enabled: {}, hourSeconds: HOUR_SECONDS.short, duels: true };
  for (const id of THREAT_IDS) {
    const r = el('label', 'setting', box);
    const on = el('input', '', r);
    on.type = 'checkbox'; on.checked = true;
    el('span', 'name', r, THREATS[id].source.toUpperCase());
    const range = el('input', '', r);
    Object.assign(range, { type: 'range', min: 0, max: 20, step: 1, value: 10 });
    const out = el('output', '', r, '10');
    config.ai[id] = 10; config.enabled[id] = true;
    range.addEventListener('input', () => { config.ai[id] = Number(range.value); out.textContent = range.value; });
    on.addEventListener('change', () => { config.enabled[id] = on.checked; });
  }
  const duels = el('input', '', el('label', 'setting', box, 'Duels '));
  duels.type = 'checkbox'; duels.checked = true;
  duels.addEventListener('change', () => { config.duels = duels.checked; });
  const len = el('select', '', el('label', 'setting', box, 'Hour length '));
  for (const [v, t] of [[HOUR_SECONDS.short, 'Short'], [HOUR_SECONDS.full, 'Full']]) el('option', '', len, t).value = v;
  len.addEventListener('change', () => { config.hourSeconds = Number(len.value); });
  const row = el('div', 'row', box);
  button('START', row, () => start(config), 'btn primary').focus();
  button('BACK', row, back);
}

export function showCredits(root, { back, assets }) {
  root.innerHTML = '';
  const box = el('div', 'panel credits', root);
  el('h2', '', box, 'CREDITS');
  for (const line of assets) el('p', '', box, line);
  button('BACK', box, back, 'btn primary').focus();
}
