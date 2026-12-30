// The rifleman the player has become does what he is told, however short the press was.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';

const hero = () => { const sim = new Sim({ seed: 3 }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; const m = sim._soldier('rifle', -60, 0); m.hero = true; sim.hero = m; sim.input = { yaw: Math.PI / 2, pitch: 0, tap: {} }; return [sim, m]; };
const run = (sim, s) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); sim.events.length = 0; } };

test('a click that is over before the next step still fires one round, and only one', () => {
  const [sim, m] = hero(); run(sim, 0.5); const n = m.arm.mag; sim.input.tap.fire = true; run(sim, 1); assert.equal(m.arm.mag, n - 1);
});

test('a click just after a shot waits for the bolt instead of being lost', () => {
  const [sim, m] = hero(); run(sim, 0.5); const n = m.arm.mag; sim.input.tap.fire = true; run(sim, DT); assert.equal(m.arm.mag, n - 1); sim.input.tap.fire = true; run(sim, 0.5); assert.equal(m.arm.mag, n - 2);
});

test('a click while he runs makes him stop running and fire', () => {
  const [sim, m] = hero(); Object.assign(sim.input, { mz: 1, sprint: true }); run(sim, 0.5); assert.ok(m.run); const n = m.arm.mag; sim.input.tap.fire = true; run(sim, DT * 2); assert.equal(m.arm.mag, n - 1);
});

test('clicks while he reloads are not saved up, and a short press of the reload key is enough', () => {
  const [sim, m] = hero(); sim.input.tap.fire = true; run(sim, 0.3); sim.input.tap.reload = true; run(sim, DT); assert.ok(m.reloadT > 0); sim.input.tap.fire = true; run(sim, m.arm.d.reload + 0.5); assert.equal(m.arm.mag, m.arm.d.mag); assert.equal(m.arm.mags, 1);
});

test('holding the button keeps firing until the magazine is empty, then he reloads by himself', () => {
  const [sim, m] = hero(); sim.input.fire = true; let low = 99; for (let i = 0; i < 12 / DT && m.arm.mags === 2; i++) { sim.step(DT); sim.events.length = 0; low = Math.min(low, m.arm.mag); } assert.equal(low, 0); assert.equal(m.arm.mags, 1);
});
