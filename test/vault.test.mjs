// Climbing over a wall: the poses, how he is carried along, and who does it (js/sim/vault.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { Sim, DT } from '../js/sim/sim.js'; import { goTo } from '../js/sim/soldiers.js'; import { across, rides, SPAN, vault, WAYS } from '../js/sim/vault.js'; import { HQ } from '../js/sim/map.js'; import { lineOf } from '../js/sim/wall.js';
const X = -60, Z = -40;
const quiet = (seed = 5) => { const s = new Sim({ seed, plain: true }); s.soldiers.length = 0; s.vehicles.length = 0; s.queue.length = 0; s.structs = s.structs.filter((o) => o.k === 'hq' || Math.hypot(o.x - X, o.z - Z) > 40); s._restruct(); s.posts = []; return s; };
const row = (s) => { const L = []; for (let i = -6; i <= 6; i++) L.push(s._put('bags', X, Z + i * 4, Math.PI / 2, 1)); s._restruct(); s.posts = []; return L; };
const run = (s, t, until) => { for (let i = 0; i < t / DT; i++) { s.t += 0; s.step(DT); if (until?.()) return i * DT; } return null; };
const sent = (s, m, x, z) => { m.order = { x, z, cx: 1e3, cz: 1e3 }; m.thinkT = 1e9; goTo(s, m, x, z); };
/** A piece of the sea wall with more of it on both sides, and nothing else near it. */
const sea = (s) => s.map.walls.find((q, i, L) => i > 3 && L[i - 3] && Math.abs(L[i - 3].z - q.z) < 13 && L[i + 3] && Math.abs(L[i + 3].z - q.z) < 13 && !s.structs.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 9));

const raw = readFileSync(new URL('../assets/models/soldier.bin', import.meta.url)), buf = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), n0 = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n0))), T = { Uint16Array, Int8Array, Uint8Array, Uint32Array }, view = ([at, len, type]) => new T[type](buf, 4 + n0 + at, len);
const half = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e ? s * 2 ** (e - 15) * (1 + f / 1024) : s * 2 ** -14 * (f / 1024); };
const L = meta.lods[2], pos = view(L.pos), si = view(L.si), sw = view(L.sw), anim = view(meta.anim), [lo, hi] = meta.bbox;
/** Every corner of his body in one row of the poses, in metres: [x, y, z]. */
const body = (r) => Array.from({ length: L.count }, (_, i) => { const p = [0, 1, 2].map((k) => lo[k] + (pos[i * 4 + k] / 65535) * (hi[k] - lo[k])), o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = sw[i * 4 + k] / 255; if (w) for (let a = 0; a < 3; a++) { const c = (r * meta.bones + si[i * 4 + k]) * 12 + a * 4; o[a] += w * (half(anim[c]) * p[0] + half(anim[c + 1]) * p[1] + half(anim[c + 2]) * p[2] + half(anim[c + 3])); } } return o; });

for (const [k, W] of Object.entries(WAYS)) test(`${k}: no part of his body goes through the wall, and he begins and ends on the ground`, () => {
  const c = meta.clips[k]; assert.ok(c, 'it is baked'); assert.ok(Math.abs((c.frames - 1) / c.fps - W.time) < 0.06); let deep = 0, where = ''; for (let f = 0; f < c.frames; f++) { const u = f / (c.frames - 1), [z, y] = rides(k, u), P = body(c.start + f); let low = 9; for (const p of P) { const Y = p[1] + y, q = p[2] + z; low = Math.min(low, Y); const d = Math.min(q - 0.35, 1.15 - q, W.top - Y); if (d > deep) { deep = d; where = `u ${u.toFixed(2)} at ${p[0].toFixed(2)}, ${Y.toFixed(2)}, ${q.toFixed(2)}`; } } if (!f || f === c.frames - 1) assert.ok(Math.abs(low) < 0.05, `${low}`); assert.ok(low > -0.05, `${u}: ${low}`); }
  assert.ok(deep < 0.1, `${deep.toFixed(3)} m deep, ${where}`);
});
test('he is carried along without a jump', () => { for (const k of Object.keys(WAYS)) { let [a, b] = rides(k, 0); assert.ok(!a && !b); for (let u = 0.01; u <= 1.0001; u += 0.01) { const [c, d] = rides(k, u); assert.ok(c >= a && c - a < 0.04 && Math.abs(d - b) < 0.05, `${k} ${u}`); a = c; b = d; } assert.ok(Math.abs(a - SPAN) < 1e-9 && Math.abs(b) < 1e-9); } });

