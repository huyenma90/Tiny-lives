// An officer in a tank: he takes the hatch, the tanks near him and the men around them are one squad, and the player can take his place and drive.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { SQUAD } from '../js/sim/data.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle, aboard, leaveCar, CREW } from '../js/sim/soldiers.js';
import { chief, commands, heads, send, strength } from '../js/sim/platoon.js';
import { bidden, cannot, tell } from '../js/sim/orders.js';
import { canPlay } from '../js/sim/hero.js';

const quiet = () => { const sim = new Sim({ seed: 3, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.()) return true; sim.events.length = 0; } return false; };
const tank = (sim, k, x, z) => { const v = newVehicle(sim, k, x, z); v.home = [x, z]; sim.vehicles.push(v); for (let i = 0; i < CREW; i++) { const m = sim._soldier('rifle', x, z); m.ride = v; m.up = m.inside = true; v.crew.push(m); } return v; };
const beast = (sim, k, x, z) => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e6; m.def = { ...m.def, speed: 0 }; return m; };
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** A tank with an officer in its hatch, and whatever else is asked for. */
const led = (men = 0, more = []) => { const sim = quiet(), v = tank(sim, 'panzer', -86, 10), L = more.map(([k, dx, dz]) => tank(sim, k, -86 + dx, 10 + dz)), o = sim._soldier('officer', -96, 10); for (let i = 0; i < men; i++) sim._soldier('rifle', -78, 4 + i * 2); sim.board([o], v); assert.ok(run(sim, 25, () => commands(o)), 'he gets in'); run(sim, 1); return { sim, v, L, o }; };

test('an officer sent to a tank takes the hatch, and the man who had it gets out', () => {
  const sim = quiet(), v = tank(sim, 'panzer', -86, 10), o = sim._soldier('officer', -100, 8), was = v.crew[0]; assert.equal(chief(v), null); assert.ok(sim.board([o], v)); assert.ok(run(sim, 25, () => commands(o))); assert.equal(v.crew[0], o); assert.equal(aboard(v), CREW); assert.ok(!was.inside && !was.ride && !was.dead, 'he goes on as a rifleman'); assert.equal(chief(v), o); assert.deepEqual(heads([v, v]), [o]);
  run(sim, 3); assert.ok(!v.hold, 'the tank can go'); assert.ok(o.y > v.y + 1.4, 'he stands in the hatch'); const p = sim._soldier('officer', -92, 10); sim.board([p], v); run(sim, 1); assert.ok(!p.ride, 'one commander is enough');
  leaveCar(sim, o); run(sim, 1); assert.equal(chief(v), null); assert.ok(!v.led && !(o.squad.cars || []).length, 'the tank is on its own again');
});

test('an empty tank takes an officer and four men', () => {
  const sim = quiet(), v = newVehicle(sim, 'tiger', -86, 10); v.home = [-86, 10]; v.empty = true; sim.vehicles.push(v); const o = sim._soldier('officer', -95, 9), L = [o]; for (let i = 0; i < 6; i++) L.push(sim._soldier('rifle', -94, 6 + i * 2)); sim.board(L, v); assert.ok(run(sim, 40, () => aboard(v) === CREW && commands(o)), 'all aboard'); assert.equal(v.crew.length, CREW);
});

test('tanks close by join his squad with the men on foot, and are quicker and surer for it', () => {
  const { sim, v, L: [b, c], o } = led(6, [['tiger', 0, 16], ['panzer', -2, 90]]); run(sim, 3); const S = o.squad; assert.deepEqual(S.cars, [v, b], 'the far one is not his'); assert.ok(S.men.length >= 5, `${S.men.length} men`); assert.equal(strength(S), S.men.length + 2); assert.ok(v.led === o && b.led === o && !c.led);
  const pace = (on) => { const s = quiet(), q = tank(s, 'panzer', -110, 30); if (on) { const w = s._soldier('officer', -118, 30); s.board([w], q); run(s, 25, () => commands(w)); run(s, 1); } q.order = { x: -60, z: 30 }; let top = 0; run(s, 14, () => { top = Math.max(top, q.speed); }); return top; }; const a = pace(false), d = pace(true); assert.ok(Math.abs(d / a - SQUAD.speed) < 0.06, `${a.toFixed(2)} and ${d.toFixed(2)} m/s`);
});

test('they all fire at what he points out', () => {
  const { sim, v, L: [b], o } = led(0, [['tiger', 0, 16]]), near = beast(sim, 'drowned', -40, 12), far1 = beast(sim, 'brute', -24, 6); run(sim, 4); assert.ok(!tell(sim, [o], 'focus', far1)); run(sim, 4); assert.equal(v.target, far1); assert.equal(b.target, far1); assert.ok(near);
  tell(sim, [o], 'free'); assert.equal(o.squad.mark, null);
});

