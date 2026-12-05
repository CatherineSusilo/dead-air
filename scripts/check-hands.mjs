import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import WebSocket from 'ws';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9228;
const url = 'http://localhost:5199/';
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, '--use-angle=metal', '--window-size=1600,900', '--hide-scrollbars', '--mute-audio', '--user-data-dir=/tmp/da-cdp-hands', url], { stdio: 'ignore' });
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
await ev(`(async()=>{ await window.__da.fork(); return 1 })()`);
await sleep(2500);
// piano close-up + hands in frame (as if keysPanel engaged keyMode)
await ev(`window.__da.world.goTo({pos:[0,1.32,-1.42],look:[0,0.74,-2.45]}, true); window.__da.world.keyMode = ()=>{}; 'ok'`);
await sleep(2000);
const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync('/tmp/da-shots/hands.png', Buffer.from(r.data, 'base64'));
console.log('hands visible:', await ev(`window.__da.world.hands.group.visible`), 'rise:', await ev(`window.__da.world.hands._rise`));
chrome.kill(); process.exit(0);
