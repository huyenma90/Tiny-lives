// What is left of things that have been torn down lies on the ground, or on other pieces that do. This runs the real drawing code, with a list in place of the graphics card.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : next(s, c));`));
const THREE = await import('three'), { Battle } = await import('../js/view/battle.js'), { Sim, DT } = await import('../js/sim/sim.js'), { STRUCTS } = await import('../js/sim/data.js'), { newVehicle } = await import('../js/sim/soldiers.js'), { seen } = await import('../js/view/ground.js'), { board, stone, prop, Pile, relief } = await import('../js/view/heap.js'), { shard, BITS, build } = await import('../js/view/kit.js');
const SHAPE = Object.fromEntries(Object.entries(BITS).map(([k, b]) => ['@' + k, k === 'plank' ? board(...b) : stone(shard(...b).attributes.position.array)])), v = new THREE.Vector3(), WORKS = Object.keys(STRUCTS).filter((k) => STRUCTS[k].box && !STRUCTS[k].fixed);
const view = (sim) => Object.assign(Object.create(Battle.prototype), { props: {}, bits: [], contacts: { add() {} }, simRef: sim });
/** The corners of a piece as it lies, in the world. */
const corners = (p) => SHAPE[p.k].pts.map((c) => v.set(...c).multiplyScalar(p.s).applyQuaternion(p.q).toArray().map((x, i) => x + [p.x, p.y, p.z][i]));
/** For every piece: how far its lowest corner is above the ground (or under it), and how far the nearest thing that holds it up is. */
function gaps(L, map) {
  const pile = new Pile((x, z) => seen(map, x, z)), out = []; for (const p of L) { const C = corners(p), G = C.map(([x, y, z]) => y - pile.top(x, z)), near = C.map(([x, , z], i) => [x - p.x, z - p.z, G[i]]).filter((g) => g[2] < 0.03); let held = 0; for (let a = 0; a < 16; a++) { const s = Math.sin(a * Math.PI / 8), c = Math.cos(a * Math.PI / 8); if (near.some(([x, z]) => x * s + z * c > -0.012)) held++; } out.push({ k: p.k, low: Math.min(...G), held: held / 16, deep: Math.min(...C.map(([x, y, z]) => y - seen(map, x, z))) }); pile.add(SHAPE[p.k], p, p.s); } return out;
}
const check = (L, map, what) => { for (const g of gaps(L, map)) { assert.ok(g.low < 0.005, `${what}: a ${g.k} hangs ${(g.low * 100).toFixed(1)} cm above everything`); assert.ok(g.deep > -0.3, `${what}: a ${g.k} is buried ${g.deep.toFixed(2)} m deep`); assert.ok(g.held === 1, `${what}: a ${g.k} is held up on ${(g.held * 100).toFixed(0)} % of the way round its middle`); } };
/** Open ground of a certain steepness. */
const spot = (M, lo, hi, n = 0) => { for (let x = -130; x < 40; x += 3) for (let z = -90; z < 90; z += 3) { const s = M.slope(x, z); if (s > lo && s < hi && !M.blocks.some((b) => Math.hypot(b.x - x, b.z - z) < 14) && !n--) return [x, z]; } };

test('three points hold a thing up, and its weight lies between them', () => {
  const [c, a, b] = prop([[-1, -1, 0], [1, -1, 1], [0, 1, 0.5], [0, 0, 0.2]]); assert.ok(Math.abs(c - 0.5) < 1e-9 && Math.abs(a - 0.5) < 1e-9 && Math.abs(b) < 1e-9);
  const P = new Pile((x) => 0.4 * x), T = board(0.9, 0.06, 0.14), p = P.fit(T, 0, 0, new THREE.Quaternion()); assert.ok(Math.abs(p.lean - Math.atan(0.4)) < 0.01, 'a board lies along the slope'); assert.ok(p.hold > 0.06, 'on the whole of its broad side'); P.add(T, p); const q = P.fit(T, 0, 0.3, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); assert.ok(q.y > 0.05, 'the next one lies across it');
  const h = relief([-1, 0, -1, 1, 0, -1, 0, 1, 1], [0, 1, 2]); assert.ok(Math.abs(h(0, 0) - 0.5) < 1e-6); assert.equal(h(3, 3), 0);
});

test('every piece of every work that is torn down lies on something: on level ground, on a slope and on the sand', () => {
  const sim = new Sim({ seed: 4 }), M = sim.map, b = view(sim); let n = 0; for (const [i, k] of WORKS.entries()) for (const [x, z] of [[-160, 20], spot(M, 0.3, 0.6, i * 3), [10, i * 4 - 40]]) {
    M.heal(); const s = { id: 7 + n, k, def: STRUCTS[k], x, z, yaw: i * 0.7, tip: k === 'tower' ? i : null }, H = b._heap(M, s); assert.ok(H.L.length >= 7); check(H.L, M, `${k} at ${x},${z}`); n += H.L.length;
    if (H.tower) for (const e of [1, 5, 10]) { v.set(0, e, 0).applyQuaternion(H.tower.q); const up = H.tower.y + v.y - seen(M, H.tower.x + v.x, H.tower.z + v.z); assert.ok(up < 1.4, `the tower lies ${up.toFixed(2)} m up, ${e} m from its foot`); }
  } assert.ok(n > 500, `${n} pieces`);
});

