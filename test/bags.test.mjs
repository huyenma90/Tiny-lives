// No sandbag hangs in the air: not on a slope, not over an old trench, not at the edge of the hole that was dug behind it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : next(s, c));`));
const { Kit, BUILDS, HUBBED } = await import('../js/view/kit.js'), { Sim } = await import('../js/sim/sim.js'), { rise, fit } = await import('../js/sim/lay.js');
const WORKS = { nest: 'nest', foxhole: 'foxhole', trench: 'trench', mortarpit: 'pit' }, YAW = 1.3, c = Math.cos(YAW), n = Math.sin(YAW);
/** The bags of a work that have no other bag under them: [x, height of the underside, z]. */
function lowest(k) { const L = [], kit = new Kit(); kit.bag = function (x, y, z) { L.push([x, y - 0.015, z]); return this; }; BUILDS[WORKS[k]](kit); return L.filter(([x, y, z]) => !L.some(([a, b, d]) => b < y - 0.05 && Math.hypot(a - x, d - z) < 0.35)); }
/** The highest of them above the ground, with the work standing at (x, z). */
const gap = (sim, k, low, x, z) => { sim.map.heal(); const s = sim._put(k, x, z, YAW, 1); sim.structs.pop(); return [Math.max(...low.map(([a, y, b]) => s.y + rise(s, a, b) + y - sim.map.height(x + a * c + b * n, z - a * n + b * c))), s]; };

test('the lowest sandbags of every work lie on the ground, wherever it may be built', () => {
  const sim = new Sim({ seed: 4 }); sim.gold = 1e9; for (const k of Object.keys(WORKS)) {
    const low = lowest(k); let sites = 0, steep = 0; assert.ok(low.length > 6, k); for (let x = -140; x < -20; x += 7) for (let z = -110; z < 110; z += 9) {
      sim.map.heal(); if (!['', 'locked'].includes(sim.canPlace(k, x, z, YAW))) continue; sites++; if (sim.map.slope(x, z) > 0.4) steep++; const [g] = gap(sim, k, low, x, z); assert.ok(g < 0.12, `${k} at ${x},${z}: a bag hangs ${g.toFixed(2)} m above the ground`);
    }
    assert.ok(sites > 100 && steep > 5, `${k}: ${sites} places, ${steep} of them steep`);
  }
});

test('a nest over an old trench stands on filled ground, and where it is shown is where it will be', () => {
  const sim = new Sim({ seed: 4 }), M = sim.map, [px, pz] = M.trenches.flat().find(([x, z]) => M.inside(x, z) && Math.abs(z) < 100), low = lowest('nest'), box = [1.8, 1.7];
  M.heal(); const [y, lay, bed] = fit(M, 'nest', px, pz, YAW, box), before = M.height(px, pz), far = M.height(px + 9, pz + 9); assert.equal(bed, true, 'the ground there is too broken to follow'); const [g, s] = gap(sim, 'nest', low, px, pz);
  assert.ok(g < 0.12, `${g.toFixed(2)} m`); assert.ok(M.height(px, pz) > before + 0.2, 'the trench is filled under it'); assert.equal(M.height(px + 9, pz + 9), far, 'and only there'); assert.deepEqual([s.y, s.lay], [y, lay]);
  M.heal(); let plain = 0; for (let x = -130; x < -100; x += 5) for (let z = -40; z < 40; z += 10) if (!fit(M, 'nest', x, z, YAW, box)[2]) plain++; assert.ok(plain > 20, 'even ground is left as it is');
});

test('a bag knows its own middle, so that it can lean with the slope instead of lying level on it', () => {
  const k = new Kit(); k.bags([[-1, 0], [1, 0]], 3); const n = k.h.length / 3; assert.ok(n > 100); for (let i = 0; i < n; i++) { const [x, z, h] = k.h.slice(i * 3, i * 3 + 3), d = Math.hypot(k.p[i * 3] - x, k.p[i * 3 + 1] - (h - HUBBED), k.p[i * 3 + 2] - z); assert.ok(d < 0.4, `${d.toFixed(2)} m from the middle`); }
});
