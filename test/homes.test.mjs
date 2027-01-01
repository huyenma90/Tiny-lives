// The houses of the village and the command post can be entered. Nothing in them overlaps, and nothing in them lets the player through.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Sim, DT, place, overlap } from '../js/sim/sim.js'; import { buildMap } from '../js/sim/map.js'; import { spawnMonster } from '../js/sim/monsters.js'; import { ROOM, into, inWall, levelOf, wayIn, wayTo } from '../js/sim/room.js';
import { PLAN, HALL, VILLAGE, bulk, stands, hallAt, lampsOf, roomsOf, doorstep, sill, within } from '../js/sim/homes.js'; import { shelterOf, shutTo } from '../js/sim/shelter.js'; import { STRUCTS } from '../js/sim/data.js';
const field = (save) => { const s = new Sim({ seed: 7, save }); s.night = 1; s.soldiers.length = 0; s.monsters.length = 0; s.phase = 'night'; s.phaseT = 900; s.queue = []; s.spawns = []; s.step(DT); s.monsters.length = 0; return s; };
const calm = (s) => { s.monsters.length = 0; s.phaseT = 900; };
const hero = (s, x, z) => { const m = s._soldier('rifle', x, z); m.hero = true; s.hero = m; s.input = { yaw: 0, pitch: 0, mx: 0, mz: 0, tap: {} }; return m; };
const walk = (s, m, h, a, b, t = 5) => { const [x, z] = place(h, a, b); for (let i = 0; i < t / DT && Math.hypot(m.x - x, m.z - z) > 0.12; i++) { calm(s); s.input.yaw = Math.atan2(x - m.x, z - m.z); s.input.mz = Math.min(1, Math.hypot(m.x - x, m.z - z) * 2); s.step(DT); } s.input.mz = 0; s.step(DT); return Math.hypot(m.x - x, m.z - z); };

