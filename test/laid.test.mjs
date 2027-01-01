// How a creature is drawn: the living stand on the ground and the dead lie along it. This runs the real drawing code, with a list in place of the graphics card.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module'; import { readFileSync, readdirSync } from 'node:fs';
const THREE_AT = new URL('../vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(THREE_AT)}, shortCircuit: true } : next(s, c));`));
const { Battle } = await import('../js/view/battle.js'), { Sim } = await import('../js/sim/sim.js'), { spawnMonster } = await import('../js/sim/monsters.js'), { MONSTERS } = await import('../js/sim/data.js'), { flatOn } = await import('../js/sim/lay.js');
const meta = (id) => { const b = readFileSync(new URL(`../assets/models/${id}.bin`, import.meta.url)); return JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0))); };
const KINDS = Object.keys(MONSTERS).filter((k) => !MONSTERS[k].boss && !MONSTERS[k].limb && k !== 'worm'), looks = (k) => [].concat(MONSTERS[k].look);

/** A stage without a picture: what would be drawn is kept in `drawn` and `patches`. */
function stage(sim) {
  const drawn = [], patches = [], b = Object.create(Battle.prototype), crowd = (id) => ({ meta: meta(id), push: (l, x, y, z, yaw, r0, r1, f, p, m, S, shade, flash, pitch, pivot, tx, tz) => drawn.push({ id, x, y, z, yaw, row: r0, S, pivot, tx, tz }) });
  Object.assign(b, { crowds: Object.fromEntries(KINDS.flatMap(looks).map((id) => [id, crowd(id)])), contacts: { add: (x, y, z, yaw, w, l, a, tx, tz) => patches.push({ x, y, z, tx, tz }) }, fx: { add() {}, fire() {}, splash() {} }, ground: { scar: { blood() {} } }, time: 0, pxk: 900, budget: [36, 170], simRef: sim, _vis: () => true });
  return { drawn, patches, draw: (x, z) => { drawn.length = patches.length = 0; b.budget = [36, 170]; b._monsters(sim, 0.05, 1, { x, y: sim.map.height(x, z) + 6, z: z + 12 }); } };
}
const put = (sim, k, x, z, yaw, look) => { const m = spawnMonster(sim, k, 0, 0); if (look) m.look = look; m.x = m.px = x; m.z = m.pz = z; m.y = m.py = sim.map.height(x, z); m.rise = -1; m.out = true; m.air = 0; m.yaw = yaw; return m; };
/** Places on the bluff that rise about as steeply as `lo`..`hi`, evenly, with nothing built on them. */
const slopes = (sim, lo, hi) => { const M = sim.map, L = []; for (let x = -130; x < -40; x += 3) for (let z = -90; z < 90; z += 3) { const s = M.slope(x, z); let odd = 0; for (let a = 0; a < 6; a++) odd = Math.max(odd, Math.abs(M.slope(x + Math.cos(a) * 3, z + Math.sin(a) * 3) - s)); if (s > lo && s < hi && odd < 0.1) L.push([x, z]); } return L; };

test('a dead creature lies along the slope, not level in the air above it', () => {
  const sim = new Sim({ seed: 4 }), v = stage(sim), at = slopes(sim, 0.3, 0.6), M = sim.map; assert.ok(at.length > 20, 'there are slopes'); let n = 0;
  for (const [i, k] of KINDS.entries()) for (const look of looks(k)) for (let j = 0; j < 4; j++) {
    const [x, z] = at[(i * 37 + j * 11) % at.length], m = put(sim, k, x, z, j * 1.7 + i, look); sim.monsters.length = 0; sim.corpses = [m]; m.dead = true; m.hp = 0; m.animT = 4; v.draw(x, z); assert.equal(v.drawn.length, 1, k); const d = v.drawn[0], die = Object.values(meta(look).clips).find((c) => c.rest && d.row >= c.start && d.row < c.start + c.frames);
    const [cx, cz, hw, hl] = die.rest, s = Math.sin(d.yaw), o = Math.cos(d.yaw); assert.equal(d.pivot, 99, 'the whole body leans'); assert.ok(v.patches.length === 1, `${k} has its dark patch under it`);
    for (const [a, b] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) { const p = (cx + a * hw * 0.8) * d.S, q = (cz + b * hl * 0.9) * d.S, dx = p * o + q * s, dz = q * o - p * s, gap = d.y + d.tx * dx + d.tz * dz - M.height(d.x + dx, d.z + dz); assert.ok(Math.abs(gap) < Math.max(0.2, 0.12 * Math.max(hw, hl) * d.S), /* a stiff thing six metres across cannot follow every hollow */ `${look} on a slope at ${x},${z}: ${gap.toFixed(2)} m between body and ground`); n++; }
  }
  assert.ok(n > 100);
});

test('a living creature stands with a dark patch under it that leans with the ground', () => {
  const sim = new Sim({ seed: 4 }), v = stage(sim), [x, z] = slopes(sim, 0.3, 0.6)[5], M = sim.map; sim.corpses.length = 0; sim.monsters = [put(sim, 'drowned', x, z, 1)]; v.draw(x, z);
  assert.equal(v.drawn.length, 1); assert.equal(v.patches.length, 1); assert.ok(Math.hypot(v.drawn[0].tx, v.drawn[0].tz) > 0.2, 'its feet follow the slope'); assert.ok(Math.abs(v.patches[0].y - M.height(x, z)) < 0.05);
});

test('a mine lies flat on the slope, and no two of them on top of each other', () => {
  const sim = new Sim({ seed: 4 }), M = sim.map, L = slopes(sim, 0.3, 0.6); for (let i = 0; i < L.length; i += 3) {
    const [x, z] = L[i], [y, a, b, c, d] = flatOn(M, x, z, 0.17); assert.ok(Math.abs(Math.hypot(a, b, c, d) - 1) < 1e-6);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = [dx * 0.16, 0, dz * 0.16], t = [b * v[2] - c * v[1] + d * v[0], c * v[0] - a * v[2] + d * v[1], a * v[1] - b * v[0] + d * v[2]], p = [v[0] + 2 * (b * t[2] - c * t[1]), v[1] + 2 * (c * t[0] - a * t[2]), v[2] + 2 * (a * t[1] - b * t[0])]; const gap = y + p[1] - M.height(x + p[0], z + p[2]); assert.ok(Math.abs(gap) < 0.02, `the rim is ${(gap * 100).toFixed(1)} cm off the ground`); }
  }
  for (let i = 0; i < 12; i++) { const s = sim._put('mines', -60 - i * 3, i * 9 - 50, 0, 1); assert.equal(s.mines.length, s.def.count); for (const m of s.mines) for (const o of s.mines) if (o !== m) assert.ok(Math.hypot(m.x - o.x, m.z - o.z) > 0.6); }
});

test('no remark swallows the code behind it', () => {
  const read = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? read(new URL(e.name + '/', d)) : e.name.endsWith('.js') ? [new URL(e.name, d)] : []));
  for (const f of read(new URL('../js/', import.meta.url))) for (const [i, l] of readFileSync(f, 'utf8').split('\n').entries()) { const c = l.match(/(?:^|[\s;{}])\/\/(.*)$/)?.[1]; assert.ok(!c || !/\b(if|for|while) \(.*[;{]|\b(const|let) \w+ = |\);|\bthis\.\w+[.(]|[;{}]\s*$/.test(c), `${f.pathname.split('/js/')[1]}:${i + 1} ${c?.trim().slice(0, 90)}`); }
});
