// Everything on screen that isn't the 3D room. All interaction is real buttons,
// so keyboard, screen reader and test harness all work the same way.

const $ = (sel) => document.querySelector(sel);

export const FAST = new URLSearchParams(location.search).has('fast');
export const sleep = (seconds) => new Promise((r) => setTimeout(r, seconds * 1000 * (FAST ? 0.04 : 1)));

export const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k !== null && k !== undefined && k !== false));
  return n;
};
export const btn = (label, onclick, props = {}) => el('button', { type: 'button', textContent: label, onclick, ...props });

// the choice slip's paper: drawn tiny and blown up with hard pixels, like a
// PS1 texture. yellowed, foxed with stains, darker toward the torn edges.
function grungePaper() {
  const w = 56, h = 72;
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const stains = Array.from({ length: 5 }, () => [rnd() * w, rnd() * h, 4 + rnd() * 9]);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y);
      let v = 0.9 + rnd() * 0.05 - Math.max(0, 3 - edge) * 0.08;
      for (const [sx, sy, r] of stains) { const d = Math.hypot(x - sx, y - sy); if (d < r) v -= (d > r - 1.5 ? 0.12 : 0.05); }
      if ((y * 7 + x * 3) % 23 === 0 && rnd() > 0.5) v -= 0.08;   // creases and grime
      v = Math.round(v * 10) / 10;                                  // banded, not smooth
      const i = (y * w + x) * 4;
      img.data[i] = 214 * v + 18; img.data[i + 1] = 196 * v + 10; img.data[i + 2] = 150 * v; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL();
}

