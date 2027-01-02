// The bunker is a room: one door, one gap to fire out of, walls that stop men and bullets.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { ROOM, DECK, into, roomAt, inWall } from '../js/sim/room.js'; import { shelterOf, shutTo } from '../js/sim/shelter.js'; import { wayOf } from '../js/sim/climb.js'; import { STRUCTS, NIGHTS, SKIES } from '../js/sim/data.js';

const field = () => { const s = new Sim({ seed: 11, plain: true }); s.waves = []; s.soldiers.length = 0; s.vehicles.length = 0; s.phase = 'night'; s.phaseT = s.len = 1e5; const b = s.structs.find((q) => q.k === 'casemate'); s.step(DT); return [s, b]; };
const man = (s, b, i = 2, k = 'rifle') => { const p = s.posts.filter((q) => q.s === b)[i], m = s._soldier(k, p.x, p.z); m.post = p; p.by = m.id; m.at = true; m.room = b; m.y = p.y; m.yaw = p.yaw; return m; };
const hero = (s, m) => { s._release(m); m.hero = true; s.hero = m; s.input = { yaw: m.yaw, pitch: 0, tap: {} }; return m; };
const foe = (s, b, x, z) => { const [a, c] = place(b, x, z), q = spawnMonster(s, 'drowned', a, c); q.rise = -1; q.out = true; return q; };

