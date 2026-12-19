// Settings: every effect can be switched off. Saved under lotl.v1 (settings).
import { PSX } from '../render/psxMaterial.js';
import { POST } from '../render/post.js';
import { setInternalResolution } from '../render/ordered.js';
import { settings as ctl } from '../player/controller.js';
import { itSettings } from '../it/it.js';
import { smearSettings } from './smear.js';
import { captionSettings } from '../audio/captions.js';
import { readerSettings } from '../audio/reader.js';
import { audio } from '../audio/engine.js';

export const SCHEMA = [
  ['Picture', null],
  ['vertex snap', 'vertexSnap', 'bool', true], ['affine warp', 'affine', 'bool', true], ['dither', 'dither', 'bool', true],
  ['grain', 'grain', 'bool', true], ['scanlines', 'scanlines', 'bool', true], ['barrel and aberration', 'barrel', 'bool', true],
  ['lamp flicker', 'flicker', 'bool', true], ['head bob', 'headBob', 'bool', true],
  ['ink smear strength', 'smear', 'range', 1, 0, 1, 0.1],
  ['resolution', 'resolution', 'select', 240, [[240, '240p'], [360, '360p'], [480, '480p']]],
  ['field of view', 'fov', 'range', 70, 60, 90, 1],
  ['Controls', null],
  ['crosshair dot', 'crosshair', 'bool', true],
  ['sensitivity', 'sensitivity', 'range', 1, 0.3, 2.5, 0.1], ['invert Y', 'invertY', 'bool', false],
  ['clipboard', 'clipboard', 'select', 'hold', [['hold', 'hold'], ['toggle', 'toggle']]],
  ['Sound', null],
  ['master', 'master', 'range', 0.9, 0, 1, 0.05], ['effects', 'effects', 'range', 1, 0, 1, 0.05], ['voices', 'voices', 'range', 1, 0, 1, 0.05],
  ['mono audio', 'mono', 'bool', false], ['reader one', 'voice1', 'bool', true], ['reader two', 'voice2', 'bool', true],
  ['Help', null],
  ['captions', 'captions', 'bool', true], ['caption size', 'captionSize', 'range', 18, 12, 32, 1], ['hints', 'hints', 'bool', true],
  ['slow hunt (60% speed)', 'slowHunt', 'bool', false], ['no-chase (it surfaces but stands still)', 'noChase', 'bool', false],
];

// People who ask their system for reduced motion get gentler defaults (they can turn anything back on).
const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const defaults = () => ({
  ...Object.fromEntries(SCHEMA.filter((r) => r[1]).map((r) => [r[1], r[3]])),
  ...(reducedMotion() ? { headBob: false, smear: 0.3, grain: false } : {}),
});

// hooks: { cam, hints } are owned by main; everything else is a module-level setting.
export function apply(s, hooks = {}) {
  PSX.uSnap.value = +s.vertexSnap; PSX.uAffine.value = +s.affine;
  POST.uDither.value = +s.dither; POST.uGrain.value = +s.grain; POST.uScan.value = +s.scanlines;
  POST.uBarrel.value = +s.barrel; POST.uAberr.value = +s.barrel;
  ctl.headBob = s.headBob; ctl.sensitivity = 0.0022 * s.sensitivity; ctl.invertY = s.invertY;
  smearSettings.strength = s.smear;
  const h = { 240: 240, 360: 360, 480: 480 }[s.resolution] ?? 240; setInternalResolution((h * 4) / 3, h);
  if (hooks.cam) { hooks.cam.fov = s.fov; hooks.cam.updateProjectionMatrix(); }
  for (const w of ['master', 'effects', 'voices']) { audio.vol[w] = s[w]; if (audio.ctx) audio.setVolume(w, s[w]); }
  audio.mono = s.mono; audio.setMono(s.mono);
  readerSettings.voice1 = s.voice1; readerSettings.voice2 = s.voice2;
  captionSettings.enabled = s.captions; captionSettings.size = s.captionSize;
  if (hooks.hints) hooks.hints.enabled = s.hints;
  itSettings.slow = s.slowHunt; itSettings.noChase = s.noChase;
}

// A plain DOM panel built from the schema. onChange(settings) fires on every change.
export function showSettings(root, current, onChange, onBack) {
  root.innerHTML = '';
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;z-index:12;background:rgba(11,13,10,.96);color:#d9d2b8;overflow:auto;padding:24px 0;font-family:"Courier New",monospace';
  const inner = document.createElement('div'); inner.style.cssText = 'width:min(460px,90vw);margin:0 auto;display:flex;flex-direction:column;gap:7px';
  const s = { ...defaults(), ...current };
  for (const [label, key, type, , a, b, c] of SCHEMA) {
    if (!key) { const h = document.createElement('div'); h.textContent = label; h.style.cssText = 'margin-top:14px;letter-spacing:2px;opacity:.7'; inner.appendChild(h); continue; }
    const row = document.createElement('label'); row.style.cssText = 'display:flex;justify-content:space-between;gap:12px;align-items:center';
    row.append(Object.assign(document.createElement('span'), { textContent: label }));
    let inp;
    if (type === 'bool') { inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!s[key]; inp.onchange = () => { s[key] = inp.checked; onChange({ ...s }); }; }
    else if (type === 'range') { inp = document.createElement('input'); inp.type = 'range'; inp.min = a; inp.max = b; inp.step = c; inp.value = s[key]; inp.oninput = () => { s[key] = +inp.value; onChange({ ...s }); }; }
    else { inp = document.createElement('select'); for (const [v, t] of a ?? b) inp.add(new Option(t, v, false, String(v) === String(s[key]))); inp.onchange = () => { s[key] = isNaN(+inp.value) ? inp.value : +inp.value; onChange({ ...s }); }; }
    row.append(inp); inner.appendChild(row);
  }
  const back = document.createElement('button'); back.textContent = 'BACK'; back.style.cssText = 'margin-top:18px;font:inherit;font-size:18px;padding:10px;background:#d9d2b8;color:#2b2f33;border:0;cursor:pointer';
  back.onclick = () => { root.innerHTML = ''; onBack(); };
  inner.appendChild(back); box.appendChild(inner); root.appendChild(box);
}
