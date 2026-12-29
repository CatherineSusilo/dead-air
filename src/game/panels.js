// The hands-on mechanics: the needle, Answer Keys, the door taps, the Splice
// Bench, the pill organiser and the care-home checklist.
import { el, btn, sleep, FAST } from '../ui/ui.js';
import { audio } from '../audio/engine.js';
import { cue } from '../audio/sfx.js';
import { bed } from '../audio/synth.js';
import { pianoNote, hum, playPhrase } from '../audio/song.js';
import { KEYBOARD, FREQ, BEAT, PHRASES, phraseNotes } from '../story/lullaby.js';
import { WEAR, songStage } from './state.js';
import { SHELF } from '../story/shelf.js';

// ---------- T1: cue the needle until his lullaby comes clear ----------
// The song starts only once the white marker has sat in the green for a moment,
// and from the top. Small moves inside the green change nothing; leave the
// green and it stops, and coming back starts it again. Whatever plays wears the
// record player down, and the sound wears with it: the model's decay is the one
// dial, and the static, the muffling and the wow all follow it, gradually, from
// the first bar.
export function tunePanel(g) {
  return new Promise((resolve) => {
    const TARGET = 63, GREEN = 6.5, HOLD = 0.5, TICK = 150;   // GREEN is the drawn green band, in meter units
    const rp = g.world.r.heroes.recordplayer.userData;
    const heroes = g.world.heroes;
    let tune = 18, down = false, held = 0, crackle = null, out = null, timer = null, lastMsg = 0;
    let take = null, song = null, ended = false, playedSec = 0;
    rp.meter.visible = true;
    // while the record is on, it is the music in the room: he doesn't hum over
    // it (the monitor's hum and any called phrase both wait for it to stop)
    // and a hum already under way on the monitor fades out under the needle
    const monitor = g.amb.monitorBus?.gain;
    const hold = () => { if (audio.ctx) { audio.setArrangement(out, 0.6, Infinity); monitor?.setTargetAtTime(0, audio.now(), 0.3); } };
    const say = (t, throttle = 0) => {
      if (performance.now() - lastMsg < throttle) return;
      lastMsg = performance.now();
      g.ui.caption('', t, 4);
    };
    const inGreen = () => Math.abs(tune - TARGET) <= GREEN;
    // 0 whole .. 1 worn to blocks: the model's own decay, shared with the sound
    const sev = () => Math.min(1, (heroes.decays.recordplayer?.amount.value ?? 0) / 0.85);
    const SEEK = 'Drag the record sideways, a little at a time, until the white marker sits in the green.';
    say('The needle is up. Forty seconds of him, cut at a booth on the pier.');
    g.ui.objective('Click the tonearm (the thin arm on the right) to drop the needle.');

    function stopSong() {
      if (!song) return;
      const { src, wow } = song;
      song = null;
      try { src.onended = null; src.stop(); } catch { /* done */ }
      try { wow.stop(); } catch { /* done */ }
    }
    function startSong() {
      if (!audio.ctx || !take) { ended = true; return; }   // placeholder build: nothing to wait for
      const c = audio.ctx, k = sev();
      const src = c.createBufferSource();
      src.buffer = take;
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 9000 * 0.178 ** k;
      const wow = c.createOscillator(), depth = c.createGain();
      wow.frequency.value = 0.55;
      depth.gain.value = 28 * k;
      wow.connect(depth).connect(src.detune);
      src.connect(lp).connect(out);
      out.gain.cancelScheduledValues(c.currentTime);
      out.gain.setTargetAtTime(0.6 - 0.28 * k, c.currentTime, 0.2);
      song = { src, lp, wow, depth, d: take.duration };
      src.onended = () => { if (song?.src === src) { song = null; ended = true; try { wow.stop(); } catch { /* done */ } if (down) say('The needle is still down on his voice. Take it off.'); } };
      src.start();
      wow.start();
    }

    const needle = () => {
      if (down) {
        down = false;
        g.world.view.spinning = false;
        cue('tapeStop', { caption: false });
        crackle?.set(0.006, 0.1);
        out?.gain.setTargetAtTime(0, audio.now(), 0.15);
        stopSong();
        held = 0;
        if (ended) return finish();
        g.ui.objective('Click the tonearm to drop the needle again.');
        say('The needle lifts. The song dies with it.');
      } else {
        down = true; held = 0;
        g.wear(WEAR.needle);
        g.world.view.spinning = true;
        cue('needle');
        if (audio.ctx && !crackle) {
          out = audio.ctx.createGain();
          out.gain.value = 0;
          out.connect(audio.song);
          crackle = bed(audio.panned(0.5, audio.room), { type: 'highpass', freq: 2600, gain: 0.05 });
        }
        hold();
        // his voice is in the groove, but it only plays once the record is spun
        // true and held there: until then there is just the noise
        if (audio.ctx && !take && audio.has('music', 'record_take')) {
          audio.buffer(audio.file('music', 'record_take')).then((b) => { take = b; });
        }
        g.ui.objective(SEEK);
        say('The needle drops. Now spin the record, slow, a little at a time, the way he taught you.');
      }
    };
    g.world.recordMode = (ev) => {
      if (ev.type === 'needle') return needle();
      if (ev.type === 'spin' && down) {
        // dragging right moves the white marker right, as the words say
        tune = Math.max(0, Math.min(100, tune + ev.dx * 0.13));
        rp.disc.rotation.y += ev.dx * 0.045;
      }
    };

    const tick = () => {
      if (!down) return;
      const c = audio.ctx;
      const green = inGreen();
      // the player wears with what it plays; the sound reads the same dial
      if (song) {
        playedSec += TICK / 1000;
        const worn = Math.min(0.85, (playedSec / song.d) ** 1.4 * 0.85);
        heroes.decay('recordplayer', Math.max(heroes.decays.recordplayer?.amount.value ?? 0, worn));
      }
      const k = sev();
      const clarity = Math.max(0, 1 - Math.abs(tune - TARGET) / 22);
      rp.meterTex.redraw(tune, TARGET, green ? 1 : Math.min(0.85, clarity));
      crackle?.set(0.012 + 0.1 * k + (song ? 0 : (1 - clarity) * 0.06), 0.1);
      if (song && c) {
        song.lp.frequency.setTargetAtTime(9000 * 0.178 ** k, c.currentTime, 0.3);
        song.depth.gain.setTargetAtTime(28 * k, c.currentTime, 0.3);
        out.gain.setTargetAtTime(0.6 - 0.28 * k, c.currentTime, 0.3);
        // a pop: a few milliseconds of noise; rare at first, then common
        if (Math.random() < 0.04 + 0.8 * k * k) {
          const n = audio.noise(false), pg = c.createGain(), at = c.currentTime + Math.random() * 0.12;
          pg.gain.setValueAtTime(0.03 + k * 0.2, at);
          pg.gain.exponentialRampToValueAtTime(0.0001, at + 0.006 + Math.random() * 0.01);
          n.connect(pg).connect(audio.room);
          n.start(at, Math.random() * 2); n.stop(at + 0.03);
        }
      }
      if (ended) { say('The needle is still down on his voice. Take it off.', 4200); return; }
      if (song) {
        if (!green) {
          // out of the green: the groove slips and he is gone; back in, it starts again
          stopSong();
          held = 0;
          out?.gain.setTargetAtTime(0, audio.now(), 0.1);
          g.ui.objective(SEEK);
          say('The groove slips and he is gone under the noise. Find the green again.');
        }
        return;
      }
      if (green) {
        held += FAST ? HOLD : TICK / 1000;
        say('Hold it there.', 2500);
        if (held >= HOLD) {
          startSong();
          g.ui.objective('Keep it there. Listen to him. When it ends, click the tonearm to lift the needle.');
          say('There. His voice, close: forty seconds of him, humming because she asked.');
        }
      } else {
        held = 0;
        say(clarity > 0.75 ? 'Close. The noise is thinning.' : clarity > 0.35 ? 'Something that is almost a tune.' : 'Rain on a tin roof two streets away.', 1500);
      }
    };
    timer = setInterval(tick, TICK);

    function finish() {
      clearInterval(timer);
      stopSong();
      if (audio.arrangement?.gain === out) audio.setArrangement(null, 1, 0);   // the record is off; he may hum again
      monitor?.setTargetAtTime(1, audio.now(), 0.5);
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
export function keysPanel(g, index, { find = false, intro, canLeave = true, fromMonitor = true, findOnly = false, demo = null } = {}) {
  return new Promise((resolve) => {
    const notes = phraseNotes(index);
    let pos = 0, wrong = 0, misses = 0, done = false, lastInput = Date.now(), guide = null;
    // you can only answer on keys you can see: tonight that means the piano
    // spot (a line through the wall may have just turned you to his door).
    // memories frame their own shot of the keys.
    if (g.world.era === 'now') g.world.focus('piano');
    const oct = KEYBOARD.map((k) => g.world.keyMesh(k.note)).filter(Boolean);
    const hint = () => {
      const idle = Date.now() - lastInput > 6000;   // stuck for a while: the key glows
      const showHint = !done && (g.world.settings.gentle || misses >= 2 || idle || (!find && wrong >= 1));
      for (const m of oct) m.material.emissive.setHex(showHint && m.userData.note === notes[pos] ? 0x6a4210 : 0x1c1507);
    };
    const hear = () => {
      if (demo) demo();   // a memory shows it its own way: his hand on the keys, his voice
      else if (fromMonitor) g.amb.callPhrase(index);
      else hum('dad40', index);
      // gentle mode also names the keys, for anyone who cannot hear which they are
      const names = g.world.settings.gentle ? `: ${notes.map((n) => KEYBOARD.find((k) => k.note === n)?.key.toUpperCase()).join(' ')}` : '';
      g.ui.sound(`he hums ${notes.length} notes${names}`, notes.length * BEAT);
      if (g.world.settings.gentle) {
        // and the letters themselves, lighting in time with the hum
        guide?.remove();
        guide = el('div', { className: 'keyguide', ariaHidden: 'true' }, ...notes.map((n) => el('span', { textContent: KEYBOARD.find((k) => k.note === n)?.key.toUpperCase() ?? '?' })));
        document.body.append(guide);
        let at = 0;
        PHRASES[index].forEach(([, d], i) => { setTimeout(() => guide?.children[i]?.classList.add('on'), at * 1000 * (FAST ? 0.04 : 1)); at += d * BEAT; });
      }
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
        const young = g.world.era !== 'now';   // in a memory you are a child, not the adult
        g.ui.sound(wrong ? 'you answer him — hesitant, like nerves' : young ? 'you answer him — small, careful' : 'you answer him — adult and warm and tired', 3);
        await sleep(0.7);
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
    // in the tutorial he simply hums again. at the fork he hums once, free; to
    // hear him again you press one of his things, and it pays for it: Wear, a
    // lost detail, and a hum as worn as the tape is. a player who listened the
    // first time never has to.
    const paid = g.free && g.world.era === 'now' && !find && !demo;
    const objects = [...g.s.shelf.map((id) => SHELF.find((x) => x.id === id).label.toLowerCase()), 'tape deck'];
    let uses = 0;
    const askAgain = () => {
      const what = objects[uses % objects.length];
      g.ui.setThings([{ id: 'again', label: `Press the ${what}: hear him again`, why: 'It wears a little each time.' }], () => {
        uses++;
        g.wear(2);
        lastInput = Date.now();
        const stage = songStage(g.s.wear);
        if (stage <= 1) g.amb.callPhrase(index);
        else playPhrase(index, { voice: 'hum', stage, dest: audio.song, gain: 0.12 });
        g.ui.sound(`he hums again, but the ${what} has given something up: ${stage <= 1 ? 'still clear' : stage <= 3 ? 'a note is wrong' : 'notes are missing'}`, 4);
        askAgain();
      });
    };
    if (paid) askAgain();
    const loop = setInterval(() => { if (!paid && !done && Date.now() - lastInput > 8000) { lastInput = Date.now(); hear(); } if (!done) hint(); }, 2000);
    function end(result) {
      clearInterval(loop);
      guide?.remove();
      if (paid) g.ui.clearThings();
      removeEventListener('keydown', onKey);
      g.world.keyMode = null;
      for (const m of oct) m.material.emissive.setHex(0x000000);
      resolve(result);
    }
    if (!find) g.ui.objective(paid ? 'Answer him on the keys. Press one of his things to hear him again.' : 'Answer him on the piano: click the keys or press A to L.');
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
const SOFT = [0.22, 0.78];   // the soft part of the sweep, as a share of the meter
export function tapPanel(g) {
  return new Promise((resolve) => {
    // no panel: the meter stands beside his door, the words sit where the
    // dialogue does, and stepping back is a line on the choice slip
    const ptr = el('i', { className: 'ptr' });
    const meter = el('div', { className: 'tapmeter float', ariaHidden: 'true' }, el('div', { className: 'zone' }), ptr);
    document.body.append(meter);
    g.ui.paused = true;
    g.ui.caption('', 'Knock the way you would on someone you did not want to wake. Two taps, slowly. Soft ones.', 120);
    g.ui.sound('click, or press Space, on the low tick in the middle of the sweep', 8);
    g.ui.choose([{ id: 'back', label: 'Step back' }]).then((id) => { if (id === 'back') finish(null); });
    const knocks = [];
    const t0 = performance.now();
    let frozen = -1, raf = 0, done = false, missTimer = null;
    const sweep = FAST ? 90 : 520;   // slow enough to read; the words say "slowly"
    const pos = () => (frozen >= 0 ? frozen : 0.5 + 0.5 * Math.sin((performance.now() - t0) / sweep));
    // by ear as well as by eye: a soft tick as the needle enters the soft zone,
    // a low one at the dead middle; a knock lands where you hear the low tick
    let inside = false, centred = false;
    const loop = () => {
      const p = pos();
      ptr.style.top = `${(1 - p) * 100}%`;
      if (frozen < 0) {
        const now = p > SOFT[0] && p < SOFT[1], mid = Math.abs(p - 0.5) < 0.08;
        if (now && !inside) cue('tap1', { caption: false, gain: 0.12 });
        if (mid && !centred) cue('clunk', { caption: false, gain: 0.22 });
        inside = now; centred = mid;
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    function finish(result) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      clearTimeout(missTimer);
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onPoint);
      meter.remove();
      g.ui.choices.replaceChildren();
      g.ui.captionEl.replaceChildren();
      g.ui.paused = false;
      resolve(result);
    }
    function judge() {
      const [a, b] = knocks;
      const gap = b ? (b.t - a.t) / 1000 : 0;
      // one soft tap and no second is too little, not too loud
      finish(!a?.soft || (b && !b.soft) ? 'hard' : !b ? 'rushed' : FAST || (gap > 0.3 && gap < 3.5) ? 'soft' : 'rushed');
    }
    function knock() {
      if (done || frozen >= 0) return;
      const v = pos();
      frozen = v;
      const soft = v > SOFT[0] && v < SOFT[1];
      knocks.push({ t: performance.now(), soft });
      ptr.classList.add(soft ? 'ok' : 'bad');
      cue(soft ? 'tap1' : 'hardKnock', { caption: false });
      g.ui.sound(soft ? (knocks.length === 1 ? 'tap. Once more, softly' : 'tap') : 'a knock, too loud', 1.6);
      clearTimeout(missTimer);
      setTimeout(() => {
        frozen = -1;
        ptr.classList.remove('ok', 'bad');
        if (knocks.length === 2) judge();
        else missTimer = setTimeout(judge, 2600 * (FAST ? 0.2 : 1));
      }, 380 * (FAST ? 0.2 : 1));
    }
    const onKey = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); knock(); } };
    const onPoint = (e) => { if (!e.target.closest('button, #choices')) knock(); };
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onPoint);
  });
}

// ---------- the Splice Bench ----------
export async function splicePanel(g) {
  await g.world.arrived();   // over there first, then the panel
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
      // the join closes under your hand: a click you can hear when it is right
      input.addEventListener('input', () => { if (Math.abs(f.at - f.want) <= 1.5) cue('lamp', { gain: 0.6, caption: false }); });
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

// what you did last time, so a rewind does not make you fill the same sheets again
const CHORES = 'playback_chores';
const chores = () => { try { return JSON.parse(localStorage.getItem(CHORES)) ?? {}; } catch { return {}; } };
const keep = (k, v) => { try { localStorage.setItem(CHORES, JSON.stringify({ ...chores(), [k]: v })); } catch { /* private window */ } };

// ---------- the pill organiser ----------
export async function pillPanel(g) {
  await g.world.arrived();   // over there first, then the panel
  return new Promise((resolve) => {
    const p = g.ui.panel('PILL ORGANISER');
    const need = new Set(['blue', 'white']);
    const done = btn('Close the lids', () => { keep('pills', true); p.close(); resolve(); }, { disabled: true });
    const status = el('p', { textContent: "Dana's sheet, in round writing: Evening, blue. Morning, white." });
    const fill = (kind, label) => {
      const b = btn(label, () => {
        cue('lid'); b.disabled = true; b.textContent = `${label} (filled)`; need.delete(kind); done.disabled = need.size > 0;
        status.textContent = need.size ? 'One lid filled. One to go.' : 'Both lids filled. Close them.';
        if (!need.size) done.focus();
      });
      return b;
    };
    p.add(status, el('div', { className: 'row' }, fill('blue', 'Evening: the blue one'), fill('white', 'Morning: the white one'), done,
      chores().pills && btn('Same as before', () => { cue('lid'); p.close(); resolve(); })));
  });
}

// ---------- the intake checklist ----------
export async function checklistPanel(g) {
  await g.world.arrived();   // over there first, then the panel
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
      const result = qs.every((x, i) => answers[i] === x.truth) ? 'honest' : 'flatter';
      keep('checklist', result);
      resolve(result);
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
    p.add(el('div', { className: 'row' }, done, chores().checklist && btn('Same answers as last time', () => { p.close(); resolve(chores().checklist); })));
  });
}
