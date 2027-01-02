// Men who fall are not dead yet. Stretcher teams weigh the danger, throw smoke, and carry them to the aid station.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { danger } from '../js/sim/medic.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; sim.tech.aid = 1; sim.doom.man = sim.doom.car = 0; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.(sim)) return i * DT; sim.events.length = 0; } return s; };
const beast = (sim, k, x, z) => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; return m; };
const tent = (sim) => { const s = sim._put('aid', -92, 20, Math.PI / 2, 1); sim._restruct(); return s; };
const team = (sim, x, z) => [0, 1].map((i) => sim._soldier('medic', x, z + i * 2, { team: 77, role: i }));
const drop = (sim, x, z) => { const m = sim._soldier('rifle', x, z); sim.hitMan(m, 1e4, { x: x + 3, z }); return m; };

test('a man without strength falls but is not dead, and dies only when the night ends without him in the tent', () => {
  const sim = quiet(), m = drop(sim, -60, 10); run(sim, 30); assert.equal(sim.stats.lost, 0); assert.equal(sim.stats.down, 1); assert.ok(sim.wounded.includes(m) && m.down); assert.ok(!sim.soldiers.includes(m), 'he no longer fights'); assert.ok(Math.hypot(m.x + 60, m.z - 10) < 1, 'he lies where he fell');
  sim._win(); assert.equal(sim.stats.lost, 1); assert.equal(sim.wounded.length, 0);
});

test('two medics carry him to the tent on a stretcher, side by side all the way, and he fights again', () => {
  const sim = quiet(), s = tent(sim), T = team(sim, -90, 28), m = drop(sim, -62, 14); let far = 0, carried = 0; run(sim, 70, () => { const t = sim.crews[0]; if (t?.st === 'carry') { carried++; far = Math.max(far, Math.abs(Math.hypot(T[0].x - T[1].x, T[0].z - T[1].z) - 2.25)); assert.ok(Math.hypot(m.x - t.x, m.z - t.z) < 0.01, 'he moves with the stretcher'); } return m.bed; });
  assert.ok(carried > 40, 'carried'); assert.ok(far < 0.7, `bearers stay ${far.toFixed(2)} m from their distance`); assert.equal(m.bed, s); run(sim, 40); assert.ok(sim.soldiers.includes(m) && !m.dead && m.hp > 50, 'back on his feet'); assert.equal(sim.stats.saved, 1); assert.equal(sim.stats.lost, 0);
});

test('whoever is in the tent at the end lives, whoever is not dies', () => {
  const sim = quiet(), s = tent(sim), a = drop(sim, -60, 10), b = drop(sim, -50, 30); run(sim, 0.1); a.bed = s; sim._win(); assert.equal(sim.stats.lost, 1); assert.equal(sim.stats.saved, 1); assert.ok(sim.soldiers.includes(a)); assert.ok(!sim.soldiers.includes(b));
});

test('with nobody on the ground they go to a man who is hurt and bind his wound where he stands', () => {
  const sim = quiet(), s = tent(sim); team(sim, -90, 28); const m = sim._soldier('rifle', -60, 14); m.order = { cx: -60, cz: 14, x: -60, z: 14 }; m.hp = m.max * 0.3; let near = 0, knelt = 0; const at = run(sim, 60, () => { const t = sim.crews[0]; if (t?.st === 'tend' && t.near) { near++; if (m.anim === 'treat') knelt++; assert.equal(t.h, m); assert.equal(t.a.anim, 'tend'); } return m.hp >= m.max; });
  assert.ok(at < 40, `well again after ${at.toFixed(0)} s`); assert.ok(near > 40 && knelt > 40, 'one winds the bandage, the other holds out his arm'); assert.equal(sim.stats.down, 0); assert.equal(sim.stats.dressed, 1);
  run(sim, 30); const t = sim.crews[0]; assert.equal(t.st, 'wait'); assert.ok(Math.hypot(t.a.x - s.x, t.a.z - s.z) < 9, 'back at the tent'); assert.equal(m.nurse, null);
});

test('a man who has fallen comes before a man who is only hurt, and nobody binds wounds with a creature at his elbow', () => {
  const sim = quiet(); tent(sim); team(sim, -90, 28); const m = sim._soldier('rifle', -40, 14); m.order = { cx: -40, cz: 14, x: -40, z: 14 }; m.hp = m.max * 0.4; run(sim, 3); assert.equal(sim.crews[0].h, m); const d = drop(sim, -66, 20); run(sim, 1); assert.equal(sim.crews[0].c, d); assert.equal(sim.crews[0].h, null); assert.equal(m.nurse, null);
  const two = quiet(); tent(two); team(two, -90, 28); const h = two._soldier('rifle', -60, 14); h.order = { cx: -60, cz: 14, x: -60, z: 14 }; h.hp = h.max * 0.3; run(two, 40, () => two.crews[0].st === 'tend'); assert.equal(two.crews[0].st, 'tend'); const q = beast(two, 'drowned', -54, 14); q.hp = 1e6; q.stun = 1e9; q.def = { ...q.def, speed: 0, aggro: 0 }; run(two, 0.2); assert.notEqual(two.crews[0].st, 'tend'); assert.equal(h.nurse, null);
});

