// Full-screen black and the red flash.
export function createOverlay() {
  const flash = document.getElementById('scare');
  const black = document.getElementById('blackout');
  return {
    blackout(on, fade = 0.45) {
      black.style.transition = `opacity ${fade}s ease`;
      black.style.opacity = on ? '1' : '0';
    },
    flash(strength = 1) {
      flash.style.transition = 'none';
      flash.style.opacity = String(0.7 * strength);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        flash.style.transition = 'opacity 1.6s ease';
        flash.style.opacity = '0';
      }));
    },
  };
}
