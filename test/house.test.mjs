// The empty houses near the command post: men go in by the door, up the stairs, and fire out of the windows of three floors.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { ROOM, into, roomAt, inWall, floorIn, levelOf } from '../js/sim/room.js'; import { shelterOf, shutTo } from '../js/sim/shelter.js'; import { goTo } from '../js/sim/soldiers.js'; import { NIGHTS } from '../js/sim/data.js';
const R = ROOM.villa, field = (n = 0) => { const s = new Sim({ seed: 7, plain: true }); s.night = n; s.soldiers.length = 0; s.monsters.length = 0; s.phase = 'night'; s.phaseT = 900; s.queue = []; s.spawns = []; s.step(DT); s.monsters.length = 0; return [s, s.structs.filter((q) => q.k === 'villa')]; };
const postsOf = (s, v) => s.posts.filter((p) => p.s === v), calm = (s) => { s.monsters.length = 0; s.phaseT = 900; };
/** Walks him until he stands still, looking at every step that he is never inside a wall. */
const go = (s, m, x, z, y, t = 60) => { m.order = null; m.thinkT = 1e9; goTo(s, m, x, z, 0.3, y); assert.ok(m.goal, 'there is a way'); for (let i = 0; i < t / DT && Math.hypot(m.x - x, m.z - z) + Math.abs(y == null ? 0 : m.y - y) > 0.5; i++) { calm(s); m.thinkT = 1e9; if (!m.goal) goTo(s, m, x, z, 0.3, y); /* the ways were worked out anew */ s.step(DT); for (const v of s.structs) if (v.k === 'villa' && Math.abs(v.x - m.x) < 6 && Math.abs(v.z - m.z) < 6) assert.ok(!inWall(v, m.x, m.z, 0.12, m.y), `through a wall at ${into(v, m.x, m.z).map((q) => q.toFixed(2))} height ${(m.y - v.y).toFixed(2)}`); } assert.ok(Math.hypot(m.x - x, m.z - z) < 0.5, `arrived: ${Math.hypot(m.x - x, m.z - z).toFixed(2)} m short`); };

