// The fleet and the landing at the end of the twentieth night (js/view/landing.js): numbers, places, and the order things happen in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js';
import { buildMap, coast } from '../js/sim/map.js';
import { cellOf } from '../js/sim/nav.js';
import { planFleet, planMeeting, shipAt, touch, HALF, SEA } from '../js/view/landing.js';
import { STORY } from '../js/i18n.js';

const sim = new Sim({ map: buildMap(), seed: 20 }); for (let i = 0; i < 30; i++) sim._soldier('rifle', -12 - (i % 4) * 4, i * 3 - 45);
const fleet = planFleet(sim), meet = planMeeting(sim);

test('hundreds of ships come, none of them through another or up the beach', () => {
  const big = fleet.ships.filter((s) => s.kind !== 'lcvp'); assert.ok(fleet.ships.length + fleet.boats.length > 250, `${fleet.ships.length} + ${fleet.boats.length}`); assert.ok(big.length > 110, `${big.length} big ones`);
  for (const t of [SEA.from, 70, 90, 105, 120, 140, 160]) for (const [i, a] of fleet.ships.entries()) { if (a.kind !== 'lcvp') assert.ok(shipAt(a, t)[0] > coast(0) + 190, `${a.kind} at ${shipAt(a, t)[0].toFixed(0)}`); for (const b of fleet.ships.slice(i + 1)) if (a.kind !== 'lcvp' || b.kind !== 'lcvp') assert.ok(!touch(a, b, t), `${a.kind} and ${b.kind} touch at ${t}`); }
});
test('every boat stops in shallow water and its men end up on open sand, each on his own spot', () => {
  const seen = new Set(); assert.ok(fleet.boats.length > 30); for (const b of fleet.boats) { const h = sim.map.height(b.x - 5.5, b.z); assert.ok(h < -0.2 && h > -3, `water under the bow ${h.toFixed(2)}`); assert.ok(b.tl >= SEA.beach && b.tl < SEA.meet - 8); }
  assert.ok(fleet.men.length > 360); for (const m of fleet.men) { assert.ok(!sim.nav.solid[cellOf(m.gx, m.gz)], 'not in an obstacle'); seen.add(`${m.gx.toFixed(1)},${m.gz.toFixed(1)}`); } assert.ok(seen.size > fleet.men.length * 0.97);
  const posts = sim.map.statics.filter((p) => HALF[p.k]); assert.ok(posts.length > 30); for (const m of fleet.men) { const x0 = m.b.x - 7.3, z0 = m.b.z + m.side; assert.ok(m.gx < coast(m.gz) + 72, 'out of the water'); for (let f = 0; f <= 1; f += 0.01) { const x = x0 + (m.gx - x0) * f, z = z0 + (m.gz - z0) * f; assert.ok(!posts.some((p) => Math.abs(p.x - x) < 0.3 && Math.abs(p.z - z) < 0.3), 'nobody runs through a stake'); } }
  for (const b of fleet.boats) assert.ok(!posts.some((p) => Math.abs(p.z - b.z) < 1.9 && p.x > b.x - 8 && p.x < b.x + 30), 'no boat runs over one');
});
test('both sides stand face to face on the sand, and hands go up only after the others have come', () => {
  const ours = [...meet.roles.values()]; assert.ok(ours.length >= 12, `${ours.length} of ours`); assert.ok(meet.guests.length >= 18); assert.equal(meet.guns.length, ours.length, 'a weapon on the ground for each of them');
  for (const r of ours) { assert.ok(r.up >= SEA.yield && r.up < SEA.free - 8); assert.ok(Math.abs(r.yaw - Math.PI / 2) < 0.4, 'facing the sea'); for (const g of meet.guests) assert.ok(Math.hypot(g.gx - r.x, g.gz - r.z) > 1.1, 'nobody stands in somebody else'); }
});
test('on a beach full of wire the meeting moves to where there is room', () => {
  const s = new Sim({ map: buildMap(), seed: 21 }); for (let i = 0; i < 30; i++) s._soldier('rifle', -12 - (i % 4) * 4, i * 3 - 45); for (const u of [9, 12, 16]) for (let z = -60; z <= 60; z += 6) s._put('wire', coast(z) + u, z, Math.PI / 2, 1); s._restruct(); const m = planMeeting(s), ours = [...m.roles.values()];
  assert.ok(ours.length >= 15, `${ours.length} of ours`); assert.ok(m.guests.length >= 22, `${m.guests.length} of theirs`); assert.ok(ours.filter((r) => Math.abs(r.z - m.place.z) < 8 && Math.abs(r.x - m.place.x) < 5).length >= 7, 'in front of the camera'); for (const r of ours) assert.ok(!s.nav.near(r.x, r.z), 'not in the wire');
});
test('the film has a spoken line for each thing it shows, in both languages', () => { assert.equal(STORY.win.length, 9); for (const l of STORY.win) assert.ok(l[0].length > 8 && l[1].length > 8); assert.match(STORY.win[8][0], /đầu hàng/); });
