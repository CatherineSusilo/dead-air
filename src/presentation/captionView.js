// Words on screen: subtitles for every voice, captions that say what a sound
// is and where it comes from, rule cards, and the optional sound compass.

import { EV } from '../core/bus.js';
import { SOUND, CRAWL_WORDS, UNLOCK_CARDS } from '../data/captions.js';
import { THREATS } from '../data/threats.js';
import { STAGE_NAMES, ROMAN } from '../data/stages.js';

const el = (tag, cls, parent, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  parent?.appendChild(n);
  return n;
};

const ANOMALY_WORDS = {
  reverseBar: 'a bar plays backwards', pitchUp: 'it is pitched too high', tempoUp: 'it runs too fast',
  whisper: 'someone whispers under it', dropBeat3: 'the third beat is missing', organSwap: 'an organ has the melody',
};

export function createCaptionView({ root, settings }) {
  const stack = el('div', 'captions', root);
  const sub = el('div', 'subtitle', root);
  const card = el('div', 'rulecard', root);
  const prompt = el('div', 'action-prompt', root);
  const compass = el('canvas', 'compass', root);
  compass.width = compass.height = 220;
  const g = compass.getContext('2d');

  let lines = [];       // {node, t}
  let subT = 0, cardT = 0, promptT = 0;
  let cards = [];
  let pings = [];       // {bearing, t, life, strength}
  let stickyPrompt = null;
  let heard = '';

  const BEARING = {
    vent: THREATS.crawler.bearing, pipes: THREATS.knocker.bearing, door: THREATS.visitor.bearing,
    radio: 0, behind: THREATS.breather.bearing,
  };
  const SOURCE = { vent: 'VENT', pipes: 'PIPES', door: 'DOOR', radio: 'RADIO', behind: 'BEHIND YOU' };

  function ping(bearing, life = 2, strength = 1) { pings.push({ bearing, t: life, life, strength }); }

  function sound(what, source, { seconds = 3.2, urgent = false, key = source, strength = 1 } = {}) {
    const bearing = BEARING[source];
    ping(bearing, seconds, urgent ? 1.4 : strength);
    if (!settings().soundCaptions) return;
    const text = source === 'behind' ? `[${what} — BEHIND YOU]` : SOUND(what, SOURCE[source], bearing);
    let line = lines.find((l) => l.key === key);
    if (!line) {
      line = { key, node: el('div', 'caption', stack) };
      lines.push(line);
      while (lines.length > 4) lines.shift().node.remove();
    }
    line.node.textContent = text;
    line.node.classList.toggle('urgent', urgent);
    line.t = seconds;
  }

  function showCard(text, seconds = 6) { cards.push({ text, seconds }); }

  const view = {
    sound,
    card: showCard,
    ping,
    subtitle(speaker, cls, text, seconds) {
      if (!settings().subtitles) return;
      sub.innerHTML = '';
      el('span', 'who', sub, speaker);
      el('span', cls, sub, text);
      sub.classList.add('show');
      subT = Math.max(2.2, seconds + 0.8);
    },
    // a prompt that stays until cleared (tutorial, breathing hold)
    prompt(text) {
      stickyPrompt = text;
      if (text) { prompt.textContent = text; prompt.classList.add('show'); }
      else if (promptT <= 0) prompt.classList.remove('show');
    },
    flashPrompt(text, seconds = 2.5) {
      prompt.textContent = text;
      prompt.classList.add('show');
      promptT = seconds;
    },
    clear() {
      for (const l of lines) l.node.remove();
      lines = []; cards = []; pings = [];
      subT = cardT = promptT = 0; stickyPrompt = null; heard = '';
      for (const n of [sub, card, prompt]) n.classList.remove('show');
    },

    on(e, night) {
      const s = night.s;
      switch (e.type) {
        case EV.UNLOCK:
          if (UNLOCK_CARDS[e.id]) showCard(UNLOCK_CARDS[e.id], 7);
          break;
        case EV.STAGE:
          if (e.stage > e.prev && e.prev > 0) showCard(`RECORD ${ROMAN[e.stage - 1]} — ${STAGE_NAMES[e.stage - 1].toUpperCase()}`, 3.5);
          break;
        case EV.HOUR:
          showCard(e.hour >= 6 ? '6 AM' : `${e.hour} AM`, 2.5);
          break;
        case EV.TELEGRAPH:
          if (e.threat === 'crawler') sound('GRILLE RATTLING', 'vent', { seconds: e.lead, urgent: true });
          if (e.kind === 'handle') sound('HANDLE RATTLING', 'door', { seconds: e.lead + 0.5, urgent: true });
          if (e.kind === 'taking') sound('THE COPY IS TAKING THE BROADCAST', 'radio', { seconds: e.lead, urgent: true });
          if (e.kind === 'approach') sound('breathing', 'behind', { seconds: e.lead + 1, urgent: true });
          break;
        case EV.POWER_OUT:
          showCard('BATTERY DEAD', 4);
          sound('footsteps coming', 'door', { seconds: 8, urgent: true });
          break;
        case EV.DAMAGE:
          if (e.cause === 'crawler') sound('something bites the cable, left channel lost', 'vent', { urgent: true, seconds: 4 });
          if (e.cause === 'knocker') sound('a pipe splits, dripping', 'pipes', { urgent: true, seconds: 4 });
          if (e.cause === 'mimic') sound('the copy takes over the song', 'radio', { urgent: true, seconds: 4 });
          break;
        case EV.CUE:
          switch (e.id) {
            case 'crawl':
              if (e.pos > 0 && e.pos < 3) sound(e.back ? 'scraping, backing away' : CRAWL_WORDS[e.pos - 1], 'vent', { strength: 0.4 + e.pos * 0.25 });
              break;
            case 'tutorialCrawler': view.prompt('AIM MIC ▸ [Q]/[E] to the VENT · HOLD [T]'); break;
            case 'knock':
              sound(`${e.fake ? 'knocking through a radio' : 'knocking'} ×${e.count}`, 'pipes', { seconds: e.beats[e.beats.length - 1] + 4.5, urgent: true });
              break;
            case 'step':
              if (e.step > 0) sound(e.back ? 'footsteps, backing away' : e.step >= 3 ? 'footsteps, close' : 'footsteps', 'door', { strength: 0.3 + e.step * 0.2 });
              break;
            case 'visitorVoice': sound('someone is at the door', 'door', { seconds: 4, urgent: true }); break;
            case 'handleHeld': sound('the handle strains against the bolt', 'door', { urgent: true }); break;
            case 'visitorLeaves': sound('footsteps leaving', 'door'); break;
            case 'mimicSpawn': sound('a second carrier appears', 'radio', { seconds: 5, urgent: true }); break;
            case 'mimicLocked': sound('carrier locked, the copy fades', 'radio'); break;
            case 'mimicLaugh': sound('laughter on the air', 'radio'); break;
            case 'lockEmpty': sound('nothing to lock here', 'radio', { seconds: 1.5 }); break;
            case 'duck': sound('the song drops away', 'behind', { urgent: true }); break;
            case 'hold':
              sound('breathing at your neck', 'behind', { seconds: e.seconds, urgent: true });
              view.prompt(s.mic.enabled ? 'BE SILENT. TOUCH NOTHING.' : 'HOLD [H]. TOUCH NOTHING.');
              break;
            case 'breatherLeaves': sound('the breathing fades', 'behind'); view.prompt(null); break;
            case 'spareFuse': showCard('SPARE FUSE — power restored', 3); break;
            case 'recordFailing': showCard('THE RECORD IS FAILING', 4); break;
          }
          break;
        case EV.REPEL:
          if (e.threat === 'crawler') {
            sound('claws retreating down the duct', 'vent');
            view.prompt(null);
          }
          break;
        case EV.DEATH: case EV.DUEL_START:
          view.prompt(null);
          break;
      }
    },

    // what the dial is sitting on, for players who cannot hear it
    describeCarrier(night) {
      const m = night.threats.mimic.s.active;
      if (!m) { heard = ''; return; }
      const onCopy = night.clarity(m.freq) > 0.75 && m.onCopy;
      if (!onCopy) { heard = ''; return; }
      if (heard === m.anomaly || !settings().describeCarrier) return;
      heard = m.anomaly;
      sound(`this station: ${ANOMALY_WORDS[m.anomaly]}`, 'radio', { seconds: 5, key: 'carrier' });
    },

    update(dt, yaw) {
      for (const l of lines) { l.t -= dt; if (l.t <= 0) l.node.remove(); }
      lines = lines.filter((l) => l.t > 0);
      if (subT > 0 && (subT -= dt) <= 0) sub.classList.remove('show');
      if (promptT > 0 && (promptT -= dt) <= 0) {
        if (stickyPrompt) prompt.textContent = stickyPrompt;
        else prompt.classList.remove('show');
      }
      if (cardT > 0) { if ((cardT -= dt) <= 0) card.classList.remove('show'); }
      else if (cards.length) {
        const c = cards.shift();
        card.textContent = c.text;
        card.classList.add('show');
        cardT = c.seconds;
      }

      for (const p of pings) p.t -= dt;
      pings = pings.filter((p) => p.t > 0);
      const on = settings().compass || settings().mono;
      compass.style.display = on ? 'block' : 'none';
      if (!on) return;
      g.clearRect(0, 0, 220, 220);
      g.strokeStyle = 'rgba(159,212,138,.25)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(110, 110, 92, 0, Math.PI * 2); g.stroke();
      for (const p of pings) {
        // screen-up is where you are looking
        const a = ((p.bearing * Math.PI) / 180) + yaw - Math.PI / 2;
        const k = Math.min(1, p.t / Math.min(1, p.life));
        g.strokeStyle = `rgba(${p.strength > 1 ? '224,96,80' : '216,176,106'},${0.35 + 0.65 * k})`;
        g.lineWidth = 5 + p.strength * 6;
        g.beginPath(); g.arc(110, 110, 92, a - 0.22, a + 0.22); g.stroke();
      }
    },
  };
  return view;
}