test('all seven orders hold for tanks: gather, hold, back, forward, and wait', () => {
  const { sim, v, L: [b], o } = led(4, [['tiger', 0, 24]]); assert.equal(cannot(sim, o, 'hold'), '');
  assert.ok(!tell(sim, [o], 'hold')); run(sim, 1); const at = [v.x, v.z, b.x, b.z]; run(sim, 12); assert.ok(Math.hypot(v.x - at[0], v.z - at[1]) < 1.5 && Math.hypot(b.x - at[2], b.z - at[3]) < 1.5, 'nobody moves');
  tell(sim, [o], 'rally'); run(sim, 25); assert.ok(far(v, b) < 18, `the other tank comes: ${far(v, b).toFixed(1)} m`); for (const m of o.squad.men) assert.ok(far(m, v) > 2.2, 'nobody stands inside the tank');
  const x0 = v.x; tell(sim, [o], 'back'); run(sim, 20); assert.ok(v.x < x0 - 5, `back from ${x0.toFixed(0)} to ${v.x.toFixed(0)}`); const x1 = v.x; tell(sim, [o], 'up'); run(sim, 20); assert.ok(v.x > x1 + 5, `forward from ${x1.toFixed(0)} to ${v.x.toFixed(0)}`);
  const q = beast(sim, 'brute', v.x + 60, v.z); tell(sim, [o], 'free'); let n = 0; const count = () => { for (const e of sim.events) if (e.t === 'cannon' || (e.t === 'shot' && e.w === 'mg42')) n++; }; tell(sim, [o], 'wait'); run(sim, 12, count); assert.equal(n, 0, 'not a round while it is far'); q.x = v.x + 14; q.z = v.z; run(sim, 12, count); assert.ok(n > 0, 'then they fire');
  sim.free([v]); assert.ok(!bidden(o.squad), 'he is his own master again');
});

test('sent somewhere by the player, his squad goes along', () => {
  const { sim, v, L: [b], o } = led(5, [['tiger', 0, 16]]); send(sim, [v], -96, -30); run(sim, 30); assert.ok(Math.hypot(v.x + 96, v.z + 30) < 9, 'his tank'); assert.ok(far(v, b) < 22, 'the other tank'); const L = o.squad.men; assert.ok(L.length > 2); for (const m of L) assert.ok(far(m, v) < 30, `a man ${far(m, v).toFixed(0)} m away`);
});

test('the player as tank commander looks, drives both ways, orders, and gets out and in again', () => {
  const { sim, v, o } = led(3); assert.ok(canPlay(o)); assert.ok(!canPlay(v.crew[1]), 'only the commander'); o.hero = true; sim.hero = o; const I = sim.input = { yaw: Math.PI / 2, pitch: 0, tap: {} }; run(sim, 1); const go = (mx, mz, yaw, s) => { Object.assign(I, { mx, mz, yaw }); const a = [v.x, v.z]; run(sim, s); I.mx = I.mz = 0; return [v.x - a[0], v.z - a[1]]; };
  const [x0] = go(0, 1, Math.PI / 2, 5); assert.ok(x0 > 8, `forward ${x0.toFixed(1)} m`); run(sim, 2); const yaw = v.yaw, [x1] = go(0, -1, Math.PI / 2, 5); assert.ok(x1 < -4, `back ${x1.toFixed(1)} m`); assert.ok(Math.abs(v.yaw - yaw) < 0.3, 'without turning round'); run(sim, 2); const [, z1] = go(0, 1, 0, 7); assert.ok(z1 > 6, `to where he looks: ${z1.toFixed(1)} m`); run(sim, 2); const p = [v.x, v.z]; run(sim, 6); assert.ok(Math.hypot(v.x - p[0], v.z - p[1]) < 0.5, 'it stands when he says nothing'); assert.ok(Math.hypot(o.x - v.x, o.z - v.z) < 1.5 && o.y > v.y + 1, 'he is in the hatch all the time');
  const q = beast(sim, 'brute', v.x + 50, v.z); I.yaw = Math.atan2(q.x - o.x, q.z - o.z); I.pitch = Math.atan2(q.y + q.def.h * 0.55 - o.y - 1.55, far(q, o)); I.ads = true; run(sim, 0.5); assert.equal(o.eyed, q, 'his own tank does not stand in the way of his glasses'); I.tap.fire = true; run(sim, 0.2); assert.equal(o.squad.told.q, q); I.ads = false; I.fire = true; const a = o.arm.mag; run(sim, 0.5); assert.ok(o.arm.mag < a, 'his pistol fires'); I.fire = false;
  I.tap.use = true; run(sim, 0.2); assert.ok(!o.inside && !o.ride, 'out'); assert.equal(aboard(v), CREW - 1); run(sim, 1); assert.equal(o.carNear, v); I.tap.use = true; run(sim, 0.2); assert.ok(commands(o), 'and in again');
});

test('when his tank burns he gets out, the player too', () => {
  for (const hero of [false, true]) { const { sim, v, o } = led(); if (hero) { o.hero = true; sim.hero = o; sim.input = { yaw: 1, pitch: 0, tap: {} }; } v.hp = 1; sim.hurtCar?.(v, 1e5) ?? sim.hitMan(v, 1e5, { blast: 1 }); run(sim, 4); assert.ok(v.burn > 0 || v.dead, 'it burns'); assert.ok(!o.inside && !o.ride, hero ? 'the player is out' : 'he is out'); assert.ok(!v.led); }
});

test('of his own accord he takes a tank only if another officer stays with the men', () => {
  const alone = quiet(), v = tank(alone, 'panzer', -86, 10), o = alone._soldier('officer', -96, 10); run(alone, 15); assert.ok(!o.ride && !chief(v)); const sim = quiet(), w = tank(sim, 'panzer', -86, 10); sim._soldier('officer', -96, 10); sim._soldier('officer', -98, 14); run(sim, 40); assert.ok(chief(w), 'one of two gets in'); assert.equal(sim.alive.filter((m) => m.k === 'officer' && m.inside).length, 1);
});
