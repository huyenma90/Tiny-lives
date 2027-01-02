// Where the camera of a film stands (js/view/lens.js): never inside a wall, whatever has been built on the beach.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js';
import { buildMap, coast, HQ } from '../js/sim/map.js';
import { eye, spoilt, steer } from '../js/view/lens.js';

const E = Math.PI / 2, bare = new Sim({ map: buildMap(), seed: 5 }), full = new Sim({ map: buildMap(), seed: 6 }); for (let z = -60; z <= 60; z += 12) { full._put('casemate', coast(z) - 14, z, E, 1); full._put('nest', coast(z) + 9, z + 5, E, 1); full._put('bags', coast(z) - 4, z + 3, E, 1); } full._restruct();
const at = (s, a) => eye(a, s.map.height(a[0], a[1])), free = (s, a, b, f, way) => [0, 0.25, 0.5, 0.75, 1].reduce((n, k) => { const o = way?.(k), q = a.map((v, i) => v + ((b[i] ?? 0) - v) * k), x = q[0] + (o?.x || 0), z = q[1] + (o?.z || 0); return n + spoilt(s, eye([x, z, q[2] * f.dist, q[3] + f.yaw, q[4], (q[5] || 0) + f.lift + (o?.y || 0)], o ? 0 : s.map.height(x, z), !!o)); }, 0);

test('a camera in the sea wall, in a bunker, under the ground or right behind sandbags is found out', () => {
  const z = bare.map.walls[20].z, x = bare.map.walls[20].x, y = bare.map.height(x, z); assert.ok(spoilt(bare, { p: [x, y + 0.8, z], l: [x + 14, y, z] }) >= 60, 'in the sea wall'); assert.ok(spoilt(bare, { p: [20, bare.map.height(20, 0) - 1, 0], l: [40, 2, 0] }) >= 100, 'under the sand');
  const b = full.structs.find((s) => s.k === 'casemate'); assert.ok(spoilt(full, { p: [b.x, b.y + 1, b.z], l: [b.x + 20, b.y, b.z] }) >= 100, 'in a bunker'); assert.ok(spoilt(full, { p: [b.x - 7, b.y + 1, b.z], l: [b.x + 20, b.y, b.z] }) > 0, 'a bunker in the way'); assert.equal(spoilt(bare, at(bare, [60, 0, 20, E, 0.2])), 0, 'open sand is clear');
});
test('a shot that is clear stays as it was written', () => { assert.deepEqual(steer(bare, [60, 0, 20, E, 0.2], [64, 2, 18, E, 0.2]), { yaw: 0, dist: 1, lift: 0, bad: 0 }); const r = steer(bare, [HQ.x, 0, 62, E + 2.2, 0.3], [HQ.x, 0, 48, E + 2.6, 0.26]); assert.ok(r.bad === 0 && r.yaw === 0 && r.dist === 1, `the command post itself is not in its own way ${JSON.stringify(r)}`); });
test('the meeting on the sand, seen over our shoulders, is not seen from inside the sea wall', () => {
  for (const [s, u] of [[bare, 7], [full, 12]]) for (let z = -60; z <= 60; z += 20) { const way = () => ({ x: coast(z) + u, y: s.map.height(coast(z) + u, z), z }), a = [1, 3, 17, E + 0.48, 0.045, 1.25], b = [3, 0, 12.5, E + 0.2, 0.03, 1.35], f = steer(s, a, b, way); assert.equal(free(s, a, b, f, way), f.bad); assert.ok(f.bad < 60, `at ${z}: ${JSON.stringify(f)}`); assert.ok(f.bad <= free(s, a, b, { yaw: 0, dist: 1, lift: 0 }, way)); }
});
test('on a beach full of works every shot near the wall finds a clear place, close to where it was meant to be', () => {
  let n = 0; for (const [a, b] of [[[-10, -13, 12, E + 0.98, 0.17], [-9, -9, 11, E + 0.8, 0.13]], [[-9, 6, 12, E - 0.95, 0.15], [-8, 8, 11, E - 0.75, 0.11]], [[-5, -7, 17, E + 0.75, 0.2], [-6, -3, 14, E + 0.55, 0.16]], [[-16, 6, 22, E + 2.45, 0.12, 2], [-18, 2, 19, E + 2.75, 0.1, 1.4]], [[-9, -8, 15, E + 0.16, 0.12, 1], [-4, 0, 26, E - 0.04, 0.1, 5]], [[-6, -2, 9, E - 2.5, 0.1], [-6, 5, 8, E - 2.2, 0.12]]]) { const f = steer(full, a, b); assert.ok(f.bad < 60, `${a}: ${JSON.stringify(f)}`); if (f.yaw || f.lift || f.dist !== 1) n++; } assert.ok(n > 0, 'the bunkers were in the way of some of them');
});