test('medics stay away while too many creatures stand over him, and go once they are gone', () => {
  const sim = quiet(); tent(sim); team(sim, -90, 28).forEach((q) => { q.smoke = 0; }); const m = drop(sim, -40, 14), foes = []; for (let i = 0; i < 14; i++) { const q = beast(sim, 'drowned', -38 + (i % 4), 9 + i * 0.7); q.hp = 1e6; q.stun = 1e9; q.def = { ...q.def, speed: 0, aggro: 0 }; foes.push(q); }
  run(sim, 0.2); assert.ok(danger(sim, -40, 14) > 5); sim.crews.forEach((t) => { t.a.smoke = t.b.smoke = 0; }); let went = 0; run(sim, 12, () => { for (const q of sim.soldiers) q.smoke = 0; went += sim.crews[0]?.st === 'go' ? 1 : 0; }); assert.equal(went, 0, 'nobody walks into that');
  for (const q of foes) q.dead = true; run(sim, 60, () => m.bed); assert.ok(m.bed, 'fetched when it was safe');
});

test('each medic has one smoke bomb, and creatures lose sight of men behind smoke', () => {
  const sim = quiet(); tent(sim); team(sim, -90, 28); const m = drop(sim, -48, 14); for (let i = 0; i < 2; i++) { const q = beast(sim, 'drowned', -45 + i, 10 + i * 2); q.hp = 1e6; q.def = { ...q.def, speed: 0.01 }; } let clouds = 0, last = 0, most = 0; run(sim, 40, () => { if (sim.crews[0]?.st === 'wait') clouds = 0; if (sim.smokes.length > last) clouds++; last = sim.smokes.length; most = Math.max(most, clouds); return m.bed; }); assert.ok(most >= 1 && most <= 2, `${most} clouds in one run`);
  const b = quiet(), man = b._soldier('rifle', -50, 0); man.hp = man.max = 1e6; man.arm = { ...man.arm, mag: 1e4, d: { ...man.arm.d, dmg: 0 } }; man.order = { x: -50, z: 0, cx: -50, cz: 0 }; const q = beast(b, 'drowned', -38, 0); q.hp = 1e6; q.def = { ...q.def, speed: 0.01 }; run(b, 2); assert.equal(q.target, man); b.smokes.push({ x: -44, z: 0, r: 0, age: 0 }); run(b, 5); assert.equal(q.target, null, 'he is out of sight'); run(b, 14); assert.equal(q.target, man, 'and in sight again when it has blown away');
});

test('a medic has twenty rounds and no more until he is back at the tent', () => {
  const sim = quiet(); tent(sim); const [a] = team(sim, -90, 28); assert.equal(a.arm.mag, 20); assert.equal(a.arm.mags, 0); const m = drop(sim, -58, 14); let shots = 0; for (const q of sim.soldiers) q.hp = q.max = 1e6; run(sim, 40, () => { if (sim.crews[0]?.st === 'carry' && !sim.monsters.length) for (let i = 0; i < 2; i++) { const q = beast(sim, 'drowned', a.x + 6, a.z + i); q.hp = 1e6; } for (const e of sim.events) if (e.t === 'shot' && e.w === 'm712') shots++; return m.bed; }); assert.ok(shots > 3, `${shots} shots`); assert.ok(shots <= 40, 'two men, one magazine each');
});

test('medics can be called only with an aid station, three teams for each', () => {
  const sim = quiet(); sim.gold = 9e3; assert.equal(sim.canHire('medic'), 'aid'); tent(sim); for (let i = 0; i < 3; i++) assert.equal(sim.hire('medic'), ''); assert.equal(sim.canHire('medic'), 'crews');
});

test('the same medics go out again the next night, and the night after that', () => {
  const sim = quiet(), s = tent(sim), T = team(sim, -90, 28); T.forEach((q) => { q.hp = q.max = 1e6; });
  for (let night = 0; night < 3; night++) {
    const m = drop(sim, -62, 14); run(sim, 70, () => m.bed); assert.equal(m.bed, s, `night ${night + 1}: fetched while it was still night`); assert.equal(sim.phase, 'night');
    sim._win(); run(sim, 0.2); sim.nextNight(); run(sim, 0.2); assert.equal(sim.crews.length, 1, `evening ${night + 2}: the team stands ready`); assert.ok(T.every((q) => q.crew === sim.crews[0])); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.monsters.length = 0;
  }
});

test('the medics work all over the map: they fetch the fallen and bind wounds in the farthest corners', () => {
  for (const [x, z] of [[-10, 185], [-10, -185], [-220, -185], [11, -120], [60, 30]]) {
    const sim = quiet(), s = tent(sim); team(sim, -90, 28); const m = drop(sim, x, z); const at = run(sim, 200, () => m.bed); assert.equal(m.bed, s, `a man at ${x}, ${z} is brought in`); assert.ok(at < 180);
    const b = quiet(); tent(b); team(b, -90, 28); const h = b._soldier('rifle', x, z); h.order = { cx: x, cz: z, x, z }; h.hp = h.max * 0.3; run(b, 100, () => h.hp >= h.max); assert.ok(h.hp >= h.max, `a man at ${x}, ${z} is bandaged`);
  }
});

test('in the morning a team that is already out brings its man in, however far it is, but nobody sets out after the minute is over', () => {
  const sim = quiet(), s = tent(sim), T = team(sim, -90, 28); sim.night = 4; const m = drop(sim, -10, -185); run(sim, 1); sim._dawn(); assert.equal(sim.phase, 'dawn'); const late = drop(sim, -20, 170); late.tryT = 1e9; run(sim, 70, () => sim.phase === 'won'); assert.equal(sim.phase, 'dawn', 'the night is not closed while they carry him'); late.tryT = 0; let two = 0; run(sim, 160, () => { two += sim.crews.some((t) => t.c === late) ? 1 : 0; return sim.phase === 'won'; }); assert.equal(sim.phase, 'won'); assert.equal(two, 0); assert.equal(sim.stats.saved, 1); assert.equal(sim.stats.lost, 1); assert.ok(sim.soldiers.includes(m) && T && s);
});
