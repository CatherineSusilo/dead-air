// Shared context for the story scripts: state, room, sound, screen.
import * as S from './state.js';
import { audio } from '../audio/engine.js';
import { cue } from '../audio/sfx.js';
import { line, stopVoice, eraseLine } from '../audio/voice.js';
import { sleep, btn, el, FAST } from '../ui/ui.js';
import { SHELF } from '../story/shelf.js';
import { LINES, MESSAGES } from '../story/script.js';
import { CUES } from '../story/cues.js';

export const CHECKPOINT = 'playback_fork';
export const AUTOSAVE = 'playback_autosave';   // the latest moment, so a reload (or a dropped connection in dev) costs nothing

export class Director {
  constructor({ world, ui, amb }) {
    this.world = world;
    this.ui = ui;
    this.amb = amb;
    this.s = S.createState();
    this.free = false;        // true while the clock runs on its own
    this._two = false;
    this._drift = 0;
    this.sleep = sleep;
    this._timers = new Set();
    this._seenStage = 1;
  }

  // a timer that belongs to the scene running now: a flashback ends it, so a
  // late caption can never land in the next scene
  later(fn, seconds) {
    const id = setTimeout(() => { this._timers.delete(id); fn(); }, seconds * 1000 * (FAST ? 0.04 : 1));
    this._timers.add(id);
    return id;
  }
  _clearTimers() { for (const id of this._timers) clearTimeout(id); this._timers.clear(); }

  // ---------- state ----------
  time(h, m = 0) { this.s.clock = S.hhmm(h, m); this._clock(); }
  advance(minutes) {
    this.s.clock = Math.min(S.hhmm(2, 55), this.s.clock + minutes);
    this._clock();
    this._watch();
  }
  _clock() { this.ui.clock(S.clockLabel(this.s.clock)); }
  wear(n) {
    S.addWear(this.s, n);
    this.ui.tape(this.s.wear);
    // the first time each stage of decay lands, say which of his things took it
    const stage = S.songStage(this.s.wear);
    if (stage > this._seenStage) {
      this._seenStage = stage;
      const things = this.s.shelf.length ? this.s.shelf.map((id) => SHELF.find((x) => x.id === id).label.toLowerCase()) : ['recording'];
      // the tape run and the take hold the eye on the recorder, so they do not name things you cannot see
      if (!this.muteDecay) this.ui.sound(`the ${things[stage % things.length]} has lost some of its edges. So has his hum`, 5);
    }
  }
  agitate(n) { S.addAgitation(this.s, n); this._watch(); }

  // VAN EARLY can start by itself once the night is free
  _watch() {
    const s = this.s;
    if (!s.reframed || s.vanTriggered || s.finale) return;
    let van = s.calledVan || (s.clock >= S.hhmm(1) && s.agitation >= 90);
    if (!this._two && s.clock >= S.hhmm(2)) {
      this._two = true;
      van ||= S.checkVan(s);
    }
    if (van) {
      s.vanTriggered = true;
      this.world.cancelPick('van');
    }
  }

  update(dt) {
    const s = this.s;
    if (this.free && !this.ui.busy()) {
      if (s.clock < S.hhmm(2, 55)) { s.clock += dt * 0.17; this._clock(); }
      this._drift += dt;
      if (this._drift >= 6) {
        this._drift = 0;
        // left alone, the evening gets harder for him; a built room helps
        if (!s.roundDone) S.addAgitation(s, 1);
        if (s.rec) this.wear(0.8);   // every recorded minute wears
      }
      this._watch();
      this._him(dt);
    }
    if (this.free) {
      const a = s.agitation;
      this.world.view.pose = a >= 75 ? 'reach' : a >= 55 ? 'rock' : s.answers > 0 ? 'close' : 'sit';
      this.world.view.recording = s.rec;
    }
  }

