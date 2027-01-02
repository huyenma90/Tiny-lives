// Medals and records. They belong to the player and not to a campaign: all three slots add to them, and starting again or erasing a slot takes nothing away.
import { LAST } from './sim/data.js';

const KEY = 'tiny-lives-honours', END = LAST + 1;
/** What has to be reached. Nights are counted as the player counts them, from 1. */
export const GOAL = { late: 10, few: 10, saved: 15, home: 400, ace: 300, hero: 50, alone: 8, steel: 12, tanks: 3, myriad: 50000 };
/** ok(r, b): is it earned, by the night `r` that was just held or by the records `b` as they stand after it. way(b): how far he is, out of how much. */
const reach = (n) => ({ ok: (r, b) => b.far >= n, way: (b) => [b.far, n] });
export const MEDALS = {
  first: reach(1), ten: reach(10), twenty: reach(END), n21: reach(END + 1), n25: reach(25), n30: reach(30),
  none: { ok: (r) => r.lost === 0 }, streak: { ok: (r, b) => b.clean >= 3, way: (b) => [b.clean, 3] }, late: { ok: (r) => r.night >= GOAL.late && r.lost <= GOAL.few }, stretcher: { ok: (r) => r.saved >= GOAL.saved }, home: { ok: (r, b) => b.home != null && b.home < GOAL.home }, ace: { ok: (r, b) => b.ace.v >= GOAL.ace, way: (b) => [b.ace.v, GOAL.ace] },
  hero: { ok: (r, b) => b.hero.v >= GOAL.hero, way: (b) => [b.hero.v, GOAL.hero] }, hq: { ok: (r) => r.night >= GOAL.late && r.hq >= 0.995 }, alone: { ok: (r) => r.night >= GOAL.alone && r.calls === 0 }, steel: { ok: (r) => r.night >= GOAL.steel && r.tanks >= GOAL.tanks && r.wrecked === 0 }, never: { ok: (r) => r.night === END && r.falls === 0 }, myriad: { ok: (r, b) => b.kills >= GOAL.myriad, way: (b) => [b.kills, GOAL.myriad] },
};
/** As they lie in the case: one row for the nights, one for the men, one for the fighting. Each row has a ribbon of its own (tools/medals.html). */
export const ROWS = { night: ['first', 'ten', 'twenty', 'n21', 'n25', 'n30'], men: ['none', 'streak', 'late', 'stretcher', 'home', 'ace'], fight: ['hero', 'hq', 'alone', 'steel', 'never', 'myriad'] };

/** far: the last night held. most, hero: kills in one night, by everyone and by the player himself. clean: nights in a row without a man lost. ace: the soldier with the most kills. home: men lost in twenty nights. kills, nights: of every campaign together. got: the medals. fresh: those he has not looked at yet. */
const blank = () => ({ v: 1, far: 0, most: { v: 0, n: 0 }, hero: { v: 0, n: 0 }, clean: 0, ace: { v: 0 }, home: null, kills: 0, nights: 0, got: {}, fresh: [] });
let mem = null; // without any storage they last as long as the page is open
const read = () => { let s; try { s = localStorage.getItem(KEY); } catch { return mem && structuredClone(mem); } try { const b = JSON.parse(s); return b?.v === 1 ? { ...blank(), ...b } : null; } catch { return null; /* damaged: begin again */ } };
const write = (b) => { mem = structuredClone(b); try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private browsing */ } };
const pin = (b, r, at) => { const L = Object.keys(MEDALS).filter((k) => !b.got[k] && MEDALS[k].ok(r, b)); for (const k of L) { b.got[k] = { n: r.night || null, at }; b.fresh.push(k); } return L; };

/** The medals and records of this machine. The first time it is asked, they are gathered from what was played before there were any: the campaigns in the slots, and how many mornings' finds have been seen. */
export function honours(saves = [], seen = 0, now = Date.now()) {
  const had = read(); if (had) return had; const b = blank(), L = saves.filter(Boolean); b.far = Math.max(seen, 0, ...L.map((s) => s.night)); if (!b.far) return b;
  for (const s of L) { b.nights += s.night; b.kills += s.total?.kills || 0; for (const m of s.men || []) if ((m[6] || 0) > b.ace.v) b.ace = { v: m[6], who: m[5], k: m[0] }; } pin(b, {}, now); write(b); return b;
}
/** He has seen which are new. */
export function looked() { const b = read(); if (b?.fresh.length) { b.fresh = []; write(b); } }

/** What counts of a night that was held, before anything of it is cleared away. */
export function report(sim) {
  const s = sim.stats, T = sim.total, best = sim.soldiers.reduce((a, m) => ((m.kills || 0) > (a?.kills || 0) ? m : a), null);
  return { night: sim.night + 1, lost: s.lost, saved: s.saved, kills: s.kills, hero: s.hero, calls: s.calls, wrecked: s.tanks, tanks: sim.vehicles.filter((v) => v.u.tank && !v.dead).length, hq: sim.hq.hp / sim.hq.max, falls: T.falls, clean: T.clean || 0, sum: T.lost, ace: best && { v: best.kills, who: best.name, k: best.k } };
}
/** A night was held: writes it into the book. Gives back the medals it brought and the records worth telling him about.
 *  In one campaign nearly every night has more kills than the one before, so that is only told when it beats a night as late as this one, from another campaign. */
export function held(r, saves, seen, now = Date.now()) {
  const b = honours(saves, seen, now), was = structuredClone(b), news = [];
  b.nights++; b.kills += r.kills; b.far = Math.max(b.far, r.night); b.clean = Math.max(b.clean, r.clean); if (r.kills > b.most.v) b.most = { v: r.kills, n: r.night }; if (r.hero > b.hero.v) b.hero = { v: r.hero, n: r.night }; if (r.ace && r.ace.v > b.ace.v) b.ace = r.ace; if (r.night === END && r.sum != null && (b.home == null || r.sum < b.home)) b.home = r.sum;
  if (r.night > END && r.night > was.far) news.push(['far', r.night]); if (was.home != null && b.home < was.home) news.push(['home', b.home]); if (b.most.v > was.most.v && was.most.n >= r.night) news.push(['most', b.most.v]); if (was.hero.v && b.hero.v > was.hero.v && b.hero.v >= 20) news.push(['hero', b.hero.v]);
  const medals = pin(b, r, now); write(b); return { medals, news };
}
