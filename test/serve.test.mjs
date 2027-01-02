// The men at a gun hold what they work with: the handwheels turn in their hands, the shells come out of the box and go into the breech.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : next(s, c));`));
const { Sim, DT, place } = await import('../js/sim/sim.js'), { spawnMonster } = await import('../js/sim/monsters.js'), { unpack } = await import('../js/view/crowd.js'), { poses } = await import('../js/view/officer.js'), { Serve, CREWS, behindShield } = await import('../js/view/serve.js'), { V } = await import('../js/view/pose.js');

const { onQuad } = await import('../js/sim/muzzle.js'), { Quaternion, Euler } = await import('../vendor/three/three.module.js');
const load = (id) => { const b = readFileSync(new URL(`../assets/models/${id}.bin`, import.meta.url)); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const soldier = load('soldier'); poses(soldier); Serve.room(soldier); const MODELS = Object.fromEntries(Object.values(CREWS).map((C) => [C.prop, load(C.prop)]));
/** What the picture needs of the battle, without a picture. */
function stage(kind, at = [-88, 2]) {
  const sim = new Sim({ seed: 11 }); sim.night = 6; Object.assign(sim.tech, { mortar: 1, pak40: 1, flak88: 1, flak38: 1 }); sim.beginPrep(); for (const L of [sim.soldiers, sim.vehicles, sim.waves]) L.length = 0; sim.phase = 'night'; sim.phaseT = sim.len = 1e5; sim.lightAt = () => 1; const s = sim._put(kind, ...at, Math.PI / 2, 1); sim._restruct(); sim.step(DT);
  const men = sim.posts.filter((p) => p.s === s && p.crew >= 0).map((p) => { const m = sim._soldier('rifle', p.x, p.z, {}); Object.assign(m, { post: p, at: true, y: p.y, yaw: p.yaw }); p.by = m.id; return [m, p]; });
  const props = {}, drawn = new Map(), prop = (k) => (props[k] ||= { meta: MODELS[k], n: 0, push(...a) { this.n++; (this.all ||= []).push(a); if (this.all.length > 9) this.all.shift(); this.last = a; } }); for (const k of ['@shell88', '@shellbox', '@shell75', '@shellrow', '@mag20', '@drum', ...Object.keys(MODELS)]) prop(k); const b = { men: { meta: soldier, bones: { addUpdateRange() {} } }, props, contacts: { add() {} }, _man: (m, x, y, z, yaw, clip) => drawn.set(m, { x, y, z, yaw, clip }) }, serve = new Serve(b), cam = { x: s.x, y: s.y + 5, z: s.z - 5 }, foes = [];
  const foe = (ahead, left, up = 0) => { const [x, z] = place(s, left, ahead), q = spawnMonster(sim, up ? 'ray' : 'brute', x, z); Object.assign(q, { rise: -1, out: true, hp: 1e9, max: 1e9 }); foes.push([q, x, z, up]); return q; };
  const frame = (each) => { for (const [m, p] of men) if (!m.dead && m.post !== p) { sim._release(m); Object.assign(m, { post: p, at: true, goal: null, path: null, x: p.x, y: p.y, z: p.z }); p.by = m.id; } for (const [q, x, z, up] of foes) { q.x = x; q.z = z; if (up) q.air = up; } sim.step(DT); sim.events.length = 0; for (const p of Object.values(props)) p.n = 0; serve.begin(sim, DT); for (const [m] of men) serve.man(m, m.x, m.y, m.z, m.yaw, DT, cam); serve.end(sim); each?.(); };
  return { sim, s, men: men.map(([m]) => m), serve, props, drawn, foe, run: (sec, each) => { for (let t = 0; t < sec; t += DT) frame(each); }, get gun() { return serve.of(s); } };
}
const worst = (S) => Object.entries(S.serve.miss).map(([k, v]) => `${k} ${(v * 1000).toFixed(0)} mm`).join(', ');

for (const kind of ['flak88', 'pak40', 'flaktower']) test(`${kind}: every hand reaches what it holds, wherever the gun points`, () => {
  const S = stage(kind); S.run(3); S.serve.miss = {}; for (const [a, l, u] of kind === 'flaktower' ? [[40, 0, 20], [30, 30, 8], [20, -40, 30]] : [[60, 4, 0], [50, 40, 0], [60, -50, 0]]) { const q = S.foe(a, l, u); S.run(7); q.hp = 0; q.dead = true; S.run(1); }
  assert.equal(S.men.filter((m) => m._serve?.u === 1).length, CREWS[kind].men.length, 'all of them are at the gun'); for (const [k, v] of Object.entries(S.serve.miss)) assert.ok(v < 0.01, `${k}: ${(v * 1000).toFixed(0)} mm short`);
});

test('the handwheels go round with the gun, and only as it does', () => {
  const S = stage('flak88'); S.run(2); const turned = (sec) => { let n = 0, was = S.gun.a[0]; S.run(sec, () => { n += Math.abs(Math.atan2(Math.sin(S.gun.a[0] - was), Math.cos(S.gun.a[0] - was))); was = S.gun.a[0]; }); return n; }; const quiet = turned(2); S.foe(40, 60); const busy = turned(2);
  assert.ok(busy > 2 && busy > quiet * 3, `${busy.toFixed(1)} against ${quiet.toFixed(1)}`);
});
for (const [kind, shell] of [['flak88', '@shell88'], ['pak40', '@shell75']]) test(`${kind}: between two shots a shell goes from the box into the breech`, () => {
  const S = stage(kind); S.run(3); S.foe(60, 4); let near = 9, gone = 0, held = 0, shots = new Set(); S.run(12, () => { const g = S.gun, u = (S.serve.now - g.shot) / g.fit; shots.add(g.shot); if (shots.size < 2) return; if (!S.props[shell].n) { gone++; assert.ok(u > 1.6 && u < 2.6, `no shell ${u.toFixed(2)} s after the shot`); return; } held++; const a = S.props[shell].last, L = CREWS[kind].load, t = g.at(0, L.y, L.z, true); near = Math.min(near, Math.hypot(a[1] - t.x, a[2] - t.y, a[3] - t.z)); });
  assert.ok(shots.size > 2 && gone > 2 && held > gone, `${shots.size} shots, ${held} pictures with a shell, ${gone} without`); assert.ok(near < 0.05, `its base stays ${(near * 100).toFixed(0)} cm from the breech`);
});
test('flaktower: when the guns are empty, four magazines come out and go back in', () => {
  const S = stage('flaktower'); S.run(3); S.foe(40, 0, 20); S.run(1); assert.equal(S.props['@mag20'].n, 0); S.s.arm.mag = 0; let most = 0; S.run(4.5, () => { most = Math.max(most, S.props['@mag20'].n); }); assert.equal(most, 4); assert.equal(S.gun.mag, 0);
});
test('who takes up his rifle leaves the gun, and comes back to it', () => {
  const S = stage('flak88'); S.run(3); const m = S.men[1], near = S.foe(-5, 1); let off = 0; S.run(3, () => { S.drawn.delete(m); }); S.run(3, () => { if (!S.drawn.has(m)) off++; S.drawn.delete(m); }); near.hp = 0; near.dead = true; S.run(6); assert.ok(off > 20, `away for ${off} pictures`); assert.equal(m._serve?.u, 1, 'he is at his place again');
});
test('a gunner keeps his hands on his MG 42, also while he changes the drum', () => {
  const S = stage('flak88'); S.run(0.2); const Q = (w, p) => new Quaternion().setFromEuler(new Euler(-p, w, 0, 'YXZ')), m = { shade: 0.3, reloadT: 0, x: 5, y: 3, z: 7 }, drums = S.props['@drum'], at = (w, p) => S.serve.gunner(m, 4.6, 5, 3, 7, w, null, V(5 + Math.sin(w) * 0.12, 4.1, 7 + Math.cos(w) * 0.12), Q(w, p), 5); S.serve.miss = {};
  for (const p of [-0.5, -0.2, 0, 0.3, 0.6]) { drums.n = 0; assert.match(at(1, p), /^live/); assert.equal(drums.n, 2, 'one on the gun, one on his hip'); } const where = new Set(); for (let t = 4.6; t > 0; t -= DT) { m.reloadT = t; at(1, 0.1); where.add(m._gun.hand); } assert.deepEqual([...where].sort(), ['gun', 'hand', 'hip']); for (const [k, v] of Object.entries(S.serve.miss)) assert.ok(v < 0.01, `${k}: ${(v * 1000).toFixed(0)} mm short`);
  for (let i = 0; i < 60; i++) S.serve.end(S.sim); assert.ok(S.serve.free.length >= 50, 'who has gone gives his place back');
});
test('the gunner of a half-track stays inside the hull wherever his gun points, his hands on it and his feet where they are', () => {
  const S = stage('flak88'); S.run(0.2); S.serve.miss = {}; const F = S.serve.F, L = soldier.lods[0], [lo, hi] = soldier.bbox, m = { shade: 0.3, reloadT: 0, ride: {} }, feet = [[], []], skin = []; for (let i = 0; i < L.count; i += 5) skin.push([V(...[0, 1, 2].map((c) => lo[c] + (L.pos[i * 4 + c] / 65535) * (hi[c] - lo[c]))), [0, 1, 2, 3].map((k) => [L.si[i * 4 + k], L.sw[i * 4 + k] / 255]).filter((q) => q[1] > 0.02)]);
  const wall = (y) => (y < 1.4 ? 0.55 + (y - 0.8) * 0.6 : 0.91 - (y - 1.4) * 0.8), p = V(), q = V(); let out = 0, where = ''; /* half the width inside the hull: 1.1 m at the floor, 1.8 m where it is widest, 1.2 m at its rim, which is 1.8 m above the tracks */
  for (let w = -1.7; w < 1.75; w += 0.17) for (const up of [-0.2, 0.1, 0.35]) {
    const A = behindShield(w, up), c = Math.cos(A.yaw), s = Math.sin(A.yaw), car = (v) => v.set(A.x + v.x * c + v.z * s, 0.73 + v.y, A.z - v.x * s + v.z * c); assert.match(S.serve.gunner(m, 4.6, A.x, 0.73, A.z, A.yaw, [0, 0], V(-0.02 - Math.sin(w) * 0.12, 1.96, 0.065 - Math.cos(w) * 0.12), new Quaternion().setFromEuler(new Euler(-up, w, 0, 'YXZ')), 5, false, A), /^live/);
    for (const [v, W] of skin) { p.set(0, 0, 0); let n = 0; for (const [b, k] of W) { p.addScaledVector(F.at(b, v, q), k); n += k; } car(p.multiplyScalar(1 / n)); const d = p.y > 0.8 && p.y < 1.8 ? Math.abs(p.x + 0.01) - wall(p.y) : 0; if (d > out) { out = d; where = `gun ${w.toFixed(2)} to the left, ${up} up: ${p.toArray().map((x) => x.toFixed(2))}`; } }
    [[58, 17.99], [52, -17.99]].forEach(([b, x], i) => feet[i].push(car(F.at(b, [x, 13.51, -8.11])).clone()));
  }
  assert.ok(out < 0.02, `${(out * 100).toFixed(0)} cm through the side of the car, ${where}`); for (const [k, v] of Object.entries(S.serve.miss)) assert.ok(v < 0.01, `${k}: ${(v * 1000).toFixed(0)} mm short`); for (const P of feet) for (const f of P) assert.ok(f.distanceTo(P[0]) < 0.03, `a foot slides ${(f.distanceTo(P[0]) * 100).toFixed(0)} cm`);
});
test('the rules know where the four barrels of the flak tower end', () => {
  const S = stage('flaktower'); S.run(2); const g = S.gun, s = S.s, [, hi] = MODELS.flak38.bbox; for (const [turret, pitch] of [[0, 0], [0.7, 0.4], [-1.2, 0.9]]) for (const n of [0, 1, 2, 3]) { Object.assign(s, { turret, pitch }); g.T = g.tu = turret; g.P = g.pi = pitch; const p = onQuad(s.x, s.y + s.def.gunAt[1], s.z, s.yaw + s.turret, s.pitch, n), q = g.at(n & 1 ? 0.44 : -0.44, n & 2 ? 1.439 : 1.046, hi[2], true), d = Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z); assert.ok(d < 0.05, `barrel ${n}: ${(d * 100).toFixed(1)} cm`); }
});
