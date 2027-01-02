// Poison gas: what it does to creatures, how long it hangs there, whom of ours it harms and whom not. And what else opens once night 20 is held.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { GAS, cloud, gasAt } from '../js/sim/gas.js';
import { LAST, ROOM, SUPPORT, TECH, UNITS, WEAPONS } from '../js/sim/data.js'; import { mateAhead } from '../js/sim/hero.js';

const quiet = (sky = 'clear') => { const s = new Sim({ seed: 9, plain: true }); s.waves = []; s.soldiers.length = 0; s.phase = 'night'; s.phaseT = s.len = 1e4; s.plan = () => ({ sky, w: [] }); return s; };
const run = (s, t, f) => { const E = []; for (let i = 0; i < Math.round(t / DT); i++) { s.step(DT); f?.(); E.push(...s.events); s.events.length = 0; } return E; };
/** A creature that stays where it is and harms nobody. */
const foe = (s, x, z, k = 'drowned', hp = 1e7) => { const q = spawnMonster(s, k, x, z); q.rise = -1; q.out = true; q.y = s.map.height(x, z); q.hp = q.max = hp; q.def = { ...q.def, speed: 0.0001, dmg: 0 }; return q; };
const man = (s, k, x, z) => { const m = s._soldier(k, x, z); m.order = { x, z, cx: x, cz: z }; return m; };
/** One cloud that is kept full and does not drift off. */
const still = (s, x, z) => { const c = cloud(s, x, z); c.age = GAS.grow; return () => { c.t = GAS.last; c.x = x; c.z = z; }; };
/** The player in the boots of one of them, walking from x to x + way. */
const walk = (s, k, x, way) => { const m = s._soldier(k, x, 10); m.hero = true; s.hero = m; s.input = { yaw: Math.PI / 2, pitch: 0, mx: 0, mz: 1, tap: {} }; const hp = m.hp; let inside = 0; for (let i = 0; i < 30 / DT && m.x < x + way; i++) { s.step(DT); s.events.length = 0; if (gasAt(s, m.x, m.z)) inside += DT; } s.hero = null; return { m, lost: hp - m.hp, inside }; };

test('a gas trooper walks through a cloud and loses nothing, a rifleman on the same way is hurt', () => {
  for (const k of ['gasser', 'rifle']) { const s = quiet(); still(s, -40, 10)(); const r = walk(s, k, -48, 16); assert.ok(r.m.x > -33, `${k} came out on the other side`); assert.ok(r.inside > 0.8, `${k} was in it for ${r.inside}`); if (k === 'gasser') assert.equal(r.lost, 0); else { assert.ok(r.lost > 4, `lost ${r.lost}`); } }
});

test('a gas trooper may stand in it for as long as he likes, and does not step out of it', () => {
  const s = quiet(), m = man(s, 'gasser', -40, 10), hold = still(s, -40, 10), hp = m.hp; const E = run(s, 20, hold); assert.equal(m.hp, hp); assert.ok(gasAt(s, m.x, m.z), 'he stayed'); assert.ok(!E.some((e) => e.t === 'say' && e.k === 'gassed'));
});

test('everybody else of ours is hurt by it, calls out and gets out of it', () => {
  for (const k of ['rifle', 'flamer', 'mg', 'officer']) { const s = quiet(), m = man(s, k, -40, 10), hp = m.hp, hold = still(s, -40, 10); const E = run(s, 1.5, hold); assert.ok(m.hp < hp, `${k} is hurt`); E.push(...run(s, 7, hold)); assert.ok(E.some((e) => e.t === 'say' && e.k === 'gassed' && e.m === m), `${k} calls out`); assert.ok(!gasAt(s, m.x, m.z), `${k} stands at ${m.x}, ${m.z}`); assert.ok(!m.dead, k); }
});

test('men keep out of a cloud on their way, and an order into one ends beside it', () => {
  const s = quiet(), m = s._soldier('rifle', -60, 10), hold = still(s, -40, 10), hp = m.hp; run(s, 1.1, hold); s.order([m], -40, 10); run(s, 14, hold); assert.ok(!gasAt(s, m.x, m.z)); assert.ok(Math.hypot(m.x + 40, m.z - 10) < 14, 'he waits close by'); assert.equal(m.hp, hp);
});

test('the cloud hangs for a long time, in rain not as long', () => {
  const last = (sky) => { const s = quiet(sky); cloud(s, -40, 10); let t = 0; while (s.clouds.length && t < 99) { s.step(DT); t += DT; } return t; }; const dry = last('clear'), wet = last('rain'); assert.ok(Math.abs(dry - GAS.last) < 0.5, `${dry}`); assert.ok(dry >= 20); assert.ok(wet < dry * 0.75, `${wet} in the rain`);
});

test('one tank of gas does far more harm than one tank of fire', () => {
  const harm = (k) => { const s = quiet(); s.tech.flamer = s.tech.gasser = 1; const m = man(s, k, -50, 10), L = [0, 1, 2].map((i) => foe(s, -40 + i, 8.5 + i * 1.5)); m.rank = 1; m.traits = []; run(s, 30); return L.reduce((a, q) => a + q.max - q.hp, 0); }; const fire = harm('flamer'), gas = harm('gasser'); assert.ok(gas > fire * 1.8, `${Math.round(gas)} against ${Math.round(fire)}`);
});