test('three houses of three floors stand between the front and the command post, with a window for every man', () => {
  const [s, V] = field(); assert.equal(V.length, 3); for (const v of V) {
    assert.ok(v.x < -130 && v.x > s.hq.x + 20); const P = postsOf(s, v); assert.equal(P.length, 12); assert.deepEqual([0, 1, 2].map((n) => P.filter((p) => levelOf(v, p.y) === n).length), [4, 4, 4]);
    for (const p of P) { const [a, b] = into(v, p.x, p.z); assert.equal(roomAt(s, p.x, p.z), v); assert.ok(!inWall(v, p.x, p.z, 0.3, p.y), `${a} ${b}`); assert.ok(Math.abs(floorIn(v, p.x, p.z, p.y) - p.y) < 1e-6);
      for (const w of [-0.5, -0.25, 0, 0.25, 0.5]) { const x = p.x + Math.sin(p.yaw + w) * 60, z = p.z + Math.cos(p.yaw + w) * 60; const t = s.wallAt(p.x, p.y + 1.3, p.z, x, p.y - 4, z); assert.ok(t === 2 || Math.hypot(x - p.x, z - p.z) * t > 5, `window at ${a.toFixed(1)} ${b.toFixed(1)} floor ${levelOf(v, p.y)} angle ${w}: ${t}`); } }
  }
});
test('its walls, floors and ceilings stop a bullet', () => {
  const [s, [v]] = field(); for (const h of R.levels) { const y = v.y + h + 1.3, [x, z] = place(v, 0, 0.5); for (const [a, b, dy] of [[0, 30, 0], [30, -8, 0], [-30, -9, 0], [0, -30, 0], [2, 3, 20], [2, 3, -20]]) { const [p, q] = place(v, a, b); assert.ok(s.wallAt(x, y, z, p, y + dy, q) < 1, `floor ${h}: ${a} ${b} ${dy}`); } }
});
test('a man goes in by the door, climbs to every window, and comes out by the door again', () => {
  const [s, V] = field(); for (const v of V) { const m = s._soldier('rifle', ...place(v, 6, 14)); const cross = []; let was = null; const st = s.step.bind(s); s.step = (d) => { st(d); if (m.room !== was) { was = m.room; cross.push(into(v, m.x, m.z)); } };
    for (const p of postsOf(s, v)) { go(s, m, p.x, p.z, p.y); for (let i = 0; i < 10; i++) { m.thinkT = 1e9; s.step(DT); } assert.ok(Math.abs(m.y - p.y) < 0.1, `floor ${levelOf(v, p.y)}: at ${(m.y - v.y).toFixed(2)}`); assert.equal(m.room, v); }
    go(s, m, ...place(v, 0, 16)); assert.equal(m.room, null); assert.equal(cross.length, 2, 'once in and once out'); for (const [a, b] of cross) assert.ok(a > R.door.x0 - 0.2 && a < R.door.x1 + 0.2 && b < R.back, `${a} ${b}`); s.step = st; m.dead = true; s.step(DT); }
});
test('a man who changes his mind on the stairs turns round on them or climbs on, and does not step through the rail', () => {
  const [s, [v]] = field(), P = postsOf(s, v), at = (n) => P.find((p) => levelOf(v, p.y) === n); for (const [to, then] of [[2, 0], [2, 1], [1, 2]]) for (const h of [1.2, 2.2, 3.6, 4.9]) { const m = s._soldier('rifle', ...place(v, 2.05, -5)), p = at(to), q = at(then); goTo(s, m, p.x, p.z, 0.3, p.y); for (let i = 0; i < 900 && m.y - v.y < h && m.goal; i++) { calm(s); m.thinkT = 1e9; s.step(DT); if (!m.goal && m.y - v.y < h) goTo(s, m, p.x, p.z, 0.3, p.y); } go(s, m, q.x, q.z, q.y); assert.ok(Math.abs(m.y - q.y) < 0.2, `${to} then ${then} at ${h}`); m.dead = true; s.step(DT); }
});
test('men choose the windows by themselves, one to a window, and a man ordered to the house goes up first', () => {
  const [s, [v]] = field(), men = [...Array(5)].map((_, i) => s._soldier('rifle', ...place(v, -2 + i, 12))); s.order(men, v.x, v.z); for (let i = 0; i < 40 / DT; i++) { calm(s); s.step(DT); }
  assert.ok(men.every((m) => m.at && m.post.s === v), men.map((m) => m.post?.s?.k).join()); assert.equal(new Set(men.map((m) => m.post)).size, 5); assert.ok(men.filter((m) => m.y > v.y + 5).length >= 4, 'the top floor fills first');
});
test('creatures cannot reach them before the house comes down; then it is a heap of stone', () => {
  const [s, [v]] = field(6), p = postsOf(s, v)[0], m = s._soldier('rifle', p.x, p.z); m.post = p; p.by = m.id; m.at = true; m.room = v; m.y = p.y; const q = spawnMonster(s, 'drowned', ...place(v, 0, 6)); assert.equal(shelterOf(m), v); assert.ok(shutTo(v, q, m)); const ray = spawnMonster(s, 'ray', ...place(v, 0, 9)); assert.ok(shutTo(v, ray, m));
  for (let i = 0; i < 400; i++) { s.phaseT = 900; s.step(DT); } assert.equal(m.dead, false); const n = s.structs.length; s.hitStruct(v, 1e5); s.step(DT); assert.ok(!s.structs.includes(v)); assert.equal(s.structs.length, n); const r = s.structs.find((o) => o.k === 'rubble'); assert.ok(r); assert.ok(m.dead || m.down || Math.abs(m.y - s.map.height(m.x, m.z)) < 0.3); assert.equal(m.room, null); assert.equal(s.posts.filter((o) => o.s === r).length, 3);
});
test('the player walks up the stairs with his own feet, and no wall or rail lets him through', () => {
  const [s, [v]] = field(), m = s._soldier('rifle', ...place(v, 2.05, -5)); m.hero = true; s.hero = m; s.input = { yaw: 0, pitch: 0, mx: 0, mz: 0, tap: {} };
  const walk = (a, b, t = 6) => { const [x, z] = place(v, a, b); for (let i = 0; i < t / DT && Math.hypot(m.x - x, m.z - z) > 0.12; i++) { calm(s); s.input.yaw = Math.atan2(x - m.x, z - m.z); s.input.mz = Math.min(1, Math.hypot(m.x - x, m.z - z) * 2); s.step(DT); } s.input.mz = 0; return Math.hypot(m.x - x, m.z - z); };
  assert.ok(walk(2.05, -2.2) < 0.2, 'in'); const xs = (R.stairs.x0 - R.x) / 2, zs = (R.back + R.stairs.z) / 2; for (const n of [1, 2]) { assert.ok(walk(n > 1 ? 1.5 : 1.7, -1.48) < 0.2); assert.ok(walk(xs, -1.48) < 0.2); assert.ok(walk(xs, zs) < 0.2); assert.ok(walk(1.5, zs, 9) < 0.2); assert.ok(Math.abs(m.y - v.y - R.levels[n]) < 0.06, `floor ${n}: ${(m.y - v.y).toFixed(2)}`); }
  for (const [a, b] of [[0, 9], [9, 0.9], [-9, 0.9], [2.05, -9], [0, -2.6]]) { walk(1.5, -1.2); walk(a, b, 3); assert.equal(m.room, v, `out at ${a} ${b}`); assert.ok(Math.abs(m.y - v.y - R.levels[2]) < 0.06, `fell at ${a} ${b}: ${(m.y - v.y).toFixed(2)}`); }
  walk(1.5, -1.2); for (const n of [2, 1]) { assert.ok(walk(1.5, zs) < 0.2); assert.ok(walk(xs, zs, 9) < 0.2); assert.ok(walk(xs, -1.48) < 0.2); assert.ok(walk(1.6, -1.48) < 0.2); assert.ok(Math.abs(m.y - v.y - R.levels[n - 1]) < 0.06); } assert.ok(walk(2.05, -2.3) < 0.2); assert.ok(walk(2.05, -5.5) < 0.2); assert.equal(m.room, null);
});
test('games saved before there were houses get them, and a fallen house stays fallen', () => {
  const s = new Sim({ seed: 7 }), v = s.structs.find((q) => q.k === 'villa'); s.hitStruct(v, 1e5); s.step(DT); const A = new Sim({ seed: 7, save: s.save() }); assert.equal(A.structs.filter((q) => q.k === 'villa').length, 2); assert.equal(A.structs.filter((q) => q.k === 'rubble').length, 1);
  const old = s.save(); old.v = 1; old.structs = old.structs.filter((q) => q[0] !== 'villa' && q[0] !== 'rubble'); const B = new Sim({ seed: 7, save: old }); assert.equal(B.structs.filter((q) => q.k === 'villa').length, 3); assert.ok(NIGHTS.length === 20);
});