export class UI {
  constructor() {
    document.documentElement.style.setProperty('--paper', `url(${grungePaper()})`);
    this.hud = $('#hud');
    this.narration = $('#narration');
    this.choices = $('#choices');
    this.things = $('#things');
    this.captionEl = $('#caption');
    this.sounds = $('#sounds');
    this.panelEl = $('#panel');
    this.veilEl = $('#veil');
    this.flashEl = $('#flash');
    this.meterCtx = $('#meter canvas').getContext('2d');
    this._capTimer = 0;
    this.paused = false;

    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (/^[1-9]$/.test(e.key)) {
        const b = this.choices.children[Number(e.key) - 1];
        if (b && !b.disabled) b.click();
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (this._narrateSkip && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); this._narrateSkip(); }
      }
    });
  }

  show() { this.hud.hidden = false; }
  // the player is reading or working: the night holds still for them
  busy() { return this.paused || !this.panelEl.hidden || this.narration.childElementCount > 0 || this.veilEl.classList.contains('on'); }
  // the deck's tape counter: wear, as a number you were never told about
  tape(wear) {
    const box = $('#tape');
    box.hidden = false;
    box.querySelector('b').textContent = String(Math.round(wear * 3)).padStart(3, '0');
  }
  clock(label) { $('#clock').textContent = label; }
  objective(text = '') { $('#objective').textContent = text; }
  // the care round as a scrap of paper: [{ label, done }], or null to put it away
  todo(items) {
    const box = $('#todo');
    box.hidden = !items;
    if (items) box.replaceChildren(...items.map(({ label, done }) => el('li', { className: done ? 'done' : '', textContent: label })));
  }

  // a spoken line — dismiss early by clicking it
  caption(speaker, text, seconds) {
    clearTimeout(this._capTimer);
    this.captionEl.replaceChildren(this._name(speaker), el('span', { textContent: text }));
    this.captionEl.onclick = () => this.captionEl.replaceChildren();
    this._capTimer = setTimeout(() => this.captionEl.replaceChildren(), Math.max(1800, seconds * 1000 + 900));
  }

  _name(speaker) {
    const name = el('span', { className: 'speaker', textContent: speaker });
    name.dataset.who = speaker;
    return name;
  }

  // a sound's visual twin
  sound(text, seconds = 2) {
    if ([...this.sounds.children].some((n) => n.textContent === `[ ${text} ]`)) return;   // already on the page
    const p = el('p', { textContent: `[ ${text} ]` });
    this.sounds.append(p);
    while (this.sounds.children.length > 3) this.sounds.firstChild.remove();
    setTimeout(() => p.remove(), Math.max(2500, seconds * 1000));
  }

  // story prose. strings starting "~ " are sound lines. moves on by itself
  // once a reader has had time; a click, tap, space or enter skips ahead.
  narrate(paragraphs, { hold } = {}) {
    return new Promise((res) => {
      const text = paragraphs.filter(Boolean).join(' ');
      const secs = hold ?? Math.min(11, Math.max(2.2, 1.4 + text.length * 0.042));
      const mine = {};
      this._narrateToken = mine;
      this.narration.replaceChildren(
        ...paragraphs.filter(Boolean).map((t) => (t.startsWith('~ ')
          ? el('p', { className: 'snd', textContent: t.slice(2) })
          : el('p', { textContent: t }))),
      );
      this.narration.scrollTop = 0;
      const done = () => {
        if (this._narrateToken !== mine) return;
        this._narrateToken = null;
        this._narrateSkip = null;
        this.narration.onclick = null;
        this.narration.replaceChildren();
        res();
      };
      this._narrateSkip = done;
      this.narration.onclick = done;
      setTimeout(() => done(), secs * 1000 * (FAST ? 0.04 : 1));
    });
  }

  // options: [{ id, label, small, disabled, why }]
  choose(options) {
    return new Promise((res) => {
      this.choices.replaceChildren(...options.map((o, i) => {
        const b = btn('', () => { this.choices.replaceChildren(); res(o.id); }, { disabled: !!o.disabled });
        b.dataset.id = o.id;
        const small = o.disabled ? o.why : o.small;
        // a bullet, like a line on a slip of paper; the number key still works
        b.setAttribute('aria-keyshortcuts', String(i + 1));
        b.append(el('span', { className: 'k', textContent: '•', ariaHidden: 'true' }), el('span', {}, o.label, small ? el('small', { textContent: small }) : null));
        return b;
      }));
    });
  }

  setThings(list, onPick) {
    this.things.replaceChildren(...list.map((t) => {
      const b = btn(t.label, () => onPick(t.id), { disabled: !!t.disabled, title: t.why || '', className: t.primary ? 'primary' : t.minor ? 'minor' : '' });
      b.dataset.id = t.id;
      return b;
    }));
  }

  clearThings() { this.things.replaceChildren(); }

  tooltip(text, x, y) {
    const t = $('#tooltip');
    if (!text) { t.style.display = 'none'; return; }
    t.textContent = text;
    t.style.display = 'block';
    t.style.left = `${x}px`;
    t.style.top = `${y}px`;
  }

  // a modal mini-game surface
  panel(title) {
    const box = el('div', { className: 'box' }, el('h3', { textContent: title }));
    this.panelEl.replaceChildren(box);
    this.panelEl.hidden = false;
    return {
      box,
      add: (...kids) => { box.append(...kids.filter(Boolean)); },
      close: () => { if (this.panelEl.firstChild === box) { this.panelEl.hidden = true; this.panelEl.replaceChildren(); } },
    };
  }

  // a hard cut to black with a line of red text, then back. no fade.
  async flash(text, seconds = 1.1) {
    this.flashEl.querySelector('span').textContent = text;
    this.flashEl.classList.add('on');
    await sleep(seconds);
    this.flashEl.classList.remove('on');
  }

  // "IT'S YOUR FAULT" alone in the dark, then the same two words, smaller, all over the screen
  async flashFault(seconds = 6) {
    const el = this.flashEl, big = el.querySelector('span');
    big.textContent = "IT'S YOUR FAULT";
    el.classList.add('on');
    const words = [];
    await sleep(1.4);
    const start = performance.now();
    while ((performance.now() - start) / 1000 < 1.6) {
      const w = document.createElement('i');
      w.textContent = Math.random() < 0.5 ? 'YOUR' : 'FAULT';
      w.style.cssText = `left:${Math.random() * 92}%;top:${Math.random() * 94}%;font-size:calc(${12 + Math.random() * 12}px * var(--scale))`;
      el.append(w); words.push(w);
      await sleep(0.04);
    }
    await sleep(Math.max(0, seconds - 3));
    el.classList.remove('on');
    words.forEach((w) => w.remove());
  }

  async veil(on, caption = '', title = '') {
    this.veilEl.querySelector('p').textContent = caption;
    this.veilEl.querySelector('h4').textContent = title;
    this.veilEl.classList.toggle('on', on);
    await sleep(1.05);
  }

  // captions and sound lines belong to the place they were heard
  hush() {
    clearTimeout(this._capTimer);
    this.captionEl.replaceChildren();
    this.sounds.replaceChildren();
  }

  clearAll() {
    this.narration.replaceChildren();
    this.choices.replaceChildren();
    this.hush();
    this.clearThings();
    this.panelEl.hidden = true;
    this.flashEl.classList.remove('on');
    this.objective('');
    this.todo(null);
  }

  // the monitor's level meter: green is the hum, amber is the whine
  meter({ hum, whine, hiss }) {
    const g = this.meterCtx;
    g.clearRect(0, 0, 96, 34);
    for (let i = 0; i < 14; i++) {
      const base = hiss * (0.5 + Math.random() * 0.5);
      const low = i < 7 ? hum * (0.55 + 0.45 * Math.sin(i * 1.7 + performance.now() / 160) ** 2) : 0;
      const high = i >= 11 ? whine : 0;
      const h = Math.max(2, Math.round(Math.max(base, low, high) * 34));
      g.fillStyle = high > base ? '#e8b25c' : low > base ? '#4fbf7a' : '#48505a';
      g.fillRect(i * 7, 34 - h, 5, h);
    }
  }
}
