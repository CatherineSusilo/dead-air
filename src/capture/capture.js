// ?capture=1   play a fixed seed and record it: REC, then STOP to download.
// ?trailer     a scripted tour of the game, recorded the same way.

import { createRecorder } from './recorder.js';
import { runTrailer } from './trailer.js';
import { button, el } from '../ui/dom.js';

export function run({ trailer }) {
  const da = window.__da;
  const recorder = createRecorder(da);
  const bar = el('div', 'capture-bar', document.body);
  let busy = false;

  const rec = button(trailer ? '▶ PLAY AND RECORD TRAILER' : '● RECORD', bar, async () => {
    if (busy) { await recorder.stop(`dead-air-${da.seed || 'capture'}.webm`); busy = false; rec.textContent = '● RECORD'; return; }
    busy = true;
    await da.session.audioView.unlock();
    if (!trailer) {
      await da.start({ mode: 'short' });
      recorder.start();
      rec.textContent = '■ STOP AND DOWNLOAD';
      return;
    }
    bar.style.display = 'none';
    recorder.start();
    await runTrailer(da);
    await recorder.stop('dead-air-trailer.webm');
    bar.style.display = '';
    busy = false;
    rec.textContent = '▶ PLAY AGAIN';
  });
}
