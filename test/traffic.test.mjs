// Vehicles among themselves: a hull is never pushed aside, they plan their way round each other, keep their distance and make room.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { HQ } from '../js/sim/map.js';
import { newVehicle, CREW } from '../js/sim/soldiers.js';
import { depth, parking } from '../js/sim/traffic.js';

const quiet = () => { const s = new Sim({ seed: 3 }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; return s; };
const tank = (s, k, x, z, yaw = Math.PI / 2, crew = true) => { const v = newVehicle(s, k, x, z); v.yaw = yaw; v.home = [x, z]; s.vehicles.push(v); if (!crew) { v.empty = true; return v; } if (!v.u.tank) { for (const [f, i] of [['driver', 0], ['gunner', 1]]) { const m = s._soldier('rifle', x, z); Object.assign(m, { ride: v, seat: i, up: true, rideT: 0 }); v[f] = m; } v.men = []; return v; } for (let i = 0; i < CREW; i++) { const m = s._soldier('rifle', x, z); m.ride = v; m.up = m.inside = true; v.crew.push(m); } return v; };
/** Runs, and looks at every step: nobody in anybody else, and nobody moves who does not drive. */
const run = (s, t, each) => { const at = new Map(); for (let i = 0; i < t / DT; i++) { s.step(DT); s.events.length = 0; for (const a of s.vehicles) { for (const b of s.vehicles) if (a.id < b.id) assert.ok(depth(a, b) < 0.01, `${a.k} ${depth(a, b).toFixed(2)} m in ${b.k} after ${(i * DT).toFixed(1)} s`); const w = at.get(a); if (w && !a.path && !a.helm && Math.abs(a.speed) < 0.02) assert.ok(Math.hypot(a.x - w[0], a.z - w[1]) < 0.03, `${a.k} was pushed`); at.set(a, [a.x, a.z]); } if (each?.()) return true; } return false; };
const X = HQ.x + 50, there = (v, x, z, r = 4) => Math.hypot(v.x - x, v.z - z) < r;

test('a tank without a crew is as good as a rock: others stop at it or go round, and it does not budge', () => {
  for (const k of ['panzer', 'tiger', 'halftrack']) { const s = quiet(), v = tank(s, k, X, 30), rock = tank(s, 'panzer', X + 16, 30, 0.2, false); run(s, 0.5); const at = [rock.x, rock.z]; v.order = { x: X + 36, z: 30 }; assert.ok(run(s, 40, () => there(v, X + 36, 30)), `${k} gets round it: ${v.x - X}, ${v.z}`); assert.deepEqual([rock.x, rock.z], at); }
});
test('driven straight into another one by hand, both stand', () => {
  const s = quiet(), v = tank(s, 'tiger', X, 30), o = tank(s, 'panzer', X + 12, 30.5); o.hold = true; run(s, 0.5); const at = [o.x, o.z]; run(s, 8, () => { v.helm = { yaw: Math.PI / 2, go: 1, l: 1 }; }); assert.ok(Math.abs(v.speed) < 0.3, `still ${v.speed.toFixed(1)} m/s`); assert.ok(v.x > X + 3, 'right up to it'); assert.ok(Math.hypot(o.x - at[0], o.z - at[1]) < 0.05);
});
test('two that meet head on pass one another', () => {
  for (const [k, q] of [['panzer', 'panzer'], ['tiger', 'panzer'], ['halftrack', 'tiger']]) { const s = quiet(), a = tank(s, k, X, 30), b = tank(s, q, X + 40, 30, -Math.PI / 2); run(s, 0.5); a.order = { x: X + 40, z: 30 }; b.order = { x: X, z: 30 }; assert.ok(run(s, 60, () => there(a, X + 40, 30, 12) && there(b, X, 30, 12)), `${k} at ${(a.x - X).toFixed(0)}, ${a.z.toFixed(0)}, ${q} at ${(b.x - X).toFixed(0)}, ${b.z.toFixed(0)}`); }
});
test('where two ways cross, one of them waits', () => {
  const s = quiet(), a = tank(s, 'panzer', X, 30), b = tank(s, 'panzer', X + 20, 50, Math.PI); run(s, 0.5); a.order = { x: X + 40, z: 30 }; b.order = { x: X + 20, z: 12 }; let slow = false; assert.ok(run(s, 40, () => { slow ||= b.path && b.yieldTo === a; return there(a, X + 40, 30, 6) && there(b, X + 20, 12, 9); }), `${(a.x - X).toFixed(0)}, ${b.z.toFixed(0)}`); assert.ok(slow, 'the younger one lets the older one through');
});
test('a tank that stands in a narrow place pulls over for one that has to come through, and goes back', () => {
  const s = quiet(); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) s._put('bags', X + 8 + i * 3, 30 + e * 5.4, 0, 1); s._restruct(); const a = tank(s, 'panzer', X, 30), b = tank(s, 'panzer', X + 20, 30); run(s, 0.5); const home = [b.x, b.z]; s.nav.cars = null; a.order = { x: X + 44, z: 30 }; assert.ok(run(s, 90, () => there(a, X + 44, 30, 9)), `it gets through: ${(a.x - X).toFixed(0)}, ${a.z.toFixed(0)}`); run(s, 30); assert.ok(there(b, ...home, 12), `back again: ${Math.hypot(b.x - home[0], b.z - home[1]).toFixed(0)} m off`);
});
test('one behind the other they keep their distance', () => {
  const s = quiet(), a = tank(s, 'tiger', X + 11, 30), b = tank(s, 'panzer', X, 30); run(s, 0.5); a.order = { x: X + 60, z: 32 }; b.order = { x: X + 48, z: 30 }; run(s, 50); assert.ok(there(a, X + 60, 32, 12) && there(b, X + 48, 30, 12), `${(a.x - X).toFixed(0)} and ${(b.x - X).toFixed(0)}`);
});
test('six sent to one spot stand side by side with room between them', () => {
  const s = quiet(), L = []; for (let i = 0; i < 6; i++) { const v = tank(s, i % 3 === 2 ? 'tiger' : 'panzer', X, 30); [v.x, v.z] = parking(s, v, X, 30); v.home = [v.x, v.z]; L.push(v); } run(s, 0.5); for (const v of L) v.order = { x: X + 44, z: 34 }; run(s, 80, () => L.every((v) => !v.path && v.did)); for (const a of L) { assert.ok(Math.hypot(a.x - X - 44, a.z - 34) < 34, `near the spot: ${Math.hypot(a.x - X - 44, a.z - 34).toFixed(0)} m`); for (const b of L) if (a.id < b.id) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 6, `${Math.hypot(a.x - b.x, a.z - b.z).toFixed(1)} m apart`); }
});
test('new ones are brought up beside each other, and an old saved game is put in order', () => {
  const s = new Sim({ seed: 3 }); Object.assign(s.tech, { halftrack: 1, panzer: 1, tiger: 1, hq: 3 }); s.gold = 1e6; s.soldiers.length = 0; for (const k of ['panzer', 'tiger', 'panzer', 'halftrack', 'panzer', 'tiger']) assert.equal(s.hire(k), ''); run(s, 8); assert.equal(s.vehicles.length, 6);
  const save = s.save(); save.cars = save.cars.map(([k], i) => [k, -86 + (i % 2), -20 + (i % 3)]); const t = new Sim({ seed: 3, save: JSON.parse(JSON.stringify(save)) }); assert.equal(t.vehicles.length, 6); run(t, 1); for (const v of t.vehicles) assert.ok(Math.hypot(v.x + 86, v.z + 20) < 60);
});