test('nothing stands in a wall or in something else', () => {
  for (const [name, P] of Object.entries(PLAN)) {
    const h = HALL[P.k], R = ROOM[P.k], X = h?.x ?? R.x, z0 = h ? h.back ?? -h.z : R.back, z1 = h?.z ?? R.front, L = bulk(name);
    L.forEach((a, i) => { const ex = a.hw * Math.abs(Math.cos(a.yaw)) + a.hd * Math.abs(Math.sin(a.yaw)), ez = a.hw * Math.abs(Math.sin(a.yaw)) + a.hd * Math.abs(Math.cos(a.yaw)); assert.ok(a.x - ex > -X - 0.03 && a.x + ex < X + 0.03 && a.z - ez > z0 - 0.03 && a.z + ez < z1 + 0.03, `${name}: ${a.n} sticks in the wall`);
      for (const b of L.slice(i + 1)) if (a.y0 < b.y1 - 0.02 && b.y0 < a.y1 - 0.02 && a.n !== 'sandbag_wall') assert.ok(!overlap(a, b, -0.02), `${name}: ${a.n} and ${b.n} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); });
    const lamps = lampsOf(P); roomsOf(P).forEach((r, i) => assert.ok(lamps.main[i] >= 0, `${name}: room ${i} has no light`));
  }
});
test('every room can be reached from the door', () => {
  for (const [name, P] of Object.entries(PLAN)) {
    const h = HALL[P.k], R = ROOM[P.k], X = h?.x ?? R.x, z0 = h ? h.back ?? -h.z : R.back, z1 = h?.z ?? R.front, s = { k: P.k, plan: name, x: 0, z: 0, y: 0, yaw: 0, built: 1, ajar: 1 };
    P.levels.forEach((y, f) => {
      const free = (x, z) => !stands(s, x, z, 0.27, y) && !(R && inWall(s, x, z, 0.35, y)), at = h ? [h.door.x, h.hall ? 3.3 : z0 + 0.5] : f ? [1.4, -1.35] : [2.05, -2.2], seen = new Set(['0,0']), q = [[0, 0]], area = P.rooms.map(() => 0); assert.ok(free(...at), `${name}: the way in is blocked`);
      while (q.length) { const [i, j] = q.pop(), x = at[0] + i * 0.1, z = at[1] + j * 0.1; P.rooms.forEach(([a, b, c, d], n) => { if (x > a && x < b && z > c && z < d) area[n] += 0.01; }); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`, u = at[0] + (i + a) * 0.1, v = at[1] + (j + b) * 0.1; if (seen.has(k) || Math.abs(u) > X || v < z0 || v > z1 || !free(u, v)) continue; seen.add(k); q.push([i + a, j + b]); } }
      area.forEach((a, n) => assert.ok(a > 1.6, `${name}, floor ${f}, room ${n}: only ${a.toFixed(1)} square metres to stand on`));
    });
  }
});
test('the ways of the men through the tall houses are free of furniture', () => {
  const s = field(), V = s.structs.filter((q) => q.k === 'villa'); assert.deepEqual(V.map((v) => v.plan).sort(), ['villa1', 'villa2', 'villa3']);
  for (const v of V) for (const p of s.posts.filter((q) => q.s === v)) { let y = v.y + 0.15, W = [...wayIn(v, p.x, p.z, p.y), p.x, p.z], n = levelOf(v, p.y); assert.ok(!stands(v, p.x, p.z, 0.3, p.y), `${v.plan}: something stands in the window at ${into(v, p.x, p.z)}`);
    for (let i = 2; i < W.length; i += 2) for (let t = 0; t <= 1; t += 0.1) { const x = W[i - 2] + (W[i] - W[i - 2]) * t, z = W[i - 1] + (W[i + 1] - W[i - 1]) * t, f = i >= W.length - 2 ? n : Math.min(n, Math.floor(Math.max(0, i - 4) / 8)); assert.ok(!stands(v, x, z, 0.22, v.y + ROOM.villa.levels[f]), `${v.plan} floor ${f}: in the way at ${into(v, x, z).map((q) => q.toFixed(2))}`); } }
});
test('the houses stand turned to a road, clear of trees, works and one another', () => {
  const m = buildMap(7), s = new Sim({ map: m, seed: 7 }); assert.equal(s.homes.length, VILLAGE.length); assert.equal(m.blocks.filter((b) => b.home).length, 9); assert.ok(!m.statics.some((q) => q.k === 'house' || q.k === 'barn'));
  for (const h of s.homes) { const box = { x: h.x, z: h.z, yaw: h.yaw, hw: h.def.box[0], hd: h.def.box[1] }, [x, z] = doorstep(h, 1.5); assert.ok(m.roadDist(x, z) < m.roadDist(h.x, h.z), `${h.plan} turns its back to the road`); assert.ok(Math.abs(m.height(x, z) - h.y) < 0.35, `${h.plan}: a step of ${(m.height(x, z) - h.y).toFixed(2)} m before the door`);
    for (const b of m.blocks) if (b.home !== h) assert.ok(!overlap(box, b, 0.5), h.plan); for (const q of s.structs) if (q.def.box) assert.ok(!overlap(box, { x: q.x, z: q.z, yaw: q.yaw, hw: q.def.box[0], hd: q.def.box[1] }, 0.3), `${h.plan} ${q.k}`);
    for (const t of [...m.statics.filter((q) => ['oak', 'lamp', 'opel'].includes(q.k)).map((q) => [q.x, q.z, 0.5, q.k]), ...m.hedges.map((q) => [q.x, q.z, q.r, 'hedge'])]) assert.ok(!overlap(box, { x: t[0], z: t[1], yaw: 0, hw: t[2], hd: t[2] }), `${h.plan}: ${t[3]}`); }
});
test('the player opens the door, walks in, and neither walls nor furniture let him through', () => {
  const s = field(); for (const h of [...s.homes, s.hq]) {
    const [x, z] = doorstep(h, 2.2), m = hero(s, x, z), [a0, b0] = into(h, x, z), H = HALL[h.k], inside = H.door.at ? [5.6, 3.2] : [0, -H.z + 0.6]; assert.ok(h.ajar < 0.5); s.input.mz = 0; assert.ok(walk(s, m, h, ...inside) < 0.2, `${h.plan}: in from ${a0.toFixed(1)}, ${b0.toFixed(1)}`); assert.equal(m.room, h); assert.ok(h.ajar > 0 || H.door.at); assert.ok(Math.abs(m.y - h.y - H.floor) < 0.06);
    // he runs in every direction from the middle of every room he can stand in, for a second and a half each
    for (const [x0, x1, z0, z1] of PLAN[h.plan].rooms) for (let i = 0; i < 10; i++) { const at = [[0.5, 0.5], [0.3, 0.4], [0.7, 0.6], [0.5, 0.3], [0.4, 0.7]].map(([u, v]) => [x0 + (x1 - x0) * u, z0 + (Math.min(z1, 3.9) - z0) * v]).find(([a, b]) => !stands(h, ...place(h, a, b), 0.36, h.y + H.floor)); if (!at) break; [m.x, m.z] = place(h, ...at); m.y = h.y + H.floor; m.speed = 0; s.input.yaw = h.yaw + i * 0.628; s.input.mz = 1; s.input.sprint = true;
      for (let n = 0; n < 1.5 / DT; n++) { calm(s); s.step(DT); assert.ok(!stands(h, m.x, m.z, 0.25, m.y), `${h.plan}: stands in something at ${into(h, m.x, m.z).map((q) => q.toFixed(2))}`); const [a, b] = into(h, m.x, m.z); if (within(h, m.x, m.z)) continue; assert.ok(H.door.at ? b > 8.9 && Math.abs(a - 5.6) < 0.8 : b < -H.outZ && Math.abs(a) < 1.6, `${h.plan}: out through the wall at ${a.toFixed(2)}, ${b.toFixed(2)}`); break; } s.input.mz = 0; s.input.sprint = false; }
    m.hero = false; m.dead = true; s.hero = null; s.step(DT); }
});
test('he sees and fires out of the windows, not through the walls', () => {
  const s = field(); for (const h of s.homes) { const H = HALL[h.k], w = H.windows.front[0], [x, z] = place(h, w, H.z - 0.5), y = h.y + H.floor + 1.5, [a, b] = place(h, w, 40), [c, d] = place(h, w + 30, 40); assert.equal(s.wallAt(x, y, z, a, y, b), 2, `${h.plan}: out of the window`); assert.ok(s.wallAt(x, y, z, c, y, d) < 0.2, 'not through the wall beside it'); assert.ok(s.wallAt(a, y, b, x, y, z) < 1, 'nobody fires in from outside'); }
  const q = s.hq, [x, z] = place(q, 5.6, 3), [a, b] = place(q, 5.6, 40); q.ajar = 1; assert.equal(s.wallAt(x, q.y + 1.5, z, a, q.y + 1.5, b), 2); q.ajar = 0; assert.ok(s.wallAt(x, q.y + 1.5, z, a, q.y + 1.5, b) < 1, 'the steel door is shut');
});
test('whoever wants him in there has to bring the house down; what is left is rubble, also in a saved game', () => {
  const s = field(), h = s.homes[0], m = hero(s, ...doorstep(h, 2)); walk(s, m, h, 0, -1.6); walk(s, m, h, -0.9, 0.2); assert.equal(m.room, h); const q = spawnMonster(s, 'drowned', ...place(h, 0, 9)); q.out = true; assert.equal(shelterOf(m), h); assert.ok(shutTo(h, q, m)); const hp = m.hp; for (let i = 0; i < 12 / DT; i++) { s.phaseT = 900; s.step(DT); } assert.equal(m.hp, hp); assert.ok(h.hp < h.max, 'it beats on the wall'); s.monsters.length = 0;
  const n = s.map.blocks.length; s.hitStruct(h, 1e6); s.step(DT); assert.ok(h.dead); assert.equal(s.map.blocks.length, n - 1); assert.equal(m.room, null); assert.ok(m.hp < hp); assert.ok(!stands(h, m.x, m.z, 0.3, m.y)); assert.equal(s.structs.filter((o) => o.k === 'rubble').length, 2);
  const t = new Sim({ seed: 7, save: JSON.parse(JSON.stringify(s.save())) }); assert.ok(t.homes[0].dead && !t.homes[1].dead); assert.equal(t.map.blocks.filter((b) => b.home).length, 8); const old = s.save(); delete old.homes; assert.equal(new Sim({ seed: 7, save: old }).homes.filter((o) => !o.dead).length, 9); assert.ok(STRUCTS.hq);
});
test('in the command post he is as safe as the post itself', () => {
  const s = field(), h = s.hq, m = hero(s, ...doorstep(h, 1)); walk(s, m, h, 5.6, 3); assert.equal(m.room, h); const q = spawnMonster(s, 'drowned', ...place(h, 0, 14)); assert.ok(shutTo(h, q, m)); const hp = m.hp; s.blast(...[m.x, m.y + 1, m.z], 6, 100, { foe: 1, k: 'shell' }); assert.equal(m.hp, hp); assert.equal(hallAt(s, m.x, m.z), h); void sill;
});
