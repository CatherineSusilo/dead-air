// Iterate hands-pair orientations live: screenshot each candidate euler.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9227;
const url = 'http://localhost:5199/';
mkdirSync('/tmp/da-shots', { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--window-size=1600,900', '--hide-scrollbars', '--mute-audio', '--user-data-dir=/tmp/da-cdp-h2', url], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page;
for (let i = 0; i < 60 && !page; i++) { try { const l = await (await fetch(`http://localhost:${PORT}/json`)).json(); page = l.find((t) => t.type === 'page' && t.url.includes('5199')); } catch {} await sleep(500); }
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
await new Promise((r) => ws.on('open', r));
let mid = 0; const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const id = ++mid; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;
await send('Page.enable');
await sleep(2500);
await ev(`(async()=>{ await window.__da.fork(); return 'ok'; })()`);
await sleep(3000);
await ev(`[...document.querySelectorAll('#choices button')].find(b=>/door/i.test(b.textContent))?.click()`);
await sleep(1500);
await ev(`window.__da.world.goTo({pos:[0,1.05,-1.55],look:[0.1,0.7,-2.6]}, true); window.__da.world.hands.show(true)`);
await sleep(1500);
// locate the pair group inside hands group (child added by GLB loader)
const findExpr = `(()=>{ const g = window.__da.world.hands.group; for (const c of g.children) { if (c.getObjectByName && c.getObjectByName('handL')) { window.__pair = c; return 'pair-found:'+c.children.map(x=>x.name||x.type).join(','); } } return 'none:'+g.children.map(x=>x.children.length).join('|'); })()`;
console.log('pair:', await ev(findExpr));
const cands = [
  ['a_x135_z180_zyx', 'p.rotation.order="ZYX";p.rotation.set(1.35,0,Math.PI)'],
  ['b_xm135_zyx', 'p.rotation.order="ZYX";p.rotation.set(-1.35,0,0)'],
  ['c_xm135_z180_zyx', 'p.rotation.order="ZYX";p.rotation.set(-1.35,0,Math.PI)'],
  ['d_x135_y180', 'p.rotation.order="ZYX";p.rotation.set(1.35,Math.PI,0)'],
  ['e_x90_z180', 'p.rotation.order="ZYX";p.rotation.set(1.57,0,Math.PI)'],
  ['f_xm90', 'p.rotation.order="ZYX";p.rotation.set(-1.57,0,0)'],
];
for (const [name, rot] of cands) {
  await ev(`(()=>{const p=window.__pair;${rot};return 'ok'})()`);
  await sleep(600);
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`/tmp/da-shots/h2-${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('saved', name);
}
chrome.kill();
process.exit(0);
