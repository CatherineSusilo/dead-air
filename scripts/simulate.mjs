// Headless balance runs.
//   npm run sim                  500 seeds, Full Shift, Normal
//   npm run sim -- --quick       50-seed smoke run, no file written
//   npm run sim -- --phase=M1    also record the section in docs/BALANCE.md
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { createNight } from '../src/sim/night.js';
import { createBot, playNight } from '../src/sim/bots.js';
import { EV } from '../src/core/bus.js';
import { CLOCK_LABELS } from '../src/data/balance.js';

const TARGETS = { novice: [0.10, 0.25], competent: [0.55, 0.70], oracle: [0.90, 1] };
const DUEL_TARGETS = { 1: [0.55, 0.65], 2: [0.45, 0.55] };

function one(seed, kind, mode, difficulty) {
  const night = createNight({ seed, mode, difficulty });
  const bot = createBot(kind, seed);
  const hourly = [];
  const duels = [];
  const dt = 1 / 60;
  while (night.s.phase !== 'dead' && night.s.phase !== 'won' && night.s.t < 3600) {
    bot.act(night);
    night.step(dt);
    for (const e of night.drain()) {
      if (e.type === EV.HOUR) hourly.push(night.s.fidelity);
      if (e.type === EV.DUEL_END) duels.push({ index: night.s.tally.duelsPlayed, won: e.won });
    }
  }
  const d = night.s.death;
  return {
    won: night.s.phase === 'won',
    time: d?.time ?? null,
    cause: d ? (d.cause === 'deadair' ? `dead air (${d.source})` : d.cause) : null,
    hourly, duels, score: night.score().score,
  };
}

if (!isMainThread) {
  const { jobs } = workerData;
  parentPort.postMessage(jobs.map((j) => ({ ...j, r: one(j.seed, j.kind, j.mode, j.difficulty) })));
} else {
  const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
  const quick = process.argv.includes('--quick');
  const N = +(arg('n') ?? (quick ? 50 : 500));
  const mode = arg('mode') ?? 'full';
  const difficulty = arg('difficulty') ?? 'normal';
  const kinds = arg('bot') ? [arg('bot')] : ['novice', 'competent', 'oracle'];

  const jobs = [];
  for (const kind of kinds) for (let i = 0; i < N; i++) jobs.push({ seed: `sim-${i}`, kind, mode, difficulty });
  const workers = Math.max(1, Math.min(8, availableParallelism() - 1));
  const results = (await Promise.all(Array.from({ length: workers }, (_, w) => new Promise((res, rej) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { jobs: jobs.filter((_, i) => i % workers === w) } });
    worker.on('message', res);
    worker.on('error', rej);
  })))).flat();

  const pct = (v) => `${(v * 100).toFixed(1)}%`;
  const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
  const median = (a) => (a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : NaN);
  // a smoke run has too few seeds to judge a band; only the 500-seed run does
  const band = ([lo, hi], v) => (v >= lo && v <= hi ? 'ok' : quick ? 'near? (smoke run)' : 'OUT');
  const lines = [`${N} seeds, ${mode} shift, ${difficulty}.`, ''];
  lines.push('| bot | win rate | target | median death (s) | mean score |', '|---|---|---|---|---|');
  const detail = [];
  for (const kind of kinds) {
    const rs = results.filter((x) => x.kind === kind).map((x) => x.r);
    const win = rs.filter((r) => r.won).length / rs.length;
    const dead = rs.filter((r) => !r.won);
    const t = TARGETS[kind];
    lines.push(`| ${kind} | ${pct(win)} | ${pct(t[0])}–${pct(t[1])} ${band(t, win)} | ${dead.length ? median(dead.map((r) => r.time)).toFixed(0) : '—'} | ${mean(rs.map((r) => r.score)).toFixed(0)} |`);
    const causes = {};
    for (const r of dead) causes[r.cause] = (causes[r.cause] || 0) + 1;
    const hist = Object.entries(causes).sort((a, b) => b[1] - a[1])
      .map(([c, n]) => `${c} ${pct(n / dead.length)}`).join(', ') || 'none';
    const hours = CLOCK_LABELS.slice(1).map((l, h) => {
      const v = rs.map((r) => r.hourly[h]).filter((x) => x !== undefined);
      return v.length ? `${l} ${mean(v).toFixed(0)}` : null;
    }).filter(Boolean).join(', ');
    const duel = [1, 2].map((i) => {
      const v = rs.flatMap((r) => r.duels).filter((d) => d.index === i);
      if (!v.length) return null;
      const w = v.filter((d) => d.won).length / v.length;
      return `duel ${i} ${pct(w)}${kind === 'competent' ? ` (${band(DUEL_TARGETS[i], w)})` : ''}`;
    }).filter(Boolean).join(', ');
    detail.push('', `**${kind}**`, `- deaths: ${hist}`, `- mean fidelity at each hour: ${hours}`, `- ${duel || 'no duels reached'}`);
  }
  const report = [...lines, ...detail].join('\n');
  console.log(report);

  const phase = arg('phase');
  if (phase) {
    const file = new URL('../docs/BALANCE.md', import.meta.url);
    const head = '# Balance\n\nBot results from `npm run sim`. Bots are stand-ins, not playtesters.\n';
    let text = existsSync(file) ? readFileSync(file, 'utf8') : head;
    const section = `\n## ${phase}\n\n${report}\n`;
    const re = new RegExp(`\\n## ${phase}\\n[\\s\\S]*?(?=\\n## |$)`);
    text = re.test(text) ? text.replace(re, section.replace(/\n$/, '')) : text + section;
    writeFileSync(file, text);
    console.log('\nwrote docs/BALANCE.md');
  }
}
