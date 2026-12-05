// Placing sounds around the seat with HRTF panners. 0° is the desk, positive
// is to the right, ±180° is behind. Behind sources are also darkened and sent
// further into the room, because headphones confuse front and back.

export const BEHIND_FROM = 110;

export function bearingToPosition(bearing, distance = 1) {
  const r = (bearing * Math.PI) / 180;
  return { x: Math.sin(r) * distance, y: 0, z: -Math.cos(r) * distance };
}

export function place(ctx, { bearing = 0, distance = 1, mono = false, reverbSend = null }) {
  const p = ctx.createPanner();
  p.panningModel = mono ? 'equalpower' : 'HRTF';
  p.distanceModel = 'inverse';
  p.refDistance = 1;
  p.rolloffFactor = 0.6;
  const pos = bearingToPosition(bearing, distance);
  if (p.positionX) {
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
  } else p.setPosition(pos.x, pos.y, pos.z);
  const output = ctx.createGain();
  p.connect(output);
  let input = p;
  if (Math.abs(bearing) > BEHIND_FROM) {
    input = ctx.createBiquadFilter();
    input.type = 'lowpass';
    input.frequency.value = 3500;
    input.connect(p);
    if (reverbSend) {
      const send = ctx.createGain();
      send.gain.value = 0.1;
      output.connect(send).connect(reverbSend);
    }
  }
  return { input, output, panner: p };
}

// turning your head turns the room
export function orientListener(ctx, yaw) {
  const l = ctx.listener;
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  if (l.forwardX) {
    const t = ctx.currentTime;
    l.forwardX.setTargetAtTime(fx, t, 0.02);
    l.forwardZ.setTargetAtTime(fz, t, 0.02);
    l.upY.value = 1;
  } else l.setOrientation(fx, 0, fz, 0, 1, 0);
}
