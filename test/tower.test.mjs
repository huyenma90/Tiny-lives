// The watch tower: men climb it step by step, shoot farther and truer up there, and can only be harmed by bringing it down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { reach } from '../js/sim/soldiers.js';
import { shelterOf, shutTo } from '../js/sim/shelter.js';
import { UNITS } from '../js/sim/data.js';
import { doorstep, stepClimb } from '../js/sim/climb.js';

const field = (k = 'tower') => { const s = new Sim({ seed: 11, plain: true }); s.waves = []; s.soldiers.length = 0; s.vehicles.length = 0; s.phase = 'night'; s.phaseT = s.len = 1e5; const t = s._put(k, -90, 10, Math.PI / 2, 1); s._restruct(); s.step(DT); return [s, t]; };
const run = (s, sec, fn) => { for (let i = 0; i < sec / DT; i++) { s.step(DT); fn?.(); s.events.length = 0; } };
const up = (s, t, kinds = ['rifle', 'mg']) => { const L = kinds.map((k, i) => s._soldier(k, -104 - i, 10 + i)); s.order(L, t.x, t.z); run(s, 34); return L; };

test('men climb a tower and an anti-aircraft tower step by step, up and down', () => {
  for (const [k, h] of [['tower', 8.6], ['flaktower', 3.4]]) {
    const [s, t] = field(k), m = s._soldier('rifle', -106, 10); s.order([m], t.x, t.z); let big = 0, y = m.y, steps = 0; const look = () => { big = Math.max(big, Math.abs(m.y - y)); y = m.y; if (m.stair && m.y - t.y > 0.5 && m.y - t.y < h - 0.5) steps++; };
    run(s, 30, look); assert.ok(m.at, `${k}: he is up there`); assert.ok(Math.abs(m.y - t.y - h) < 0.05); assert.ok(steps * DT > h / 2.2, `${k}: ${steps * DT} s on the way`); assert.ok(big < 0.4, `${k}: ${big} m in one step`);
    steps = 0; s.order([m], -120, 40); run(s, 30, look); assert.ok(!m.stair && Math.abs(m.y - s.map.height(m.x, m.z)) < 0.1, `${k}: down again`); assert.ok(steps * DT > h / 2.2); assert.ok(big < 0.4);
  }
});
test('every kind of soldier may go up except mortar men, medics and flamethrowers', () => {
  for (const k of ['rifle', 'smg', 'mg', 'sniper', 'engineer', 'officer', 'flamer', 'mortar', 'medic']) { assert.ok(UNITS[k], k); const [s, t] = field(), m = s._soldier(k, -100, 10); s.order([m], t.x, t.z); run(s, 26); assert.equal(m.post?.s === t && m.at, !['flamer', 'mortar', 'medic'].includes(k), k); }
});
test('an officer climbs like everybody else, and comes down again', () => {
  const [s, t] = field(), m = s._soldier('officer', -106, 10); s.order([m], t.x, t.z); let big = 0, y = m.y; const look = () => { big = Math.max(big, Math.abs(m.y - y)); y = m.y; }; run(s, 30, look); assert.ok(m.at && m.post.s === t); assert.ok(Math.abs(m.y - t.y - 8.6) < 0.05); s.order([m], -120, 40); run(s, 30, look); assert.ok(!m.stair && Math.hypot(m.x + 120, m.z - 40) < 3, `${m.x} ${m.z}`); assert.ok(big < 0.4, `${big} m in one step`);
});
test('up there they reach farther', () => { const [s, t] = field(), [m] = up(s, t, ['rifle']); const far = reach(m, m.arm.d); assert.ok(m.at); m.at = false; assert.ok(far > reach(m, m.arm.d) * 1.3); });
test('nothing harms them before the tower falls: not claws, not flyers, not spit', () => {
  const [s, t] = field(), L = up(s, t); assert.ok(L.every((m) => m.at)); assert.equal(shelterOf(L[0]), t); for (const k of ['drowned', 'mantis', 'ray']) { const q = spawnMonster(s, k, t.x + 3, t.z); q.rise = -1; q.out = true; assert.ok(shutTo(t, L[0], q), k); s.monsters.length = 0; }
  const hp = L.map((m) => m.hp); s.blast(t.x, t.y + 8, t.z, 6, 400, { k: 'spit', foe: 1 }); assert.deepEqual(L.map((m) => m.hp), hp); assert.ok(t.hp < t.max || t.dead);
});
test('when it falls, it falls over with the men on it, and they lie on the ground', () => {
  const [s, t] = field(), L = up(s, t); s.hitStruct(t, 1e6); assert.ok(t.dead); assert.ok(L.every((m) => m.dead || m.down)); s.step(DT); assert.ok(L.every((m) => Math.abs(m.y - s.map.height(m.x, m.z)) < 0.2 && Math.hypot(m.x - t.x, m.z - t.z) < 14)); assert.equal(s.broken.length, 1); assert.ok(s.broken[0].tip != null);
});
test('nothing is built on the foot of its stairs', () => { const [s, t] = field(), d = doorstep(t); s.gold = 1e4; assert.ok(s.canPlace('bags', d.x, d.z)); const [x, z] = place(t, -9, 0); assert.ok(!s.canPlace('bags', x, z), s.canPlace('bags', x, z)); });
test('he may change his mind on the platform, twice if need be', () => {
  const [s, t] = field('flaktower'), m = s._soldier('rifle', -106, 10), [a, , c] = s.posts.filter((p) => p.s === t); s.order([m], t.x, t.z); run(s, 30); assert.ok(m.at); m.order = null; const to = (p) => { m.post = p; m.at = false; m.goal = p && { x: p.x, z: p.z, r: 0.3, p, up: 1 }; };
  m.stair = { s: t, u: 1e3, dir: 1, how: 'w', yaw: 0, i: 1 }; to(c); stepClimb(s, m, DT); to(a); stepClimb(s, m, DT); to(null); for (let i = 0; i < 20 / DT && m.stair; i++) stepClimb(s, m, DT); assert.ok(!m.stair, 'he is down again');
});
