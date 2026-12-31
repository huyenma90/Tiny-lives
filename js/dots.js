// Our own side on the small map, in the order in which it is drawn: [x, z, shape, size, colour, how solid].
// Whoever is of the kind picked in the list comes last of all, in gold and with a dark rim, so that nothing covers him; the others step back.
export const BLUE = '#a9d0ea', STEEL = '#7fc6f2', GOLD = '#ffd84a', WHITE = '#fff';
export function dots(sim, kind = null, picked = []) {
  const L = [], top = [], dim = kind ? 0.5 : 1; for (const m of sim.soldiers) if (!m.dead) (m.k === kind ? top : L).push(m.k === kind ? [m.x, m.z, 'dot', 3.6, GOLD, 1] : [m.x, m.z, 'dot', 2.3, BLUE, dim]);
  for (const v of sim.vehicles) if (!v.dead) (v.k === kind ? top : L).push([v.x, v.z, 'box', v.k === kind ? 5 : 4, v.k === kind ? GOLD : STEEL, v.k === kind ? 1 : dim]);
  for (const m of picked) if (!m.dead) top.push([m.x, m.z, m.vehicle ? 'box' : 'dot', m.vehicle ? 4 : 3, WHITE, 1]); return [...L, ...top];
}
