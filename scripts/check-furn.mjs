// Screenshot the room from a few angles to check the Meshy furniture swap:
// boots to the 1AM fork, picks the door route, then captures each look.
//   node scripts/check-furn.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9225;
const url = 'http://localhost:5199/';
mkdirSync('/tmp/da-shots', { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`,
  '--autoplay-policy=no-user-gesture-required', '--use-angle=metal',
  '--window-size=1600,900', '--hide-scrollbars', '--mute-audio',
  '--user-data-dir=/tmp/da-cdp-furn',
  url,
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://localhost:${PORT}/json`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('5199'));
      if (page) return page;
    } catch {}
    await sleep(500);
  }
  throw new Error('no CDP target');
}
const t = await target();
const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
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
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
});
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;

await send('Page.enable');
await sleep(2500);
console.log('forking:', await ev(`(async()=>{ await window.__da.fork(); return 'ok'; })()`));
await sleep(3000);
await ev(`[...document.querySelectorAll('#choices button')].find(b=>/door/i.test(b.textContent))?.click()`);
await sleep(1500);

const shots = [
  ['lamp', `window.__da.world.goTo({pos:[0.8,1.5,-0.8],look:[2.5,1.1,-2.7]}, true)`],
  ['tv', `window.__da.world.goTo({pos:[-1.4,1.2,-1.4],look:[-2.3,0.5,-2.5]}, true)`],
  ['door', `window.__da.world.goTo({pos:[-1.5,1.4,-0.7],look:[-3,1.3,-0.7]}, true)`],
  ['hands', `window.__da.world.goTo({pos:[0.02,1.28,-1.9],look:[0.1,0.7,-2.7]}, true); window.__da.world.keyMode = () => {}; window.__da.world.hands.show(true)`],
  ['entry', `window.__da.world.goTo({pos:[1.4,1.4,1.6],look:[2.2,1.3,2.9]}, true)`],
];
for (const [name, code] of shots) {
  await ev(code);
  await sleep(700);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`/tmp/da-shots/furn-${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('saved', name);
}
console.log('furn loaded:', await ev(`[...window.__da.world.r.furn.nodes.keys()]`), 'people:', await ev(`[...window.__da.world.people.persons.keys()]`));
chrome.kill();
process.exit(0);