  // three sounds to learn: calm, looking for the door, restless — and his
  // shape on the glass moving the way the sound says
  _him(dt) {
    this._himT = (this._himT ?? 18) - dt;
    if (this._himT > 0) return;
    this._himT = 28;
    const a = this.s.agitation;
    const id = a >= 70 ? 'pacing' : a >= 45 ? 'wallSlide' : 'shuffle';
    cue(id, { pan: -0.8, gain: 0.7 });
    this.world.r.sil.act(id);
  }

  // ---------- speaking and showing ----------
  // Whenever Dad speaks tonight he is a shape on his door's frosted glass:
  // the camera finds the door, and the shape is there if it wasn't. Any
  // recorded lullaby already playing ducks under the line and comes back after.
  // `stay: true` keeps you where you are (he's on the monitor; you're busy)
  async say(id, opts = {}) {
    const l = LINES[id];
    const him = l?.who === 'dad' && this.world.era === 'now';
    if (him && !opts.stay) this.world.focus('door');
    audio.duckArrangement?.(0.08);
    // whatever he's saying, he isn't humming through it
    if (l?.who?.startsWith('dad')) this.amb.speaking(30);
    try {
      const dur = await line(id, { ...opts, monitor: l?.who?.startsWith('dad') && this.world.era === 'now' ? this.amb.monitorBus : null });
      if (l?.who?.startsWith('dad')) this.amb.speaking(dur + 1.5);
      if (him) this.world.glimpse(dur + 0.8);
      await sleep(dur + 0.25);
    } finally {
      audio.duckArrangement?.(1);
    }
  }
  // a message on the machine taped over: you hear it go, dragged slow and
  // breaking up under the erase whirr
  async erase(msg) {
    const len = await eraseLine(MESSAGES[msg].line, 4.4, msg);
    cue('erase', { pan: 0.5, caption: false });
    this.ui.sound({ mum: 'her voice and her laugh, dragged slow, breaking up into the erase hiss', his: 'his old greeting sinking, warping, gone', dana: "Dana's message warping away under the erase head" }[msg], 4);
    await sleep(Math.max(len, 2));
  }
  async sound(id, opts, wait) {
    const dur = cue(id, opts);
    await sleep(wait ?? Math.min(dur, 3));
  }
  narrate(...paragraphs) { return this.ui.narrate(paragraphs); }
  choose(options) { return this.ui.choose(options); }
  async pickOne(id, label, extra = {}) {
    await this.world.pick([{ id, label, primary: true, ...extra }]);
  }

  stamp(label, h, m = 0) {
    if (h !== undefined) this.time(h, m);
    this.ui.objective(label);
  }

  // a memory: brighter or colder light at a child's eye height. The screen
  // fades to black slowly, its when written on the dark; you hear the place
  // first — a sound, a voice — and only then does the picture come.
  async flashback(era, { enter, back, spot, cue: enterCue, backCue, stage }, scene) {
    const before = this.world.here();   // where you were standing tonight
    stopVoice();
    this.world.cancelPick(null);
    this.world.cinematic(true);   // the memory stages its own shots
    this.ui.hush();
    this.ui.objective('');
    const when = { fall: 'A TUESDAY', a8: 'AGE EIGHT', a11: 'AGE ELEVEN', a14: 'AGE FOURTEEN' }[era] ?? 'A LONG TIME AGO';
    await this.ui.veil(true, '', when);
    this.amb.present = false;
    // under the black: the sound of the memory before it is shown
    if (enterCue) await this.sound(enterCue, { caption: false }, Math.min(3.4, CUES[enterCue].sec * 0.75));
    this.ui.veilEl.querySelector('p').textContent = enter;
    this.ui.hud.querySelector('#clock').textContent = when;
    this.world.setEra(era);
    this.world.goTo(spot, true);
    // everyone in it loaded and in their places, and drawn once in the dark
    // so nothing pops in or stalls when the picture comes up
    await this.world.people?.load();
    stage?.();
    this.world.renderer.compile(this.world.scene, this.world.camera);
    await sleep(1.6);
    await this.ui.veil(false);
    // said once: a tape has no pictures, so what you see is what you remember
    if (!this.s.plays.frame) {
      this.s.plays.frame = 1;
      await this.narrate('The tape has no pictures. What you see now is what you remember, from where you were standing.');
    }
    await scene();
    this._clearTimers();
    await this.ui.veil(true, '', 'BACK TO TONIGHT');
    // only once it's black do the people of the memory go
    this.world.people?.hideAll();
    this.ui.hush();
    this.amb.present = true;
    // and back: tonight's sound returns before the room does
    if (backCue) await this.sound(backCue, { caption: false }, Math.min(2.4, CUES[backCue].sec * 0.6));
    this.ui.veilEl.querySelector('p').textContent = back;
    this.world.setEra('now');
    this.world.goTo(before, true);   // back where you stood when it took you
    this.world.setBlur(0, 0.4);
    this.world.tears.stop();   // under the black, any crying is over
    this.world.sob(0);
    this.world.cinematic(false);
    this._clock();
    await sleep(1.4);
    await this.ui.veil(false);
  }

