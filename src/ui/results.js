// "Broadcast Log": how the night went, drawn as the record's health over time.

import { el, button } from './dom.js';
import { DEATHS, CAUSE_NAMES } from '../data/captions.js';
import { clockLabel } from '../data/balance.js';

const COLORS = { damage: '#e06050', duelWon: '#9fd48a', duelLost: '#e06050', duel: '#d8b06a', lock: '#7fb0d0', power: '#e0d060', death: '#ff3020', win: '#9fd48a', stage: '#4a6b42' };

export function drawGraph(canvas, { history, markers, duration }) {
  const g = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height, L = 46, R = 14, T = 14, B = 30;
  const span = Math.max(1, duration);
  const x = (t) => L + (t / span) * (W - L - R);
  const y = (f) => T + (1 - f / 100) * (H - T - B);
  g.fillStyle = '#070d06'; g.fillRect(0, 0, W, H);
  g.font = '12px "Courier New", monospace';
  g.lineWidth = 1;
  for (const f of [100, 70, 40, 20, 0]) {
    g.strokeStyle = '#1b2a19';
    g.beginPath(); g.moveTo(L, y(f)); g.lineTo(W - R, y(f)); g.stroke();
    g.fillStyle = '#4a6b42'; g.textAlign = 'right'; g.fillText(String(f), L - 6, y(f) + 4);
  }
  g.textAlign = 'center';
  const hours = markers.filter((k) => k.kind === 'hour');
  const every = Math.max(1, Math.ceil(hours.length / 10)); // a long night labels fewer hours
  for (const [i, m] of hours.entries()) {
    g.strokeStyle = '#2a3b28';
    g.beginPath(); g.moveTo(x(m.t), T); g.lineTo(x(m.t), H - B); g.stroke();
    if ((i + 1) % every) continue;
    g.fillStyle = '#6f8a63'; g.fillText(clockLabel(Number(m.label.split(' ')[1])), x(m.t), H - 10);
  }
  g.fillStyle = '#6f8a63'; g.fillText('12', x(0), H - 10);
  const last = markers[markers.length - 1];
  const points = [...history, ...markers.map((m) => ({ t: m.t, f: m.f }))].sort((a, b) => a.t - b.t);
  if (last) points.push({ t: duration, f: points[points.length - 1].f });
  g.strokeStyle = '#9fd48a'; g.lineWidth = 2;
  g.beginPath();
  points.forEach((p, i) => (i ? g.lineTo(x(p.t), y(p.f)) : g.moveTo(x(p.t), y(p.f))));
  g.stroke();
  for (const m of markers) {
    if (m.kind === 'hour' || m.kind === 'stage') continue;
    g.fillStyle = COLORS[m.kind] || '#cfe8c8';
    const cx = x(m.t), cy = y(m.f);
    g.beginPath();
    if (m.kind.startsWith('duel')) { g.moveTo(cx, cy - 7); g.lineTo(cx + 6, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 6, cy); }
    else g.arc(cx, cy, m.kind === 'death' ? 7 : 4, 0, Math.PI * 2);
    g.fill();
  }
}

export function showResults(root, r, { onRetry, onNew, onMenu }) {
  root.innerHTML = '';
  const box = el('div', 'panel results', root);
  const [title, why] = r.won ? ['6 AM', 'The record played to the end.'] : DEATHS[r.death.cause] || ['SIGNAL LOST', ''];
  el('div', 'kicker', box, 'BROADCAST LOG');
  el('h2', r.won ? 'won' : 'lost', box, title);
  el('p', 'why', box, !r.won && r.death.cause === 'deadair' && CAUSE_NAMES[r.death.source] ? `${why} The last wound came from ${CAUSE_NAMES[r.death.source]}.` : why);
  const top = el('div', 'scoreline', box);
  el('span', 'rank', top, r.rank);
  const col = el('div', '', top);
  el('div', 'score', col, `${r.score.toLocaleString('en-US')} points${r.best ? ' · NEW BEST' : ''}`);
  const t = r.tally;
  el('div', 'tally', col, `${t.hours} hours · ${t.repels} repelled · ${t.mimicLocks} false stations locked · ${t.perfectKnocks} perfect knocks · ${t.duelsWon}/${t.duelsPlayed} duels · ${t.cleanHours} clean hours`);
  const canvas = el('canvas', 'graph', box);
  canvas.width = 760; canvas.height = 230;
  drawGraph(canvas, r);
  const legend = el('div', 'legend', box);
  for (const [mark, text, kind] of [['●', 'damage', 'damage'], ['◆', 'duel', 'duel'], ['●', 'lock', 'lock'], ['●', 'power', 'power']]) {
    el('i', '', legend, mark).style.color = COLORS[kind];
    legend.append(` ${text}   `);
  }
  legend.append('· record health against the clock');
  el('div', 'seedline', box, `SEED ${r.seed} · ${r.mode.toUpperCase()} · ${r.difficulty.toUpperCase()}`);
  const row = el('div', 'row', box);
  button('RETRY SEED', row, onRetry, 'btn primary');
  button('NEW NIGHT', row, onNew);
  button('MAIN MENU', row, onMenu);
  row.querySelector('button').focus();
}
