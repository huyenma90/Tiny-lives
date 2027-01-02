// The Tiger: learned after the Panzer IV, slower, harder to kill, and it hits harder and further. And the flag in the yard is in nobody's way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { UNITS, WEAPONS, HIRE_MENU } from '../js/sim/data.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle, aboard, CREW } from '../js/sim/soldiers.js';
import { FLAG, HQ } from '../js/sim/map.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.(sim)) return i * DT; sim.events.length = 0; } return s; };
const beast = (sim, k, x, z) => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e6; m.def = { ...m.def, speed: 0 }; return m; };
const manned = (sim, k, x, z) => { const v = newVehicle(sim, k, x, z); v.set = true; sim.vehicles.push(v); for (let i = 0; i < CREW; i++) sim._soldier('rifle', x - 5, z - 4 + i * 2); run(sim, 40, () => aboard(v) === CREW); assert.equal(aboard(v), CREW); v.order = { x: v.x, z: v.z }; v.did = v.order; return v; };

test('the Tiger waits for the Panzer IV to be learned, and then can be bought', () => {
  const sim = new Sim({ seed: 3 }); sim.gold = 1e5; sim.merit = 100; assert.ok(HIRE_MENU.includes('tiger')); assert.ok(sim.canHire('tiger'), 'locked at first'); sim.learn('tiger'); assert.ok(!sim.lvl('tiger'), 'not before the Panzer IV');
  for (const k of ['halftrack', 'panzer', 'tiger']) sim.learn(k); assert.equal(sim.lvl('tiger'), 1); assert.ok(!sim.canHire('tiger')); sim.hire('tiger'); run(sim, 5); assert.ok(sim.vehicles.some((v) => v.k === 'tiger'));
});

test('it is slower and harder to kill than the Panzer IV, and does more with every round', () => {
  assert.ok(UNITS.tiger.hp > UNITS.panzer.hp * 1.3 && UNITS.tiger.speed < UNITS.panzer.speed && UNITS.tiger.gold > UNITS.panzer.gold);
  const hurt = (k) => { const sim = quiet(), v = manned(sim, k, -88, 6), q = beast(sim, 'brute', -30, 6); let first = 0, n = 0; run(sim, 40, () => { for (const e of sim.events) if (e.t === 'cannon' && e.id === v.id) n++; if (q.hp < 1e6 - 100 && !first) first = 1e6 - q.hp; return n > 3; }); return first; };
  const a = hurt('panzer'), b = hurt('tiger'); assert.ok(a > 0 && b > a * 1.2, `${a.toFixed(0)} against ${b.toFixed(0)}`);
  assert.ok(WEAPONS.kwk36.range > WEAPONS[UNITS.panzer.w].range);
});

test('the flagpole stands in nobody\'s way', () => {
  const sim = new Sim({ seed: 5 }), b = sim.map.blocks.find((q) => q.x === FLAG[0] && q.z === FLAG[1]); assert.ok(b, 'nobody walks through it'); assert.ok(Math.hypot(FLAG[0] - HQ.x, FLAG[1]) > 12);
  sim.gold = 1e4; for (let i = 0; i < 8; i++) sim.hire('rifle'); sim.hire('engineer'); const men = new Set(); let near = 9; run(sim, 40, () => { for (const m of sim.soldiers) { men.add(m); near = Math.min(near, Math.hypot(m.x - FLAG[0], m.z - FLAG[1])); } }); assert.ok(near > 0.3, `closest ${near.toFixed(2)}`); assert.ok([...men].filter((m) => m.x > HQ.x + 24).length > 6, 'they get past it');
});
