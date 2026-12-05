// Browser smoke test in the installed Chrome.
//   npm run e2e                 build, serve, play, assert
//   E2E_SECONDS=15 npm run e2e  shorter bot soak

import { build, preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from './cdp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = `${root}test-results`;
mkdirSync(shots, { recursive: true });
const SOAK = Number(process.env.E2E_SECONDS || 60);
const MIN_FPS = Number(process.env.E2E_MIN_FPS || 50);

if (!process.argv.includes('--no-build')) await build({ root, logLevel: 'warn' });
const server = await preview({ root, preview: { port: 4177 }, logLevel: 'warn' });
const url = server.resolvedUrls.local[0];
const b = await launch({ width: 1280, height: 720 });
const shot = (name) => b.screenshot(`${shots}/${name}.png`);
const state = () => b.evaluate('window.__da?.state()');
const waitState = (s, ms = 20000) => b.waitFor(`window.__da?.state() === '${s}'`, ms);
const step = (s) => console.log(`• ${s}`);
let failed = null;

try {
  step('title, headphone check, first shift');
  await b.goto(url);
  await waitState('title');
  await shot('01-title');
  await b.click('[data-mode="short"]');
  await waitState('headphones');
  await b.sleep(900);
  await shot('02-headphones');
  for (let i = 0; i < 3; i++) { await b.sleep(i ? 2200 : 300); await b.click('[data-dir="left"]'); }
  await b.sleep(2200);
  await b.click('.headphones .primary');
  await waitState('shift');
  await b.sleep(4000);
  await shot('03-shift');
  assert.equal(await b.evaluate('window.__da.sim.phase'), 'shift');
  assert.equal(await b.evaluate('window.__da.audio.ctx.state'), 'running');

  step('keys drive the simulation');
  const probe = () => b.evaluate('({ f: window.__da.sim.freq, t: window.__da.sim.t, fps: window.__da.stats.fps, paused: window.__da.session.paused, held: window.__da.sim.held.tune, hidden: document.hidden })');
  const before = await probe();
  await b.keyDown('KeyD');
  await b.sleep(300);
  const during = await probe();
  await b.sleep(300);
  await b.keyUp('KeyD');
  await b.sleep(100);
  const after = await probe();
  assert.ok(after.f > before.f + 0.2, `D tunes up ${JSON.stringify({ before, during, after })}`);
  await b.press('KeyE', 400);
  assert.ok(await b.evaluate('window.__da.sim.azimuth') > 0, 'E turns the mic');
  await b.keyDown('Space');
  await b.sleep(400);
  assert.equal(await b.evaluate('window.__da.sim.bolted'), true, 'Space bolts');
  await b.keyUp('Space');
  await b.press('KeyR');
  await b.press('Tab');
  await b.sleep(500);
  assert.equal(await b.evaluate('!!window.__da.night.tapes.s.rec'), true, 'R records');
  await shot('04-rack');

  step('pause and resume');
  await b.press('Escape');
  await b.sleep(400);
  assert.equal(await b.evaluate('window.__da.session.paused'), true);
  await shot('05-pause');
  await b.click('.pause .primary');
  await b.sleep(300);
  assert.equal(await b.evaluate('window.__da.session.paused'), false);

  step(`bot plays a seeded night for ${SOAK}s`);
  await b.goto(`${url}?seed=test&bot=competent&mode=short&debug=1`);
  await waitState('title');
  await b.click('[data-mode="short"]');
  await waitState('shift');
  const t0 = await b.evaluate('window.__da.sim.t');
  await b.sleep(SOAK * 1000);
  const soak = await b.evaluate('({ t: window.__da.sim.t, fps: window.__da.stats.fps, calls: window.__da.stats.calls, phase: window.__da.sim.phase, seed: window.__da.seed, hour: window.__da.sim.hour })');
  console.log('  ', soak);
  assert.equal(soak.seed, 'test');
  assert.ok(soak.t - t0 > SOAK * 0.8, 'the sim keeps real time');
  assert.ok(soak.fps >= MIN_FPS, `fps ${soak.fps.toFixed(0)} below ${MIN_FPS}`);
  await shot('06-bot');

  step('duel, mod pick');
  await b.evaluate('window.__da.sim.phase === "shift" || window.__da.start({ mode: "short" })');
  await b.sleep(300);
  await b.evaluate('window.__da.duel()');
  await b.sleep(4500);
  assert.equal(await b.evaluate('window.__da.sim.phase !== "dead"'), true);
  await shot('07-duel');

  step('winning reaches the broadcast log');
  await b.evaluate('window.__da.start({ mode: "short" })');
  await b.sleep(500);
  await b.evaluate('window.__da.win()');
  await waitState('results', 30000);
  await b.sleep(900);
  await shot('08-results-win');
  assert.match(await b.evaluate('document.querySelector(".results h2").textContent'), /6 AM/);

  step('retry the seed, then die');
  await b.click('.results .primary');
  await waitState('shift');
  assert.equal(await b.evaluate('window.__da.seed'), 'test');
  await b.sleep(1200);
  await b.evaluate('window.__da.die("visitor")');
  await b.sleep(900);
  await shot('09-death');
  await waitState('results', 15000);
  await b.sleep(900);
  await shot('10-results-death');
  assert.match(await b.evaluate('document.querySelector(".results h2").textContent'), /DOOR/);

  assert.deepEqual(b.errors, [], 'no console errors');
  console.log(`\nok — screenshots in test-results/`);
} catch (e) {
  failed = e;
  await shot('zz-failure').catch(() => {});
  console.error(`\nFAILED (state ${await state().catch(() => '?')}): ${e.message}`);
  if (b.errors.length) console.error('console errors:\n', b.errors.slice(0, 10).join('\n'));
} finally {
  if (b.warnings.length) console.log('warnings:', [...new Set(b.warnings)].slice(0, 5));
  await b.close();
  await server.close();
}
process.exit(failed ? 1 : 0);
