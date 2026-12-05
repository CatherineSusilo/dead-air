// ?debug=1 (or the backquote key): the numbers behind the night, and shortcuts.

import { el } from './dom.js';
import { THREAT_IDS, THREATS } from '../data/threats.js';

const HELP = 'N next hour · J duel · V win · Z die · [ ] record ∓10 · - = stage ∓1 · 5–9 spawn';

export function createDebugOverlay({ root, session, enabled }) {
  const box = el('pre', 'debug', root);
  let on = enabled, frames = 0, time = 0, fps = 0, since = 0;
  box.classList.toggle('show', on);

  return {
    get enabled() { return on; },
    get fps() { return fps; },
    key(code) {
      if (code === 'Backquote') { on = !on; box.classList.toggle('show', on); return; }
      const { night } = session();
      if (!on || !night) return;
      const d = night.debug;
      if (code === 'KeyN') d.endHour();
      else if (code === 'KeyJ') d.duel();
      else if (code === 'KeyV') d.win();
      else if (code === 'KeyZ') d.die('visitor');
      else if (code === 'BracketLeft') d.setFidelity(night.s.fidelity - 10);
      else if (code === 'BracketRight') d.setFidelity(night.s.fidelity + 10);
      else if (code === 'Minus') d.setStage(night.s.stage - 1);
      else if (code === 'Equal') d.setStage(night.s.stage + 1);
      else if (/^Digit[5-9]$/.test(code)) d.spawn(THREAT_IDS[Number(code[5]) - 5]);
    },
    update(dt) {
      frames++; time += dt;
      if (time >= 1) { fps = Math.round(frames / time); frames = 0; time = 0; }
      if (!on || (since += dt) < 0.2) return;
      since = 0;
      const { night, state } = session();
      const lines = [`${state}  ${fps} fps`];
      if (night) {
        const s = night.s, t = night.threats;
        lines.push(
          `seed ${s.seed}  ${s.mode}  phase ${s.phase}`,
          `hour ${s.hour} (${s.hourT.toFixed(0)}/${s.hourSeconds}s)  stage ${s.stage}`,
          `fidelity ${s.fidelity.toFixed(1)}  power ${s.power.toFixed(1)}  noise ${s.noise.toFixed(0)}`,
          `menace ${night.director.s.menace.toFixed(0)}  suppress ${Math.max(0, night.director.s.suppressT).toFixed(0)}  finals ${night.finals()}`,
          `receiver ${s.freq.toFixed(2)} true ${night.trueFreq().toFixed(2)} copy ${night.mimicFreq()?.toFixed(2) ?? '—'} ${t.mimic.s.active?.anomaly ?? ''}`,
          ...THREAT_IDS.map((id) => `${id.padEnd(9)} ai ${String(night.level(id)).padStart(2)}  ${describe(id, t[id].s, THREATS[id])}`),
          HELP,
        );
      }
      box.textContent = lines.join('\n');
    },
  };
}

function describe(id, s, cfg) {
  const next = (v) => `next ${Math.max(0, v).toFixed(1)}s`;
  if (id === 'crawler') return `pos ${s.pos} ${s.pos === 3 ? `window ${s.window.toFixed(1)}` : next(cfg.interval - s.t)}`;
  if (id === 'knocker') return s.event ? `knocking ${s.event.n}${s.event.fake ? ' (fake)' : ''} answered ${s.event.answers}` : next(cfg.interval - s.t);
  if (id === 'visitor') return `step ${s.step} ${s.phase}`;
  if (id === 'mimic') return s.active ? `on air ${s.active.age.toFixed(0)}s heard ${s.active.exposure.toFixed(1)}` : next(s.retreat > 0 ? s.retreat : s.next);
  return s.phase === 'away' ? next(cfg.interval - s.t) : `${s.phase} ${s.timer.toFixed(1)}`;
}
