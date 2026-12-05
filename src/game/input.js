// Keys and mouse to abstract commands. The session decides what is listening.

import { CMD, emptyHeld } from '../sim/inputs.js';
import { MIC, TUNER } from '../data/balance.js';

const HOLD_KEYS = { KeyT: 'feedback', Space: 'bolt', KeyH: 'breath' };
const LOOK = { yaw: [-1.15, 1.15], pitch: [-0.5, 0.42] };
const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

export function createInput({ canvas, settings, session }) {
  const down = new Set();
  const latched = { feedback: false, bolt: false, breath: false };
  const look = { yaw: 0, pitch: 0 };
  let drag = null;          // 'tuner' | 'mic' | 'door' | 'look'
  let expectUnlock = false;

  function release() {
    down.clear();
    latched.feedback = latched.bolt = latched.breath = false;
    drag = null;
  }

  function lock() {
    if (document.pointerLockElement === canvas) return;
    try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* not available */ }
  }
  function unlock() {
    if (document.pointerLockElement) { expectUnlock = true; document.exitPointerLock(); }
  }

  function key(e) {
    const night = session.night;
    if (e.code === 'Escape' && !e.repeat) { session.escape(); return; }
    if (!session.playing || !night) return;
    const s = night.s;
    const code = e.code;
    if (code === 'Tab' || code === 'Space') e.preventDefault();
    if (e.repeat) return;
    const digit = /^Digit([1-9])$/.exec(code)?.[1];

    if (s.phase === 'duel') {
      if (code === 'KeyM') session.command({ type: CMD.MONITOR });
      else if (code === 'KeyX') session.command({ type: CMD.TRANSMIT });
      else if (digit && digit <= 4) session.hud.useSlot(night, digit - 1);
      return;
    }
    if (s.phase === 'modpick') {
      if (digit && s.modOptions[digit - 1]) session.command({ type: CMD.PICK_MOD, id: s.modOptions[digit - 1] });
      return;
    }

    if (HOLD_KEYS[code] && settings().holdToggle) { latched[HOLD_KEYS[code]] = !latched[HOLD_KEYS[code]]; return; }
    down.add(code);
    switch (code) {
      case 'KeyK': session.command({ type: CMD.KNOCK }); break;
      case 'KeyR': session.command({ type: CMD.RECORD }); break;
      case 'KeyP': session.command({ type: CMD.PLAY }); break;
      case 'KeyF': session.interact(); break;
      case 'KeyL': session.command({ type: CMD.LAMP }); break;
      case 'Tab':
        session.hud.toggleRack();
        // fumbling with the rack is an action too
        session.command({ type: CMD.SELECT, slot: night.tapes.s.selected });
        break;
      case 'ArrowUp': case 'ArrowDown':
        session.command({ type: CMD.SELECT, slot: night.tapes.s.selected + (code === 'ArrowUp' ? -1 : 1) });
        break;
      default:
        if (digit && digit <= 7 && session.hud.rackOpen) session.command({ type: CMD.SELECT, slot: digit - 1 });
    }
  }

  addEventListener('keydown', key);
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  canvas.addEventListener('mousedown', () => {
    if (!session.playing) return;
    lock();
    const night = session.night;
    const type = session.hovered;
    if (night?.s.phase !== 'shift') { drag = 'look'; return; }
    if (type === 'tuner' || type === 'mic' || type === 'door') drag = type;
    else {
      drag = 'look';
      if (type === 'desk' || type === 'pipes') session.command({ type: CMD.KNOCK });
      else if (type === 'recorder') session.command({ type: CMD.RECORD });
      else if (type === 'radio' || type === 'trash') session.interact();
    }
  });
  addEventListener('mouseup', () => { drag = null; });
  addEventListener('mousemove', (e) => {
    const locked = document.pointerLockElement === canvas;
    if (!session.playing || (!locked && !drag)) return;
    const night = session.night;
    if (drag === 'tuner') session.command({ type: CMD.SET_FREQ, freq: night.s.freq + e.movementX * (TUNER.fineSpeed / 80) });
    else if (drag === 'mic') session.command({ type: CMD.SET_AIM, azimuth: night.s.azimuth + e.movementX * (MIC.speed / 300) });
    else if (drag !== 'door') {
      look.yaw = clamp(look.yaw - e.movementX * 0.0016, LOOK.yaw);
      look.pitch = clamp(look.pitch - e.movementY * 0.0016, LOOK.pitch);
    }
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) return;
    if (expectUnlock) { expectUnlock = false; return; }
    if (session.playing) session.pause();
  });

  return {
    look,
    release, lock, unlock,
    get dragging() { return drag; },
    reset() { release(); look.yaw = 0; look.pitch = 0; },
    held() {
      const h = emptyHeld();
      h.tune = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
      h.fine = down.has('ShiftLeft') || down.has('ShiftRight');
      h.rotate = (down.has('KeyE') ? 1 : 0) - (down.has('KeyQ') ? 1 : 0);
      h.feedback = latched.feedback || down.has('KeyT');
      h.bolt = latched.bolt || down.has('Space') || drag === 'door';
      h.breath = latched.breath || down.has('KeyH');
      return h;
    },
    // a latched burst lets go once it has fired
    afterBurst() { latched.feedback = false; },
  };
}
