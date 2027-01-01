// The sand worm digs through sand only. Where the sand ends it has to come up, and then it can be seen and shot.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module';
const THREE_AT = new URL('../vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(THREE_AT)}, shortCircuit: true } : next(s, c));`));
import { Sim, DT } from '../js/sim/sim.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { coast, HQ } from '../js/sim/map.js'; import { NIGHTS, MONSTERS } from '../js/sim/data.js'; import { body, off, LONG } from '../js/sim/worm.js';
const { thread, N } = await import('../js/view/worm.js');

/** An empty night with one worm in the sea that nothing can kill, unless told otherwise. */
function night(z, men = false) { const sim = new Sim({ seed: 5 }); if (!men) sim.soldiers.length = 0; sim.startNight(); sim.waves = []; const m = spawnMonster(sim, 'worm', coast(z) + 120, z); m.hp = m.max = 1e9; return [sim, m]; }
const run = (sim, s, each) => { for (let i = 0; i < s / DT && sim.phase === 'night'; i++) { for (const m of sim.monsters) { m.px = m.x; m.pz = m.z; m.pyaw = m.yaw; } sim.step(DT); sim.events.length = 0; if (each(i) === true) return i * DT; } return -1; };

test('the sand runs from the sea to the foot of the shingle bank, and there is none above it', () => {
  const { map } = new Sim({ seed: 5 }); for (let z = -150; z <= 150; z += 5) { const c = coast(z); for (const u of [4, 20, 60, 110, 140]) assert.ok(map.sandy(c + u, z), `${u} m down the beach at ${z}`); for (const u of [-6, -20, -40, -80, -140]) assert.ok(!map.sandy(c + u, z), `${-u} m inland at ${z}`); }
  assert.ok(!map.sandy(HQ.x, HQ.z));
});

test('it never travels under anything but sand, comes up where the sand ends, and goes on over the ground to the command post', () => {
  for (const z of [-110, -20, 70]) {
    const [sim, m] = night(z); sim.structs = sim.structs.filter((s) => !(s.def.box && sim.map.sandy(s.x, s.z))); let up = null, near = 1e9; run(sim, 260, () => { if (m.under) assert.ok(sim.map.sandy(m.x, m.z), `under the turf at ${m.x.toFixed(0)},${m.z.toFixed(0)}`); else if (!up) up = [m.x - coast(m.z), m.land]; near = Math.min(near, Math.hypot(m.x - HQ.x, m.z - HQ.z)); return sim.hq.hp < sim.hq.max; });
    assert.ok(up, 'it came up'); assert.ok(up[1] && up[0] > -6 && up[0] < 4, `at the edge of the sand: ${up[0].toFixed(1)} m from the coast line`); assert.ok(sim.hq.hp < sim.hq.max, `it reached the command post (${near.toFixed(0)} m)`);
  }
});

test('out on the ground it can be hurt, all along its body; under the sand it cannot', () => {
  const [sim, m] = night(-20); run(sim, 5, () => {}); assert.ok(m.under); let hp = m.hp; sim.hurt(m, 100); sim.blast(m.x, m.y, m.z, 6, 100); assert.equal(m.hp, hp, 'safe below');
  run(sim, 90, () => m.land && m.ashore > 12); assert.ok(m.land && !m.under); hp = m.hp; sim.hurt(m, 100); assert.equal(m.hp, hp - 100); let tail = null, n = 0; body(m, (x, z) => { tail = [x, z]; n++; }); assert.ok(n > 10, 'all of it is out'); const far = Math.hypot(tail[0] - m.x, tail[1] - m.z); assert.ok(far > 12 && far < LONG, `its tail lies ${far.toFixed(0)} m behind`); assert.ok(off(m, ...tail) < 0.01);
  sim.mb.fill(sim.monsters); hp = m.hp; sim.blast(tail[0], sim.map.height(...tail), tail[1], 4, 100); assert.ok(m.hp < hp, 'a shell on its tail hurts it');
});

test('a work on the sand is still attacked from below, and afterwards it goes down again', () => {
  const [sim, m] = night(10), s = sim._put('casemate', coast(10) + 30, 10, Math.PI / 2, 1); s.hp = s.max = 1e6; m.target = s; m.thinkT = 99; assert.ok(run(sim, 60, () => !m.under) > 0); assert.ok(!m.land && Math.hypot(m.x - s.x, m.z - s.z) < 4, 'right beneath it'); assert.ok(s.hp < s.max); assert.ok(run(sim, 20, () => m.under) > 5, 'and down again');
});

test('back on deep sand it digs itself in', () => {
  const [sim, m] = night(-20); run(sim, 90, () => m.land && m.ashore > 7); assert.ok(m.land); m.x = coast(m.z) + 12; m.yaw = Math.PI / 2; assert.ok(run(sim, 4, () => m.under) > 0); assert.ok(!m.land && sim.map.sandy(m.x, m.z));
});

test('its body is drawn along the ground it crawls over, in one piece', () => {
  const [sim, m] = night(-20), L = new Float32Array(N * 4); let n = 0; const at = (i) => [L[i * 4], L[i * 4 + 1], L[i * 4 + 2]];
  run(sim, 120, (i) => { if (!m.land || m.ashore < 9 || m.atk > 0 || i % 10) return m.ashore > 60; assert.ok(thread(m, sim.map, 0.5, i * DT, L, 0)); for (let j = 0; j < N; j++) { const [x, y, z] = at(j), up = y - sim.map.height(x, z); assert.ok(Number.isFinite(x + y + z + L[j * 4 + 3])); if (j > 11) assert.ok(up > -0.5 && up < 3.6, `point ${j} hangs ${up.toFixed(1)} m above the ground`); if (j) { const [a, b, c] = at(j - 1), d = Math.hypot(a - x, b - y, c - z); assert.ok(d > 0.4 && d < 2.2, `a gap of ${d.toFixed(2)} m`); } } n++; }); assert.ok(n > 20);
  m.land = false; m.under = true; m.lift = -6; m.spoor = null; run(sim, DT * 2, () => {}); assert.ok(m.land || !thread(m, sim.map, 1, 0, L, 0), 'nothing to be seen of one that is below');
});

test('there is a number of them on each night that has them, and the picture has room for all', async () => {
  const { CAPS } = await import('../js/view/battle.js'); for (const q of NIGHTS) { const n = q.w.filter((w) => w[0] === 'worm').reduce((a, w) => a + w[1], 0); assert.ok(n <= CAPS.worm, `${n} worms`); }
});

test('the picture has room for every other kind of creature too, on every night', async () => {
  const { CAPS } = await import('../js/view/battle.js'); for (const [i, q] of NIGHTS.entries()) { const n = {}; for (const [k, c] of q.w) { const l = MONSTERS[k].look; if (l.length < 2) n[l[0]] = (n[l[0]] || 0) + c; } for (const [l, c] of Object.entries(n)) assert.ok(c <= CAPS[l], `night ${i + 1}: ${c} ${l}, room for ${CAPS[l]}`); }
});
