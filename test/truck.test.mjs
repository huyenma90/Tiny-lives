// The half-track: who has to be on it before it moves, how it takes men to the front, brings the wounded back, and fires as it goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { newVehicle } from '../js/sim/soldiers.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { HQ } from '../js/sim/map.js';
import { SEATS, LOAD, crewOf, manned, seated, shipped, worldOf } from '../js/sim/truck.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.soldiers.length = 0; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.doom.man = sim.doom.car = 0; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.(i * DT)) return i * DT; sim.events.length = 0; } return null; };
const car = (sim, x = HQ.x + 20, z = -9) => { const v = newVehicle(sim, 'halftrack', x, z); sim.vehicles.push(v); return v; };
const men = (sim, n, x, z) => Array.from({ length: n }, (_, i) => sim._soldier('rifle', x + (i % 3), z + Math.floor(i / 3)));
const foe = (sim, x, z, k = 'drowned') => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e7; m.def = { ...m.def, speed: 0.001, dmg: 0 }; return m; };
const shots = (sim, v) => sim.events.filter((e) => e.t === 'shot' && e.w === 'mg42' && Math.hypot(e.x - v.x, e.z - v.z) < 6).length;

test('it neither moves nor fires until a driver and a gunner are both on board', () => {
  const sim = quiet(), v = car(sim, -60, 10); foe(sim, -36, 10); const [one] = men(sim, 1, -72, 12); let n = 0; run(sim, 30, () => { n += shots(sim, v); }); assert.equal(crewOf(v)[0], one); assert.ok(one.up, 'the first man is in'); assert.ok(!manned(v)); assert.equal(n, 0, 'one man is not enough to fire');
  sim.order([v], -110, 10); run(sim, 12); assert.ok(Math.hypot(v.x + 60, v.z - 10) < 1.5, 'nor to drive'); men(sim, 1, -72, 8); const x0 = v.x; run(sim, 40, () => { n += shots(sim, v); }); assert.ok(manned(v)); assert.ok(n > 5, `${n} rounds`); assert.ok(v.x < x0 - 20, 'and off it goes');
  assert.notEqual(v.driver, v.gunner); assert.equal(v.driver.anim, 'drive'); assert.equal(v.gunner.anim, 'gunner'); assert.ok(v.gunner.y > v.y + 0.7, 'the gunner stands in the back');
});

test('the gunner and the tank keep firing while they drive', () => {
  for (const k of ['halftrack', 'panzer']) {
    const sim = quiet(); men(sim, 6, HQ.x + 24, -8); const v = newVehicle(sim, k, HQ.x + 30, -8); sim.vehicles.push(v); run(sim, 25); sim.order([v], HQ.x + 150, -8); let moving = 0; run(sim, 16, (t) => { if (sim.monsters.length < 10 || t % 2 < DT) foe(sim, v.x + 24, v.z + (Math.round(t) % 2 ? 14 : -14)); if (v.speed > 1.5) moving += sim.events.filter((e) => (e.t === 'shot' || e.t === 'cannon' || e.t === 'gun') && Math.hypot(e.x - v.x, e.z - v.z) < 7).length; }); assert.ok(moving > 15, `${k}: ${moving} on the move`);
  }
});

test('men with a long way to go ride by themselves, and are there sooner than on foot', () => {
  const trip = (ride) => { const sim = quiet(); sim.structs = sim.structs.filter((s) => s.k === 'hq'); for (const z of [2, 9, 16, 23]) sim._put('bags', -58, z, Math.PI / 2, 1); sim._restruct(); men(sim, 2, HQ.x + 16, -7); let v = null; if (ride) { v = car(sim); run(sim, 15); assert.ok(manned(v)); } const L = men(sim, 6, HQ.x + 12, -4); let most = 0; const goals = () => L.filter((m) => m.x > -95).length; const t = run(sim, 90, () => { if (v) most = Math.max(most, seated(v)); return goals() >= 5; }); return { t, most, v, sim, L }; };
  const foot = trip(false), wheels = trip(true); assert.ok(wheels.most >= 4 && wheels.most <= LOAD, `${wheels.most} on board`); assert.ok(wheels.t && foot.t && wheels.t < foot.t * 0.85, `${wheels.t} s by car, ${foot.t} s on foot`);
  run(wheels.sim, 45); const { v, L } = wheels; assert.ok(Math.hypot(v.x - HQ.x, v.z - HQ.z) < 45, 'and it comes back for the next'); assert.equal(seated(v), 0); for (const m of L) { assert.ok(!m.ride && !m.loc); assert.ok(m.x > -100, 'they stay at the front'); }
});

