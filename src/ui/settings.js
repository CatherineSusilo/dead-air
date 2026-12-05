// Settings and accessibility.

import { el, button } from './dom.js';
import { CALIBRATE_SECONDS } from '../audio/micInput.js';

export const MIC_PRIVACY = 'Your microphone is only measured for loudness, inside this page. Nothing is recorded, saved or sent anywhere. The game never needs it: without it you hold [H].';

export function showSettings(root, { store, apply, back, mic, audioContext }) {
  const set = store.data.settings;
  root.innerHTML = '';
  const box = el('div', 'panel settings', root);
  el('h2', '', box, 'SETTINGS');
  const save = () => { store.write(); apply(); };

  const row = (label, hint) => {
    const r = el('label', 'setting', box);
    const t = el('span', 'name', r, label);
    if (hint) el('small', '', t, hint);
    return r;
  };
  const slider = (key, label) => {
    const input = el('input', '', row(label));
    Object.assign(input, { type: 'range', min: 0, max: 1, step: 0.05, value: set[key] });
    input.addEventListener('input', () => { set[key] = Number(input.value); save(); });
  };
  const check = (key, label, hint, onChange) => {
    const input = el('input', '', row(label, hint));
    input.type = 'checkbox';
    input.checked = set[key];
    input.addEventListener('change', () => { set[key] = input.checked; save(); onChange?.(input); });
    return input;
  };
  const select = (key, label, options, hint) => {
    const s = el('select', '', row(label, hint));
    for (const [v, text] of options) el('option', '', s, text).value = v;
    s.value = set[key];
    s.addEventListener('change', () => { set[key] = s.value; save(); });
  };

  slider('master', 'Master volume');
  slider('music', 'Music');
  slider('sfx', 'Sound effects');
  slider('voice', 'Voices');
  check('subtitles', 'Subtitles');
  check('soundCaptions', 'Directional sound captions', 'what you hear, and where from');
  check('describeCarrier', 'Describe the false station', 'captions say what is wrong with it');
  check('compass', 'Sound compass');
  check('mono', 'Mono audio', 'turns the sound compass on');
  select('scare', 'Jumpscares', [['full', 'Full'], ['reduced', 'Reduced: no shake, quieter'], ['off', 'Off: fade to black']]);
  check('reducedFlashing', 'Reduced flashing', 'slow flicker, no strobe, calm picture');
  check('holdToggle', 'Toggle instead of hold', 'T, SPACE and H latch on and off');
  select('difficulty', 'Difficulty', [['gentle', 'Gentle: calmer, longer warnings'], ['normal', 'Normal'], ['hard', 'Hard']], 'applies from the next night');
  check('vertexSnap', 'Wobbly vertices');

  const micNote = el('p', 'note', null, MIC_PRIVACY);
  const status = el('p', 'note status', null, mic.enabled ? 'Microphone ready.' : '');
  check('realMic', 'Use my real microphone', 'optional: your noise counts', async (input) => {
    if (!input.checked) { mic.close(); status.textContent = 'Microphone off.'; return; }
    status.textContent = 'Asking for permission…';
    const ok = await mic.open(await audioContext());
    if (!ok) {
      input.checked = set.realMic = false;
      save();
      status.textContent = 'No microphone access. Hold [H] to hold your breath instead.';
      return;
    }
    status.textContent = `Stay quiet for ${CALIBRATE_SECONDS} seconds…`;
    const base = await mic.calibrate();
    status.textContent = base === null ? 'Calibration cancelled.' : 'Calibrated. Microphone ready.';
  });
  box.append(micNote, status);
  button('DONE', box, back, 'btn primary').focus();
}
