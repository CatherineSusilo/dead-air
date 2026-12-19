// Menu cards. M3: title, pause, flat cleared. START / CONTINUE / FLATS / SETTINGS arrive with M6.
const root = () => document.getElementById('menu');

export function showMenu(title, lines, buttons) {
  const r = root();
  r.innerHTML = '';
  const h = document.createElement('h1'); h.textContent = title; r.appendChild(h);
  for (const t of lines) { const s = document.createElement('small'); s.textContent = t; r.appendChild(s); }
  for (const [label, fn] of buttons) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; r.appendChild(b); }
  r.classList.add('on');
}
export const hideMenu = () => root().classList.remove('on');
