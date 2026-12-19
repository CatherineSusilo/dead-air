// The credits are the frozen list: a paper sheet of lines, in order. Skippable.
// Team names are not known to the code: fill TEAM in before submitting.
const TEAM = []; // TODO(human): team member names, one per line
const LINES = [
  'LAST ON THE LIST',
  '',
  'made by', ...(TEAM.length ? TEAM : ['the team']),
  '',
  'handwriting', 'the team',
  '',
  'sound', 'procedural, with voices from ElevenLabs', // TODO(human): confirm the plan's attribution wording once generated audio ships
  '',
  'engine', 'three.js (MIT)',
  '',
  'your hands', 'you', 'it',
];

export function showCredits(onDone) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:30;background:#0b0d0a;display:flex;justify-content:center;overflow:hidden;font-family:"Courier New",monospace';
  const sheet = document.createElement('div');
  sheet.style.cssText = 'width:min(420px,80vw);background:#d9d2b8;color:#2b2f33;padding:30px 24px;text-align:left;font-size:18px;line-height:1.9;position:absolute;top:100%;box-shadow:3px 4px 0 #000;transform:rotate(-0.4deg)';
  sheet.innerHTML = LINES.map((l) => `<div style="${l === '' ? 'height:18px' : ''}">${l}</div>`).join('');
  el.appendChild(sheet);
  const skip = document.createElement('div');
  skip.textContent = 'any key to skip'; skip.style.cssText = 'position:fixed;bottom:14px;right:18px;color:#8a8a80;font-size:13px';
  el.appendChild(skip); document.body.appendChild(el);
  const total = 26000, t0 = performance.now(); let done = false;
  const finish = () => { if (done) return; done = true; removeEventListener('keydown', finish); el.remove(); onDone(); };
  const tick = () => {
    if (done) return;
    const k = Math.min(1, (performance.now() - t0) / total), h = sheet.offsetHeight + innerHeight;
    sheet.style.top = `${innerHeight - k * h}px`;
    if (k >= 1) finish(); else requestAnimationFrame(tick);
  };
  addEventListener('keydown', finish); el.addEventListener('click', finish);
  requestAnimationFrame(tick);
}