test('no two men share a seat, and everybody goes in and out by the back doors', () => {
  const sim = quiet(), v = car(sim), L = men(sim, 12, HQ.x + 10, -14), seen = new Set(); assert.ok(sim.board(L, v)); let shut = 0; const look = () => { const on = [v.driver, v.gunner, ...v.men].filter(Boolean), used = on.map((m) => m.seat); assert.equal(new Set(used).size, used.length); assert.ok(on.length <= SEATS.length); for (const m of on) { if (m.up) seen.add(m.seat); if (m.climb > 0.25 && m.climb < 0.6 && v.door < 0.5) shut++; } };
  run(sim, 40, look); assert.equal(seen.size, SEATS.length, 'all nine places are taken'); assert.equal(v.door, 0, 'the doors close when all are in'); sim.order([v], -110, 6); run(sim, 30, look); assert.equal(shut, 0, 'nobody walks through a closed door'); assert.equal(seated(v), 0, 'they get off where it was sent'); assert.ok(manned(v), 'the crew stays'); const out = L.filter((m) => !m.ride && Math.hypot(m.x + 110, m.z - 6) < 16); assert.equal(out.length, LOAD, 'and all seven stand round it');
  sim.unload(v); run(sim, 8); assert.ok(!v.driver && !v.gunner, 'the crew gets out when told to'); run(sim, 30); assert.ok(!v.driver, 'and nobody gets in again'); sim.board(L.slice(0, 2), v); run(sim, 60); assert.ok(manned(v), 'until two are sent to it');
});

test('the bearers lift a stretcher in at the back and the car takes it to the tent', () => {
  const sim = quiet(); sim.tech.aid = 1; sim._put('aid', HQ.x + 40, 22, Math.PI / 2, 1); sim._restruct(); for (let i = 0; i < 2; i++) sim._soldier('medic', HQ.x + 42, 20 + i, { team: 77 }); men(sim, 2, HQ.x + 14, -6); const v = car(sim), [far] = men(sim, 1, -60, 30); far.arm.mags = 0; run(sim, 1); sim.hitMan(far, 1e4); assert.equal(sim.wounded.length, 1);
  let rode = 0, low = 9; run(sim, 170, () => { const t = sim.crews[0]; if (t?.st === 'aboard' && t.on) { rode += DT; low = Math.min(low, far.y - v.y); assert.ok(Math.hypot(far.x - v.x, far.z - v.z) < 2.6, 'he lies in the car'); assert.equal(seated(v), 2); } return sim.stats.saved > 0; }); assert.ok(rode > 4, `${rode} s on the road`); assert.ok(low > 0.7, 'on the bench, not under it'); assert.equal(sim.stats.saved, 1);
});

