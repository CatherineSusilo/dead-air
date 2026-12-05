// Generated music, if scripts/gen-music.mjs has been run. Each track ships
// with a small JSON of bar timings; without one the procedural waltz plays.

import { audio } from '../engine.js';
import { hasAsset } from '../../util/assets.js';

export async function loadMusicTrack(name = 'waltz1') {
  const meta = `audio/music/${name}.json`;
  const file = `audio/music/${name}.mp3`;
  if (!hasAsset(meta) || !hasAsset(file) || !audio.ctx) return null;
  try {
    const info = await (await fetch(meta)).json();
    const buffer = await audio.ctx.decodeAudioData(await (await fetch(file)).arrayBuffer());
    const bars = Math.min(info.bars, Math.floor(buffer.duration / info.barSeconds));
    if (bars < 8) return null;
    // a mixed recording has no separate melody; it plays whole on the backing
    return { name, stems: { backing: buffer, melody: null, organ: null }, barSeconds: info.barSeconds, beats: info.beats, bars };
  } catch (e) {
    console.warn('generated music unavailable', e.message);
    return null;
  }
}