  // a modal with buttons; resolves with the chosen id. it waits until you
  // have walked over to whatever it is about
  async modal(title, body, options) {
    await this.world.arrived();
    return new Promise((res) => {
      const p = this.ui.panel(title);
      p.add(...body.map((t) => (typeof t === 'string' ? el('p', { textContent: t }) : t)));
      p.add(el('div', { className: 'row' }, ...options.map((o) => {
        const b = btn(o.label, () => { p.close(); res(o.id); }, { disabled: !!o.disabled, title: o.why ?? '' });
        b.dataset.id = o.id;
        return b;
      })));
      p.box.querySelector('button:not(:disabled)')?.focus();
    });
  }

  // anything on the piano or shelf can be looked at whenever the room is yours
  shelfThings() {
    return this.s.shelf.map((id) => ({ id: `shelf:${id}`, label: SHELF.find((x) => x.id === id).label, minor: true }));
  }

  // wait for one of `list`, answering shelf glimpses along the way
  async look(list) {
    for (;;) {
      const id = await this.world.pick([...list, ...this.shelfThings()]);
      // nothing happens until you've walked over to it
      if (!id?.startsWith?.('shelf:')) { this.ui.objective(''); await this.world.arrived(); return id; }   // done: the instruction goes with it
      const item = SHELF.find((x) => `shelf:${x.id}` === id);
      if (!this.s.plays[id]) this.s.plays[id] = 1;
      await this.narrate(item.glimpse);
      this.world.home();
    }
  }

  // save the fork so seeing every ending doesn't take an evening each
  checkpoint() {
    try { localStorage.setItem(CHECKPOINT, S.snapshot(this.s)); } catch { /* private window */ }
  }

  // `beat` is the index of the opening scene about to run, or 'room' in the free hours
  autosave(beat = 'room') {
    try { localStorage.setItem(AUTOSAVE, JSON.stringify({ beat, state: this.s })); } catch { /* private window */ }
  }

  // make the room agree with a restored state
  dress() {
    const s = this.s;
    const v = this.world.view;
    Object.assign(v, {
      clockRunning: false, pose: s.reframed ? 'close' : 'none', aidsDrawerOpen: false, dawn: false,
      curtainsClosed: s.round.curtains, lampOn: s.round.lamp, mainOff: s.round.mainOff,
      tvCovered: s.round.cloth, radioOff: s.round.radio, spinning: false,
      doorOpen: false, doorAjar: false, kdrawerOpen: false, recording: false,
    });
    this.amb.humLoud = s.reframed;
    this.amb.tvCovered = s.round.cloth;
    this.amb.radioOff = s.round.radio;
    this.amb.whineLevel = s.aids ? 0 : 1;
    this.amb.humming = true;
    this.amb.monitorOn = true;
    this.amb.present = true;
    this._two = false;
    this._seenStage = S.songStage(s.wear);
    this.ui.tape(s.wear);
    this.world.placeShelf(s.shelf);
    this.world.people?.hideAll();   // nobody left standing about from a scene before
    this.world.r.drawer.userData.aids.visible = !s.plays.aidsGiven;
    this.world.setEra('now');
    this._clock();
  }

  silence() { audio.deadAir(3); }
}
