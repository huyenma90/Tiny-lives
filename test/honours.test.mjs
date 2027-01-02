// Medals and records belong to the player: every slot adds to them, and nothing that happens to a campaign takes them away.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync } from 'node:fs'; import { MEDALS, ROWS, GOAL, honours, looked, held, report } from '../js/honours.js'; import { Sim } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js'; import { LAST } from '../js/sim/data.js';
globalThis.document ??= { documentElement: {} }; const { has } = await import('../js/i18n.js'), KEY = 'tiny-lives-honours', END = LAST + 1;
const fresh = (o = {}) => { const m = new Map(Object.entries(o)); globalThis.localStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k) }; return m; };
const night = (n, o = {}) => ({ night: n, lost: 30, saved: 0, kills: 300 + n * 50, hero: 0, calls: 1, wrecked: 0, tanks: 0, hq: 0.8, falls: 1, clean: 0, sum: n * 30, ace: { v: n * 10, who: 'Otto Weiss', k: 'mg' }, ...o }), won = (r) => held(r, [], 0, 1000);
/** Plays nights from..to as they were reported, and says which medals each brought. */
const run = (from, to, o) => { const L = []; for (let n = from; n <= to; n++) L.push(...won(night(n, o)).medals); return L; };

test('every medal has a place in the case, a picture, and its words in both languages', () => {
  const ids = Object.values(ROWS).flat(); assert.deepEqual([...ids].sort(), Object.keys(MEDALS).sort()); assert.equal(new Set(ids).size, ids.length);
  for (const k of ids) { assert.ok(has(`md.${k}`) && has(`md.${k}.d`), k); assert.ok(existsSync(new URL(`../assets/medals/${k}.webp`, import.meta.url)), `${k}: run tools/medals.mjs`); } for (const r in ROWS) assert.ok(has(`md.row.${r}`), r);
});
test('nights bring their medals once, and the count goes on after the twentieth', () => {
  fresh(); assert.deepEqual(run(1, 9), ['first']); assert.deepEqual(won(night(10)).medals, ['ten']); assert.deepEqual(run(11, END), ['twenty']); let w = won(night(END + 1)); assert.deepEqual(w.medals, ['n21']); assert.deepEqual(w.news, [['far', 21]]); assert.deepEqual(run(22, 31), ['n25', 'n30', 'ace']); assert.equal(honours().far, 31);
  w = won(night(1)); assert.deepEqual(w, { medals: [], news: [] }, 'a second campaign starts quietly'); assert.equal(honours().far, 31, 'and takes nothing away'); assert.deepEqual(won(night(25)).news, [], 'the record stands');
});
test('a night without a man lost, and three in a row', () => {
  fresh(); assert.ok(won(night(2, { lost: 0, clean: 1 })).medals.includes('none')); assert.deepEqual(won(night(3, { lost: 0, clean: 2 })).medals, []); assert.deepEqual(won(night(4, { lost: 0, clean: 3 })).medals, ['streak']);
});
test('each of the others is earned at its mark and not before', () => {
  for (const [k, n, yes, no] of [['late', GOAL.late, { lost: GOAL.few }, { lost: GOAL.few + 1 }], ['stretcher', 5, { saved: GOAL.saved }, { saved: GOAL.saved - 1 }], ['home', END, { sum: GOAL.home - 1 }, { sum: GOAL.home }], ['ace', 9, { ace: { v: GOAL.ace, who: 'A', k: 'mg' } }, { ace: { v: GOAL.ace - 1, who: 'A', k: 'mg' } }], ['hero', 3, { hero: GOAL.hero }, { hero: GOAL.hero - 1 }], ['hq', GOAL.late, { hq: 1 }, { hq: 0.98 }], ['alone', GOAL.alone, { calls: 0 }, { calls: 1 }], ['steel', GOAL.steel, { tanks: GOAL.tanks }, { tanks: GOAL.tanks, wrecked: 1 }], ['never', END, { falls: 0 }, { falls: undefined }], ['myriad', 2, { kills: GOAL.myriad }, { kills: GOAL.myriad - 1 }]]) { fresh(); assert.ok(!won(night(n, no)).medals.includes(k), `${k} too soon`); fresh(); assert.ok(won(night(n, yes)).medals.includes(k), k); if (['late', 'hq', 'alone', 'steel'].includes(k)) { fresh(); assert.ok(!won(night(n - 1, yes)).medals.includes(k), `${k}: a night early`); } }
});
test('a record is told when it beats another campaign, not on every night of the first', () => {
  fresh(); for (let n = 1; n <= END; n++) assert.deepEqual(won(night(n)).news, [], `night ${n}`); assert.deepEqual(won(night(5, { kills: 2000 })).news, [['most', 2000]]); assert.deepEqual(won(night(END, { kills: 1, sum: 400 })).news, [['home', 400]]); assert.deepEqual(won(night(END, { kills: 1, sum: 500 })).news, []); won(night(1, { hero: 15 })); assert.deepEqual(won(night(2, { hero: 30 })).news, [['hero', 30]]);
});
test('what was played before there were medals counts: from the slots and from the mornings seen', () => {
  const s = { v: 2, night: 12, total: { kills: 9000, lost: 200, nights: 12 }, men: [['mg', 0, 0, 0, 0, 'Karl Huber', 310], ['rifle', 0, 0, 0, 0, 'Jan', 4]] }, m = fresh(); let b = honours([null, s, { v: 1, night: 3, men: [] }], 20); assert.equal(b.far, 20); assert.deepEqual([b.nights, b.kills], [15, 9000]); assert.deepEqual(b.ace, { v: 310, who: 'Karl Huber', k: 'mg' }); assert.deepEqual(b.fresh, ['first', 'ten', 'twenty', 'ace']); assert.ok(!b.got.never && !b.got.none, 'nobody knows that any more');
  looked(); b = honours([], 0); assert.deepEqual(b.fresh, []); assert.equal(b.far, 20, 'the slots are empty now, and the book stays'); assert.ok(b.got.twenty); assert.equal(m.size, 1);
});
test('nothing is written for someone who has not held a night, and a damaged book or none at all does not stop the game', () => {
  const m = fresh(); assert.equal(honours([], 0).far, 0); assert.equal(m.size, 0); fresh({ [KEY]: '{broken' }); assert.ok(won(night(1))); globalThis.localStorage = { getItem() { throw new Error(); }, setItem() { throw new Error(); } }; const a = honours().nights; won(night(1)); assert.equal(honours().nights, a + 1, 'kept as long as the page is open');
});
test('the battle counts what the medals ask for, and carries it from night to night', () => {
  const map = buildMap(1944), sim = new Sim({ map }); sim.startNight(); const me = sim.soldiers[0]; me.hero = true; sim._emerge(sim.waves[0]); const foe = sim.monsters[0]; assert.ok(foe, 'one came ashore'); sim.kill(foe, me); assert.equal(sim.stats.hero, 1); me.hero = false;
  sim.gold = 999; assert.equal(sim.call('flare', 20, 0), ''); assert.equal(sim.stats.calls, 1); sim.monsters.length = 0; sim._win(); let r = report(sim); assert.deepEqual([r.night, r.lost, r.hero, r.calls, r.falls, r.clean, r.hq], [1, 0, 1, 1, 0, 1, 1]); assert.equal(r.ace.who, me.name); sim.nextNight(); const next = new Sim({ map: buildMap(1944), save: sim.save() }); assert.equal(next.total.clean, 1); next.startNight(); next.stats.lost = 2; next._win(); assert.equal(next.total.clean, 0, 'someone was lost');
  const old = sim.save(); delete old.total.falls; delete old.total.clean; const o = new Sim({ map: buildMap(1944), save: old }); o.startNight(); o._win(); assert.equal(report(o).falls, undefined, 'a campaign from before this was counted'); assert.equal(report(o).clean, 1);
});
