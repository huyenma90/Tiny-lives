// The fleet and the landing at the end of the twentieth night (js/view/landing.js): numbers, places, and the order things happen in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js';
import { buildMap, coast } from '../js/sim/map.js';
import { cellOf } from '../js/sim/nav.js';
import { planFleet, planShips, planMeeting, shipAt, touch, colours, HALF, SEA } from '../js/view/landing.js';
import { STORY } from '../js/i18n.js';

const sim = new Sim({ map: buildMap(), seed: 20 }); for (let i = 0; i < 30; i++) sim._soldier('rifle', -12 - (i % 4) * 4, i * 3 - 45);
const fleet = planFleet(sim), meet = planMeeting(sim);

test('hundreds of ships come, none of them through another or up the beach', () => {
  const big = fleet.ships.filter((s) => s.kind !== 'lcvp'); assert.ok(fleet.ships.length + fleet.boats.length > 250, `${fleet.ships.length} + ${fleet.boats.length}`); assert.ok(big.length > 110, `${big.length} big ones`);
  for (const t of [-26, 0, SEA.from, 70, 90, 105, 120, 140, 160, 900]) for (const [i, a] of fleet.ships.entries()) { if (a.kind !== 'lcvp') assert.ok(shipAt(a, t)[0] > coast(0) + 190, `${a.kind} at ${shipAt(a, t)[0].toFixed(0)}`); for (const b of fleet.ships.slice(i + 1)) if (a.kind !== 'lcvp' || b.kind !== 'lcvp') assert.ok(!touch(a, b, t), `${a.kind} and ${b.kind} touch at ${t}`); }
});
test('every boat stops in shallow water and its men end up on open sand, each on his own spot', () => {
  const seen = new Set(); assert.ok(fleet.boats.length > 30); for (const b of fleet.boats) { const h = sim.map.height(b.x - 5.5, b.z); assert.ok(h < -0.2 && h > -3, `water under the bow ${h.toFixed(2)}`); assert.ok(b.tl >= SEA.beach && b.tl < SEA.meet - 8); }
  assert.ok(fleet.men.length > 360); for (const m of fleet.men) { assert.ok(!sim.nav.solid[cellOf(m.gx, m.gz)], 'not in an obstacle'); seen.add(`${m.gx.toFixed(1)},${m.gz.toFixed(1)}`); } assert.ok(seen.size > fleet.men.length * 0.97);
  const posts = sim.map.statics.filter((p) => HALF[p.k]); assert.ok(posts.length > 30); for (const m of fleet.men) { const x0 = m.b.x - 7.3, z0 = m.b.z + m.side; assert.ok(m.gx < coast(m.gz) + 72, 'out of the water'); for (let f = 0; f <= 1; f += 0.01) { const x = x0 + (m.gx - x0) * f, z = z0 + (m.gz - z0) * f; assert.ok(!posts.some((p) => Math.abs(p.x - x) < 0.3 && Math.abs(p.z - z) < 0.3), 'nobody runs through a stake'); } }
  for (const b of fleet.boats) assert.ok(!posts.some((p) => Math.abs(p.z - b.z) < 1.9 && p.x > b.x - 8 && p.x < b.x + 30), 'no boat runs over one');
});
test('both sides stand face to face on the sand, and hands go up only after the others have come', () => {
  const all = [...meet.roles.values()], ours = all.filter((r) => !r.flag); assert.ok(ours.length >= 12, `${ours.length} of ours`); assert.ok(meet.guests.length >= 18); assert.equal(meet.guns.length, ours.length, 'a weapon on the ground for each of them');
  for (const r of ours) { assert.ok(r.up >= SEA.yield && r.up < SEA.free - 8); assert.ok(Math.abs(r.yaw - Math.PI / 2) < 0.4, 'facing the sea'); for (const g of meet.guests) assert.ok(Math.hypot(g.gx - r.x, g.gz - r.z) > 1.1, 'nobody stands in somebody else'); }
});
test('on a beach full of wire the meeting moves to where there is room', () => {
  const s = new Sim({ map: buildMap(), seed: 21 }); for (let i = 0; i < 30; i++) s._soldier('rifle', -12 - (i % 4) * 4, i * 3 - 45); for (const u of [9, 12, 16]) for (let z = -60; z <= 60; z += 6) s._put('wire', coast(z) + u, z, Math.PI / 2, 1); s._restruct(); const m = planMeeting(s), ours = [...m.roles.values()].filter((r) => !r.flag);
  assert.ok(ours.length >= 15, `${ours.length} of ours`); assert.ok(m.guests.length >= 22, `${m.guests.length} of theirs`); assert.ok(ours.filter((r) => Math.abs(r.z - m.place.z) < 8 && Math.abs(r.x - m.place.x) < 5).length >= 7, 'in front of the camera'); for (const r of ours) assert.ok(!s.nav.near(r.x, r.z), 'not in the wire');
});
test('one man stands in front with a white sheet, and another one takes the place of the colours at the mast', () => {
  const lead = [...meet.roles.values()].filter((r) => r.flag); assert.equal(lead.length, 1); assert.ok(lead[0].x > meet.place.x + 1.5 && Math.abs(lead[0].z - meet.place.z) < 4, 'ahead of the middle of the line');
  assert.equal(colours(SEA.flag - 1), null); assert.equal(colours(SEA.flag + 1).white, false); assert.ok(colours(SEA.flag + 5).up < 0.3, 'the old colours come down first'); assert.deepEqual(colours(SEA.meet), { white: true, up: 1 }); assert.equal(colours(1e4).up, 1);
});
test('the fleet is there from the first picture on, far out, and only ever comes nearer', () => {
  for (const s of fleet.ships) { if (s.kind === 'lcvp' || Math.abs(Math.sin(s.yaw)) < 0.5) continue; let last = Infinity; for (const t of [-26, -17, -3, 4, 12, 30, 45, SEA.from, 80, 120, 160]) { const x = shipAt(s, t)[0]; assert.ok(x < last, `${s.kind} at ${t}`); last = x; } assert.ok(shipAt(s, -26)[0] - shipAt(s, SEA.from)[0] > 600); }
});
test('before the film the same ships come up out of the mist, slowly, and are where the film finds them', () => {
  const far = planShips(); for (const [i, s] of fleet.ships.entries()) assert.deepEqual([s.kind, s.x, s.z, s.yaw, s.balloon], [far[i].kind, far[i].x, far[i].z, far[i].yaw, far[i].balloon]);
  for (const s of far) { const [a] = shipAt(s, -146), [b] = shipAt(s, -86), [c] = shipAt(s, -26.05), [d] = shipAt(s, -26); assert.ok(a > b && b > c && c >= d, s.kind); assert.ok(c - d < 2, 'no jump at the cut'); assert.ok((a - b) / 60 < 14, 'no faster than a ship'); assert.ok(a > 1500, 'out of sight at first'); }
});
test('the film has a spoken line for each thing it shows, in both languages', () => { assert.equal(STORY.win.length, 12); for (const l of STORY.win) assert.ok(l[0].length > 8 && l[1].length > 8); assert.match(STORY.win[11][0], /đầu hàng/); assert.match(STORY.win[10][0], /cờ trắng/); assert.match(STORY.win[8][0], /phản bội/); });
