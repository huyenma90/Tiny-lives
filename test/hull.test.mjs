// A hull is solid: tanks and half-tracks go round houses, towers and bunkers, never through them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { newVehicle, drive, stepVehicle } from '../js/sim/soldiers.js';
import { HQ, FLAKS } from '../js/sim/map.js';

const quiet = () => { const sim = new Sim({ seed: 3, plain: true }); sim.waves = []; sim.soldiers.length = 0; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; return sim; };
/** How deep the outline of a vehicle is inside a box. */
const deep = (v, b, [hw, hd]) => { const s = Math.sin(v.yaw), c = Math.cos(v.yaw), cs = Math.cos(b.yaw), sn = Math.sin(b.yaw); let m = 0; for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) for (const w of [-0.9, 0, 0.9]) { const x = v.x + s * a * v.u.box[1] + c * w * v.u.box[0] - b.x, z = v.z + c * a * v.u.box[1] - s * w * v.u.box[0] - b.z, p = hw - Math.abs(x * cs - z * sn), q = hd - Math.abs(x * sn + z * cs); m = Math.max(m, Math.min(p, q)); } return m; };
/** A vehicle that needs no crew, so that only the driving is looked at. */
const car = (sim, k, x, z) => { const v = newVehicle(sim, k, x, z); v.u = { ...v.u, tank: null }; v.k = 'hull'; v.crew = []; v.empty = true; v.home = [x, z]; sim.vehicles.push(v); return v; };
const go = (sim, v, s, each) => { for (let i = 0; i < s / DT; i++) { sim.tick++; stepVehicle(sim, v, DT); each?.(); sim.events.length = 0; } };

test('ordered from one side of the yard to the other, it goes round the towers, the works and the houses', () => {
  for (const k of ['panzer', 'tiger', 'halftrack']) {
    const sim = quiet(); for (const [q, x, z] of [['casemate', HQ.x + 30, -14], ['nest', HQ.x + 30, -2], ['tower', HQ.x + 30, 12]]) sim._put(q, x, z, Math.PI / 2, 1); sim.nav.setStructures(sim.structs); const v = car(sim, k, HQ.x - 9, HQ.z - 16.5);
    for (const [x, z] of [[FLAKS[0][0], FLAKS[0][1] - 9], [FLAKS[0][0] + 9, FLAKS[0][1]], [HQ.x + 42, -4], [FLAKS[1][0], FLAKS[1][1] + 9], [HQ.x - 14, 20]]) {
      let worst = 0, t = 0; drive(sim, v, x, z); assert.ok(v.path, 'there is a way'); go(sim, v, 70, () => { if (v.path) t += DT; for (const s of sim.structs) if (!s.dead && s.def.box) worst = Math.max(worst, deep(v, s, s.def.box)); for (const b of sim.map.blocks) worst = Math.max(worst, deep(v, b, [b.hw, b.hd])); });
      assert.ok(worst < 0.35, `${k} to ${x | 0}, ${z | 0}: ${worst.toFixed(2)} m inside something`); assert.ok(t < 69, `${k} gets to ${x | 0}, ${z | 0}`); assert.ok(Math.hypot(v.x - x, v.z - z) < 12, `${k} stands ${Math.hypot(v.x - x, v.z - z).toFixed(1)} m off`);
    }
  }
});

test('steered straight at a tower it slides past, and one that stands in a tower in an old saved game is put beside it', () => {
  const sim = quiet(), [x, z] = FLAKS[0], tower = sim.structs.find((s) => s.k === 'flaktower'), v = car(sim, 'tiger', x - 12, z + 0.5); v.laid = true; v.yaw = Math.PI / 2; v.path = [x + 14, z]; v.pi = 0; let worst = 0; go(sim, v, 60, () => { worst = Math.max(worst, deep(v, tower, tower.def.box)); }); assert.ok(worst < 0.35, `${worst.toFixed(2)} m inside`); assert.ok(v.x > x + 9, 'it got past');
  const old = car(sim, 'panzer', x, z); go(sim, old, DT); assert.ok(deep(old, tower, tower.def.box) < 0.1);
});

test('when a work is marked out where a tank is parked, the tank makes room', () => {
  const sim = quiet(), v = car(sim, 'panzer', HQ.x + 50, 0); go(sim, v, 1); const s = sim._put('casemate', v.x, v.z, Math.PI / 2, 0); sim.nav.setStructures(sim.structs); go(sim, v, 25); assert.ok(deep(v, s, s.def.box) < 0.1); assert.ok(Math.hypot(v.x - s.x, v.z - s.z) < 14, 'not further than it has to');
});
