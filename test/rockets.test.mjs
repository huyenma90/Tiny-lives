// The Nebelwerfer, the Panzerschreck and the Wirbelwind: what each is good for, what it needs, and what it is bad at.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { newVehicle, CREW } from '../js/sim/soldiers.js';
import { UNITS, WEAPONS, TECH } from '../js/sim/data.js';
import { onWirbel, tubeAt } from '../js/sim/muzzle.js';
import { shipped } from '../js/sim/truck.js';

const run = (s, t, each) => { for (let i = 0; i < t / DT; i++) { s.step(DT); each?.(s); s.events.length = 0; } };
/** A quiet night with nobody in it. */
const empty = (tech = {}) => { const s = new Sim({ seed: 3 }); s.night = 8; Object.assign(s.tech, { mortar: 1, nebel: 1, schreck: 1, halftrack: 1, wirbel: 1, ...tech }); s.gold = 9999; for (const m of [...s.soldiers]) m.dead = true; s.soldiers.length = 0; run(s, 0.1); s.startNight(); s.waves = []; s.lightAt = () => 1; return s; };
const foe = (s, k, x, z) => { const m = spawnMonster(s, k, x, z, 1, 1); m.out = true; m.rise = -1; return m; };
const still = (q, x, z) => () => { if (!q.dead) { q.x = x; q.z = z; q.speed = 0; } };
const gun = (s, x = -62, z = 4) => { const g = s._put('nebel', x, z, Math.PI / 2, 1); s.pending = true; run(s, 0.1); return g; };
const serve = (s, g, n = 3) => { for (let i = 0; i < n; i++) s._soldier('rifle', g.x - 3, g.z - 2 + i * 2); };
const team = (s, x, z) => { const t = s.id++, L = [0, 1].map((role) => s._soldier('schreck', x - role, z + role, { team: t, role })); for (const m of L) Object.assign(m, { traits: [], rank: 1 }); L[0].order = { x, z, cx: x, cz: z }; return L; };
const pack = (s, n, x, z) => Array.from({ length: n }, (_, i) => foe(s, 'drowned', x + (i % 6) * 1.6, z + Math.floor(i / 6) * 1.6));

test('the launcher is silent without its crew, and throws six rockets into a crowd with them', () => {
  const s = empty(), g = gun(s); let n = 0, fell = 0; const count = (s) => { for (const e of s.events) { if (e.t === 'cannon' && e.w === 'nebel') n++; if (e.t === 'blast' && e.k === 'rocket') fell++; } }; pack(s, 30, 40, 0); run(s, 6, count); assert.equal(n, 0, 'nobody is there');
  const o = empty(), h = gun(o); serve(o, h); run(o, 15); const P = pack(o, 30, 50, 0); let first = 0; run(o, 14, (o) => { count(o); if (n && !first) first = o.t; }); assert.equal(n, WEAPONS.nebel.salvo, 'one salvo, then it is loaded'); assert.equal(fell, n); assert.ok(P.filter((q) => q.dead).length >= 8, `${P.filter((q) => q.dead).length} dead`);
});
test('it is not wasted on one or two, nor on what is too near', () => {
  for (const [n, x] of [[2, 50], [30, -50]]) { const s = empty(), g = gun(s); serve(s, g); run(s, 15); for (const m of s.soldiers) m.hp = m.max = 1e6; pack(s, n, x, 0); let c = 0; run(s, 4, (s) => { for (const e of s.events) if (e.t === 'cannon') c++; }); assert.equal(c, 0, `${n} at ${x}`); }
});
test('its smoke brings them to it', () => {
  const end = (smoke) => { const s = empty(), g = gun(s, -40, 30), q = foe(s, 'drowned', -8, 0); g.hp = 1e9; run(s, 1); if (smoke) { g.plume = s.t + 99; s.plumes = [g]; } run(s, 17); return Math.hypot(q.x - g.x, q.z - g.z); }; const a = end(true), b = end(false); assert.ok(a < 13 && b > 30, `${a}`); assert.ok(b > a + 5, `${b} without it`);
});
test('each rocket leaves from a tube of its own', () => { const L = [0, 1, 2, 3, 4, 5].map((i) => tubeAt(0, 0, 0, 0, 0.5, i)); for (let i = 0; i < 6; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(L[i].x - L[j].x, L[i].y - L[j].y, L[i].z - L[j].z) > 0.15, `${i} ${j}`); for (const p of L) assert.ok(p.y > 0.9 && p.z > 0.4); });

