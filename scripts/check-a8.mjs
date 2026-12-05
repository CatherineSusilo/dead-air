import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9226;
mkdirSync('/tmp/da-shots', { recursive: true });
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--autoplay-policy=no-user-gesture-required', '--use-angle=metal', '--window-size=1600,900', '--hide-scrollbars', '--mute-audio', '--user-data-dir=/tmp/da-cdp-a8', 'http://localhost:5199/'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page;
for (let i = 0; i < 60 && !page; i++) { try { const l = await (await fetch(`http://localhost:${PORT}/json`)).json(); page = l.find((t) => t.type === 'page' && t.url.includes('5199')); } catch {} await sleep(500); }
const ws = new WebSocket(page.webSocketDebuggerUrl, { maxPayload: 64 * 1024 * 1024 });
await new Promise((r) => ws.on('open', r));
let mid = 0; const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const id = ++mid; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } });
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
await send('Page.enable');
await sleep(2500);
await ev(`(async()=>{ await window.__da.fork(); return 'ok'; })()`);
await sleep(3000);
await ev(`[...document.querySelectorAll('#choices button')].find(b=>/door/i.test(b.textContent))?.click()`);
await sleep(2000);
// stage dad at the piano exactly like the a8 flashback
console.log('place:', await ev(`window.__da.world.people.place('father', [0.32,0,-2.02], [0.32,0.7,-2.6], 'sit')`));
await sleep(1500);
await ev(`window.__da.world.goTo({pos:[-0.3,1.05,-1.75],look:[0.55,0.85,-2.45]}, true)`);
await sleep(800);
writeFileSync('/tmp/da-shots/a8-dad.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
// keys-eye view with hands
await ev(`window.__da.world.keyMode = (n)=>{}`);
await ev(`window.__da.world.goTo({pos:[-0.15,1.02,-1.55],look:[0.35,0.75,-2.4]}, true)`);
await sleep(1200);
writeFileSync('/tmp/da-shots/a8-keys.png', Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
console.log('action:', await ev(`[...window.__da.world.people.persons.get('father').actions.keys()]`));
chrome.kill(); process.exit(0);
