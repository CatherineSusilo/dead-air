// Records picture and sound to a WebM download. The WebGL canvas holds only
// the room, so the on-screen words are painted over it into a second canvas.

const WORDS = '.clock, .stage, .caption, .subtitle.show, .rulecard.show, .action-prompt.show, .duel.show .duel-head span, .duel.show .duel-status, .duel.show .duel-log, #screen.show h1, #screen.show h2, #screen.show .goal, #screen.show .pitch';

function wrap(g, text, width) {
  const lines = [];
  for (const part of text.split('\n')) {
    let line = '';
    for (const word of part.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (g.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

export function createRecorder(da) {
  let media = null, chunks = [], canvas = null;

  function paint() {
    if (!canvas) return;
    const src = da.renderer.domElement;
    const g = canvas.getContext('2d');
    g.drawImage(src, 0, 0, canvas.width, canvas.height);
    const black = Number(getComputedStyle(document.getElementById('blackout')).opacity);
    if (black > 0.01) { g.fillStyle = `rgba(0,0,0,${black})`; g.fillRect(0, 0, canvas.width, canvas.height); }
    if (document.getElementById('screen').classList.contains('show')) {
      g.fillStyle = 'rgba(2,4,2,.86)'; g.fillRect(0, 0, canvas.width, canvas.height);
    }
    const k = canvas.width / innerWidth;
    for (const node of document.querySelectorAll(WORDS)) {
      const r = node.getBoundingClientRect();
      if (!r.width) continue;
      const style = getComputedStyle(node);
      const size = parseFloat(style.fontSize) * k;
      g.font = `${size}px "Courier New", monospace`;
      g.textBaseline = 'top';
      if (node.matches('.caption, .subtitle, .rulecard, .action-prompt')) {
        g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(r.x * k, r.y * k, r.width * k, r.height * k);
      }
      g.fillStyle = style.color;
      wrap(g, node.innerText, r.width * k).forEach((line, i) => g.fillText(line, r.x * k + 6, r.y * k + 5 + i * size * 1.4));
    }
  }

  return {
    start() {
      canvas = document.createElement('canvas');
      canvas.width = Math.min(1920, innerWidth);
      canvas.height = Math.round((canvas.width * innerHeight) / innerWidth);
      da.afterRender = paint;
      const stream = canvas.captureStream(60);
      for (const track of da.audio.tap().getAudioTracks()) stream.addTrack(track);
      const type = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      chunks = [];
      media = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12e6 });
      media.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      media.start(1000);
    },
    async stop(name) {
      if (!media || media.state === 'inactive') return 0;
      await new Promise((res) => { media.onstop = res; media.stop(); });
      da.afterRender = null;
      canvas = null;
      const blob = new Blob(chunks, { type: 'video/webm' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      return blob.size;
    },
  };
}