test('riflemen, medics, engineers and officers climb over the sea wall, each with the same movement', () => {
  for (const k of ['rifle', 'engineer', 'smg', 'mg']) { const s = quiet(), w = sea(s), m = s._soldier(k, w.x - 4, w.z); sent(s, m, w.x + 4, w.z); const seen = []; let side = 0; const t = run(s, 20, () => { m.thinkT = 1e9; if (m.vault) { seen.push(m.anim); const c = Math.cos(w.yaw), n = Math.sin(w.yaw); side = Math.max(side, Math.abs(Math.abs(Math.sin(m.vault.yaw) * c - Math.cos(m.vault.yaw) * n) - 1)); } return m.x > w.x + 2.5; }); assert.ok(t != null, `${k} gets there`); assert.ok(seen.length > 35 && seen.every((a) => a === 'vault'), `${k}: ${seen.length}`); assert.ok(side < 0.05, 'square on'); assert.ok(m.y - s.map.height(m.x, m.z) < 0.01); }
});
test('from the sea side as well, and over sandbags with the lower movement', () => {
  const s = quiet(), w = sea(s), m = s._soldier('rifle', w.x + 4, w.z); sent(s, m, w.x - 4, w.z); let n = 0; assert.ok(run(s, 20, () => { m.thinkT = 1e9; n += m.anim === 'vault' ? 1 : 0; return m.x < w.x - 2.5; }) != null); assert.ok(n > 35);
  row(s); const o = s._soldier('rifle', X - 4, Z + 0.5); sent(s, o, X + 4, Z + 0.5); const A = new Set(); assert.ok(run(s, 20, () => { o.thinkT = 1e9; if (o.vault) A.add(o.vault.k); return o.x > X + 2.5; }) != null); assert.equal(A.size, 1); assert.ok(A.has('vault') || A.has('hurdle'));
});
test('where there is a gap a few steps away he goes through it instead', () => {
  const s = quiet(); for (let i = 0; i < 4; i++) s._put('bags', X, Z + i * 4, Math.PI / 2, 1); s._restruct(); s.posts = []; const m = s._soldier('rifle', X - 4, Z); sent(s, m, X + 4, Z); let n = 0; assert.ok(run(s, 20, () => { m.thinkT = 1e9; if (m.vault) n++; return m.x > X + 3; }) != null); assert.equal(n, 0);
});
test('two men with a stretcher do not climb: they go round, however far it is', () => {
  const s = quiet(); s.tech.aid = 1; row(s); s._put('aid', X - 24, Z, 0, 1); s._restruct(); s.posts = []; for (const j of [0, 1]) s._soldier('medic', X - 14, Z + j, { team: 900 }); run(s, 0.2); const hurt = s._soldier('rifle', X + 8, Z); s.hitMan(hurt, 9999, { open: 1 }); hurt.slain = false; let n = 0, pairs = 0; const M = s.soldiers.filter((m) => m.k === 'medic'); run(s, 60, () => { for (const m of M) if (m.vault) n++; if (M[0].crew) pairs++; return !!s.wounded[0]?.bed; }); assert.ok(pairs > 10); assert.equal(n, 0);
});
/** Wire laid right up to both ends of every stretch of the sea wall, and men on the beach beside them who want to go inland. */
const wired = (kinds, from, along) => {
  const s = quiet(1944), men = [], ends = lineOf(s.map).runs.flatMap((r) => r.ends), at = (e, d, o) => [e.x + e.w.s * d * e.dir + e.w.c * o, e.z + e.w.c * d * e.dir - e.w.s * o]; s.structs = s.structs.filter((o) => !o.def.box || o.k === 'hq' || o.k === 'hedgehog' || ends.every((e) => Math.hypot(o.x - e.x, o.z - e.z) > 20)); s.hold = true;
  for (const e of ends) kinds.forEach((k, i) => s._put(k, ...at(e, from + i * 3.6, along), Math.PI / 2, 1)); s._restruct(); s.posts = []; for (const e of ends) for (const [d, o, q] of [[-2.8, 2.6, -2.8], [-1.4, 2.5, -0.1], [1.1, 2.4, 1.3], [-3.2, 4.8, -5.1]]) { const A = at(e, d, o), B = at(e, q, -5); if (s.nav.feet.at(...A) || s.nav.feet.at(...B)) continue; const m = s._soldier('rifle', ...A); m.to = B; m.e = e; m.over = []; sent(s, m, ...B); men.push(m); }
  return { s, men };
};
for (const [name, kinds, from, along] of [['a little behind it', ['wire', 'wire', 'wire'], 1.9, -1.15], ['right against it', ['wire', 'wire', 'wire'], 1.4, -0.7], ['with sandbags next to it', ['wire', 'bags', 'wire'], 1.3, 0.3]]) test(`where wire ends at the sea wall, ${name}, nobody climbs up only to drop back on the side he came from`, () => {
  const { s, men } = wired(kinds, from, along), side = (m, x, z) => (x - m.e.x) * m.e.w.c - (z - m.e.z) * m.e.w.s; assert.ok(men.length > 20); let n = 0;
  run(s, 30, () => { for (const m of men) { m.thinkT = 1e9; if (!m.goal && !m.vault && Math.hypot(m.x - m.to[0], m.z - m.to[1]) > 1) goTo(s, m, ...m.to); if (m.vault && m.vault !== m.was) { const V = m.vault, P = m.path, to = [P[m.pi], P[m.pi + 1]]; n++; m.over.push([side(m, V.x0, V.z0), side(m, V.x1, V.z1)].map((v) => +v.toFixed(2))); if (Math.hypot(to[0] - V.x0, to[1] - V.z0) < 4) assert.ok(s.nav.feet.at(...to) || [0, 0.35].some((d) => s.nav.feet.clear(V.x1 + Math.sin(V.yaw) * d, V.z1 + Math.cos(V.yaw) * d, ...to)), `he comes down where he cannot go on: ${m.over.at(-1)}`); } m.was = m.vault; } return men.every((m) => !m.vault && Math.hypot(m.x - m.to[0], m.z - m.to[1]) < 1); });
  assert.ok(n > 8, `${n} climbed`); for (const m of men) { assert.ok(Math.hypot(m.x - m.to[0], m.z - m.to[1]) < 1.2, `he is still ${Math.hypot(m.x - m.to[0], m.z - m.to[1]).toFixed(1)} m away, after ${JSON.stringify(m.over)}`); assert.ok(m.over.filter(([a, b]) => a * b < 0).length < 2, JSON.stringify(m.over)); }
});
test('hit on top of the wall he falls to the ground beside it, not into the air', () => {
  const s = quiet(), w = sea(s), m = s._soldier('rifle', w.x - 4, w.z); sent(s, m, w.x + 4, w.z); run(s, 20, () => { m.thinkT = 1e9; return m.vault?.u > 0.5; }); assert.ok(m.vault); s.hitMan(m, 9999, { open: 1 }); assert.ok(!m.vault); assert.ok(Math.abs(m.y - s.map.height(m.x, m.z)) < 0.01); assert.ok(!s.nav.feet.at(m.x, m.z));
});

