// What breaks can be mended until the last stretcher team is home in the morning. A crew leaves its tank before it blows up. Engineers weigh whether to go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { newVehicle, CREW } from '../js/sim/soldiers.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { ABLAZE } from '../js/sim/mend.js';

const quiet = (len = 1e4) => { const s = new Sim({ seed: 3, plain: true }); s.waves = []; s.soldiers.length = 0; s.vehicles.length = 0; s.phase = 'night'; s.phaseT = s.len = len; s.doom.man = s.doom.car = 0; return s; };
const run = (s, sec, fn) => { const E = []; for (let i = 0; i < sec / DT; i++) { s.step(DT); E.push(...s.events); s.events.length = 0; if (fn?.()) break; } return E; };
const foe = (s, x, z) => { const m = spawnMonster(s, 'drowned', x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e7; m.def = { ...m.def, speed: 0.001, dmg: 0 }; return m; };
const tank = (s, x = -90, z = 14) => { const v = newVehicle(s, 'panzer', x, z); v.home = [x, z]; s.vehicles.push(v); return v; };

test('the crew gets out of a burning tank and away from it before it blows up', () => {
  const s = quiet(), v = tank(s); for (let i = 0; i < CREW; i++) s._soldier('rifle', -94 + i, 20); run(s, 25, () => v.crew.filter((m) => m.inside).length === CREW); const crew = [...v.crew]; assert.equal(crew.filter((m) => m.inside).length, CREW); s.hitVehicle(v, v.hp * (1 - ABLAZE) + 1); assert.ok(v.burn > 0 && !v.dead);
  const E = run(s, 5); assert.ok(E.some((e) => e.t === 'say' && e.k === 'bailout')); assert.ok(!v.dead); assert.ok(crew.every((m) => !m.inside && m.ride !== v), 'all out'); run(s, 1.5); assert.ok(v.dead); assert.ok(crew.every((m) => !m.dead && m.hp > m.max * 0.5), crew.map((m) => m.hp | 0).join()); assert.ok(crew.every((m) => Math.abs(m.y - s.map.height(m.x, m.z)) < 0.1));
});
test('everybody gets out of a burning half-track too', () => {
  const s = quiet(), v = newVehicle(s, 'halftrack', -90, 14); s.vehicles.push(v); for (let i = 0; i < 7; i++) s._soldier('rifle', -94 + i, 9); s.board([...s.soldiers], v); run(s, 25); const L = s.soldiers.filter((m) => m.up); assert.ok(L.length >= 5, `${L.length} on board`); s.hitVehicle(v, v.hp); run(s, 8.2); assert.ok(v.dead); assert.ok(L.every((m) => !m.dead && !m.ride), L.map((m) => m.hp | 0).join());
});
test('engineers put a fallen work back up and make a burnt-out tank run again', () => {
  const s = quiet(), w = s._put('pak40', -100, 30, 1.57, 1), v = tank(s, -120, 0); s._restruct(); s._soldier('engineer', -112, 14); s.hitStruct(w, 1e6); s.hitVehicle(v, 1e6); assert.equal(s.broken.length, 1); assert.ok(!s.structs.includes(w)); const E = run(s, 170, () => !s.broken.length && !v.dead && !(v.burn > 0)); assert.equal(E.filter((e) => e.t === 'rebuilt').length, 2);
  const n = s.structs.find((q) => q.k === 'pak40'); assert.ok(n && Math.hypot(n.x + 100, n.z - 30) < 0.01 && n.built === 1); assert.ok(n.hp < n.max && n.hp > n.max * 0.4); assert.ok(!v.dead && v.hp > v.max * 0.4);
});
test('only engineers can do that', () => { const s = quiet(), w = s._put('nest', -100, 30, 1.57, 1); s._restruct(); for (let i = 0; i < 4; i++) s._soldier('rifle', -104, 26 + i); s.hitStruct(w, 1e6); run(s, 40); assert.equal(s.broken.length, 1); assert.equal(s.broken[0].fix, 0); });
test('what is still broken when the morning is over is lost, and what is only damaged is not', () => {
  const s = quiet(14), a = s._put('casemate', -60, 20, 1.57, 1), b = s._put('nest', -100, 40, 1.57, 1), v = tank(s, -120, 0); s._restruct(); s.hitStruct(a, 1e6); s.hitStruct(b, b.max * 0.6); s.hitVehicle(v, 1e6); foe(s, 60, 0); let E = run(s, 20); assert.equal(s.phase, 'dawn'); assert.ok(!E.some((e) => e.t === 'forfeit'), 'daybreak takes nothing away'); assert.ok(!s.broken[0].lost && !v.lost);
  s.monsters.length = 0; E = run(s, 80, () => s.phase === 'won'); assert.equal(s.phase, 'won'); const f = E.find((e) => e.t === 'forfeit'); assert.deepEqual([f.works, f.cars, s.stats.scrap], [1, 1, 2]); s.nextNight(); assert.equal(s.broken.length, 0); assert.ok(!s.vehicles.includes(v)); assert.ok(s.structs.includes(b) && b.hp > 0);
});
test('engineers go on mending until the last stretcher team is home, and then it is over', () => {
  const day = (close) => { const s = quiet(3); s.tech.aid = 1; s._put('aid', close ? -60 : -190, 30, Math.PI / 2, 1); const a = s._put('nest', -66, 4, 1.57, 1); s._restruct(); for (const j of [0, 1]) s._soldier('medic', close ? -52 : -180, 24 + j, { team: 900 }); const m = s._soldier('engineer', -74, 4), c = s._soldier('rifle', close ? -50 : -30, 26); run(s, 0.1); s.hitStruct(a, 1e6); m.daze = 9; s.hitMan(c, 1e4); s.broken[0].fix = close ? 0 : 0.35; return { s, c }; };
  const { s, c } = day(false); let E = run(s, 120, () => s.phase === 'won'); assert.ok(c.bed === null && !c.down, 'he was brought home'); assert.ok(E.some((e) => e.t === 'rebuilt'), 'mended in the morning'); assert.ok(E.some((e) => e.t === 'radio' && e.k === 'fixsoon')); assert.ok(!E.some((e) => e.t === 'forfeit')); assert.equal(s.stats.scrap, 0);
  const t = E.findIndex((e) => e.t === 'dawn'), f = E.findIndex((e) => e.t === 'rebuilt'); assert.ok(t >= 0 && f > t, 'after daybreak');
  const q = day(true); q.s.alive.find((m) => m.k === 'engineer').daze = 200; E = run(q.s, 120, () => q.s.phase === 'won'); assert.equal(E.filter((e) => e.t === 'forfeit').length, 1); assert.equal(q.s.stats.scrap, 1);
});
test('an engineer does not leave for what he cannot finish even in the morning', () => { const s = quiet(5), w = s._put('flak88', -150, 20, 1.57, 1); s._restruct(); const m = s._soldier('engineer', -100, 20); m.u = { ...m.u, build: 0.2 }; s.hitStruct(w, 1e6); run(s, 3); assert.notEqual(m.job, s.broken[0]); });
test('he stays at his post while it is in danger, and goes when it is over', () => {
  const s = quiet(), w = s._put('pak40', -100, 60, 1.57, 1); s._put('nest', -60, 10, 1.57, 1); s._restruct(); const m = s._soldier('engineer', -64, 10); s.order([m], -60, 10); run(s, 8); m.order = null; for (let i = 0; i < 12; i++) foe(s, -34 + (i % 4), 4 + i); s.lightAt = () => 0; s.hitStruct(w, 1e6); const E = run(s, 12); assert.notEqual(m.job, s.broken[0]); assert.ok(E.some((e) => e.t === 'say' && e.k === 'later'), 'he says why'); s.monsters.length = 0; run(s, 4); assert.equal(m.job, s.broken[0]);
});
test('he does not walk into a crowd to mend something', () => { const s = quiet(), w = s._put('pak40', -60, 40, 1.57, 1); s._restruct(); const m = s._soldier('engineer', -100, 40); for (let i = 0; i < 10; i++) foe(s, -58 + (i % 3), 36 + i); s.hitStruct(w, 1e6); run(s, 8); assert.notEqual(m.job, s.broken[0]); });
test('the command post calls an engineer to what is out of his sight', () => { const s = quiet(), w = s._put('pak40', -80, 90, 1.57, 1); s._restruct(); const m = s._soldier('engineer', -150, -20); run(s, 2); s.hitStruct(w, 1e6); let went = false; const E = run(s, 30, () => { went ||= m.job === s.broken[0]; return went; }); assert.ok(E.some((e) => e.t === 'radio' && e.k === 'fix')); assert.ok(went); });
test('no two engineers stand in the same place at one wreck', () => { const s = quiet(), v = tank(s, -120, 0); s.hitVehicle(v, 1e6); for (let i = 0; i < 4; i++) s._soldier('engineer', -112, 8 + i * 0.4); run(s, 26); const L = s.soldiers.filter((m) => m.job === v && m.want === 'build'); assert.ok(L.length >= 2, `${L.length}`); for (const a of L) for (const b of L) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.9, Math.hypot(a.x - b.x, a.z - b.z).toFixed(2)); });
