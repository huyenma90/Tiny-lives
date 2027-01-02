// The man in the hatch of a tank: he fights with what he carries, and an officer there keeps to his glasses until something is close.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle, CREW } from '../js/sim/soldiers.js';
import { topman, hatchOf, upright } from '../js/sim/hatch.js';

const quiet = () => { const sim = new Sim({ seed: 3, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; return sim; };
const beast = (sim, x, z) => { const m = spawnMonster(sim, 'brute', x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e6; m.def = { ...m.def, speed: 0, dmg: 0 }; return m; };
/** A tank with its crew, `top` in the hatch and its own guns silent, so that every shot is his. It is told to stay where it is. */
const crewed = (k, top, x = -86, z = 10) => { const sim = quiet(), v = newVehicle(sim, k, x, z); v.home = [x, z]; v.mg = v.fireT = 1e9; v.order = v.did = { x, z }; sim.vehicles.push(v); for (let i = 0; i < CREW; i++) { const m = sim._soldier(i ? 'rifle' : top, x, z); m.ride = v; m.up = m.inside = true; v.crew.push(m); } return { sim, v, m: v.crew[0] }; };
/** Runs for some seconds and gives back every shot that was fired. */
const shots = (sim, s, each) => { const L = []; for (let i = 0; i < s / DT; i++) { sim.step(DT); for (const e of sim.events) if (e.t === 'shot') L.push({ ...e }); sim.events.length = 0; each?.(); } return L; };

for (const [k, top, w] of [['panzer', 'rifle', 'g43'], ['tiger', 'smg', 'mp40'], ['panzer', 'mg', 'mg42']]) test(`a ${top} in the hatch of a ${k} fires his own gun`, () => {
  const { sim, v, m } = crewed(k, top), q = beast(sim, -86 + 24, 12); assert.equal(topman(v), m); const L = shots(sim, 8); assert.ok(L.length > 3, `${L.length} shots`); assert.ok(L.every((e) => e.w === w)); assert.ok(q.hp < q.max, 'and hits with it');
  const [x, y, z] = hatchOf(v), e = L.at(-1), R = [e.x - x, e.y - y, e.z - z], U = upright(v), over = R[0] * U[0] + R[1] * U[1] + R[2] * U[2], out = Math.sqrt(Math.hypot(...R) ** 2 - over ** 2); /* as the tank leans */ assert.ok(over > 1.1 && over < 2.2, `over the rim, which is 1.06 m above his feet: ${over.toFixed(2)} m`); assert.ok(out < 1.35, `from where he stands: ${out.toFixed(2)} m`); assert.ok(v.crew.slice(1).every((o) => !o.target && o.arm.mag === o.arm.d.mag), 'the others have their work inside');
});

test('he stays up and fires when something is right beside the tank', () => {
  const { sim, m } = crewed('panzer', 'rifle'); beast(sim, -86 + 4.6, 12); let low = 1; shots(sim, 2); const L = shots(sim, 8, () => { low = Math.min(low, m.hatch); }); assert.ok(L.length > 4); assert.equal(low, 1);
});

test('his rounds run out, and he goes down into the turret for more', () => {
  const { sim, m } = crewed('panzer', 'rifle'); beast(sim, -62, 12); m.arm.mags = 1; m.arm.mag = 2; let reload = false, down = false; const L = shots(sim, 60, () => { reload ||= m.anim === 'reload'; down ||= m.hatch === 0; if (m.hatch < 1) assert.ok(!m.target, 'from down there he sees nothing'); }); assert.ok(reload && down); assert.ok(L.length > 27, `${L.length} shots`); assert.equal(m.hatch, 1); assert.ok(m.arm.mags > 0);
});

test('an officer keeps to his glasses there and draws his pistol when something is close', () => {
  const { sim, m } = crewed('panzer', 'officer'), q = beast(sim, -86 + 45, 12), seen = new Set(); let L = shots(sim, 20, () => seen.add(m.anim)); assert.equal(L.length, 0); assert.ok(seen.has('glass') && !seen.has('paim'));
  q.x = q.px = -86 + 9; L = shots(sim, 6, () => seen.add(m.anim)); assert.ok(L.length > 3 && L.every((e) => e.w === 'm712')); assert.ok(seen.has('pfire')); assert.ok(q.hp < q.max);
  sim.monsters.length = 0; shots(sim, 1); seen.clear(); L = shots(sim, 12, () => seen.add(m.anim)); assert.equal(L.length, 0); assert.ok(seen.has('glass') && !seen.has('paim'));
});

test('he holds his fire when the officer who leads the tank says so', () => {
  const { sim, v, m } = crewed('panzer', 'rifle'); beast(sim, -86 + 30, 12); v.led = { squad: { told: { fire: 'wait' } } }; assert.equal(shots(sim, 4).length, 0); assert.equal(m.led, null); v.led = null; assert.ok(shots(sim, 4).length > 1);
});
