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
    const TARGET = 63;
    const rp = g.world.r.heroes.recordplayer.userData;
    let tune = 18, down = false, held = 0, nextPhrase = 0, crackle = null, out = null, timer = null, clear = false, lastMsg = 0;
    rp.meter.visible = true;
    const say = (t, throttle = 0) => {
      if (performance.now() - lastMsg < throttle) return;
      lastMsg = performance.now();
      g.ui.caption('', t, 4);
    };
    say('The needle is up. Forty seconds of him, cut at a booth on the pier.');
    const needle = () => {
      if (down) {
        down = false;
        g.world.view.spinning = false;
        cue('tapeStop', { caption: false });
        crackle?.set(0.006, 0.1);
        out?.gain.setTargetAtTime(0.03, audio.now(), 0.15);
        if (clear) return finish();
        say('The needle lifts. The song dies with it.');
      } else {
        down = true; held = 0;
        g.wear(WEAR.needle);
        g.world.view.spinning = true;
        cue('needle');
        if (audio.ctx && !crackle) {
          out = audio.ctx.createGain();
          out.gain.value = 0.15;
          out.connect(audio.song);
          crackle = bed(audio.panned(0.5, audio.room), { type: 'highpass', freq: 2600, gain: 0.05 });
        }
        nextPhrase = 0;
        say('The needle drops. Now spin the record — slow, a little at a time, the way he taught you.');
      }
    };
    g.world.recordMode = (ev) => {
      if (ev.type === 'needle') return needle();
      if (ev.type === 'spin' && down && !clear) {
        tune = Math.max(0, Math.min(100, tune - ev.dx * 0.09));
        rp.disc.rotation.y += ev.dx * 0.045;
      }
    };
    const tick = () => {
      if (!down) return;
      const clarity = Math.max(0, 1 - Math.abs(tune - TARGET) / 22);
      rp.meterTex.redraw(tune, TARGET, clarity);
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
        say('There. His voice, close — forty seconds of him, humming because she asked.');
        if (audio.ctx) nextPhrase = audio.now() + playArrangement({ file: 'record_take', stage: songStage(g.s.wear), dest: out });
      } else if (clear) {
        say('The needle is still down on his voice. Take it off.', 4200);
      } else {
        say(clarity > 0.75 ? 'The song surfaces through the noise.' : clarity > 0.35 ? 'Something that is almost a tune.' : 'Rain on a tin roof two streets away.', 3200);
      }
    };
    timer = setInterval(tick, 150);
    function finish() {
      clearInterval(timer);
      g.world.recordMode = null;
      rp.meter.visible = false;
      crackle?.stop();
      out?.gain.setTargetAtTime(0, audio.now(), 0.3);
      g.world.view.spinning = false;
      cue('tapeStop', { caption: false });
      resolve();
    }
  });
}

// ---------- Answer Keys ----------
// He hums a phrase; you play it back on the piano itself: the octave that
// matters glows on the keybed and each click presses the real key under your
// finger. Letter keys still work for the keyboard. The dots are the visual
// twin of the hum. With `find`, the first key has to be found. A wrong run
// still answers, only more hesitantly: failing sounds like nerves, never a
// buzzer.
export function keysPanel(g, index, { find = false, intro, canLeave = true, fromMonitor = true, findOnly = false, humFile = null, answerVoice = 'hum' } = {}) {
  return new Promise((resolve) => {
    const notes = phraseNotes(index);
    let pos = 0, wrong = 0, misses = 0, done = false, lastInput = Date.now();
    // you can only answer on keys you can see: tonight that means the piano
    // spot (a line through the wall may have just turned you to his door).
    // memories frame their own shot of the keys.
    if (g.world.era === 'now') g.world.focus('piano');
    const oct = KEYBOARD.map((k) => g.world.keyMesh(k.note)).filter(Boolean);
    const hint = () => {
      const showHint = !done && (g.world.settings.gentle || misses >= 2 || (!find && wrong >= 1));
      for (const m of oct) m.material.emissive.setHex(showHint && m.userData.note === notes[pos] ? 0x6a4210 : 0x1c1507);
    };
    const hear = () => {
      if (humFile && audio.ctx) playArrangement({ file: humFile });
      else if (fromMonitor) g.amb.callPhrase(index, { exact: true });
      else playPhrase(index, { hoarse: 0.3 });
      g.ui.sound(`he hums ${notes.length} notes`, notes.length * BEAT);
      let t = 0;
      PHRASES[index].forEach(([n, d]) => {
        setTimeout(() => {
          const m = g.world.keyMesh(n);
          if (m && !done) { m.material.emissive.setHex(0x8a5416); setTimeout(() => { if (!done) hint(); }, 340); }
        }, t * 1000 * (FAST ? 0.04 : 1));
        t += d * BEAT;
      });
    };
    async function press(note) {
      if (done) return;
      lastInput = Date.now();
      const mesh = g.world.keyMesh(note);
      if (mesh) {
        mesh.position.y = mesh.userData.y0 - 0.007;
        mesh.material.emissive.setHex(0x7a4a12);
        setTimeout(() => { mesh.position.y = mesh.userData.y0; hint(); }, 170);
      }
      if (audio.ctx && FREQ[note]) pianoNote(note, 0, 0.9, 0.22);
      if (!KEYBOARD.some((k) => k.note === note)) {
        misses++;
        g.ui.sound('not that one', 2);
        hint();
        return;
      }
      if (find && pos === 0 && note !== notes[0]) {
        misses++;
        g.ui.sound(FREQ[note] < FREQ[notes[0]] ? 'not that one — his is higher' : 'not that one — his is lower', 2.5);
        hint();
        return;
      }
      if (note !== notes[pos]) wrong++;
      pos++;
      if (findOnly) {
        done = true;
        g.ui.sound('there — that is the first one', 2);
        hint();
        await sleep(0.8);
        end({ answered: false, found: true });
        return;
      }
      hint();
      if (pos === notes.length) {
        done = true;
        g.ui.sound(wrong ? 'you answer him — hesitant, like nerves' : 'you answer him — adult and warm and tired', 3);
        await sleep(0.7);
        if (audio.ctx && answerVoice) await sleep(playPhrase(index, { voice: answerVoice, low: false, gain: 0.07, hoarse: wrong ? 0.8 : 0.15 }));
        end({ answered: true, wrong });
      }
    }
    const onKey = (e) => {
      if (e.key === 'Escape' && canLeave) { end({ answered: false }); return; }
      const k = KEYBOARD.find((x) => x.key === e.key.toLowerCase());
      if (k && !e.repeat) { g.world.hands?.press(g.world.keyMesh(k.note)); press(k.note); }
    };
    addEventListener('keydown', onKey);
    g.world.keyMode = (note) => press(note);
    // the hum replays whenever the player's hands have been still a while —
    // there is no button to ask him again, he simply does.
    const loop = setInterval(() => { if (!done && Date.now() - lastInput > 8000) { lastInput = Date.now(); hear(); } }, 2000);
    function end(result) {
      clearInterval(loop);
      removeEventListener('keydown', onKey);
      g.world.keyMode = null;
      for (const m of oct) m.material.emissive.setHex(0x000000);
      resolve(result);
    }
    g.ui.caption('', intro ?? 'He hums, and waits.', 4);
    g.ui.sound(canLeave ? 'click the keys under your hands — esc to step back' : 'click the keys under your hands', 5);
    hint();
    hear();
  });
}

