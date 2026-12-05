import { spawn } from 'node:child_process';
import WebSocket from 'ws';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9229', '--use-angle=metal', '--window-size=800,500', '--mute-audio', '--user-data-dir=/tmp/da-cdp-tv', 'http://localhost:5199/'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let page;
for (let i = 0; i < 60 && !page; i++) { try { const l = await (await fetch('http://localhost:9229/json')).json(); page = l.find((t) => t.type === 'page' && t.url.includes('5199')); } catch {} await sleep(500); }
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.on('open', r));
let mid = 0; const pending = new Map();
const send = (m, p = {}) => new Promise((res, rej) => { const id = ++mid; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method: m, params: p })); });
ws.on('message', (d) => { const m = JSON.parse(d); if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); } });
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); return r.result?.value ?? r.exceptionDetails?.exception?.description; };
await sleep(3000);
await ev(`(async()=>{ await window.__da.fork(); return 1; })()`);
await sleep(4000);
console.log(await ev(`(()=>{
  const w=window.__da.world, wrap=w.r.furn.nodes.get('tv');
  if(!wrap) return 'no tv node';
  const THREE=w.THREE ?? null;
  // grid raycast in wrap-local space across the front face
  const ray = new (wrap.children[0].constructor.prototype.raycaster ?? Object).constructor;
  return 'need THREE';
})()`));
// simpler: use the scene's own THREE via a mesh's constructor chain won't work; inject three from the page module cache
console.log(await ev(`(async()=>{
  const THREE = await import('/node_modules/three/build/three.module.js').catch(()=>import('three'));
  const w=window.__da.world, wrap=w.r.furn.nodes.get('tv');
  if(!wrap) return 'no tv node';
  wrap.updateMatrixWorld(true);
  const inv = wrap.matrixWorld.clone().invert();
  const ray = new THREE.Raycaster();
  const hits=[];
  for(let y=0.1;y<=0.9;y+=0.05){
    const row=[];
    for(let x=-0.45;x<=0.45;x+=0.05){
      const o=new THREE.Vector3(x,y,0.9).applyMatrix4(wrap.matrixWorld);
      const d=new THREE.Vector3(0,0,-1).transformDirection(wrap.matrixWorld);
      ray.set(o,d);
      const h=ray.intersectObject(wrap,true)[0];
      if(!h){row.push('.');continue;}
      const lp=h.point.clone().applyMatrix4(inv);
      row.push(lp.z>0.39?'F':lp.z>0.33?'m':'D'); // F=flush front, m=mid, D=deep cavity
    }
    hits.push(y.toFixed(2)+' '+row.join(''));
  }
  return hits.join('\\n');
})()`));
chrome.kill(); process.exit(0);
