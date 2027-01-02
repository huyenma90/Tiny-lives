// The player's round stops at what it meets: our vehicles, guns and works, in the shape they are seen in.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, place } from '../js/sim/sim.js'; import { strike, shaped, inCar } from '../js/sim/solid.js'; import { stepHero } from '../js/sim/hero.js'; import { STRUCTS, UNITS } from '../js/sim/data.js';
import { spawnMonster } from '../js/sim/monsters.js';
const X = -120, Z = 60;
const field = () => { const s = new Sim({ seed: 5, plain: true }); s.structs = s.structs.filter((q) => Math.hypot(q.x - X, q.z - Z) > 40); s.map.blocks = s.map.blocks.filter((b) => Math.hypot(b.x - X, b.z - Z) > 40); s.monsters.length = 0; s.vehicles.length = 0; s._tall(); return s; };
const car = (s, k, x, z, yaw = 0) => { const v = { k, x, z, y: s.map.height(x, z), yaw, tx: 0, tz: 0, turret: 0, pitch: 0, u: UNITS[k], vehicle: true, hp: 1e4 }; s.vehicles.push(v); return v; };
const work = (s, k, x, z, yaw = 0) => { const q = { k, x, z, y: s.map.height(x, z), yaw, built: 1, hp: 500, max: 500, def: STRUCTS[k], turret: 0 }; s.structs.push(q); return q; };
/** Aims at a point and fires once. Returns what the picture is told about the shot. */
const fire = (s, m, x, y, z) => { const ox = m.x, oy = m.y + 1.62, oz = m.z; s.events.length = 0; s.R = Object.assign(() => 0.5, { range: (a, b) => (a + b) / 2 }); m.fireT = 0; m.recoil = 0; s.input = { yaw: Math.atan2(x - ox, z - oz), pitch: Math.atan2(y - oy, Math.hypot(x - ox, z - oz)), ox, oy, oz, fire: true, tap: {} }; stepHero(s, m, 0.02); return s.events.find((e) => e.t === 'shot'); };
const man = (s, x, z, k = 'rifle') => { const m = s._soldier(k, x, z); m.x = x; m.z = z; m.y = s.map.height(x, z); s.hero = m; return m; };

