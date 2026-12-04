// Headless smoke check: boot the game, click through the title, collect
// console errors, jump to the 1AM fork, screenshot each beat.
//   node scripts/smoke.mjs [--dir=/tmp/da-smoke]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const dir = process.argv.find((a) => a.startsWith('--dir='))?.split('=')[1] ?? '/tmp/da-smoke';
mkdirSync(dir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=9223',
  '--autoplay-policy=no-user-gesture-required', '--use-angle=metal',
  '--window-size=1280,800', '--mute-audio', '--user-data-dir=/tmp/da-smoke-profile',
  'http://localhost:5173/?fast=1',
], { stdio: 'ignore' });

const target = await (async () => {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch('http://localhost:9223/json')).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('5173'));
      if (page) return page;
    } catch {}
    await sleep(500);
  }
  throw new Error('no CDP target — is `npm run dev` running?');
})();

const ws = new WebSocket(target.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
await new Promise((r) => ws.on('open', r));
let mid = 0;
const pending = new Map();
const send = (method, params = {}) => new Promise((res, rej) => {
  const id = ++mid;
  pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params }));
});
ws.on('message', (d) => {
  const m = JSON.parse(d);
  if (m.id && pending.has(m.id)) { m.error ? pending.get(m.id).rej(new Error(m.error.message)) : pending.get(m.id).res(m.result); pending.delete(m.id); }
  else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
    console.log(`  console.${m.params.type}:`, m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 200));
  else if (m.method === 'Runtime.exceptionThrown')
    console.log('  EXCEPTION:', JSON.stringify(m.params.exceptionDetails).slice(0, 400));
});
await send('Runtime.enable');
await send('Page.enable');

const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;
const shot = async (name) => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${dir}/${name}.png`, Buffer.from(data, 'base64'));
  console.log(`  ${dir}/${name}.png`);
};

await sleep(6000);
console.log('title state:', await evalJs('document.querySelector("#title")?.className ?? "gone"'));
await shot('01-title');

// start the game: click the start control if present
console.log('start:', await evalJs(`(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /begin|start|play|night/i.test(x.textContent));
  if (b) { b.click(); return b.textContent; }
  return 'no start button found';
})()`));
await sleep(4000);
await shot('02-opening');
console.log('narration:', await evalJs('document.querySelector("#narration")?.textContent?.slice(0, 120) ?? "none"'));

// jump to the 1AM fork
console.log('fork:', await evalJs('window.__da ? (window.__da.fork(), "forked") : "no __da"'));
await sleep(6000);
await shot('03-fork');
console.log('clock:', await evalJs('document.body.textContent.match(/\\d+:\\d+\\s*[AP]M/)?.[0] ?? "none"'));

console.log('\ndone.');
chrome.kill();
process.exit(0);
