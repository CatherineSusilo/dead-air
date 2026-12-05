// Screenshot the door glass with the live silhouette: boots to the 1AM fork,
// focuses the door, poses him, saves a png.
//   node scripts/check-sil.mjs [pose]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9223;
const pose = process.argv[2] ?? 'rock';
const url = 'http://localhost:5199/';
mkdirSync('/tmp/da-shots', { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`,
  '--autoplay-policy=no-user-gesture-required', '--use-angle=metal',
  '--window-size=1600,900', '--hide-scrollbars', '--mute-audio',
  '--user-data-dir=/tmp/da-cdp-sil',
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
// skip the fork modal: pick the door so the night continues in the room
console.log('choices:', await ev(`[...document.querySelectorAll('#choices button')].map(b=>b.textContent.trim())`));
await ev(`[...document.querySelectorAll('#choices button')].find(b=>/door/i.test(b.textContent))?.click()`);
await sleep(1500);
await ev(`window.__da.world.focus('door', true)`);
await ev(`window.__da.world.view.pose = '${pose}'`);
await sleep(4500); // let the GLBs land and the clip cross-fade in
console.log('live:', await ev(`!!document.querySelector('canvas') && (window.__da.world.r.sil ? 'yes' : 'no')`));
const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(`/tmp/da-shots/sil-${pose}.png`, Buffer.from(r.data, 'base64'));
console.log('saved /tmp/da-shots/sil-' + pose + '.png');
chrome.kill();
process.exit(0);
