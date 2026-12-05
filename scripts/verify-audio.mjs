// Renders the record offline at each of its six stages, in the installed
// Chrome, and checks that they measurably differ and never clip.
//   npm run verify:audio [-- --write]     --write adds the table to docs/AUDIO.md
// This is a check on the signal chain. It says nothing about how it sounds.

import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from './cdp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, server: { port: 4178 }, logLevel: 'warn' });
await server.listen();
const b = await launch();

async function measure() {
  const { renderWaltz } = await import('/src/audio/music/proceduralWaltz.js');
  const { createDegrader, loadTapeWorklet } = await import('/src/audio/music/degrader.js');
  const { createRng } = await import('/src/core/rng.js');
  const { STAGES } = await import('/src/data/stages.js');
  const RATE = 44100, SECONDS = 40, SKIP = 4;
  const track = await renderWaltz(RATE);
  const rows = [];
  const quiet = { crackle: 0, hissDb: -140, noiseDb: -140, droneDb: -140 };
  for (let pass = 0; pass < 12; pass++) {
    // six stages as heard, then six with everything added by the tape taken out
    const stage = (pass % 6) + 1, musicOnly = pass >= 6;
    const ctx = new OfflineAudioContext(2, RATE * SECONDS, RATE);
    const worklet = await loadTapeWorklet(ctx);
    const d = createDegrader(ctx, track, { rng: createRng('verify').fork('music'), destination: ctx.destination, copyDestination: ctx.destination, worklet });
    d.follow(stage, 100);
    d.setTargets({ ...STAGES[stage - 1], ...(musicOnly ? quiet : {}) }, 0.01);
    d.level(0.9, 0.01);
    d.schedule(SECONDS);
    const out = await ctx.startRendering();
    const l = out.getChannelData(0), r = out.getChannelData(1);
    // two one-pole filters in a row split off the top and the bottom
    const split = (hz) => Math.exp((-2 * Math.PI * hz) / RATE);
    const kHi = split(3000), kLo = split(150);
    let h1 = 0, h2 = 0, p1 = 0, p2 = 0, lo1 = 0, lo2 = 0;
    let all = 0, high = 0, low = 0, peak = 0, n = 0;
    const windows = [];
    let w = 0, wn = 0;
    for (let i = RATE * SKIP; i < l.length; i++) {
      const x = (l[i] + r[i]) / 2;
      peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
      h1 = kHi * (h1 + x - p1); p1 = x;
      h2 = kHi * (h2 + h1 - p2); p2 = h1;
      lo1 = lo1 * kLo + x * (1 - kLo);
      lo2 = lo2 * kLo + lo1 * (1 - kLo);
      all += x * x; high += h2 * h2; low += lo2 * lo2; n++;
      w += x * x;
      if (++wn === RATE / 20) { windows.push(Math.sqrt(w / wn)); w = 0; wn = 0; }
    }
    const db = (v) => 10 * Math.log10(v + 1e-20);
    const sorted = windows.slice().sort((a, z) => a - z);
    const at = (q) => sorted[Math.floor(q * (sorted.length - 1))];
    if (musicOnly) { rows[stage - 1].musicHigh = db(high / n); rows[stage - 1].musicRms = db(all / n); continue; }
    rows.push({
      stage, rms: db(all / n), high: db(high / all), low: db(low / all),
      swing: 20 * Math.log10((at(0.9) + 1e-9) / (at(0.1) + 1e-9)), peak,
    });
  }
  return rows;
}

let failed = null;
try {
  await b.goto(server.resolvedUrls.local[0]);
  await b.waitFor('!!window.__da', 60000);
  const rows = await b.evaluate(`(${measure})()`);
  const f = (v) => v.toFixed(1).padStart(6);
  const table = [
    '| stage | level dB | above 3 kHz, dB re total | music alone: level dB | music alone: above 3 kHz dB | below 150 Hz, dB re total | loud/quiet swing dB | peak |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.stage} | ${f(r.rms)} | ${f(r.high)} | ${f(r.musicRms)} | ${f(r.musicHigh)} | ${f(r.low)} | ${f(r.swing)} | ${r.peak.toFixed(2)} |`),
  ].join('\n');
  console.log(table);
  for (const r of rows) {
    assert.ok(r.rms > -50, `stage ${r.stage} is silent`);
    assert.ok(r.peak <= 1, `stage ${r.stage} clips (${r.peak.toFixed(2)})`);
  }
  for (let i = 1; i < rows.length; i++) {
    const a = rows[i - 1], z = rows[i];
    const moved = Math.max(...['rms', 'high', 'low', 'swing'].map((k) => Math.abs(z[k] - a[k])));
    assert.ok(moved >= 1, `stages ${a.stage} and ${z.stage} measure the same`);
  }
  assert.ok(rows[0].musicHigh - rows[5].musicHigh >= 6, 'the top end of the music wears away');
  assert.ok(rows[5].high > rows[0].high, 'the tape noise comes up around it');
  assert.deepEqual(b.errors, []);
  if (process.argv.includes('--write')) {
    writeFileSync(`${root}docs/AUDIO.md`, `# The record, measured\n\nOffline renders of the procedural waltz, 36 s per stage, \`npm run verify:audio\`.\nThese show the six stages differ and do not clip. Nobody's ears are in this table.\n\n${table}\n`);
    console.log('\nwrote docs/AUDIO.md');
  }
  console.log('\nok');
} catch (e) {
  failed = e;
  console.error(`\nFAILED: ${e.message}`);
  if (b.errors.length) console.error(b.errors.slice(0, 5).join('\n'));
} finally {
  await b.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
