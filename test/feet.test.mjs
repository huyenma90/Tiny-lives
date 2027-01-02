// A man on foot goes round every work of ours, or over it where it is low, and into it where it is open. He never walks through what is drawn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js';
import { STRUCTS } from '../js/sim/data.js';
import { HQ } from '../js/sim/map.js';
import { bars } from '../js/sim/solid.js';
import { into } from '../js/sim/room.js';
import { take } from '../js/sim/soldiers.js';
import { stepHero } from '../js/sim/hero.js';
import { fall } from '../js/sim/medic.js';

const X = HQ.x + 62, Z = 30;
const quiet = () => { const s = new Sim({ seed: 9, plain: true }); s.waves = []; s.soldiers.length = 0; s.vehicles.length = 0; s.hold = true; s.doom.man = s.doom.car = 0; s.structs = s.structs.filter((q) => Math.hypot(q.x - X, q.z - Z) > 26); s._restruct(); return s; };
const put = (s, k, x = X, z = Z, yaw = Math.PI / 2) => { const w = s._put(k, x, z, yaw, 1); s._restruct(); return w; };
const shape = new Map(), top = (w, x, z) => { if (!shape.has(w.k)) shape.set(w.k, bars(w.k)); return shape.get(w.k)(...into(w, x, z)); };
/** Is he in the middle of the bags or the steel of this work, and not on top of it? */
const inside = (s, m, w) => { const h = top(w, m.x, m.z); return h > 0 && m.y - s.map.height(m.x, m.z) < h * 0.7; };
const run = (s, sec, fn) => { for (let i = 0; i < sec / DT; i++) { s.step(DT); s.events.length = 0; if (fn?.(i * DT)) return i * DT; } return null; };
const sent = (s, m, x, z) => { m.order = { x, z, cx: x, cz: z }; m.goal = m.path = null; m.thinkT = 0; };
const OPEN = ['nest', 'mortarpit', 'pak40', 'flak88', 'foxhole', 'trench', 'bags'];

for (const k of [...OPEN, 'hedgehog', 'teeth', 'dump', 'searchlight', 'tower', 'flaktower', 'aid', 'workshop']) test(`he crosses the place where a ${k} stands without going through it`, () => {
  const s = quiet(), w = put(s, k); s.posts = []; for (const [dx, dz] of [[9, 0.3], [0.4, 10], [8, -7]]) { s.soldiers.length = 0; const m = s._soldier('rifle', X - dx, Z - dz); let bad = 0; sent(s, m, X + dx, Z + dz); const t = run(s, 22, () => { if (inside(s, m, w)) bad++; return Math.hypot(m.x - X - dx, m.z - Z - dz) < 1.3; }); assert.equal(bad, 0, `${dx} ${dz}: ${bad} steps inside`); assert.ok(t != null, `he gets there: ${(m.x - X).toFixed(1)} ${(m.z - Z).toFixed(1)}`); }
});

test('into every gun pit, hole and trench he comes by the open side, whichever side he comes from, and out again the same way', () => {
  for (const k of OPEN) { const s = quiet(), w = put(s, k), P = s.posts.filter((p) => p.s === w); assert.equal(P.length, STRUCTS[k].posts.length);
    for (const p of P) for (const [dx, dz] of [[10, 1], [-10, -1]]) { s.soldiers.length = 0; const role = p.crew > 0 ? 1 : 0, m = s._soldier(w.def.gun === 'mortar' ? 'mortar' : 'rifle', X + dx, Z + dz, { role }); m.thinkT = 1e9; take(s, m, p); let bad = 0, high = 0; const look = () => { m.thinkT = 1e9; if (!m.vault && inside(s, m, w) && P.every((q) => Math.hypot(m.x - q.x, m.z - q.z) > 0.6)) bad++; if (m.clamber > 0 || m.vault) high++; }; const t = run(s, 14, () => { look(); return m.at; }); assert.ok(t != null, `${k} ${p.key}: ${(m.x - X).toFixed(1)} ${(m.z - Z).toFixed(1)}`); assert.ok(Math.hypot(m.x - p.x, m.z - p.z) < 0.01);
      s._release(m); m.order = { x: X + dx, z: Z + dz, cx: 1e3, cz: 1e3 }; m.thinkT = 0; run(s, 0.1); const u = run(s, 14, () => { look(); return Math.hypot(m.x - X - dx, m.z - Z - dz) < 1.5; }); assert.equal(bad, 0, `${k} ${p.key}: ${bad} steps inside`); if (k !== 'flak88') assert.equal(high, 0, `${k} ${p.key}: no need to climb`); /* that pit is open towards the sea only, and wide: from behind they step over its rim */ assert.ok(u != null, `${k} ${p.key}: he comes out`); } }
});

