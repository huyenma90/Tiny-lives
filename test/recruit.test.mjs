// Recruits: with no officer near they take fright at once, do not fire, and run to the command post when they are hit. An officer makes soldiers of them.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT, HQ_YAW } from '../js/sim/sim.js'; import { buildMap, HQ } from '../js/sim/map.js'; import { GREEN } from '../js/sim/data.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { company, nerves, scare } from '../js/sim/morale.js'; import { bolts, officerBy, recruit } from '../js/sim/recruit.js';
const map = buildMap(1944), X = -40;
const field = (seed = 5) => { const s = new Sim({ map, seed, plain: true }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.structs = s.structs.filter((q) => q.k === 'hq'); s._restruct(); s.lightAt = () => 1; s.doom.man = 0; return s; };
const run = (s, t, each) => { for (let i = 0; i < t / DT; i++) { s.step(DT); if (each?.(s)) return i * DT; s.events.length = 0; } return t; };
const beast = (s, x, z) => Object.assign(spawnMonster(s, 'drowned', 20, z), { x, z, out: true, rise: -1, under: false, hp: 1e9, max: 1e9, stun: 1e9 });
/** Hits him until he runs, or so many times. */
const hit = (s, m, times = 40) => { for (let i = 0; i < times && !m.rout; i++) { m.hp = m.max; s.hitMan(m, 20); } return !!m.rout; };

test('a man without a rank is a recruit, unless he came with a trade', () => { for (const [k, is] of [['rifle', 1], ['smg', 1], ['mg', 1], ['flamer', 1], ['sniper', 0], ['mortar', 0], ['engineer', 0], ['officer', 0], ['medic', 0]]) { assert.equal(recruit({ k }), !!is, k); assert.equal(recruit({ k, rank: 0 }), !!is, k); assert.equal(recruit({ k, rank: 1 }), false, k); } });
test('he takes fright sooner than a man with a rank, and with an officer near he does not', () => {
  const fright = (rank, off) => { const s = field(), m = s._soldier('rifle', X, 0); m.rank = rank; if (off) { s._soldier('officer', X - off, 0); s.squads = s.soldiers.filter((o) => o.k === 'officer').map((o) => ({ o, men: [] })); } company(s, m); scare(s, m, 0.2); return m.fear; }, a = fright(0), b = fright(1), c = fright(0, GREEN.near - 2), d = fright(0, GREEN.near + 4);
  assert.ok(Math.abs(a / b - GREEN.fear) < 1e-9, `${a} ${b}`); assert.equal(c, b, 'an officer close by'); assert.equal(d, a, 'too far off'); const s = field(), m = s._soldier('rifle', X, 0), o = s._soldier('officer', X - 5, 0); s.squads = [{ o, men: [] }]; assert.equal(officerBy(s, m), o); o.down = true; assert.equal(officerBy(s, m), null, 'nor one who has fallen himself');
});
test('the mere sight of them coming is too much for most recruits, even side by side, and for none of the men with a rank', () => {
  const froze = (rank, off) => { const s = field(), q = beast(s, X + 9.5, 0), set = Array.from({ length: 6 }, (_, i) => { const m = s._soldier('rifle', X, i * 2.4 - 6); Object.assign(m, { rank, hp: 1e6, max: 1e6, order: { x: X, z: m.z, cx: X, cz: 0 } }); return m; }); if (off) { const o = s._soldier('officer', X - 8, 0); o.order = { x: o.x, z: 0, cx: o.x, cz: 0 }; } const seen = new Set(); run(s, 14, () => { q.x = X + 9.5; q.z = 0; q.stun = 1e9; for (const m of set) if (m.froze) seen.add(m.id); }); return seen.size; };
  const n = froze(0); assert.ok(n >= 3, `${n} of 6`); assert.equal(froze(1), 0); assert.equal(froze(0, true), 0, 'an officer behind them');
});
test('afraid, he crouches and does not fire, until it is right before him or he has calmed down', () => {
  const s = field(), m = s._soldier('rifle', X, 0), q = beast(s, X + 14, 0); m.order = { x: X, z: 0, cx: X, cz: 0 }; m.hp = m.max = 1e6; const shots = (t, each) => { let n = 0; run(s, t, () => { q.x = X + 14; q.z = 0; q.stun = 1e9; each?.(); for (const e of s.events) if (e.t === 'shot') n++; }); return n; };
  const down = shots(12, () => { m.fear = 0.58; m.back = 0; }); assert.equal(m.anim, 'cower'); assert.ok(down < 2, `${down} shots in fear`); m.rank = 1; assert.ok(shots(12, () => { m.fear = 0.58; }) > 4, 'a man with a rank fires all the same'); m.rank = 0; s.sb.fill([m]); nerves(s, m, 14); m.fear = 0.2; assert.ok(shots(3, () => { m.fear = 0.2; }) > 0, 'and so does he once it is over');
});
test('hit, he may run to the command post, is bound up there and comes back', () => {
  const s = field(), m = s._soldier('rifle', X, 0); run(s, 1); let ran = 0; for (let i = 0; i < 400; i++) { const o = { ...m }; if (bolts(s, o)) ran++; } assert.ok(Math.abs(ran / 400 - GREEN.run) < 0.09, `${ran} of 400`); assert.ok(hit(s, m)); m.hp = m.max * 0.5; m.again = 0; const said = []; let near = 1e9, full = 0;
  const t = run(s, 90, () => { const d = Math.hypot(m.x - HQ.x, m.z - HQ.z); near = Math.min(near, d); if (m.hp >= m.max) full ||= d; said.push(m.want); return !m.rout; }); assert.ok(t < 60, `${t} s`); assert.ok(near < 26, `${near.toFixed(1)} m from the command post`); assert.ok(full && full < 30, 'he got his strength back there, not on the way'); assert.ok(said.includes('rout')); const x = m.x; run(s, 20); assert.ok(m.post || m.x > x, 'he goes back to the line');
});
test('an officer on the way stops him, and so does a word from the player', () => {
  const s = field(), m = s._soldier('rifle', X, 0), o = s._soldier('officer', X - 32, 0); o.order = { x: X - 32, z: 0, cx: X - 32, cz: 0 }; run(s, 1.5); assert.equal(m.raw, true); assert.ok(hit(s, m)); const t = run(s, 20, () => !m.rout); assert.ok(t < 8, `${t} s`); assert.ok(m.x > HQ.x + 40, 'well before the command post'); assert.ok(!hit(s, m), 'near him nobody runs');
  const S = field(), a = S._soldier('rifle', X, 0); run(S, 1); assert.ok(hit(S, a)); run(S, 0.5); S.order([a], X, 6); run(S, 1); assert.equal(a.rout, null); assert.equal(a.want, 'fight');
});
test('at a fixed gun, in a bunker, with a rank or in the hands of the player nobody runs', () => {
  const s = field(), put = (k, crew) => { const q = s._put(k, X, k === 'nest' ? -20 : 20, HQ_YAW, 1); s._restruct(); const p = s.posts.find((e) => e.s === q && (crew ? e.crew === 0 : !(e.crew >= 0))), m = s._soldier(crew ? 'mg' : 'rifle', p.x, p.z); Object.assign(m, { post: p, at: true, y: p.y }); p.by = m.id; return m; }, gun = put('nest', 1), roof = put('casemate', 0), old = s._soldier('rifle', X, 0), me = s._soldier('rifle', X, 4); old.rank = 1; me.hero = true; for (const m of [gun, roof, old, me]) { s.sb.fill(s.soldiers); company(s, m); assert.ok(!hit(s, m), m.k); }
  const last = s._soldier('rifle', HQ.x + GREEN.home - 2, 0); company(s, last); assert.ok(last.raw && !hit(s, last), 'he is there already');
});
test('by daylight nobody crouches before the last of them, or the night would never end', () => {
  const s = field(), m = s._soldier('rifle', X, 0), q = beast(s, X + 9, 0); Object.assign(m, { hp: 1e6, max: 1e6, order: { x: X, z: 0, cx: X, cz: 0 } }); const shots = () => { let n = 0; run(s, 20, () => { q.x = X + 9; q.z = 0; q.stun = 1e9; m.fear = 0.6; m.back = 0; for (const e of s.events) if (e.t === 'shot') n++; }); return n; };
  assert.ok(shots() < 3); s.phase = 'dawn'; s.phaseT = 0; assert.ok(shots() > 5); company(s, m); assert.ok(!hit(s, m), 'and nobody runs');
});
test('the next evening nobody is on the run any more', () => { const s = field(), m = s._soldier('rifle', X, 0); run(s, 1); assert.ok(hit(s, m)); m.froze = true; s._win(); s.nextNight(); assert.equal(m.rout, null); assert.equal(m.froze, false); });
