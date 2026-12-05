// Generated music, if scripts/gen-music.mjs has been run. Each track ships
// with a small JSON of bar timings; without one the procedural waltz plays.

import { audio } from '../engine.js';
import { hasAsset } from '../../util/assets.js';

export const TRACKS = ['waltz1', 'waltz2', 'waltz3', 'foxtrot1'];

// the first sample of the first downbeat becomes sample zero
function trim(ctx, buffer, seconds) {
  const from = Math.round(seconds * buffer.sampleRate);
  if (from <= 0 || from >= buffer.length) return buffer;
  const out = ctx.createBuffer(buffer.numberOfChannels, buffer.length - from, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(from), c);
  return out;
}

// One record per visit, picked from whichever have been generated.
export async function loadMusicTrack(name) {
  const have = TRACKS.filter((t) => hasAsset(`audio/music/${t}.mp3`) && hasAsset(`audio/music/${t}.json`));
  name ||= have[Math.floor(Math.random() * have.length)];
  if (!name) return null;
  const meta = `audio/music/${name}.json`;
  const file = `audio/music/${name}.mp3`;
  if (!hasAsset(meta) || !hasAsset(file) || !audio.ctx) return null;
  try {
    const info = await (await fetch(meta)).json();
    const buffer = trim(audio.ctx, await audio.ctx.decodeAudioData(await (await fetch(file)).arrayBuffer()), info.offset || 0);
    const bars = Math.min(info.bars, Math.floor(buffer.duration / info.barSeconds));
    if (bars < 8) return null;
    // a mixed recording has no separate melody; it plays whole on the backing
    return { name, stems: { backing: buffer, melody: null, organ: null }, barSeconds: info.barSeconds, beats: info.beats, bars };
  } catch (e) {
    console.warn('generated music unavailable', e.message);
    return null;
  }
}