test('in the morning a car takes the medics out to a man who lies far away, and brings them back with him', () => {
  const day = (with_, told) => {
    const sim = quiet(); sim.tech.aid = 1; sim._put('aid', HQ.x + 40, 22, Math.PI / 2, 1); sim._restruct(); for (let i = 0; i < 2; i++) sim._soldier('medic', HQ.x + 42, 20 + i, { team: 77 }); men(sim, 2, HQ.x + 14, -6); const v = with_ && car(sim); if (told) v.order = { x: -150, z: -20 }; run(sim, 20);
    const [m] = men(sim, 1, -64, -24); sim.hitMan(m, 1e4); sim._dawn(); let over = false, foot = 0, last = null; sim._win = () => { over = true; }; const rode = new Set(), said = new Set();
    const t = run(sim, 200, () => { for (const e of sim.events) if (e.t === 'say') said.add(e.k); const T = sim.crews[0]; if (T.st === 'aboard') rode.add(T.on); else if (last && !T.a.ride) foot += Math.min(1, Math.hypot(T.a.x - last[0], T.a.z - last[1])); last = [T.a.x, T.a.z]; return !!m.bed || over; }); assert.ok(m.bed, 'he is in the tent'); return { sim, v, t, foot, rode, said };
  };
  const b = day(false), a = day(true); assert.ok(a.rode.has(false) && a.rode.has(true), 'out with the empty stretcher and home with a man on it'); assert.ok(a.said.has('aidrun')); assert.ok(a.t < b.t - 4, `${a.t} s by car, ${b.t} s on foot`); assert.ok(a.foot < b.foot * 0.45, `${a.foot} m on foot instead of ${b.foot}`);
  const c = day(true, true); assert.ok(c.rode.has(true), 'one that the player sent somewhere helps as well'); run(c.sim, 40); assert.ok(Math.hypot(c.v.x + 150, c.v.z + 20) < 9, `and goes back to its place: ${c.v.x}, ${c.v.z}`);
});

test('when it is hit for good those on board get out before it blows up, and a saved game brings car and crew back', () => {
  const sim = quiet(), v = car(sim), L = men(sim, 6, HQ.x + 12, -12); sim.board(L, v); run(sim, 25); assert.equal(seated(v), 4); v.hp = 1; sim.blast(v.x, v.y + 1, v.z, 3, 4000, { k: 'spit', foe: 1 }); assert.ok(v.burn > 0, 'it burns first'); run(sim, 8.5); assert.ok(v.dead); for (const m of L) assert.ok(!m.ride && !m.loc, 'nobody rides a wreck'); for (const a of L) for (const b of L) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7, 'and nobody lies on top of another');
  const again = new Sim({ seed: 3 }); again.tech.halftrack = 1; again.gold = 9e5; assert.equal(again.hire('halftrack'), ''); again.hire('rifle'); again.hire('rifle'); run(again, 25); const back = new Sim({ seed: 3, save: JSON.parse(JSON.stringify(again.save())) }); run(back, 25); assert.equal(back.vehicles.length, 1); assert.ok(manned(back.vehicles[0]));
});
test('on a slope nobody floats or sinks while he gets on or off: his feet are on the ground behind the car', () => {
  for (const [x, z, yaw] of [[-60, 40, 1.57], [-60, 40, -1.57], [-70, -60, 1.2], [-58, -40, 3.1]]) {
    const sim = quiet(), v = car(sim, x, z); v.yaw = yaw; v.home = [x, z]; const L = men(sim, 4, ...worldOf(v, 0, -9)), was = new Map(); let low = 0, high = 0, jump = 0, n = 0; run(sim, 0.1); for (let i = 0; i < L.length; i++) if (!L[i].ride) L[i].order = { x: L[i].x, z: L[i].z, cx: L[i].x, cz: L[i].z };
    const look = () => { for (const m of L) { if (m.loc && m.loc[2] < -3.5) { const w = shipped(v, m.loc), h = w[1] - sim.map.height(w[0], w[2]); low = Math.min(low, h); high = Math.max(high, h); n++; } const o = was.get(m); if (o && m.loc) jump = Math.max(jump, Math.hypot(m.x - o[0], m.y - o[1], m.z - o[2])); was.set(m, [m.x, m.y, m.z]); } v.path = null; v.speed = 0; };
    run(sim, 14, look); for (const m of L) if (m.up) m.out = true; run(sim, 5, look); assert.ok(n > 10, `${x},${z}: ${n}`); assert.ok(high < 0.25 && low > -0.25, `${x},${z}: ${low.toFixed(2)} to ${high.toFixed(2)} m`); assert.ok(jump < 0.9, `${x},${z}: ${jump.toFixed(2)} m in one step`);
  }
});