// ---------- door taps: stop the needle in the middle ----------
// A strength meter with a pointer sweeping up and down; a knock lands where
// it stops. The middle is a soft tap — either end hits too hard, and a hard
// knock frightens him. Two knocks, and the hidden timer between them still
// decides whether they breathe like a polite knock or a panicked one.
export function tapPanel(g) {
  return new Promise((resolve) => {
    const p = g.ui.panel('HIS DOOR');
    const status = el('p', { textContent: 'Knock the way you would on someone you did not want to wake. Two taps, slowly. Soft ones.' });
    const ptr = el('i', { className: 'ptr' });
    const meter = el('div', { className: 'tapmeter' }, el('div', { className: 'zone' }), ptr);
    const knocks = [];
    const t0 = performance.now();
    let frozen = -1, raf = 0, done = false, missTimer = null;
    const sweep = FAST ? 90 : 380;
    const pos = () => (frozen >= 0 ? frozen : 0.5 + 0.5 * Math.sin((performance.now() - t0) / sweep));
    const loop = () => { ptr.style.top = `${(1 - pos()) * 100}%`; raf = requestAnimationFrame(loop); };
    loop();
    function finish(result) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      clearTimeout(missTimer);
      removeEventListener('keydown', onKey);
      p.close();
      resolve(result);
    }
    function judge() {
      const [a, b] = knocks;
      const gap = b ? (b.t - a.t) / 1000 : 0;
      // one soft tap and no second is too little, not too loud
      finish(!a?.soft || (b && !b.soft) ? 'hard' : !b ? 'rushed' : FAST || (gap > 0.35 && gap < 1.6) ? 'soft' : 'rushed');
    }
    function knock() {
      if (done || frozen >= 0) return;
      const v = pos();
      frozen = v;
      const soft = v > 0.26 && v < 0.74;
      knocks.push({ t: performance.now(), soft });
      ptr.classList.add(soft ? 'ok' : 'bad');
      cue(soft ? 'tap1' : 'hardKnock', { caption: false });
      g.ui.sound(soft ? 'tap' : 'a knock, too loud', 1);
      clearTimeout(missTimer);
      setTimeout(() => {
        frozen = -1;
        ptr.classList.remove('ok', 'bad');
        if (knocks.length === 2) judge();
        else missTimer = setTimeout(judge, 2600 * (FAST ? 0.2 : 1));
      }, 380 * (FAST ? 0.2 : 1));
    }
    const onKey = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); knock(); } };
    addEventListener('keydown', onKey);
    p.box.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) knock(); });
    p.add(
      status, meter,
      el('p', { className: 'snd', textContent: 'Tap the door — click, or press Space — when the needle rests in the middle.', style: 'font-size:.85em' }),
      el('div', { className: 'row' }, btn('Step back', () => finish(null))),
    );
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
