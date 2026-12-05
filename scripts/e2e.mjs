// Browser smoke test in the installed Chrome.
//   npm run e2e                 build, serve, play, assert
//   E2E_SECONDS=15 npm run e2e  shorter bot soak
//   E2E_TRAILER=1 npm run e2e   also wait for the whole trailer

import { build, preview } from 'vite';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { launch } from './cdp.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const shots = `${root}test-results`;
mkdirSync(shots, { recursive: true });
const SOAK = Number(process.env.E2E_SECONDS || 60);
const MIN_FPS = Number(process.env.E2E_MIN_FPS || 50);
const MAX_CALLS = 120;
const FULL_TRAILER = !!process.env.E2E_TRAILER;

if (!process.argv.includes('--no-build')) await build({ root, logLevel: 'warn' });
// download budgets
const html = readFileSync(`${root}dist/index.html`, 'utf8');
const initial = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.js)"/g)].reduce((n, m) => n + statSync(`${root}dist/${m[1]}`).size, 0);
const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(`${d}/${e.name}`) : statSync(`${d}/${e.name}`).size), 0);
const total = size(`${root}dist`);
console.log(`initial JS ${(initial / 1000).toFixed(0)} kB (limit 700), whole build ${(total / 1e6).toFixed(2)} MB (limit 8)`);
assert.ok(initial > 0 && initial <= 700_000, 'initial JS over budget');
assert.ok(total <= 8e6, 'build over 8 MB');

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
  assert.ok(soak.calls < MAX_CALLS, `${soak.calls} draw calls`);
  await shot('06-bot');

  step('a duel by keyboard, then the mod pick');
  await b.goto(url);
  await waitState('title');
  let picked = false;
  // a duel can be lost; the same seeds always play out the same way
  for (const seed of ['duel-a', 'duel-b', 'duel-c', 'duel-d', 'duel-e', 'duel-f']) {
    await b.evaluate(`window.__da.start({ mode: "short", seed: "${seed}" })`);
    await waitState('shift');
    await b.sleep(300);
    await b.evaluate('window.__da.duel()');
    await b.waitFor('!!document.querySelector(".duel.show")', 5000);
    if (seed === 'duel-a') {
      await b.sleep(4000);
      await shot('07-duel');
      const calls = await b.evaluate('window.__da.stats.calls');
      assert.ok(calls < MAX_CALLS, `${calls} draw calls in the duel`);
    }
    for (let i = 0; i < 80 && await b.evaluate('window.__da.sim.phase') === 'duel'; i++) {
      const mine = await b.evaluate('(d => !!d && d.s.phase === "turn" && d.s.turn === "player")(window.__da.night.duel)');
      if (mine) await b.press('KeyX');
      await b.sleep(80);
      await b.evaluate('window.__da.skip(1)');
    }
    const phase = await b.evaluate('window.__da.sim.phase');
    assert.notEqual(phase, 'duel', 'the duel ends');
    if (phase !== 'modpick') continue;
    await b.sleep(500);
    await shot('07b-modpick');
    await b.press('Digit1');
    await b.sleep(500);
    assert.equal(await b.evaluate('window.__da.sim.phase'), 'shift', 'a mod is picked and the shift resumes');
    assert.equal(await b.evaluate('!!document.querySelector(".duel.show, .modpick.show")'), false);
    picked = true;
    break;
  }
  assert.ok(picked, 'at least one seeded duel is won by always transmitting');

  step('winning reaches the broadcast log');
  await b.evaluate('window.__da.start({ mode: "short", seed: "retry-me" })');
  await b.sleep(500);
  await b.evaluate('window.__da.win()');
  await waitState('results', 30000);
  await b.sleep(900);
  await shot('08-results-win');
  assert.match(await b.evaluate('document.querySelector(".results h2").textContent'), /6 AM/);

  step('retry the seed, then die');
  await b.click('.results .primary');
  await waitState('shift');
  assert.equal(await b.evaluate('window.__da.seed'), 'retry-me');
  await b.sleep(1200);
  await b.evaluate('window.__da.die("visitor")');
  await b.sleep(900);
  await shot('09-death');
  await waitState('results', 15000);
  await b.sleep(900);
  await shot('10-results-death');
  assert.match(await b.evaluate('document.querySelector(".results h2").textContent'), /DOOR/);

  const clickText = async (text) => {
    const hit = await b.evaluate(`(() => { const n = [...document.querySelectorAll('#screen button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(text)})); n?.click(); return !!n; })()`);
    assert.ok(hit, `no button "${text}"`);
    await b.sleep(250);
  };
  const setting = (label, value) => b.evaluate(`(() => {
    const row = [...document.querySelectorAll('#screen .setting')].find((r) => r.textContent.includes(${JSON.stringify(label)}));
    const input = row.querySelector('input, select');
    if (input.type === 'checkbox') { if (input.checked !== ${value === true}) input.click(); }
    else { input.value = ${JSON.stringify(value)}; input.dispatchEvent(new Event('change')); input.dispatchEvent(new Event('input')); }
  })()`);
  const fresh = async (query = '') => { await b.goto(`${url}${query}`); await waitState('title'); };
  const store = (code) => b.evaluate(`(() => { const s = window.__da.session.store; ${code}; s.write(); })()`);

  step('how to play, credits, and settings from the title');
  await fresh();
  await b.evaluate('localStorage.clear()');
  await fresh();
  await clickText('HOW TO PLAY');
  await shot('12-how');
  await clickText('BACK');
  await clickText('CREDITS');
  await shot('13-credits');
  await clickText('BACK');
  await clickText('SETTINGS');
  await setting('Toggle instead of hold', true);
  await setting('Mono audio', true);
  await setting('Jumpscares', 'off');
  await setting('Reduced flashing', true);
  await setting('Describe the false station', true);
  await setting('Wobbly vertices', true);
  await setting('Master volume', '0.5');
  await shot('14-settings');
  await clickText('DONE');
  await store('s.data.headphonesDone = true');

  step('the settings are kept and take effect');
  await fresh();
  assert.deepEqual(
    await b.evaluate('(s => [s.holdToggle, s.mono, s.scare, s.reducedFlashing, s.master])(window.__da.session.store.data.settings)'),
    [true, true, 'off', true, 0.5],
  );
  await b.click('[data-mode="short"]');
  await waitState('shift');
  await b.sleep(600);
  assert.equal(await b.evaluate('getComputedStyle(document.querySelector(".compass")).display'), 'block', 'mono turns the compass on');
  await b.press('KeyT', 60);
  await b.sleep(150);
  assert.equal(await b.evaluate('window.__da.sim.held.feedback'), true, 'one press of T latches feedback');
  await b.sleep(1600);
  assert.equal(await b.evaluate('window.__da.sim.held.feedback'), false, 'the latch lets go after the burst');
  await b.press('KeyH', 60);
  await b.sleep(150);
  assert.equal(await b.evaluate('window.__da.sim.held.breath'), true);
  await b.press('KeyH', 60);
  await b.sleep(150);
  assert.equal(await b.evaluate('window.__da.sim.held.breath'), false);
  await shot('15-mono-compass');

  step('settings from pause, then back to the shift');
  await b.press('Escape');
  await b.sleep(500);
  await clickText('SETTINGS');
  await setting('Toggle instead of hold', false);
  await clickText('DONE');
  assert.equal(await b.evaluate('!!document.querySelector("#screen .pause")'), true);
  await clickText('RESUME');
  assert.equal(await b.evaluate('window.__da.session.paused'), false);

  step('jumpscares off: a death is a fade to black');
  await b.evaluate('window.__da.die("visitor")');
  await b.sleep(1300);
  assert.equal(await b.evaluate('window.__da.refs.figure.visible'), false, 'nothing lunges');
  assert.ok(await b.evaluate('Number(getComputedStyle(document.getElementById("blackout")).opacity)') > 0.5);
  await waitState('results', 15000);

  step('daily broadcast uses the date as its seed');
  await b.evaluate('localStorage.clear()');
  await fresh();
  await store('s.data.headphonesDone = true; s.data.unlocks.endless = true; s.data.unlocks.custom = true');
  await fresh();
  await b.click('[data-mode="daily"]');
  await waitState('shift');
  const today = await b.evaluate('(d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`)(new Date())');
  assert.equal(await b.evaluate('window.__da.seed'), today);

  step('custom night');
  await fresh();
  await b.click('[data-mode="custom"]');
  await b.sleep(300);
  await shot('16-custom');
  await clickText('START');
  await waitState('shift');
  assert.equal(await b.evaluate('window.__da.sim.mode'), 'custom');
  await b.sleep(1500);

  step('endless runs past 6 AM and still logs the night');
  await fresh('?bot=oracle&seed=endless');
  await b.click('[data-mode="endless"]');
  await waitState('shift');
  await b.evaluate(`(() => { const da = window.__da; for (let i = 0; i < 400 && da.sim.hour < 15; i++) {
    if (da.sim.phase === 'shift') { da.setFidelity(90); da.sim.power = 90; da.night.debug.endHour(); da.skip(0.2); } else da.skip(2);
  } })()`);
  await b.sleep(600);
  assert.equal(await state(), 'shift');
  assert.equal(await b.evaluate('window.__da.sim.hour'), 15);
  assert.equal(await b.evaluate('document.querySelector(".clock").textContent'), '3 PM');
  await shot('17-endless');
  await b.evaluate('window.__da.die("visitor"); window.__da.skip(0.1)');
  await waitState('results', 20000);
  await b.sleep(700);
  await shot('18-results-endless');

  // count the bytes of whatever the page offers as a download
  const watchBlobs = () => b.evaluate('(() => { window.__blobs = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (x) => { window.__blobs.push(x.size); return make(x); }; HTMLAnchorElement.prototype.click = function () {}; })()');

  step('?capture=1 records and offers a download');
  await b.goto(`${url}?capture=1`);
  await waitState('title');
  await b.waitFor('!!document.querySelector(".capture-bar button")', 10000);
  await watchBlobs();
  await b.click('.capture-bar button');
  await waitState('shift');
  await b.sleep(5000);
  await b.click('.capture-bar button');
  await b.waitFor('window.__blobs.length > 0', 10000);
  const captured = await b.evaluate('window.__blobs[0]');
  console.log(`   ${(captured / 1e6).toFixed(1)} MB webm`);
  assert.ok(captured > 100000, 'the recording has content');

  step(`?trailer ${FULL_TRAILER ? 'runs to the end' : 'starts and drives the game'}`);
  await b.goto(`${url}?trailer`);
  await waitState('title');
  await b.waitFor('!!document.querySelector(".capture-bar button")', 10000);
  await watchBlobs();
  await b.click('.capture-bar button');
  await waitState('shift');
  await b.sleep(16000);
  assert.equal(await b.evaluate('window.__da.seed'), 'TRAILER');
  assert.ok(await b.evaluate('window.__da.sim.stage') >= 2, 'the script walks down the record');
  await shot('11-trailer');
  if (FULL_TRAILER) {
    await b.waitFor('window.__blobs.length > 0', 90000);
    console.log(`   ${(await b.evaluate('window.__blobs[0]') / 1e6).toFixed(1)} MB webm`);
  }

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