for (const k of ['halftrack', 'panzer', 'tiger']) test(`a round does not go through a ${k}, from any side, and what is behind it is unharmed`, () => {
  for (const yaw of [0, 0.8, 1.6, 2.7]) { const s = field(), v = car(s, k, X, Z, yaw), m = man(s, X - 9, Z), q = spawnMonster(s, 'drowned', X + 7, Z); q.out = true; q.rise = 9; q.y = s.map.height(q.x, q.z); q.under = 0; const hp = q.hp, e = fire(s, m, X, v.y + 1.1, Z); assert.equal(e.surf, 'steel'); assert.ok(Math.hypot(e.tx - X, e.tz - Z) < 4, `${k} ${yaw}`); assert.ok(e.tx < X + 0.5); assert.equal(q.hp, hp); assert.equal(v.hp, 1e4); }
});
test('over a vehicle the round flies on', () => { const s = field(); const v = car(s, 'halftrack', X, Z), q = strike(s, X - 9, v.y + 2.7, Z, 1, 0, 0, 60); assert.equal(q, null); });
test('every work of ours that is not a plain box has its shape, and stops a round that is aimed at it', () => {
  const at = { bags: 0.5, hedgehog: 0.6, teeth: 0.4, foxhole: 0.15, trench: 0.15, nest: 0.5, mortarpit: 0.35, nebel: 0.35, pak40: 0.8, flak88: 1, flaktower: 2, tower: 0.4, searchlight: 1, lamp: 1.5, dump: 0.5, aid: 1.2, workshop: 1, hangar: 1.5 };
  for (const k in STRUCTS) { const d = STRUCTS[k]; if (['hq', 'villa', 'rubble', 'casemate', 'wire', 'mines'].includes(k)) { assert.ok(!shaped(k), k); continue; } assert.ok(shaped(k), k); let hits = 0; const s = field(), w = work(s, k, X, Z, 0.3); s._tall();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283, lx = ((i % 5) - 2) * 0.2 * d.box[0] * (k === 'lamp' ? 0.1 : 1), [tx, tz] = place(w, k === 'lamp' ? 0 : lx, 0), ox = tx + Math.sin(a) * 14, oz = tz + Math.cos(a) * 14; if (strike(s, ox, w.y + at[k], oz, -Math.sin(a), 0, -Math.cos(a), 26)) hits++; } assert.ok(hits >= (k === 'tower' || k === 'hedgehog' || k === 'lamp' ? 8 : k === 'pak40' || k === 'flak88' || k === 'searchlight' || k === 'workshop' ? 14 : 18), `${k}: ${hits} of 24`); }
});
test('a round goes through barbed wire', () => { const s = field(), w = work(s, 'wire', X, Z); assert.equal(strike(s, X - 8, w.y + 0.5, Z, 1, 0, 0, 20), null); });
test('a man behind his own sandbags fires over them, also when he kneels', () => {
  for (const k of ['bags', 'nest', 'foxhole', 'trench', 'mortarpit']) { const s = field(), w = work(s, k, X, Z, Math.PI / 2), [, pz] = (w.def.posts[0] || [0, -0.8]), [x, z] = place(w, w.def.posts[0][0], pz), g = w.y; for (const h of [1.62, 1.22]) for (const [dy, a] of [[0, 0], [-0.03, 0.3], [0, -0.3]]) { const q = strike(s, x, g + h, z, Math.cos(a), dy, Math.sin(a), 30); assert.equal(q, null, `${k} ${h} ${a}`); } }
});
test('from the platform of a watchtower he sees and fires between the posts', () => {
  const s = field(), w = work(s, 'tower', X, Z, Math.PI / 2); let free = 0; for (let i = -10; i <= 10; i++) { const a = i * 0.06, [x, z] = place(w, 0.5, 0.6); if (!strike(s, x, w.y + 8.6 + 1.62, z, Math.cos(a) * 0.98, -0.2, Math.sin(a) * 0.98, 30)) free++; } assert.ok(free >= 17, `${free} of 21`);
});
test('he cannot walk through a vehicle, but one that has come over him lets him out', () => {
  const s = field(), v = car(s, 'panzer', X, Z), m = man(s, X - 4, Z); s.input = { yaw: Math.PI / 2, mx: 0, mz: 1, tap: {} }; for (let i = 0; i < 200; i++) stepHero(s, m, 0.05); assert.ok(m.x < X - 1.6, `${m.x - X}`); m.x = v.x; for (let i = 0; i < 60; i++) stepHero(s, m, 0.05); assert.ok(!inCar(s, m.x, m.z, 0.3));
});
test('seen from behind his shoulder, what stands between the camera and his back does not catch his rounds', () => {
  const s = field(), w = work(s, 'bags', X - 3, Z, Math.PI / 2), v = car(s, 'halftrack', X + 9, Z), y = w.y + 0.6; assert.ok(strike(s, X - 5, y, Z, 1, 0, 0, 40).d < 3); const q = strike(s, X - 5, y, Z, 1, 0, 0, 40, 5); assert.equal(q.by, v);
});
test('the jet of a flamethrower stops at a vehicle of ours as well', () => {
  const s = field(); car(s, 'panzer', X, Z); const m = man(s, X - 6, Z, 'flamer'), q = spawnMonster(s, 'drowned', X + 5, Z); q.out = true; q.rise = 9; q.y = s.map.height(q.x, q.z); const hp = q.hp; for (let i = 0; i < 20; i++) fire(s, m, X, m.y + 1.2, Z); assert.equal(q.hp, hp);
});
