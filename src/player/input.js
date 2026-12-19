// Raw input: held keys, one-frame presses, mouse deltas, wheel, buttons.
export const input = {
  keys: new Set(), pressed: new Set(), mouse: { dx: 0, dy: 0 }, wheel: 0,
  buttons: new Set(), clicked: new Set(),
  held: (c) => input.keys.has(c),
  hit: (c) => input.pressed.has(c),
  endFrame() { input.pressed.clear(); input.clicked.clear(); input.mouse.dx = input.mouse.dy = 0; input.wheel = 0; },
};

export function bindInput(el) {
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (!e.repeat) input.pressed.add(e.code);
    input.keys.add(e.code);
  });
  addEventListener('keyup', (e) => input.keys.delete(e.code));
  addEventListener('blur', () => { input.keys.clear(); input.buttons.clear(); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('mousedown', (e) => { input.buttons.add(e.button); input.clicked.add(e.button); });
  addEventListener('mouseup', (e) => input.buttons.delete(e.button));
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement !== el) return;
    input.mouse.dx += e.movementX; input.mouse.dy += e.movementY;
  });
  el.addEventListener('wheel', (e) => { input.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
}
