// Shared context for the story scripts: state, room, sound, screen.
import * as S from './state.js';
import { audio } from '../audio/engine.js';
import { cue } from '../audio/sfx.js';
import { line, stopVoice } from '../audio/voice.js';
import { sleep, btn, el } from '../ui/ui.js';
import { SHELF } from '../story/shelf.js';
import { LINES } from '../story/script.js';
import { CUES } from '../story/cues.js';

export const CHECKPOINT = 'playback_fork';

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
  }

  // ---------- state ----------
  time(h, m = 0) { this.s.clock = S.hhmm(h, m); this._clock(); }
  advance(minutes) {
    this.s.clock = Math.min(S.hhmm(2, 55), this.s.clock + minutes);
    this._clock();
    this._watch();
  }
  _clock() { this.ui.clock(S.clockLabel(this.s.clock)); }
  wear(n) { S.addWear(this.s, n); }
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
        if (s.rec) S.addWear(s, 0.8);   // every recorded minute wears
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

  // three sounds to learn: calm, looking for the door, restless
  _him(dt) {
    this._himT = (this._himT ?? 18) - dt;
    if (this._himT > 0) return;
    this._himT = 28;
    const a = this.s.agitation;
    cue(a >= 70 ? 'pacing' : a >= 45 ? 'wallSlide' : 'shuffle', { pan: -0.8, gain: 0.7 });
  }

  // ---------- speaking and showing ----------
  // Dad's tonight-voice through the wall turns the camera to his door; over
  // the baby monitor it stays wherever the scene has you. Any recorded
  // lullaby already playing ducks under the line and comes back after.
  async say(id, opts) {
    const l = LINES[id];
    if (l?.who === 'dad' && l.fx !== 'monitor' && this.world.era === 'now') this.world.focus('door');
    audio.duckArrangement?.(0.08);
    try {
      const dur = await line(id, opts);
      await sleep(dur + 0.25);
    } finally {
      audio.duckArrangement?.(1);
    }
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
  async flashback(era, { enter, back, spot, cue: enterCue, backCue }, scene) {
    stopVoice();
    this.world.cancelPick(null);
    this.world.cinematic(true);   // the memory stages its own shots
    this.ui.hush();
    this.ui.objective('');
    const when = era === 'fall' ? 'A TUESDAY' : 'A LONG TIME AGO';
    await this.ui.veil(true, '', when);
    this.amb.present = false;
    // under the black: the sound of the memory before it is shown
    if (enterCue) await this.sound(enterCue, { caption: false }, Math.min(3.4, CUES[enterCue].sec * 0.75));
    this.ui.veilEl.querySelector('p').textContent = enter;
    this.ui.hud.querySelector('#clock').textContent = when;
    this.world.setEra(era);
    this.world.goTo(spot, true);
    await sleep(1.6);
    await this.ui.veil(false);
    await scene();
    await this.ui.veil(true, '', 'BACK TO TONIGHT');
    this.ui.hush();
    this.amb.present = true;
    // and back: tonight's sound returns before the room does
    if (backCue) await this.sound(backCue, { caption: false }, Math.min(2.4, CUES[backCue].sec * 0.6));
    this.ui.veilEl.querySelector('p').textContent = back;
    this.world.setEra('now');
    this.world.home(true);
    this.world.setBlur(0, 0.4);
    this.world.cinematic(false);
    this._clock();
    await sleep(1.4);
    await this.ui.veil(false);
  }

  // a modal with buttons; resolves with the chosen id
  modal(title, body, options) {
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
    return this.s.shelf.map((id) => ({ id: `shelf:${id}`, label: SHELF.find((x) => x.id === id).label }));
  }

  // wait for one of `list`, answering shelf glimpses along the way
  async look(list) {
    for (;;) {
      const id = await this.world.pick([...list, ...this.shelfThings()]);
      if (!id?.startsWith?.('shelf:')) return id;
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

  // make the room agree with a restored state
  dress() {
    const s = this.s;
    const v = this.world.view;
    Object.assign(v, {
      clockRunning: false, pose: s.reframed ? 'close' : 'sit', aidsDrawerOpen: false, dawn: false,
      curtainsClosed: s.round.curtains, lampOn: s.round.lamp, mainOff: s.round.mainOff,
      tvCovered: s.round.cloth, radioOff: s.round.radio, spinning: false,
    });
    this.amb.humLoud = s.reframed;
    this.amb.tvCovered = s.round.cloth;
    this.amb.radioOff = s.round.radio;
    this.amb.whineLevel = s.aids ? 0 : 1;
    this.amb.humming = true;
    this.amb.monitorOn = true;
    this.amb.present = true;
    this._two = false;
    this.world.placeShelf(s.shelf);
    this.world.setEra('now');
    this._clock();
  }

  silence() { audio.deadAir(3); }
}
