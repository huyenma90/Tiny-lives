// Nobody stands in another man, in a vehicle or before the door of an aid station, and nobody treads on the spot before somebody who stands in his way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js';
import { HQ } from '../js/sim/map.js';
import { CREW, goTo, newVehicle } from '../js/sim/soldiers.js';
import { fall } from '../js/sim/medic.js';
import { inCar } from '../js/sim/solid.js';

const quiet = () => { const s = new Sim({ seed: 9, plain: true }); s.waves = []; s.soldiers.length = 0; s.vehicles.length = 0; s.hold = true; s.doom.man = s.doom.car = 0; return s; };
const run = (s, sec, fn, every = 1) => { for (let i = 0; i < sec / DT; i++) { s.step(DT); s.events.length = 0; if (i % every === 0 && fn?.(i * DT)) return true; } return false; };
const on = (s, k, x, z) => { const m = s._soldier(k, x, z); m.order = { x, z, cx: x, cz: z }; return m; };
const closest = (L) => { let d = 9; L.forEach((a, i) => L.slice(i + 1).forEach((b) => { if (Math.abs(a.y - b.y) < 1.2) d = Math.min(d, Math.hypot(a.x - b.x, a.z - b.z)); })); return d; };
const car = (s, k, x, z) => { const v = newVehicle(s, k, x, z); v.home = [x, z]; s.vehicles.push(v); for (let i = 0; i < CREW; i++) { const m = s._soldier('rifle', x, z); m.ride = v; m.up = m.inside = true; v.crew.push(m); } return v; };

test('men who come to stand in one place spread out', () => {
  const s = quiet(); s.posts.length = 0; const L = Array.from({ length: 6 }, (_, i) => s._soldier('rifle', HQ.x + 60 + i * 0.05, 30)); s._restruct = () => {}; s.posts = []; run(s, 12); assert.ok(closest(L.filter((m) => !m.moving)) > 0.6, closest(L).toFixed(2));
});
test('every stretcher team waits in a place of its own, and the healed do not block the door', () => {
  const s = quiet(); s.tech.aid = 1; const X = HQ.x + 70, T = [7, 13].map((z) => s._put('aid', X, z, Math.PI / 2, 1)); s._restruct(); for (let n = 0; n < 7; n++) for (const j of [0, 1]) s._soldier('medic', X + 22 - n * 3, -12 + n * 5 + j, { team: 900 + n });
  for (let i = 0; i < 5; i++) { const m = s._soldier('rifle', X + 9, 10); fall(s, m, 0); m.dead = true; m.hp = 1; m.bed = T[i % 2]; m.care = 17 - i; } const M = s.soldiers.filter((m) => m.k === 'medic'); run(s, 30); assert.ok(M.every((m) => !m.goal), 'all of them are there'); assert.ok(closest(M) > 1, closest(M).toFixed(2));
  const up = s.soldiers.filter((m) => m.k === 'rifle' && !m.dead); assert.equal(up.length, 5); for (const t of T) for (const m of up) { const [x, z] = place(t, 0, 6.3); assert.ok(m.moving || Math.hypot(m.x - x, m.z - z) > 1, 'the doorway is free'); }
});
test('a man goes round a row of others who stand in his way', () => {
  const s = quiet(), X = HQ.x + 60; for (let i = 0; i < 4; i++) on(s, 'rifle', X, 29.2 + i * 0.52).daze = 1e9; const m = s._soldier('smg', X + 6, 30); m.thinkT = 1e9; run(s, 0.1); goTo(s, m, X - 6, 30); assert.ok(run(s, 8, () => Math.hypot(m.x - X + 6, m.z - 30) < 1.5), `${m.x - X} ${m.z}`);
});
test('a man goes round a tank that stands in his way, never through it', () => {
  const s = quiet(), X = HQ.x + 60, v = car(s, 'tiger', X, 30); run(s, 1); const m = on(s, 'rifle', v.x - 8, v.z + 0.3); run(s, 0.1); m.order = { x: v.x + 9, z: v.z, cx: v.x + 9, cz: v.z }; let in_ = 0; const there = run(s, 12, () => { if (inCar(s, m.x, m.z, 0.15)) in_++; return Math.hypot(m.x - v.x - 9, m.z - v.z) < 1.5; }); assert.equal(in_, 0); assert.ok(there, `${m.x - v.x} ${m.z - v.z}`);
});
test('men step aside for a tank that comes along, and it does not run them over', () => {
  const s = quiet(), X = HQ.x + 50, v = car(s, 'panzer', X, 30), L = [9, 11, 13, 15].map((d, i) => on(s, 'rifle', X + d, 29.6 + (i % 2) * 0.8)); run(s, 0.5); v.order = { x: X + 40, z: 30 }; let in_ = 0; assert.ok(run(s, 40, () => { for (const m of L) if (inCar(s, m.x, m.z, -0.1)) in_++; return v.x > X + 24; }), `it gets through: ${v.x - X}`); assert.equal(in_, 0); assert.ok(L.every((m) => !m.dead && m.hp === m.max));
});
test('a driver waits for somebody who cannot get up, and no one is left standing in a parked car', () => {
  const s = quiet(), X = HQ.x + 60, v = car(s, 'tiger', X, 30); run(s, 0.5); const m = s._soldier('rifle', v.x + 0.3, v.z + 0.5); m.thinkT = 1e9; m.nurse = { h: null }; run(s, 2); assert.ok(!inCar(s, m.x, m.z, 0.1), 'put out by the nearest side'); assert.ok(Math.hypot(m.x - v.x, m.z - v.z) < 5); m.x = v.x + 7; m.z = v.z; const x0 = v.x; v.order = { x: X + 40, z: 30 }; run(s, 4.5); assert.ok(v.x > x0 + 0.5 && v.x < m.x - v.u.box[1], `it stops before him: ${(v.x - x0).toFixed(1)}`); assert.ok(Math.hypot(m.x - x0 - 7, m.z - v.z) < 1.2, 'he stays where he is'); run(s, 20); assert.ok(v.x > x0 + 12, 'and gets on in the end');
});
test('a tank goes round a wounded man', () => {
  const s = quiet(), X = HQ.x + 50, v = car(s, 'tiger', X, 30), m = s._soldier('rifle', X + 14, 30.2); run(s, 0.5); fall(s, m, 0); m.dead = true; m.hp = 1; v.order = { x: X + 40, z: 30 }; let on_ = 0; assert.ok(run(s, 40, () => { if (inCar(s, m.x, m.z, 0)) on_++; return v.x > X + 24; })); assert.equal(on_, 0);
});
test('vehicles do not take their place on top of a post or before an aid station', () => {
  const s = quiet(); for (const k of ['tiger', 'panzer', 'halftrack']) s.vehicles.push(newVehicle(s, k, HQ.x + 40, -20)); for (const v of s.vehicles) for (const q of s.posts) void [v, q]; for (let i = 0; i < 24; i++) s._soldier('rifle', HQ.x + 42 + (i % 6), -26 + i * 0.7); run(s, 70); let n = 0; for (const v of s.vehicles) { if (v.path || v.hold) continue; n++; for (const p of s.posts) if (!(p.h > 0.5) && p.s?.def.dig == null && !p.shut) assert.ok(Math.hypot(p.x - v.x, p.z - v.z) > 1.5, `${v.k} on a post`); } assert.ok(n > 0);
});
