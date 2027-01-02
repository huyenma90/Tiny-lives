// Vehicles and the sea wall: they go round it however far that is, never at it, and they find room to turn beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { HQ } from '../js/sim/map.js';
import { newVehicle, CREW } from '../js/sim/soldiers.js';
import { lineOf, parted, WALL } from '../js/sim/wall.js';

const quiet = () => { const s = new Sim({ seed: 3, plain: true }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.doom.man = s.doom.car = 0; return s; };
const at = (s, z) => lineOf(s.map).W.reduce((a, o) => (Math.abs(o.z - z) < Math.abs(a.z - z) ? o : a));
/** Sandbags across the openings in the wall, as a player lays them. `all`: also at the two ends, under the cliffs. */
const shut = (s, all) => { for (const [a, b] of [...(all ? [[-206, -160], [168, 208]] : []), [-80, -63], [-45, -31], [71, 97]]) for (let z = a; z <= b; z += 4) s._put('bags', at(s, z).x, z, Math.PI / 2, 1); s._restruct(); };
const tank = (s, k, x, z, yaw = Math.PI / 2) => { const v = newVehicle(s, k, x, z); v.yaw = yaw; v.home = [x, z]; s.vehicles.push(v); const man = (o) => Object.assign(s._soldier('rifle', x, z), { ride: v, up: true, rideT: 0 }, o); if (v.u.tank) for (let i = 0; i < CREW; i++) v.crew.push(man({ inside: true })); else { v.driver = man({ seat: 0 }); v.gunner = man({ seat: 1 }); v.men = []; } return v; };
/** How far the hull is from the wall: below 0 it is in it. */
const gap = (s, v) => { let m = 9; const n = Math.sin(v.yaw), c = Math.cos(v.yaw), [w, l] = v.u.box; for (const a of [-1, -0.5, 0, 0.5, 1]) for (const b of [-1, 0, 1]) { const x = v.x + n * a * l + c * b * w, z = v.z + c * a * l - n * b * w; for (const q of lineOf(s.map).W) { if (Math.abs(q.z - z) > 5) continue; const e = Math.abs((x - q.x) * q.c - (z - q.z) * q.s) - WALL.hw, f = Math.abs((x - q.x) * q.s + (z - q.z) * q.c) - WALL.half; m = Math.min(m, e < 0 && f < 0 ? Math.max(e, f) : Math.hypot(Math.max(0, e), Math.max(0, f))); } } return m; };
/** Runs until `done`, and counts how often it runs its nose into something and how near it comes to the wall. */
const run = (s, v, t, done) => { const o = { rams: 0, near: 9, t: 0 }; let b = false; for (; o.t < t; o.t += DT) { s.step(DT); s.events.length = 0; if (v.backT > 0 && !b) o.rams++; b = v.backT > 0; o.near = Math.min(o.near, gap(s, v)); if (o.t > 2 && done(v)) return o; } assert.fail(`not there after ${t} s: ${v.x.toFixed(0)}, ${v.z.toFixed(0)}`); };
const stands = (v) => !v.path && Math.abs(v.speed) < 0.2;

test('no way leads through the sea wall, neither with its openings free nor with sandbags across them', () => {
  for (const closed of [false, true]) {
    const s = quiet(), N = s.nav; if (closed) shut(s); let n = 0; for (let z = -150; z <= 155; z += 10) for (const [u, w] of [[-60, 10], [-10, 9], [10, -12]]) {
      const q = at(s, z), a = N.roomy(q.x + u, z), b = N.roomy(q.x + w, z), p = N.path(...a, ...b, undefined, true); assert.ok(p, `a way at ${z}`); assert.ok(N.reach(...a, ...b)); let [x, y] = a; for (let i = 0; i < p.length; i += 2) { const d = Math.ceil(Math.hypot(p[i] - x, p[i + 1] - y)); for (let k = 1; k <= d; k++) { const A = { x: x + ((p[i] - x) * (k - 1)) / d, z: y + ((p[i + 1] - y) * (k - 1)) / d }, B = { x: x + ((p[i] - x) * k) / d, z: y + ((p[i + 1] - y) * k) / d }; if (parted(s.map, A, B)) n++; } [x, y] = [p[i], p[i + 1]]; }
    } assert.equal(n, 0, `${closed ? 'shut' : 'open'}: ${n} times through the wall`);
  }
});

test('sent across the wall while its openings are shut, every vehicle drives round and never runs into it', () => {
  for (const [k, x, z, to] of [['halftrack', -35, 25, 8], ['panzer', -35, -110, 8], ['tiger', 12, 120, -35]]) { const s = quiet(); shut(s); const v = tank(s, k, x, z); v.order = { x: at(s, z).x + to, z }; const r = run(s, v, 120, (q) => stands(q) && Math.hypot(q.x - v.order.x, q.z - z) < 12); assert.equal(r.rams, 0, k); assert.ok(r.near > 0, `${k}: ${r.near.toFixed(2)} m from the wall`); }
});

test('where there is no way at all it stops as near as it gets, and one that is shut in itself rolls over the sandbags', () => {
  const s = quiet(); shut(s, true); const v = tank(s, 'tiger', -40, 20), w = at(s, 20); v.order = { x: w.x + 14, z: 20 }; const r = run(s, v, 40, stands); assert.equal(r.rams, 0); assert.ok(r.near > 0.3); assert.ok(v.x < w.x && v.x > w.x - 12 && Math.abs(v.z - 20) < 12, `${v.x.toFixed(0)}, ${v.z.toFixed(0)}`);
  const t = quiet(); shut(t, true); const o = tank(t, 'halftrack', 10, 60, -Math.PI / 2); o.order = { x: -60, z: 60 }; const q = run(t, o, 60, (c) => stands(c) && Math.hypot(c.x + 60, c.z - 60) < 8); assert.equal(q.rams, 0); assert.ok(q.near > 0, 'over the bags, not through the wall');
});

test('with its nose at the wall it sets back first and only then turns round', () => {
  for (const k of ['halftrack', 'panzer', 'tiger']) for (const side of [-1, 1]) { const s = quiet(), w = at(s, 20), v = tank(s, k, w.x + side * 4.3, 20, side < 0 ? Math.PI / 2 : -Math.PI / 2); s.step(DT); v.order = { x: w.x + side * 32, z: 24 }; const r = run(s, v, 40, (q) => stands(q) && Math.abs(q.x - w.x) > 24); assert.ok(r.near > -0.02, `${k}: ${r.near.toFixed(2)} m`); assert.equal(r.rams, 0, k); }
});

test('one that stands beside the wall does not turn its nose into it to look at the sea', () => {
  const s = quiet(), w = at(s, 20), v = tank(s, 'halftrack', w.x - 2.4, 20, 0.05); v.did = v.order = { x: v.x, z: v.z }; let near = 9; for (let i = 0; i < 12 / DT; i++) { s.step(DT); s.events.length = 0; near = Math.min(near, gap(s, v)); } assert.ok(near > 0, `${near.toFixed(2)} m`); assert.ok(Math.abs(v.yaw) < 0.3);
  const u = quiet(), o = tank(u, 'halftrack', w.x - 2.4, 20, 0.05); u.step(DT); o.order = { x: w.x - 32, z: 20 }; const r = run(u, o, 30, (q) => stands(q) && q.x < w.x - 24); assert.ok(r.near > -0.12, `nor its tail when it drives off from there: ${r.near.toFixed(2)} m`);
});

test('a car that brings the medics to a man at the wall stays on his side of it, and they come home with him', () => {
  for (const [off, z] of [[-3, 20], [-6, -20], [-3, -100]]) {
    const s = quiet(); shut(s); s.tech.aid = 1; s._put('aid', HQ.x + 40, 22, Math.PI / 2, 1); s._restruct(); for (let i = 0; i < 2; i++) { s._soldier('medic', HQ.x + 42, 20 + i, { team: 77 }); s._soldier('rifle', HQ.x + 14, -6 + i); } const v = newVehicle(s, 'halftrack', HQ.x + 20, -9); s.vehicles.push(v); for (let i = 0; i < 20 / DT; i++) { s.step(DT); s.events.length = 0; }
    const w = at(s, z), m = s._soldier('rifle', w.x + off * w.c, w.z - off * w.s); s.hitMan(m, 1e4); s._dawn(); s._win = () => {}; let over = 0, far = false; const r = run(s, v, 130, () => { far ||= v.x > w.x; if (m.down && !m.bed && !m.litter?.on) { const c = Math.cos(v.yaw), n = Math.sin(v.yaw), x = m.x - v.x, y = m.z - v.z; if (Math.abs(x * c - y * n) < v.u.box[0] && Math.abs(x * n + y * c) < v.u.box[1]) over += DT; } return !!m.bed; });
    assert.equal(r.rams, 0); assert.ok(r.near > 0, `${r.near.toFixed(2)} m from the wall`); assert.ok(!far, 'never on the beach'); assert.equal(over, 0, 'and not on top of him');
  }
});
