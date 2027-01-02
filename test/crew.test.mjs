// A tank needs its five men. A flamethrower sets packs alight, spares its own side, and runs out.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle, aboard, CREW } from '../js/sim/soldiers.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.(sim)) return i * DT; sim.events.length = 0; } return s; };
const beast = (sim, k, x, z) => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; return m; };
const armour = (sim, x, z) => { const v = newVehicle(sim, 'panzer', x, z); v.set = true; sim.vehicles.push(v); return v; };

test('a tank with fewer than five men neither moves nor fires', () => {
  const sim = quiet(), v = armour(sim, -86, -20); for (let i = 0; i < CREW - 1; i++) sim._soldier('rifle', -94, -24 + i * 2); const q = beast(sim, 'brute', -40, -20); q.hp = q.max = 1e6; q.def = { ...q.def, speed: 0 }; let shots = 0, told = 0; run(sim, 40, () => { for (const e of sim.events) { if (e.t === 'cannon' && e.w === 'tank') shots++; if (e.t === 'nocrew') told++; } });
  assert.equal(aboard(v), 4); assert.equal(shots, 0); assert.ok(Math.hypot(v.x + 86, v.z + 20) < 0.5, 'it stands where it was'); assert.ok(told > 0, 'the player is told');
  sim._soldier('rifle', -94, -16); run(sim, 40, () => { for (const e of sim.events) if (e.t === 'cannon' && e.w === 'tank') shots++; }); assert.equal(aboard(v), 5); assert.ok(shots > 0, 'five men, and it fires');
});

test('men inside are safe until the tank is lost, then they get out before it blows up', () => {
  const sim = quiet(), v = armour(sim, -100, 10), men = [...Array(CREW)].map((_, i) => sim._soldier('rifle', -106, 6 + i * 2)); run(sim, 30, () => aboard(v) === CREW); assert.equal(aboard(v), CREW); sim.hitMan(men[0], 1e4); assert.ok(!men[0].dead, 'armour between him and them');
  sim.hitVehicle(v, 1e6); assert.ok(v.burn > 0 && !v.dead, 'it burns before it blows up'); run(sim, 5.2); assert.ok(!v.dead); assert.ok(men.every((m) => !m.inside && !m.ride)); assert.ok(men.every((m) => Math.hypot(m.x - v.x, m.z - v.z) > 2.5), 'beside it, not in it'); run(sim, 0.6); assert.ok(v.dead); assert.ok(men.every((m) => !m.dead));
});

test('the crew can be ordered out, and a squad sent to an empty tank mans it', () => {
  const sim = quiet(), v = armour(sim, -100, 10), men = [...Array(CREW)].map((_, i) => sim._soldier('rifle', -106, 6 + i * 2)); run(sim, 30, () => aboard(v) === CREW); sim.unload(v); run(sim, 6); assert.equal(aboard(v), 0); assert.equal(v.crew.length, 0, 'they stay out'); assert.ok(sim.board(men, v)); run(sim, 30, () => aboard(v) === CREW); assert.equal(aboard(v), CREW);
});

test('fire catches the whole pack and goes on burning', () => {
  const sim = quiet(), m = sim._soldier('flamer', -50, 0); m.hp = m.max = 1e6; m.order = { x: -50, z: 0, cx: -50, cz: 0 }; const L = []; for (let i = 0; i < 12; i++) { const q = beast(sim, 'drowned', -40 + (i % 4), -1.5 + i * 0.28); q.def = { ...q.def, speed: 0.01 }; q.hp = q.max = 1e5; L.push(q); }
  run(sim, 4); assert.ok(L.filter((q) => q.burn > 0).length >= 9, 'most of them are alight'); m.arm.mag = 0; m.arm.mags = 0; const was = L.map((q) => q.hp); m.x = m.z = 150; run(sim, 1.5); assert.ok(L.filter((q, i) => q.hp < was[i]).length >= 9, 'and stay alight after he has stopped');
});

test('he does not fire through a comrade, and goes for more fuel when it is gone', () => {
  const sim = quiet(), m = sim._soldier('flamer', -50, 0), o = sim._soldier('rifle', -44, 0); for (const s of [m, o]) { s.rank = 1; s.hp = s.max = 1e6; s.order = { x: s.x, z: 0, cx: s.x, cz: 0 }; } o.arm = { ...o.arm, d: { ...o.arm.d, dmg: 0 } }; const q = beast(sim, 'drowned', -38, 0); q.def = { ...q.def, speed: 0.001 }; q.hp = 1e7; const full = m.arm.mag; for (const s of [m, o]) s.post = null; run(sim, 3, () => { o.x = -44; o.z = 0; m.x = -50; m.z = 0; }); assert.equal(m.arm.mag, full, 'a friend is in the way');
  o.dead = true; run(sim, 40, () => m.want === 'ammo'); assert.equal(m.want, 'ammo'); assert.equal(m.arm.mag, 0);
});
