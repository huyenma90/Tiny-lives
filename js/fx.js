// Shared consequences used by the events.
import * as S from './sim.js';
export { join } from './crew.js';

export const bar = (t, f, hp) => {
  const i = Math.max(1, Math.min(S.FLOORS - 1, Math.round(f)));
  t.barrier[i] = Math.min(130, t.barrier[i] + hp);
  return i;
};
export const trust = (t, d) => { t.trust = Math.max(0, Math.min(100, t.trust + d)); };
export const intel = (t, d) => { t.intel = Math.max(0, Math.min(100, t.intel + d)); };
export const supplies = (t, d) => { t.supplies = Math.max(0, Math.min(100, t.supplies + d)); };
export const aware = (g, t, share, from = 0) => {
  for (const p of t.people) if (p.f >= from && g.rng.chance(share)) p.aware = true;
};
export const evac = (t, floor) => { t.safeFloor = Math.max(t.safeFloor, Math.min(7, floor)); };
/** Move up to n people straight up to a floor, slowest left behind last. */
export const rescue = (g, t, from, n, to) => {
  const list = t.people.filter((p) => S.alive(p) && !p.guest && p.f <= from).slice(0, n);
  for (const p of list) { p.f = Math.min(8, to); p.u = g.rng.int(0, 2); p.x = S.UNIT_X[p.u]; p.aware = true; }
  return list.length;
};
export const biteSome = (g, t, n, pred = () => true) => {
  const pool = t.people.filter((p) => p.state === 'ok' && !p.busy && p.key !== 'na' && pred(p));
  for (let i = 0; i < n && pool.length; i++) {
    S.bite(t, pool.splice(g.rng.int(0, pool.length - 1), 1)[0], g.rng, g.now);
  }
};
export const killSome = (g, t, n, pred = () => true) => {
  const pool = t.people.filter((p) => S.alive(p) && !p.busy && p.key !== 'na' && p.key !== 'duy' && pred(p));
  for (let i = 0; i < n && pool.length; i++) S.kill(t, pool.splice(g.rng.int(0, pool.length - 1), 1)[0]);
};
export const isolate = (t, all = true) => {
  let n = 0;
  for (const p of t.people) if (p.state === 'bitten' && !p.quarantined && !p.guest && (all || !p.hidden)) { p.quarantined = true; p.hidden = false; n++; }
  return n;
};
export const cure = (t, p) => { if (p && p.state === 'bitten') p.turnAt += 60; };
export const lure = (t, min) => { t.lure = Math.max(t.lure, min); };
export const learn = (g, t, floors) => g.learn(t, floors);
export const ALL = [...Array(S.FLOORS).keys()];
