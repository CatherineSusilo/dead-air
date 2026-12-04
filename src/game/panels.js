// The hands-on mechanics: the needle, Answer Keys, the door taps, the Splice
// Bench, the pill organiser and the care-home checklist.
import { el, btn, sleep, FAST } from '../ui/ui.js';
import { audio } from '../audio/engine.js';
import { cue } from '../audio/sfx.js';
import { bed } from '../audio/synth.js';
import { pianoNote, playPhrase, playArrangement } from '../audio/song.js';
import { KEYBOARD, FREQ, BEAT, PHRASES, phraseNotes } from '../story/lullaby.js';
import { WEAR, songStage } from './state.js';

// ---------- T1: cue the needle until his lullaby comes clear ----------
export function tunePanel(g) {
  return new Promise((resolve) => {
    const p = g.ui.panel("MUM'S RECORD PLAYER");
    const TARGET = 63;
    let down = false, held = 0, nextPhrase = 0, crackle = null, out = null, timer = null, clear = false;
    const dial = el('input', { type: 'range', min: 0, max: 100, value: 18, id: 'tune', ariaLabel: 'Tuning dial' });
    const bar = el('i');
    const status = el('p', { textContent: 'The needle is up. Forty seconds of him, cut at a booth on the pier.' });
    const lift = btn('Lift the needle', () => finish(), { disabled: true });
    const drop = btn('Lower the needle', () => {
      down = true; held = 0;
      g.wear(WEAR.needle);
      g.world.view.spinning = true;
      cue('needle');
      drop.textContent = 'Lift and drop it again';
      if (audio.ctx && !crackle) {
        out = audio.ctx.createGain();
        out.gain.value = 0.15;
        out.connect(audio.song);
        crackle = bed(audio.panned(0.5, audio.room), { type: 'highpass', freq: 2600, gain: 0.05 });
      }
      nextPhrase = 0;
    });
    p.add(
      el('p', { textContent: 'Lower the needle, then turn the dial a little at a time, the way he taught you.' }),
      dial, el('div', { className: 'meterbar', title: 'Signal' }, bar), status,
      el('div', { className: 'row' }, drop, lift),
    );
    const tick = () => {
      if (!down) return;
      const clarity = Math.max(0, 1 - Math.abs(Number(dial.value) - TARGET) / 34);
      bar.style.width = `${Math.round(clarity * 100)}%`;
      crackle?.set(0.012 + (1 - clarity) * 0.075, 0.1);
      out?.gain.setTargetAtTime(0.04 + clarity ** 3, audio.now(), 0.15);
      if (audio.ctx && audio.now() > nextPhrase) {
        const len = playPhrase(Math.floor(Math.random() * 2), { voice: 'hum', stage: songStage(g.s.wear), dest: out, gain: 0.14 });
        playPhrase(0, { voice: 'box', dest: out, gain: clarity > 0.9 ? 0.06 : 0 });
        nextPhrase = audio.now() + len + 0.4;
      }
      held = clarity > 0.9 ? held + (FAST ? 1 : 0.15) : 0;
      if (held > 1.6 && !clear) {
        clear = true;
        status.textContent = 'There. His voice, close — forty seconds of him, humming because she asked.';
        if (audio.ctx) nextPhrase = audio.now() + playArrangement({ file: 'record_take', stage: songStage(g.s.wear), dest: out });
        lift.disabled = false;
        lift.focus();
      } else if (!clear) {
        status.textContent = clarity > 0.75 ? 'The song surfaces through the noise.' : clarity > 0.35 ? 'Something that is almost a tune.' : 'Rain on a tin roof two streets away.';
      }
    };
    timer = setInterval(tick, 150);
    function finish() {
      clearInterval(timer);
      crackle?.stop();
      out?.gain.setTargetAtTime(0, audio.now(), 0.3);
      g.world.view.spinning = false;
      cue('tapeStop', { caption: false });
      p.close();
      resolve();
    }
  });
}

