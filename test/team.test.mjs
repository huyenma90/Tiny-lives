// A mortar team is two men: it takes two places, and a rifleman steps in when one of them falls.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { UNITS, seats, head } from '../js/sim/data.js';

const run = (s, t) => { for (let i = 0; i < t / DT; i++) s.step(DT); };
/** A quiet night with one mortar team in place. */
const field = () => { const s = new Sim({ seed: 3, plain: true }); s.gold = 9e4; s.merit = 20; s.learn('mortar'); assert.equal(s.hire('mortar'), ''); run(s, 45); s.startNight(); s.waves = []; s.phaseT = s.len = 1e4; s.doom.man = s.doom.car = 0; return s; };
const pair = (s) => s.soldiers.filter((m) => m.k === 'mortar' && !m.dead).sort((a, b) => a.role - b.role), rifles = (s) => s.soldiers.filter((m) => m.k === 'rifle' && !m.dead).length;
const drop = (s, m) => s.hitMan(m, 9999);

test('a mortar team takes two places in the army', () => {
  const s = new Sim({ seed: 3 }); s.gold = 9e4; s.merit = 20; s.learn('mortar'); const n = s.men(); assert.equal(seats('mortar'), 2); s.hire('mortar'); assert.equal(s.men(), n + 2); run(s, 3); assert.equal(s.men(), n + 2);
  const b = new Sim({ save: JSON.parse(JSON.stringify(s.save())) }); assert.equal(b.men(), n + 2); while (s.men() < s.cap() - 1) assert.equal(s.hire('rifle'), ''); assert.equal(s.canHire('mortar'), 'pair'); assert.equal(s.canHire('rifle'), ''); s.hire('rifle'); assert.equal(s.canHire('mortar'), 'cap');
  for (const k of Object.keys(UNITS)) assert.ok(seats(k) >= 0, k);
});

test('nobody is called over while the second man of a new team is still at the door', () => {
  const s = new Sim({ seed: 3 }); s.gold = 9e4; s.merit = 20; s.learn('mortar'); const n = rifles(s); for (let i = 0; i < 4; i++) s.hire('mortar'); run(s, 12); assert.equal(rifles(s), n); assert.equal(pair(s).length, 8);
});

test('the loader falls: a rifleman comes and loads', () => {
  const s = field(), [gunner, loader] = pair(s), n = rifles(s), men = s.men(); assert.ok(gunner.at && loader.at); drop(s, loader); run(s, 1); const [a, b] = pair(s); assert.equal(a, gunner); assert.equal(b.was, 'rifle'); assert.equal(rifles(s), n - 1); assert.equal(s.men(), men - 1);
  run(s, 60); assert.ok(b.at, 'he is in his place'); assert.equal(b.post.pair ?? b.post.s, a.post.pair ?? a.post.s); assert.equal(a.mate, b); assert.equal(b.arm.w, 'g43');
});

test('the gunner falls: the loader takes the tube, the rifleman loads, and the bombs stay the same', () => {
  const s = field(), [gunner, loader] = pair(s); gunner.arm.mags = 7; run(s, 0.6); drop(s, gunner); run(s, 60); const [a, b] = pair(s); assert.equal(a, loader); assert.equal(a.role, 0); assert.equal(a.arm.w, 'mortar'); assert.equal(a.arm.mags, 7); assert.equal(b.role, 1); assert.ok(a.at && b.at); assert.equal(a.mate, b);
});

test('the fallen man gets up again: he has his place back and the rifleman is a rifleman', () => {
  for (const role of [0, 1]) { const s = field(), n = rifles(s), man = pair(s)[role]; drop(s, man); run(s, 40); assert.equal(rifles(s), n - 1); s.wounded = s.wounded.filter((c) => c !== man); Object.assign(man, { dead: false, down: false, hp: man.max }); if (!s.soldiers.includes(man)) s.soldiers.push(man); run(s, 40); const L = pair(s); assert.equal(L.length, 2); assert.ok(L.includes(man)); assert.deepEqual(L.map((m) => m.role), [0, 1]); assert.equal(rifles(s), n); assert.ok(L.every((m) => m.at)); assert.equal(L[0].arm.w, 'mortar'); assert.equal(L[1].arm.w, 'g43'); }
});

test('the player, his orders and a gun that is being served come first', () => {
  const s = field(), R = s.soldiers.filter((m) => m.k === 'rifle'); R.forEach((m, i) => { if (i) s.order([m], -60, i * 4); else m.hero = true; }); s.hero = R[0]; s.input = { yaw: 0, pitch: 0, tap: {} }; drop(s, pair(s)[1]); run(s, 5); assert.equal(pair(s).length, 1); assert.ok(R.every((m) => m.k === 'rifle'));
});

test('a team that was made up again survives saving', () => {
  const s = field(); drop(s, pair(s)[0]); run(s, 30); const b = new Sim({ save: JSON.parse(JSON.stringify(s.save())) }); run(b, 40); const L = pair(b); assert.deepEqual(L.map((m) => m.role), [0, 1]); assert.equal(L[0].arm.w, 'mortar'); assert.ok(L.every((m) => m.at));
});

test('the roll of men by kind adds up to the army', () => {
  const s = new Sim({ seed: 3 }); s.gold = 9e5; s.merit = 40; for (const k of ['mortar', 'halftrack', 'panzer', 'aid']) s.learn(k); for (const k of ['smg', 'rifle', 'rifle', 'mortar', 'mortar', 'halftrack', 'panzer']) assert.equal(s.hire(k), ''); run(s, 12); const n = head(s); assert.equal(n.mortar, 4); assert.equal(n.panzer, 1);
  const sum = () => { const h = head(s); return Object.entries(h).reduce((a, [k, v]) => a + (seats(k) ? v : 0), 0); }; assert.equal(sum(), s.men()); drop(s, pair(s)[0]); run(s, 1); assert.equal(sum(), s.men()); assert.equal(head(s).mortar, 4, 'a rifleman has joined the team');
});

test('nobody is thrown into a lost place: not with the pack close by, and a man caught on the way fights', () => {
  const s = field(), foe = (x, z) => { const m = spawnMonster(s, 'drowned', x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e6; m.def = { ...m.def, speed: 0.001, dmg: 0 }; return m; }, [gunner, loader] = pair(s), n = rifles(s); const q = foe(gunner.x + 35, gunner.z); run(s, 1.5); drop(s, loader); run(s, 5); assert.equal(rifles(s), n, 'the pack is too close');
  s.monsters.length = 0; run(s, 2); const man = pair(s)[1]; assert.equal(man.was, 'rifle'); void q; foe(man.x + 6, man.z + 6); run(s, 2.5); assert.equal(man.k, 'rifle'); assert.equal(man.team, 0);
});

test('when both have fallen the tube is silent, and it comes back with the first of them', () => {
  const s = field(), n = rifles(s), [gunner, loader] = pair(s); drop(s, loader); run(s, 30); assert.equal(rifles(s), n - 1); drop(s, gunner); run(s, 3); assert.equal(pair(s).length, 0); assert.equal(rifles(s), n);
  s.wounded = s.wounded.filter((c) => c !== loader); Object.assign(loader, { dead: false, down: false, hp: loader.max }); s.soldiers.push(...[loader].filter((m) => !s.soldiers.includes(m))); run(s, 60); const L = pair(s); assert.equal(L.length, 2); assert.equal(L[0], loader); assert.ok(L.every((m) => m.at)); assert.equal(L[0].arm.w, 'mortar');
});
