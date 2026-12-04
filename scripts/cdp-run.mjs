// Drive headless Chrome over CDP: open the trailer page, start a screencast
// when the trailer arms, collect composited frames (DOM + canvas), and let
// the page save its own audio track. Prints status beats as they happen.
// Usage: node scripts/cdp-run.mjs [--shot=desk] [--timeout=120] [--frames=/tmp/da-vframes]

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9222;
const args = process.argv.slice(2);
const shot = args.find((a) => a.startsWith('--shot='))?.split('=')[1];
const timeout = +(args.find((a) => a.startsWith('--timeout='))?.split('=')[1] ?? 120);
const framesDir = args.find((a) => a.startsWith('--frames='))?.split('=')[1] ?? '/tmp/da-vframes';
const url = `http://localhost:5173/?trailer=1${shot ? `&shot=${shot}` : ''}`;

mkdirSync(framesDir, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`,
  '--autoplay-policy=no-user-gesture-required', '--use-angle=metal',
  '--window-size=1920,1080', '--hide-scrollbars', '--mute-audio',
  '--user-data-dir=/tmp/da-cdp-profile',
  url,
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 40; i++) {
    try {
      const list = await (await fetch(`http://localhost:${PORT}/json`)).json();
      const page = list.find((t) => t.type === 'page' && t.url.includes('5173'));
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

let casting = false;
let nFrames = 0;
const stamps = [];

ws.on('message', (d) => {
  const m = JSON.parse(d);
  if (m.id && pending.has(m.id)) {
    const p = pending.get(m.id); pending.delete(m.id);
    m.error ? p.rej(new Error(m.error.message)) : p.res(m.result);
  } else if (m.method === 'Page.screencastFrame') {
    const { data, metadata, sessionId } = m.params;
    writeFileSync(`${framesDir}/f_${String(++nFrames).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64'));
    stamps.push(metadata.timestamp);
    send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  } else if (m.method === 'Runtime.consoleAPICalled') {
    const txt = m.params.args?.map((a) => a.value ?? a.description ?? '').join(' ');
    if (m.params.type === 'error' || m.params.type === 'warning')
      console.log(`[console.${m.params.type}]`, txt);
  } else if (m.method === 'Runtime.exceptionThrown') {
    console.log('[exception]', m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
  }
});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', {
  width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false,
});

const evalJs = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  return r.result?.value;
};

const t0 = Date.now();
let last = '';
let done = false;
while (!done && (Date.now() - t0) / 1000 < timeout) {
  const s = await evalJs('window.__tl_status || "boot"').catch(() => 'boot');
  if (s !== last) {
    console.log(`[+${((Date.now() - t0) / 1000).toFixed(0)}s]`, s);
    last = s;
    if (s === 'arming' && !casting) {
      casting = true;
      await send('Page.startScreencast', {
        format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 2,
      });
      await evalJs('window.__tl_captureReady = true');
      console.log('  screencast started');
    }
    if (s === 'saving' && casting) {
      await send('Page.stopScreencast');
      casting = false;
      console.log(`  screencast stopped — ${nFrames} frames`);
    }
    if (s === 'DONE' || String(s).startsWith('ERROR')) done = true;
  }
  await sleep(400);
}

if (shot) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`/tmp/da-shots/${shot}.png`, Buffer.from(r.data, 'base64'));
  console.log('saved /tmp/da-shots/' + shot + '.png');
}

// ffmpeg concat list — durations from real frame timestamps
if (stamps.length > 1) {
  let list = 'ffconcat version 1.0\n';
  for (let i = 0; i < stamps.length; i++) {
    const dur = i + 1 < stamps.length ? stamps[i + 1] - stamps[i] : 1 / 30;
    list += `file '${framesDir}/f_${String(i + 1).padStart(5, '0')}.jpg'\nduration ${Math.max(0.001, dur).toFixed(4)}\n`;
  }
  list += `file '${framesDir}/f_${String(stamps.length).padStart(5, '0')}.jpg'\n`;
  writeFileSync(`${framesDir}/frames.txt`, list);
  console.log(`wrote ${framesDir}/frames.txt (${stamps.length} frames, ${(stamps.at(-1) - stamps[0]).toFixed(1)}s)`);
}
chrome.kill();
process.exit(done ? 0 : 2);