test('two medics with a stretcher fetch a man from behind a machine-gun nest and go round it', () => {
  const s = quiet(); s.tech.aid = 1; const w = put(s, 'nest'), T = put(s, 'aid', X - 26, Z); s.posts = []; for (const j of [0, 1]) s._soldier('medic', X - 20, Z + j, { team: 900 }); const hurt = s._soldier('rifle', X + 5, Z + 0.2); run(s, 1); fall(s, hurt, 0); let bad = 0; const M = s.soldiers.filter((m) => m.k === 'medic'), t = run(s, 70, () => { for (const m of M) for (const q of [w, T]) if (inside(s, m, q)) bad++; return !!hurt.bed; }); assert.ok(t != null, 'he is brought in'); assert.equal(bad, 0);
});
test('they also get to a man who was hit in the nest itself', () => {
  const s = quiet(); s.tech.aid = 1; const w = put(s, 'nest'); put(s, 'aid', X - 26, Z); for (const j of [0, 1]) s._soldier('medic', X + 9, Z + j, { team: 900 }); const hurt = s._soldier('rifle', ...place(w, 0, -0.6)); run(s, 0.2); [hurt.x, hurt.z] = place(w, 0, -0.6); fall(s, hurt, 0); s.posts = []; let bad = 0; const M = s.soldiers.filter((m) => m.k === 'medic'), t = run(s, 70, () => { for (const m of M) if (inside(s, m, w)) bad++; return !!hurt.bed; }); assert.ok(t != null, 'he is brought in'); assert.equal(bad, 0);
});

test('a long wall of sandbags he climbs over, with his feet on top of it', () => {
  const s = quiet(), L = []; for (let i = -6; i <= 6; i++) L.push(s._put('bags', X, Z + i * 4, Math.PI / 2, 1)); s._restruct(); s.posts = []; const m = s._soldier('rifle', X - 5, Z + 0.5); let bad = 0, high = 0; sent(s, m, X + 5, Z + 0.5); const t = run(s, 25, () => { if (!m.vault && L.some((w) => inside(s, m, w))) bad++; high = Math.max(high, m.y - s.map.height(m.x, m.z)); return m.x > X + 3.6; }); assert.ok(t != null, `${m.x - X}`); assert.equal(bad, 0); assert.ok(high > 0.7, `${high}`); run(s, 2); assert.ok(m.y - s.map.height(m.x, m.z) < 0.01, 'and he is down again');
});
test('the sea wall is climbed as well', () => {
  const s = quiet(), w = s.map.walls.find((q, i, L) => i > 3 && L[i - 3] && Math.abs(L[i - 3].z - q.z) < 13 && L[i + 3] && Math.abs(L[i + 3].z - q.z) < 13 && !s.structs.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 9)); s.posts = []; const m = s._soldier('rifle', w.x - 5, w.z); sent(s, m, w.x + 5, w.z); let bad = 0; const t = run(s, 25, () => { for (const q of s.map.walls) { const [a, b] = into(q, m.x, m.z); if (Math.abs(a) < 0.3 && Math.abs(b) < 2 && !m.vault) bad++; } return m.x > w.x + 3.6; }); assert.ok(t != null, `${m.x - w.x}`); assert.equal(bad, 0);
});

test('whoever stands where a work is put up gets out of it', () => {
  const s = quiet(); s.posts = []; const m = s._soldier('rifle', X, Z + 1.75); m.thinkT = 1e9; const w = put(s, 'nest', X, Z, 0); s.posts = []; assert.ok(top(w, m.x, m.z) > 0); run(s, 2, () => { m.thinkT = 1e9; }); assert.ok(!s.nav.feet.at(m.x, m.z));
});
test('something is built across his way after he has set out: he goes round that too', () => {
  for (const k of ['aid', 'nest', 'workshop']) { const s = quiet(); s.posts = []; const m = s._soldier('rifle', X - 14, Z - 0.3); sent(s, m, X + 9, Z); run(s, 1); assert.ok(m.path, 'he is on his way'); const w = put(s, k); s.posts = []; let bad = 0, high = 0; const t = run(s, 20, () => { if (inside(s, m, w)) bad++; if (m.clamber > 0 || m.vault) high++; return Math.hypot(m.x - X - 9, m.z - Z) < 1.3; }); assert.equal(bad, 0, `${k}: ${bad} steps inside`); assert.equal(high, 0, `${k}: ${high} steps on top`); assert.ok(t != null, `${k}: he gets there: ${(m.x - X).toFixed(1)} ${(m.z - Z).toFixed(1)}`); }
});

test('a wall of sandbags is in the way as soon as it has risen from the ground, and not any more when it is gone', () => {
  const s = quiet(), w = s._put('bags', X, Z, 0, 0); s._restruct(); assert.ok(s.nav.feet.clear(X, Z - 3, X, Z + 3)); const m = s._soldier('engineer', X + 3, Z); m.want = 'build'; run(s, 12, () => w.built > 0.35 && w.built < 1); assert.ok(w.built > 0.3 && w.built < 1, `${w.built}`); assert.ok(!s.nav.feet.clear(X, Z - 3, X, Z + 3)); s.hitStruct(w, 1e6); run(s, 0.2); assert.ok(s.nav.feet.clear(X, Z - 3, X, Z + 3));
});

test('the player is stopped by the sandbags of a nest, and gets in from behind', () => {
  const s = quiet(), w = put(s, 'nest'), m = s._soldier('rifle', X + 5, Z); s.hero = m; m.hero = true; s.input = { yaw: -Math.PI / 2, mx: 0, mz: 1, tap: {} }; for (let i = 0; i < 120; i++) { stepHero(s, m, DT); assert.ok(!top(w, m.x, m.z)); } assert.ok(m.x > X + 1.8, `${m.x - X}`); m.x = X - 5; m.z = Z; s.input.yaw = Math.PI / 2; for (let i = 0; i < 60; i++) stepHero(s, m, DT); assert.ok(m.x > X - 0.6 && m.x < X + 1.6, `${m.x - X}`);
});
