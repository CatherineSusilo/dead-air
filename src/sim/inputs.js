// Abstract commands, so a person and a bot drive the same simulation.

export const CMD = Object.freeze({
  KNOCK: 'knock',
  RECORD: 'record',
  PLAY: 'play',          // play the selected tape
  SELECT: 'select',      // {slot}
  LOCK: 'lock',          // lock the receiver to the carrier you are on
  LAMP: 'lamp',
  SET_FREQ: 'setFreq',   // {freq} dial drag
  SET_AIM: 'setAim',     // {azimuth} mic drag
  MONITOR: 'monitor',    // duel
  TRANSMIT: 'transmit',  // duel
  ITEM: 'item',          // duel {slot, target}
  PICK_MOD: 'pickMod',   // {id}
});

// Keys that are held. `breath` is stillness, so it never counts as an action.
export const emptyHeld = () => ({ tune: 0, fine: false, rotate: 0, feedback: false, bolt: false, breath: false });

export const angleDiff = (a, b) => {
  let d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};