// ---------- Answer Keys ----------
// He hums a phrase; you play it back. The dots are the visual twin of the hum.
// With `find`, the first key has to be found. A wrong run still answers, only
// more hesitantly: failing sounds like nerves, never a buzzer.
export function keysPanel(g, index, { find = false, title = 'THE PIANO', intro, canLeave = true, extra = [], fromMonitor = true, findOnly = false } = {}) {
  return new Promise((resolve) => {
    const p = g.ui.panel(title);
    const notes = phraseNotes(index);
    let pos = 0, wrong = 0, misses = 0, done = false;
    const lamps = el('div', { className: 'lamps' }, ...notes.map(() => el('i')));
    const staff = el('div', { className: 'lamps', ariaLabel: 'Shape of the phrase' });
    staff.style.cssText = 'height:48px;align-items:flex-end';
    const heights = notes.map((n) => KEYBOARD.findIndex((k) => k.note === n));
    heights.forEach((h) => { const dot = el('i'); dot.style.marginBottom = `${h * 4.5}px`; staff.append(dot); });
    const status = el('p', { textContent: intro ?? 'He hums, and waits.' });
    const keys = new Map(KEYBOARD.map((k) => {
      const b = btn('', () => press(k.note), { title: k.note });
      b.append(el('span', { textContent: k.note }), el('small', { textContent: k.key.toUpperCase() }));
      b.dataset.note = k.note;
      return [k.note, b];
    }));
    const hint = () => {
      keys.forEach((b, n) => b.classList.toggle('hint', !done && n === notes[pos] && (g.world.settings.gentle || misses >= 2 || (!find && wrong >= 1))));
      [...lamps.children].forEach((l, i) => { l.className = i < pos ? 'on' : i === pos ? 'now' : ''; });
    };
    const hear = () => {
      if (fromMonitor) g.amb.callPhrase(index, { exact: true });
      else playPhrase(index, { hoarse: 0.3 });
      g.ui.sound(`he hums ${notes.length} notes`, notes.length * BEAT);
      let t = 0;
      PHRASES[index].forEach(([, d], i) => {
        setTimeout(() => { staff.children[i]?.classList.add('now'); setTimeout(() => staff.children[i]?.classList.remove('now'), 420); }, t * 1000 * (FAST ? 0.04 : 1));
        t += d * BEAT;
      });
    };
    async function press(note) {
      if (done) return;
      const b = keys.get(note);
      b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 160);
      if (audio.ctx) pianoNote(note, 0, 0.9, 0.22);
      p.box.dataset.pressed = note;
      if (find && pos === 0 && note !== notes[0]) {
        misses++;
        status.textContent = FREQ[note] < FREQ[notes[0]] ? 'Not that one. His is higher.' : 'Not that one. His is lower.';
        hint();
        return;
      }
      if (note !== notes[pos]) wrong++;
      pos++;
      if (findOnly) {
        done = true;
        status.textContent = 'There. That is the first one.';
        hint();
        await sleep(0.8);
        end({ answered: false, found: true });
        return;
      }
      status.textContent = pos < notes.length ? 'Your hands find the next one.' : '';
      hint();
      if (pos === notes.length) {
        done = true;
        status.textContent = wrong ? 'You answer him. It comes out hesitant, like nerves.' : 'You answer him. Your hum comes out of the piano, adult and warm and tired.';
        await sleep(0.7);
        if (audio.ctx) await sleep(playPhrase(index, { low: false, gain: 0.07, hoarse: wrong ? 0.8 : 0.15 }));
        end({ answered: true, wrong });
      }
      p.box.dataset.expect = notes[pos] ?? '';
    }
    const onKey = (e) => {
      const k = KEYBOARD.find((x) => x.key === e.key.toLowerCase());
      if (k && !e.repeat) press(k.note);
    };
    addEventListener('keydown', onKey);
    function end(result) {
      removeEventListener('keydown', onKey);
      p.close();
      resolve(result);
    }
    p.box.dataset.expect = notes[0];
    p.add(
      status, staff, lamps, el('div', { className: 'keys' }, ...keys.values()),
      el('div', { className: 'row' },
        btn('Listen again', hear),
        ...extra.map((x) => btn(x.label, () => end({ answered: false, id: x.id }))),
        canLeave && btn('Leave the keys', () => end({ answered: false })),
      ),
    );
    hint();
    hear();
  });
}

// ---------- door taps: two soft ones, slowly ----------
export function tapPanel(g) {
  return new Promise((resolve) => {
    const p = g.ui.panel('HIS DOOR');
    const times = [];
    let timer = null;
    const status = el('p', { textContent: 'Knock the way you would on someone you did not want to wake. Two taps, slowly.' });
    const tap = btn('Tap', () => {
      times.push(performance.now());
      cue('taps', { gain: 0, caption: false });
      g.ui.sound('tap', 0.8);
      if (audio.ctx) cue('lid', { gain: 0.15, caption: false, muffle: 500 });
      clearTimeout(timer);
      timer = setTimeout(judge, 1700 * (FAST ? 0.2 : 1));
    });
    function judge() {
      const gap = times.length === 2 ? (times[1] - times[0]) / 1000 : 0;
      const soft = times.length === 2 && (FAST || (gap > 0.35 && gap < 1.6));
      p.close();
      resolve(soft ? 'soft' : 'rushed');
    }
    p.add(status, el('div', { className: 'row' }, tap, btn('Step back', () => { clearTimeout(timer); p.close(); resolve(null); })));
    tap.focus();
  });
}

