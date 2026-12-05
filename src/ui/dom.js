export function el(tag, cls, parent, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  parent?.appendChild(n);
  return n;
}

export function button(label, parent, onClick, cls = 'btn') {
  const b = el('button', cls, parent, label);
  b.type = 'button';
  b.addEventListener('click', (e) => { e.stopPropagation(); onClick(e); });
  return b;
}

export const modifier = (n, cls, on) => n.classList.toggle(cls, !!on);
