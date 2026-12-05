// How a night ends badly. Darkness, a silhouette, noise. No gore.

import { audio } from '../audio/engine.js';
import * as sfx from '../audio/sfx.js';
import { speak, playLine } from '../audio/voice.js';
import { LINES } from '../game/script.js';

export function createJumpscare({ camera, refs, studio, lighting, sceneView, handheld, overlay, settings }) {
  let run = null;

  function lunge(level) {
    const f = refs.figure;
    for (const m of f.userData.body) m.visible = true;
    const dir = camera.getWorldDirection(camera.position.clone());
    dir.y = 0;
    dir.normalize();
    f.position.copy(camera.position).addScaledVector(dir, 0.62);
    f.position.y = camera.position.y - 1.72;
    f.rotation.y = Math.atan2(-dir.x, -dir.z);
    f.visible = true;
    f.userData.glow.userData.strength = 3.2;
    lighting.kill();
    handheld.drop();
    if (level === 'full') {
      sfx.doorBurst();
      sfx.noiseScream();
      sceneView.shake = 1.4;
      sceneView.glitch(1);
      overlay.flash(settings().reducedFlashing ? 0.25 : 1);
    } else {
      sfx.sting(0.8);
      if (!settings().reducedFlashing) sceneView.glitch(0.5);
    }
  }

  return {
    start(cause) {
      const level = settings().scare;
      audio.setScareLevel(level === 'full' ? 1 : level === 'reduced' ? 0.25 : 0);
      sceneView.shake = 0;
      studio.caller.visible = false;
      overlay.blackout(false, 0);
      // dead air gets a moment of bare room before anything happens
      const lead = cause === 'deadair' ? 1.8 : cause === 'visitor' || cause === 'powerout' ? 0.55 : 0.25;
      run = { t: 0, lead, level, struck: false, dark: false, spoke: false };
      if (cause === 'visitor' || cause === 'powerout') {
        refs.dpanel.position.x += 0.32;
        sfx.doorCreak(-8, 0);
        lighting.setStress(1);
      }
      if (level === 'off') overlay.blackout(true, 1.6);
    },
    // returns true once the screen can move on
    update(dt) {
      if (!run) return false;
      run.t += dt;
      if (!run.struck && run.t >= run.lead) {
        run.struck = true;
        if (run.level !== 'off') lunge(run.level);
        else lighting.kill();
      }
      const black = run.lead + (run.level === 'off' ? 1.4 : 1.5);
      if (!run.dark && run.t >= black) {
        run.dark = true;
        overlay.blackout(true, 0.12);
        audio.setScareLevel(0);
      }
      if (!run.spoke && run.t >= black + 0.7) {
        run.spoke = true;
        const line = LINES.x_door;
        playLine('x_door', { timbre: 'X', gain: 0.8 }).then((len) => { if (!len) speak(line.text, { timbre: 'X', rate: 0.7 }); });
      }
      if (run.t < black + 2.4) return false;
      run = null;
      return true;
    },
    cancel() { run = null; audio.setScareLevel(1); },
  };
}
