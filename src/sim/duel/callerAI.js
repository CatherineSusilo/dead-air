// The Caller's decisions. It sees only what an honest player could: what it has
// been told, the public odds, both item shelves and the pips.

const WORTH_STEALING = ['splice', 'polarity', 'cell', 'gaffer', 'half', 'eraser'];

export function decide(v, rng) {
  const at = (id) => v.items.indexOf(id);
  const use = (id, target) => ({ type: 'item', slot: at(id), target });
  const has = (id) => at(id) >= 0;

  if (v.pips < v.maxPips && has('cell')) return use('cell');

  if (v.known === true) {
    if (has('half') && !v.half) return use('half');
    if (has('gaffer') && !v.opponentSkipping) return use('gaffer');
    return { type: 'transmit' };
  }
  if (v.known === false) {
    if (has('polarity')) return use('polarity');
    return { type: 'monitor' };
  }

  if (has('splice') && v.p > 0.3 && v.p < 0.7) return use('splice');
  if (has('callin') && v.unheardAhead > 0) return use('callin');
  if (has('fork')) {
    const target = v.opponentItems.findIndex((i) => WORTH_STEALING.includes(i) && (i !== 'cell' || v.pips < v.maxPips));
    if (target >= 0) return use('fork', target);
  }
  if (has('eraser') && v.p >= 0.4 && v.p <= 0.6) return use('eraser');

  let shoot = v.p >= 0.5;
  if (v.p > 0 && v.p < 1 && rng.chance(v.bluff)) shoot = !shoot;
  if (shoot && has('half') && !v.half && v.p >= 0.75) return use('half');
  return { type: shoot ? 'transmit' : 'monitor' };
}