test('whoever has it in his lungs takes more from everything else as well, for a while', () => {
  const s = quiet(), q = foe(s, -40, 10), hit = () => { const hp = q.hp; s.hurt(q, 100, { w: 'g43' }); return hp - q.hp; }; const plain = hit(); cloud(s, -40, 10); run(s, 0.5); assert.ok(q.gas > 0); assert.ok(Math.abs(hit() / plain - GAS.weak) < 0.01); s.clouds.length = 0; run(s, GAS.cling + 0.5); assert.ok(!(q.gas > 0)); assert.equal(hit(), plain);
});

test('what gas kills counts for the man who blew it', () => {
  const s = quiet(), m = man(s, 'gasser', -70, 10), q = foe(s, -40, 10, 'drowned', 60); q.def = { ...q.def }; cloud(s, -40, 10, m); run(s, 3); assert.ok(q.dead); assert.equal(m.kills, 1);
});

test('he looks like the man with the flamethrower at work, and holds it back while men without masks are in the way', () => {
  const s = quiet(), m = man(s, 'gasser', -50, 10); foe(s, -40, 10); let E = run(s, 4); assert.ok(E.some((e) => e.t === 'gas')); assert.ok(!E.some((e) => e.t === 'flame')); assert.ok(s.clouds.length);
  const o = quiet(), a = man(o, 'gasser', -50, 10), b = man(o, 'rifle', -41.5, 10); foe(o, -40, 10); b.hp = b.max = 1e6; E = run(o, 3, () => { b.x = -41.5; b.z = 10; }); assert.ok(!E.some((e) => e.t === 'gas'), 'he would hit the rifleman'); assert.ok(!a.dead);
  const p = quiet(); man(p, 'gasser', -50, 10); const c = man(p, 'gasser', -43, 10); foe(p, -40, 10); E = run(p, 3, () => { c.x = -43; c.z = 10; }); assert.ok(E.some((e) => e.t === 'gas'), 'a man with a mask is not in the way');
});

test('the player is warned of men without masks before him, not of those who wear one', () => {
  for (const [k, is] of [['rifle', true], ['gasser', false]]) { const s = quiet(), m = s._soldier('gasser', -50, 10); m.hero = true; s.hero = m; s.input = { yaw: Math.PI / 2, pitch: 0, mx: 0, mz: 0, tap: {} }; const o = s._soldier(k, -44, 10); run(s, 0.3, () => { o.x = -44; o.z = 10; }); assert.equal(!!mateAhead(s, m), is, k); }
});

test('now and then the tank on a fallen gas trooper leaks', () => { let n = 0; for (let i = 0; i < 40; i++) { const s = quiet(), m = man(s, 'gasser', -40, 10); s.R = () => i / 40; s.hitMan(m, 1e6, {}); if (s.events.some((e) => e.t === 'leak')) { n++; assert.ok(gasAt(s, m.x, m.z)); } assert.ok(m.dead); } assert.ok(n > 8 && n < 24, `${n} of 40`); });

test('there are never more clouds than the machine can carry, and a new evening has none', () => { const s = quiet(); for (let i = 0; i < 90; i++) cloud(s, -90 + (i % 15) * 6, -60 + Math.floor(i / 15) * 12); assert.equal(s.clouds.length, GAS.most); s.beginPrep(); assert.equal(s.clouds.length, 0); });

test('the last step of the command post, of the paratroopers, and the gas open once night 20 is held, not before', () => {
  for (const night of [0, 12, LAST]) { const s = new Sim({ seed: 3 }); s.night = night; s.beginPrep(); s.merit = 99; for (let i = 0; i < 3; i++) assert.equal(s.learn('hq'), ''); for (let i = 0; i < 2; i++) assert.equal(s.learn('para'), ''); for (const k of ['hq', 'para', 'gasser']) assert.equal(s.learn(k), 'late', `${k} on night ${night + 1}`); s.gold = 1e4; assert.equal(s.canHire('gasser'), 'locked'); assert.equal(s.cap(), ROOM[3]); }
  const s = new Sim({ seed: 3 }); s.night = LAST + 1; s.beginPrep(); s.merit = 99; s.gold = 1e4; for (const [k, n] of [['hq', 4], ['para', 3], ['gasser', 1]]) { for (let i = 0; i < n; i++) assert.equal(s.learn(k), '', `${k} ${i + 1}`); assert.equal(s.learn(k), 'max'); } assert.equal(s.cap(), 320); assert.ok(s.cap() > ROOM[3]); assert.equal(s.hire('gasser'), ''); assert.equal(UNITS.gasser.tech, 'gasser'); assert.ok(WEAPONS[UNITS.gasser.w].gas);
  const back = new Sim({ seed: 3, save: JSON.parse(JSON.stringify({ ...s.save(), tech: { ...s.tech } })) }); assert.deepEqual([back.lvl('hq'), back.lvl('para'), back.lvl('gasser')], [4, 3, 1], 'and it is kept');
});

test('at the third level twelve paratroopers jump, two of them with a machine gun, three times a night', () => {
  const drop = (l) => { const s = quiet(); s.tech.para = l; s._charges(); s.gold = 1e4; const left = s.support.para.left; assert.equal(s.call('para', -60, 10), ''); run(s, 16); return { left, by: s.soldiers.reduce((o, m) => ({ ...o, [m.k]: (o[m.k] || 0) + 1 }), {}), n: s.soldiers.length }; };
  const two = drop(2), three = drop(3); assert.equal(two.n, SUPPORT.para.men); assert.equal(two.by.mg, undefined); assert.equal(three.n, 12); assert.equal(three.by.mg, 2); assert.equal(three.left, 3); assert.equal(two.left, 2); assert.equal(TECH.para.cost.length, 3);
});
