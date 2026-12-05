// VENT. It creeps closer; at the grille, answer with mic feedback.
import { THREATS } from '../../data/threats.js';
import { DIRECTOR } from '../../data/balance.js';

const C = THREATS.crawler;
const GRILLE = C.positions.length - 1;

export function createCrawler(rng) {
  const s = { pos: 0, t: 0, window: 0, since: 0, mute: 0, tutorialDone: false };

  function toGrille(x, window) {
    s.pos = GRILLE;
    s.window = window;
    s.since = x.now;
    x.cue('crawl', { pos: s.pos });
    x.telegraph('crawler', 'grille', window);
  }
  const retreat = () => { s.pos = 0; s.t = 0; s.window = 0; };

  return {
    id: 'crawler', s,
    atFinal: () => s.pos === GRILLE,
    audible: () => s.pos >= 1,
    thaw() { if (s.pos === GRILLE) s.window = Math.max(s.window, DIRECTOR.thaw); },

    update(dt, x) {
      if (s.mute > 0) s.mute -= dt;
      // onboarding: the first arrival is scripted and generous
      if (x.tutorial && !s.tutorialDone) {
        if (x.now >= C.tutorialAt) { s.tutorialDone = true; toGrille(x, C.tutorialWindow); x.cue('tutorialCrawler'); }
        return;
      }
      if (s.pos === GRILLE) {
        s.window -= dt;
        if (s.window <= 0) {
          retreat();
          s.mute = C.leftMute;
          x.damage(C.damage, 'crawler', s.since);
          x.cue('crawlerHit');
        }
        return;
      }
      s.t += dt;
      if (s.t < C.interval) return;
      s.t -= C.interval;
      const roll = rng.d20() <= x.level('crawler');
      if (!roll || !x.movesAllowed('crawler')) return;
      if (s.pos === GRILLE - 1) { if (x.canFinal()) toGrille(x, x.lead(C.window)); return; }
      s.pos++;
      x.cue('crawl', { pos: s.pos });
    },

    // a feedback burst aimed at the vent
    burst(x, aimed) {
      if (s.pos !== GRILLE || !aimed) return false;
      retreat();
      x.repel('crawler');
      return true;
    },

    pushBack(x) {
      if (s.pos === 0) return false;
      s.pos--; s.window = 0; s.t = 0;
      x.cue('crawl', { pos: s.pos, back: true });
      return true;
    },
  };
}