test('a Panzerschreck team brings a giant down and lets the small ones be', () => {
  const s = empty(), [g, l] = team(s, -60, 10); for (const m of [g, l]) m.hp = m.max = 1e6; run(s, 4); const hold = still(foe(s, 'brute', -5, 10), -5, 10), q = s.monsters[0]; let n = 0; const was = q.hp; run(s, 22, (s) => { hold(); for (const e of s.events) if (e.t === 'cannon' && e.w === 'schreck') n++; }); assert.ok(n >= 3, `${n} rockets`); assert.ok(q.dead || q.hp < was - 2500, `${q.hp} of ${was}`);
  const o = empty(), [h] = team(o, -60, 10); h.hp = h.max = 1e6; run(o, 4); n = 0; let shots = 0; const d = foe(o, 'drowned', -45, 10), keep = still(d, -45, 10); d.hp = 1e6; run(o, 8, (o) => { keep(); for (const e of o.events) { if (e.t === 'cannon') n++; if (e.t === 'shot' && e.m === h && e.w === 'm712') shots++; } }); assert.equal(n, 0, 'no rocket for that'); assert.ok(shots > 3, `he has drawn his pistol: ${shots}`);
});
test('with his loader beside him he loads faster, and the loader keeps close to him', () => {
  const gap = (alone) => { const s = empty(), [g, l] = team(s, -60, 10); for (const m of [g, l]) m.hp = m.max = 1e6; if (alone) s.soldiers.splice(s.soldiers.indexOf(l), 1); run(s, 5); if (!alone) assert.ok(Math.hypot(g.x - l.x, g.z - l.z) < 3.2, 'he is there'); const q = foe(s, 'brute', -5, 10), hold = still(q, -5, 10), T = []; run(s, 26, (s) => { hold(); q.hp = 1e6; for (const e of s.events) if (e.t === 'cannon') T.push(s.t); }); return T[1] - T[0]; }; const two = gap(false), one = gap(true); assert.ok(one > two * 1.5, `${one} alone, ${two} with him`);
});
test('when the gunner falls his loader takes up the tube', () => { const s = empty(), [g, l] = team(s, -60, 10); run(s, 4); assert.equal(l.arm.w, 'g43'); s.hitMan(g, 1e6, {}); run(s, 5); assert.equal(l.role, 0); assert.equal(l.tube.w, 'schreck'); });
test('when his rockets are gone he fetches more', () => { const s = empty(), [g] = team(s, -60, 10); run(s, 3); g.tube.mag = g.tube.mags = 0; g.order = null; let went = false; run(s, 90, () => { went ||= g.want === 'ammo'; }); assert.ok(went); assert.ok(g.tube.mags >= WEAPONS.schreck.mags - 1, `${g.tube.mags}`); });
test('neither of the two sits down at a gun or in a tank', () => { const s = empty(), g = gun(s), v = newVehicle(s, 'wirbel', -70, 20); s.vehicles.push(v); const L = [...team(s, -66, 6), ...team(s, -66, 18)]; for (const m of L) m.order = null; run(s, 20); assert.ok(g.crew.every((p) => !p.by), 'the launcher is empty'); assert.ok(!v.crew.length, 'so is the tank'); });

test('the Wirbelwind neither drives nor fires before five soldiers are in it', () => {
  const s = empty(), v = newVehicle(s, 'wirbel', -90, 0); s.vehicles.push(v); const at = [v.x, v.z]; let n = 0; const q = foe(s, 'ray', -40, 0), hold = still(q, -40, 0), mine = (s) => { hold(); q.hp = 1e6; for (const e of s.events) if (e.t === 'shot' && e.w === 'flak38' && Math.hypot(e.x - v.x, e.z - v.z) < 4) { n++; assert.ok(v.crew.filter((m) => m.inside).length >= CREW, 'all five of them'); } }; run(s, 5, mine); assert.equal(n, 0); assert.ok(v.hold); assert.deepEqual([v.x, v.z], at);
  for (let i = 0; i < CREW - 1; i++) s._soldier('rifle', -95, i * 2 - 4); run(s, 14, mine); assert.equal(n, 0, 'one is missing'); s._soldier('rifle', -95, 6); run(s, 14, mine); assert.ok(n > 20, `${n} rounds`); assert.ok(!v.hold);
});
test('it brings down what flies, and is thinner than a tank', () => {
  const s = empty(), v = newVehicle(s, 'wirbel', -90, 0); s.vehicles.push(v); for (let i = 0; i < CREW; i++) s._soldier('rifle', -95, i * 2 - 4); run(s, 14); const L = [0, 1, 2].map((i) => foe(s, 'ray', -55, i * 6 - 6)); for (const q of L) q.born = 1; let up = 0; run(s, 20, () => { up = Math.max(up, v.pitch); }); assert.ok(L.every((q) => q.dead), L.map((q) => q.hp | 0).join()); assert.ok(up > 0.05, `${up}`); assert.ok(UNITS.wirbel.hp < UNITS.panzer.hp * 0.7); assert.ok(WEAPONS[UNITS.wirbel.w].air);
});
test('the rounds come out of its four barrels, whichever way the turret points', () => { const v = { x: 0, y: 0, z: 0, yaw: 0.4, tx: 0, tz: 0 }; for (const t of [0, 1.2, -2]) { const L = [0, 1, 2, 3].map((n) => shipped(v, onWirbel(t, 0, n))); for (const p of L) { const d = Math.atan2(p[0], p[2]); assert.ok(p[1] > 2.2 && p[1] < 2.7); void d; } for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(...L[i].map((c, k) => c - L[j][k])) > 0.3); } });
test('all three are on sale, each after its own upgrade', () => { for (const [k, need] of [['nebel', 'mortar'], ['schreck', undefined], ['wirbel', 'halftrack']]) assert.equal(TECH[k].need, need, k); const s = new Sim({ seed: 3 }); s.gold = 9999; assert.ok(s.canHire('schreck')); assert.ok(s.canHire('wirbel')); s.merit = 20; for (const k of ['schreck', 'halftrack', 'wirbel', 'mortar', 'nebel']) assert.equal(s.learn(k), '', k); assert.equal(s.canHire('schreck'), ''); assert.equal(s.canHire('wirbel'), ''); });
test('a saved game keeps them', () => { const s = empty(); team(s, -60, 10); s._put('nebel', -62, 4, 1.5, 1); s.vehicles.push(newVehicle(s, 'wirbel', -90, 0)); s.phase = 'prep'; const b = new Sim({ seed: 3, save: JSON.parse(JSON.stringify({ ...s.save(), tech: { ...s.tech } })) }); assert.equal(b.soldiers.filter((m) => m.k === 'schreck').length, 2); assert.deepEqual(b.soldiers.filter((m) => m.k === 'schreck').map((m) => m.arm.w).sort(), ['g43', 'schreck']); assert.ok(b.structs.some((q) => q.k === 'nebel')); assert.ok(b.vehicles.some((v) => v.k === 'wirbel')); });
