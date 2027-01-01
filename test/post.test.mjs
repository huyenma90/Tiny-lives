// The command post: its cast shape, the places of the men on and around it, and the wings of a stronger one.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module'; import { readFileSync, existsSync } from 'node:fs';
const THREE_AT = new URL('../vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(THREE_AT)}, shortCircuit: true } : next(s, c));`));
const { cast } = await import('../js/view/post.js'), { build, COAT } = await import('../js/view/kit.js'), { Sim } = await import('../js/sim/sim.js'), { DECK, WINGS, WING_TOP, into } = await import('../js/sim/room.js'), { STRUCTS } = await import('../js/sim/data.js'), { place } = await import('../js/sim/sim.js');

/** How high the highest concrete under or over (a, b) is, below `most`. */
const roofs = new Map();
function top(kind, a, b, most = 99) {
  let T = roofs.get(kind); if (!T) { T = []; for (const g of ['wall', 'top']) { const G = cast(kind).geometry(g), p = G.attributes.position.array, i = G.index.array; for (let t = 0; t < i.length; t += 3) T.push([0, 1, 2].map((k) => [p[i[t + k] * 3], p[i[t + k] * 3 + 1], p[i[t + k] * 3 + 2]])); } roofs.set(kind, T); }
  let h = -9; for (const [A, B, C] of T) { const d = (B[2] - C[2]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[2] - C[2]); if (Math.abs(d) < 1e-9) continue; const u = ((B[2] - C[2]) * (a - C[0]) + (C[0] - B[0]) * (b - C[2])) / d, v = ((C[2] - A[2]) * (a - C[0]) + (A[0] - C[0]) * (b - C[2])) / d, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; const y = u * A[1] + v * B[1] + w * C[1]; if (y <= most) h = Math.max(h, y); } return h;
}

test('the concrete is whole: every face is turned the way its light falls and lies on the sheet of stains', () => {
  for (const kind of ['hq', 'hq2', 'hqr']) for (const g of ['wall', 'top']) {
    const G = cast(kind).geometry(g), p = G.attributes.position.array, n = G.attributes.normal.array, w = G.attributes.aOwn.array, i = G.index.array; let wrong = 0; for (const a of [p, n, w, G.attributes.uv.array]) assert.ok(a.every(Number.isFinite), `${kind} ${g}`); assert.ok(w.every((v) => v >= 0 && v <= 1));
    for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3], e = [0, 1, 2].map((m) => p[b + m] - p[a + m]), f = [0, 1, 2].map((m) => p[c + m] - p[a + m]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (x[0] * (n[a] + n[b] + n[c]) + x[1] * (n[a + 1] + n[b + 1] + n[c + 1]) + x[2] * (n[a + 2] + n[b + 2] + n[c + 2]) < -1e-9) wrong++; } assert.equal(wrong, 0, `${kind} ${g}`);
  }
  for (const L of Object.values(COAT)) for (const f of [L[0], `${L[0]}-n`, L[1]].filter(Boolean)) assert.ok(existsSync(new URL(`../assets/ground/${f}.webp`, import.meta.url)), f);
  for (const n of ['hqfit', 'hqglow', 'hq2fit', 'hqruin', 'radar']) { const m = build(n); assert.ok(m.bbox.flat().every(Number.isFinite), n); if (m.lods[1]) assert.ok(m.lods[1].index.count < m.lods[0].index.count / 2, `${n} is lighter from afar`); }
});

test('whoever fights from the command post stands on the ground beside it or on its roof, never in the concrete', () => {
  for (const [a, b, , , h] of STRUCTS.hq.posts) { if (h > 1) { assert.ok(Math.abs(top('hq', a, b) - h) < 0.12, `the roof at ${a}, ${b} is ${top('hq', a, b).toFixed(2)} high`); continue; } for (const [x, z] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]]) for (const k of ['hq', 'hq2']) assert.ok(top(k, a + x, b + z) < 0.1, `${a}, ${b} is free of ${k}`); }
  const D = DECK.hq; for (const a of [D.x[0], 5, D.x[1]]) for (const b of [D.z[0], -4, 2, D.z[1]]) assert.ok(Math.abs(top('hq', a, b) - D.y) < 0.3, `he walks on concrete at ${a}, ${b}: ${top('hq', a, b).toFixed(2)}`);
  for (const w of WINGS) { const [a, b] = w.dish; assert.ok(Math.abs(top('hq2', a, b) - WING_TOP) < 0.05, 'the radar stands on its wing'); }
});

test('a stronger command post grows two wings that nobody walks or builds through', () => {
  const sim = new Sim({ seed: 5 }), hq = sim.hq, mid = (w) => place(hq, (w.x[0] + w.x[1]) / 2, (w.z[0] + w.z[1]) / 2); sim.merit = 20; sim.gold = 9999;
  for (const w of WINGS) { const [x, z] = mid(w); assert.equal(sim.canPlace('bags', x, z), 'place', 'the ground is kept free'); for (const a of w.x) for (const b of w.z) { const [p, q] = place(hq, a, b); assert.ok(sim.map.roadDist(p, q) > 0.8, 'not on the road'); } }
  const man = sim._soldier('rifle', ...mid(WINGS[0])), inside = (m) => WINGS.some((w) => { const [a, b] = into(hq, m.x, m.z); return a > w.x[0] && a < w.x[1] && b > w.z[0] && b < w.z[1]; }), n = sim.map.blocks.length; assert.ok(inside(man));
  assert.equal(sim.learn('hq'), ''); assert.equal(sim.map.blocks.length, n + 2); assert.ok(!inside(man), 'he steps out of the way');
  const from = place(hq, 12, 4), to = place(hq, 12, -9), way = sim.nav.path(from[0], from[1], to[0], to[1]); assert.ok(way?.length > 1, 'there is a way round'); let was = from; for (const q of way) { const p = Array.isArray(q) ? q : [q.x, q.z]; for (let t = 0; t <= 1; t += 0.1) assert.ok(!inside({ x: was[0] + (p[0] - was[0]) * t, z: was[1] + (p[1] - was[1]) * t }), 'round, not through'); was = p; }
  const later = { ...JSON.parse(JSON.stringify(sim.save())), tech: { hq: 1 } }, again = new Sim({ seed: 5, save: later }); assert.equal(again.map.blocks.filter((b) => b.wing).length, 2, 'and they are there in a game saved on a later night');
  assert.equal(sim.undo('hq'), ''); assert.equal(sim.map.blocks.length, n, 'taken back the same evening, they are gone');
});

test('a browser that translates pages leaves the words of the game alone', () => { const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.match(page, /<html[^>]*translate="no"/); assert.match(page, /name="google" content="notranslate"/); });