test('every man in a bunker sees out of the gap, to the front and well to both sides', () => {
  const [s, b] = field(), P = s.posts.filter((p) => p.s === b); assert.equal(P.length, 3);
  for (const p of P) { const [a, c] = into(b, p.x, p.z), G = STRUCTS.casemate.gunAt, [x, z] = p.crew === 0 ? place(b, G[0], G[2]) : [p.x, p.z]; assert.equal(roomAt(s, p.x, p.z), b); assert.ok(!inWall(b, p.x, p.z, 0.3), `${a} ${c}`); for (const w of [-0.75, -0.4, 0, 0.4, 0.75]) { const [u, v] = place(b, a + Math.sin(w) * 50, c + Math.cos(w) * 50); assert.equal(s.wallAt(x, p.y + 1.3, z, u, b.y + 1, v), 2, `post ${p.crew} at ${w}`); } }
});
test('no bullet leaves a bunker through its walls, its roof or its shut door', () => {
  const [s, b] = field(), y = b.y + 1.42, R = ROOM.casemate, [x, z] = place(b, 0, 0); for (const [u, v, h] of [[30, 0, 1], [-30, 0, 1], [0, -30, 1], [20, -20, 1], [1.27 * 2, -30, 1.3], [2, 6, 40], [0, 8, -20]]) { const [p, q] = place(b, u, v); assert.ok(s.wallAt(x, y, z, p, b.y + h, q) < 1, `${u} ${v} ${h}`); }
  const [dx, dz] = place(b, 1.27, 0), [ox, oz] = place(b, 1.27, -12); assert.ok(s.wallAt(dx, y, dz, ox, y, oz) < 1); b.ajar = 1; assert.equal(s.wallAt(dx, y, dz, ox, y, oz), 2); assert.ok(R.gap.head - R.gap.sill > 0.8);
});
test('men in a bunker fire at what is in front of it and never at what is behind it', () => {
  const [s, b] = field(), m = man(s, b); foe(s, b, 0, -6); s.lightAt = () => 1; for (let i = 0; i < 40; i++) s.step(DT); assert.ok(!m.target, 'through the back wall'); foe(s, b, 2, 25); for (let i = 0; i < 30; i++) s.step(DT); assert.ok(m.target); assert.ok(into(b, m.target.x, m.target.z)[1] > 2);
});
test('soldiers go in and out of a bunker by the door', () => {
  const [s, b] = field(), m = s._soldier('rifle', ...place(b, -1, 12)), P = s.posts.filter((p) => p.s === b); const cross = []; let was = null;
  const go = (x, z, n) => { s.order([m], x, z); for (let i = 0; i < n; i++) { s.step(DT); const [a, c] = into(b, m.x, m.z), now = Math.abs(a) < 3.1 && c > -2.6 && c < 2.15; if (was != null && now !== was) cross.push([a, c]); was = now; } };
  go(P[1].x, P[1].z, 400); assert.equal(m.room, b); assert.ok(Math.abs(m.y - b.y - ROOM.casemate.floor) < 0.05); go(...place(b, 0, 24), 500); assert.equal(m.room, null); assert.equal(cross.length, 2); for (const [a, c] of cross) { assert.ok(a > 0.5 && a < 2.05, `at ${a}`); assert.ok(c < -2.4); }
});
test('the player cannot walk through its walls, only through the door', () => {
  const [s, b] = field(), m = hero(s, man(s, b)); for (const w of [0, Math.PI / 2, -Math.PI / 2, 2.4, -2.4]) { [m.x, m.z] = place(b, -0.4, -0.4); Object.assign(s.input, { yaw: b.yaw + w, mx: 0, mz: 1 }); for (let i = 0; i < 60; i++) s.step(DT); assert.equal(m.room, b, `out at ${w}`); assert.ok(Math.abs(m.y - b.y - 0.12) < 0.05); }
  [m.x, m.z] = place(b, 1.27, -1.2); s.input.yaw = b.yaw + Math.PI; for (let i = 0; i < 40; i++) s.step(DT); assert.equal(m.room, null); assert.ok(into(b, m.x, m.z)[1] < -3);
  s.input.yaw = b.yaw; for (let i = 0; i < 50; i++) s.step(DT); assert.equal(m.room, b, 'and back in');
});
test('inside he is as safe as any of them, but not on the threshold with the door open', () => {
  const [s, b] = field(), m = hero(s, man(s, b)); s.input.mz = 0; s.step(DT); const q = foe(s, b, 1.27, -3.5); assert.equal(shelterOf(m), b); assert.ok(shutTo(b, q, m)); [m.x, m.z] = place(b, 1.27, -1.9); for (let i = 0; i < 12; i++) s.step(DT); assert.ok(b.ajar > 0.5); assert.ok(!shutTo(b, q, m)); m.hero = false; assert.ok(shutTo(b, q, m));
});
test('taking over a man on a tower leaves him up there, and he comes down by the stairs, not in a leap', () => {
  const [s] = field(), t = s._put('tower', -70, 10, Math.PI / 2, 1); s._restruct(); const m = man(s, t, 0); m.room = null; hero(s, m); m.deck = t; Object.assign(s.input, { mz: 1, mx: 0 }); for (let i = 0; i < 40; i++) s.step(DT); assert.ok(Math.abs(m.y - t.y - DECK.tower.y) < 0.01); assert.ok(Math.abs(into(t, m.x, m.z)[1]) <= 1.21);
  s.input.mz = 0; s.input.tap.use = true; s.step(DT); s.step(DT); assert.equal(m.deck, t, 'a key does not take him down'); const P = wayOf(s, t).P, to = (q) => { s.input.yaw = Math.atan2(q.x - m.x, q.z - m.z); }; s.input.mz = 1;
  for (let i = 0; i < 200 && !m.stair; i++) { to(i % 24 < 12 ? P.at(-1) : P.at(-2)); s.step(DT); } assert.ok(m.stair, 'on the stairs'); let big = 0, n = 0, y = m.y; for (; n < 900 && m.stair; n++) { s.input.yaw = m.stair.yaw + Math.PI; s.step(DT); big = Math.max(big, Math.abs(m.y - y)); y = m.y; } assert.equal(m.deck, null); assert.ok(n * DT > 4, `${n * DT} s`); assert.ok(big < 0.3, `${big} m in one step`); assert.ok(Math.abs(m.y - s.map.height(m.x, m.z)) < 0.05);
});
test('fog lies on the sea every night, but only on some nights over the beach', () => {
  for (const [n, N] of NIGHTS.entries()) { const s = new Sim({ seed: 2 }); s.night = n; s.beginPrep(); s.startNight(); s.phaseT = s.len * 0.5; s.step(DT); assert.ok(SKIES[N.sky].bank, N.sky); assert.ok(s.fogAt(110, 0) > 0.7, `night ${n + 1}`); assert.equal(s.fogAt(30, 0) > 0.5, !!SKIES[N.sky].ashore, `night ${n + 1} beach`); }
});