// ---------- the Splice Bench ----------
export function splicePanel(g) {
  return new Promise((resolve) => {
    const p = g.ui.panel('SPLICE BENCH');
    const frags = [
      { label: '10:20', want: 0, at: 8, w: 22 },
      { label: '11:30', want: 25, at: 40, w: 22 },
      { label: 'tonight, first', want: 50, at: 28, w: 22 },
      { label: 'tonight, second', want: 75, at: 66, w: 22 },
    ];
    // a tape worn past 69 has a fragment too thin to join cleanly
    const cap = () => (g.s.wear >= 70 ? 92 : 100);
    const bench = el('div', { className: 'bench' });
    const meter = el('i');
    const label = el('p');
    let seam = 0;
    // the take only exists once it is played; closing the bench saves nothing
    const play = btn('Play the take', () => { cue('razor'); g.s.splice = seam; p.close(); resolve('play'); }, { disabled: true });
    const refresh = () => {
      const err = frags.reduce((s, f) => s + Math.abs(f.at - f.want), 0);
      seam = Math.min(cap(), Math.max(0, Math.round(100 - Math.max(0, err - 4) * 1.1)));
      frags.forEach((f) => { f.node.style.left = `${f.at}%`; f.node.style.width = `${f.w}%`; });
      meter.style.width = `${seam}%`;
      label.textContent = `SEAM ${seam}%${seam === 92 && cap() === 92 ? '. The oldest fragment is too worn to close.' : ''}`;
      play.disabled = seam < 100;
    };
    const sliders = frags.map((f, i) => {
      f.node = el('div', { className: 'frag', title: f.label });
      f.node.style.top = `${10 + i * 16}px`;
      f.node.style.height = '14px';
      bench.append(f.node);
      const input = el('input', { type: 'range', min: 0, max: 78, value: f.at, ariaLabel: `Fragment from ${f.label}` });
      input.dataset.want = f.want;
      input.oninput = () => { f.at = Number(input.value); refresh(); };
      input.onchange = () => cue('razor', { gain: 0.5, caption: false });
      return el('label', {}, f.label, input);
    });
    p.add(
      el('p', { textContent: 'Four fragments of his hum, laid out like four bones. Drag each into place until the joins disappear.' }),
      bench, el('div', { className: 'meterbar' }, meter), label, ...sliders,
      el('div', { className: 'row' }, play, btn('Close the bench', () => { p.close(); resolve(null); })),
    );
    refresh();
  });
}

// ---------- the pill organiser ----------
export function pillPanel(g) {
  return new Promise((resolve) => {
    const p = g.ui.panel('PILL ORGANISER');
    const need = new Set(['blue', 'white']);
    const done = btn('Close the lids', () => { p.close(); resolve(); }, { disabled: true });
    const status = el('p', { textContent: "Dana's sheet, in round writing: Evening, blue. Morning, white. (Fictional labels.)" });
    const fill = (kind, label) => {
      const b = btn(label, () => { cue('lid'); b.disabled = true; need.delete(kind); done.disabled = need.size > 0; if (!need.size) done.focus(); });
      return b;
    };
    p.add(status, el('div', { className: 'row' }, fill('blue', 'Evening: the blue one'), fill('white', 'Morning: the white one'), done));
  });
}

// ---------- the intake checklist ----------
export function checklistPanel(g) {
  return new Promise((resolve) => {
    const p = g.ui.panel('ELM COURT: INTAKE CHECKLIST');
    const qs = [
      { q: 'Does he wander at night?', truth: true },
      { q: 'Does he sleep through?', truth: false },
      { q: 'Does he get frightened in the evenings?', truth: true },
    ];
    const answers = qs.map(() => null);
    const done = btn('Put the pencil down', () => {
      p.close();
      resolve(qs.every((x, i) => answers[i] === x.truth) ? 'honest' : 'flatter');
    }, { disabled: true });
    p.add(el('p', { textContent: 'A clipboard with a pencil on a string. You can answer truthfully, or the way a person answers when they want the form to say they have managed.' }));
    qs.forEach((x, i) => {
      const yes = btn('Yes', () => set(true)), no = btn('No', () => set(false));
      yes.dataset.q = no.dataset.q = i;
      function set(v) {
        answers[i] = v;
        yes.setAttribute('aria-pressed', String(v)); no.setAttribute('aria-pressed', String(!v));
        done.disabled = answers.includes(null);
      }
      p.add(el('div', { className: 'row' }, el('span', { textContent: x.q }), yes, no));
    });
    p.add(el('div', { className: 'row' }, done));
  });
}