test('when a shell digs the ground away under what is left of a work, it comes down into the hole', () => {
  const sim = new Sim({ seed: 4 }), M = sim.map, b = view(sim); sim.structs = sim.structs.filter((s) => s.k === 'hq'); let drawn = []; for (const k of Object.keys(SHAPE)) b.props[k] = { push: (l, x, y, z, s, a, c, d, e) => drawn.push({ k, x, y, z, s, q: new THREE.Quaternion(a, c, d, e) }) }; b._vis = () => true;
  const s = sim._put('dump', -28, 4, 0.3, 1); sim.wreck(s); const draw = (n = 1) => { for (let i = 0; i < n; i++) { drawn = []; b._ruins(sim, { x: -28, y: 30, z: 4 }, 0.05); } }; draw(); const before = drawn.map((p) => p.y); assert.ok(before.length >= 7);
  sim.blast(-28, M.height(-28, 4), 4, 6, 0, { crater: 3 }); assert.ok(M.height(-28, 4) < Math.min(...before) - 0.3, 'there is a hole'); draw(); const falling = drawn.map((p) => p.y); draw(40); assert.ok(drawn.some((p, i) => falling[i] > p.y + 0.15 && falling[i] < before[i] - 0.05), 'they fall, they do not jump'); check(drawn, M, 'in the hole'); assert.ok(drawn.some((p, i) => p.y < before[i] - 0.3));
});

test('splinters come to rest on the ground, and fall again when it is dug away', () => {
  const sim = new Sim({ seed: 4 }), M = sim.map, b = view(sim); for (const [x, z] of [[-150, 20], spot(M, 0.3, 0.6), [-28, 4]]) for (const k of Object.keys(SHAPE)) for (let i = 0; i < 6; i++) b.bit(k, x + i * 0.4, M.height(x, z) + 2, z, i - 3, 3, 1, 0.6 + i * 0.3, 400);
  const settle = (s) => { for (let t = 0; t < s; t += 0.05) b._pieces(sim, 0.05); }; settle(14); assert.ok(b.bits.every((p) => p.rest && p.still), 'all lie still'); for (const p of b.bits) check([p], M, 'a splinter'); const low = b.bits.filter((p) => Math.hypot(p.x + 28, p.z - 4) < 2); assert.ok(low.length); const was = low.map((p) => p.y);
  M.crater(-28, 4, 3, 1); settle(5); for (const p of b.bits) check([p], M, 'after the shell'); assert.ok(low.some((p, i) => p.y < was[i] - 0.3));
});

test('a burnt-out car sinks into the hole that a shell digs under it', () => {
  for (const k of ['halftrack', 'panzer', 'tiger']) { const sim = new Sim({ seed: 4 }), M = sim.map, c = newVehicle(sim, k, -28, 4); sim.vehicles.push(c); for (let i = 0; i < 20; i++) sim.step(DT); c.dead = true; c.hp = 0; const y = c.y; M.crater(c.x, c.z, 4, 1.2); for (let i = 0; i < 60; i++) sim.step(DT); assert.ok(c.y < y - 0.3, `${k} still hangs at ${(c.y - y).toFixed(2)}`); let gap = 0; for (const a of [-1, 0, 1]) gap += (c.y - M.height(c.x + Math.sin(c.yaw) * a * 2, c.z + Math.cos(c.yaw) * a * 2)) / 3; assert.ok(Math.abs(gap) < 0.25, `${k}: ${gap.toFixed(2)} m of air under it`); }
});

test('no shell digs up the stone floor under the two burnt-out villas', () => {
  const M = new Sim({ seed: 4 }).map, L = M.statics.filter((s) => s.k === 'ruin'); assert.equal(L.length, 2); for (const s of L) { const at = [[0, 0], [3, 2], [-4, -3]].map(([a, b]) => [s.x + a, s.z + b]), was = at.map((p) => M.height(...p)); M.crater(s.x, s.z, 4, 1.3); at.forEach((p, i) => assert.equal(M.height(...p), was[i])); }
});

test('the loose stones and timbers of the ruins lie on something too', () => {
  for (const [k, least] of [['rubble', 200], ['ruin', 130], ['hqruin', 20]]) { const fit = Pile.prototype.fit, add = Pile.prototype.add, L = []; let last = null; Pile.prototype.fit = function (T, ...a) { const p = fit.call(this, T, ...a), G = T.pts.map((c) => { v.set(...c).applyQuaternion(p.q); return p.y + v.y - this.top(p.x + v.x, p.z + v.z); }); last = { p, gap: Math.min(...G) }; return p; }; Pile.prototype.add = function (T, p, s) { if (last?.p === p) L.push(last.gap); return add.call(this, T, p, s); }; try { build(k); } finally { Pile.prototype.fit = fit; Pile.prototype.add = add; } assert.ok(L.length >= least, `${k}: ${L.length}`); for (const g of L) assert.ok(Math.abs(g) < 0.02, `${k}: ${(g * 100).toFixed(1)} cm`); }
});