const play = (s, x, z, yaw) => { const m = s._soldier('rifle', x, z); m.hero = true; s.hero = m; s.input = { mx: 0, mz: 1, yaw, pitch: 0, fire: false, ads: false, tap: {} }; return m; };
test('the player climbs over it when he keeps walking against it, and can look about meanwhile', () => {
  const s = quiet(), w = sea(s), m = play(s, w.x - 2, w.z, Math.PI / 2); let n = 0; const t = run(s, 8, () => { if (m.vault) { n++; s.input.yaw = Math.PI / 2 + 0.4; assert.ok(Math.abs(m.yaw - Math.PI / 2) < 0.41); } return m.x > w.x + 1.5; }); assert.ok(t != null, `${m.x - w.x}`); assert.ok(n > 35); run(s, 0.5); assert.ok(m.y - s.map.height(m.x, m.z) < 0.01);
});
test('but he stays behind it while he aims, fires or crouches, and when he only walks along it', () => {
  for (const o of [{ ads: true }, { fire: true }, { crouch: true }, { mz: 0, mx: 0.9 }]) { const s = quiet(), w = sea(s), m = play(s, w.x - 1, w.z, Math.PI / 2); m.arm.mags = 99; Object.assign(s.input, o); run(s, 3, () => { assert.ok(!m.vault, JSON.stringify(o)); }); assert.ok(m.x < w.x - 0.3, JSON.stringify(o)); }
});
test('a wall of a house or a bunker is too high for anybody', () => { const s = quiet(), w = s._put('casemate', X, Z, 0, 1); s._restruct(); const f = s.nav.feet; assert.equal(across(f, X - 4, Z, 1, 0), null); assert.equal(across(f, w.x, Z + 4, 0, -1), null); void vault; void HQ; });
test('several men at once climb side by side, not through one another', () => {
  const s = quiet(), w = sea(s), M = [0, 1, 2, 3].map((i) => s._soldier('rifle', w.x - 3 - i * 0.7, w.z + (i % 2) * 0.4)); for (const m of M) sent(s, m, w.x + 5, w.z); let close = 9; const over = new Set(); const t = run(s, 25, () => { for (const m of M) { m.thinkT = 1e9; if (m.x > w.x + 1.2) over.add(m.id); } for (const a of M) for (const b of M) if (a.id < b.id && a.vault && b.vault && Math.abs(a.vault.u - b.vault.u) < 0.5) close = Math.min(close, Math.hypot(a.x - b.x, a.z - b.z)); return over.size === 4; }); assert.ok(t != null, `${over.size} got across`); assert.ok(close > 0.6, `${close}`);
});
