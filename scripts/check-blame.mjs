// Verify the blame scene: place the three player models with the point clip,
// shoot from the blame camera.
//   node scripts/check-blame.mjs
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9226;
const url = 'http://localhost:5199/';
mkdirSync('/tmp/da-shots', { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`,
  '--autoplay-policy=no-user-gesture-required', '--use-angle=metal',
  '--window-size=1600,900', '--hide-scrollbars', '--mute-audio',
  '--user-data-dir=/tmp/da-cdp-blame',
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
const ev = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) return 'ERR: ' + JSON.stringify(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result?.value;
};

await send('Page.enable');
await sleep(2500);
console.log('forking:', await ev(`(async()=>{ await window.__da.fork(); return 'ok'; })()`));
await sleep(3500);
// stage the blame trio exactly as endings.js does, from the blame camera
console.log(await ev(`(async()=>{
  const w = window.__da.world, ppl = w.people;
  const CAM = [0.15, 1.5, 0.95];
  ppl.place('player8', [-0.85, 0, -1.45], CAM, 'point');
  ppl.place('player14', [0.95, 0, -1.15], CAM, 'point');
  ppl.place('player', [0.05, 0, -0.6], CAM, 'point');
  w.goTo({ pos: CAM, look: [0.05, 0.9, -1.2] }, true);
  return 'staged';
})()`));
await sleep(2500);
const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('/tmp/da-shots/blame.png', Buffer.from(r.data, 'base64'));
console.log('saved blame.png');
console.log('clips:', await ev(`['player8','player14','player'].map(id=>{const p=window.__da.world.people.persons.get(id); return p?p.current+':'+(p.actions.get('retarget_clip')?.isRunning()?'run':'stop'):'missing'})`));
chrome.kill();
process.exit(0);
