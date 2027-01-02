// The end of the twentieth night: the bombs and the parachutes (js/view/bombing.js), the fleet and the landing (js/view/landing.js). Numbers, places, and the order things happen in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../js/sim/sim.js';
import { buildMap, coast } from '../js/sim/map.js';
import { cellOf } from '../js/sim/nav.js';
import { planFleet, planShips, planMeeting, shipAt, touch, colours, HALF, SEA } from '../js/view/landing.js';
import { RAID, AWAY, planRaid, planDrop, planPins, planStand, spared, hit, settle, hang, lastStand, open } from '../js/view/bombing.js';
import { STORY } from '../js/i18n.js';
import { CLUES } from '../js/clues.js';
import { readFileSync } from 'node:fs';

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
// --- the bombs -------------------------------------------------------------------------------------------------------
/** A beach as it is on the last morning: men at the wall and on the sand, tanks and works among them, creatures in the surf. */
function morning(seed = 30) { const s = new Sim({ map: buildMap(), seed }); for (let i = 0; i < 90; i++) { const z = (i % 30) * 5 - 73; s._soldier(i % 9 ? 'rifle' : 'mg', coast(z) + [12, -9, -30][(i / 30) | 0], z); } for (let z = -60; z <= 60; z += 20) { s._put('bags', coast(z) + 14, z, Math.PI / 2, 1); s._put('nest', coast(z) - 12, z + 8, Math.PI / 2, 1); } s._restruct(); s.phase = 'won'; s.relief = true; lastStand(s); return s; }
const day = morning(), raid = planRaid(day), ours = raid.bombs.filter((b) => !b.sea);
test('the first bombs fall on what is in the surf, the others on the whole beach, the wall and the ground behind it, but on no house', () => {
  const sea = raid.bombs.filter((b) => b.sea); assert.ok(sea.length > 150 && sea.every((b) => b.x > coast(b.z) + 20), 'the creatures first'); assert.ok(sea[0].ti < ours[0].ti && ours[0].ti >= RAID.ours - 0.3, 'then us'); assert.ok(ours.length > 500, `${ours.length}`);
  for (let z = -140; z <= 140; z += 35) for (const [lo, hi] of [[40, 90], [0, 40], [-35, 0], [-70, -35]]) assert.ok(ours.some((b) => Math.abs(b.z - z) < 18 && b.x - coast(b.z) >= lo && b.x - coast(b.z) < hi), `none at ${z}, ${lo} to ${hi} from the water`); for (const b of raid.bombs) for (const h of [day.hq, ...day.homes]) assert.ok(Math.hypot(h.x - b.x, h.z - b.z) >= AWAY, h.k);
});
test('bombs make no difference between creatures and men: many of both are hit, and some of us live through it', () => {
  const men = day.soldiers.length, beasts = day.monsters.length, works = day.structs.length, safe = spared(day, raid.bombs); assert.ok(safe.size >= 20 && safe.size < men * 0.65, `${safe.size} of ${men}`); for (const b of raid.bombs) hit(day, b, safe); settle(day); const left = day.soldiers.filter((m) => !m.dead);
  assert.ok(day.wounded.length + day.bodies.length > 20, `${day.wounded.length} wounded, ${day.bodies.length} dead`); assert.ok(left.length >= 20 && left.length < men, `${left.length} of ${men} left`); assert.equal(day.monsters.length, 0); assert.ok(day.corpses.length > beasts * 0.3, `${day.corpses.length} of ${beasts}`); assert.ok(day.structs.length < works, 'works are gone too'); assert.ok(day.hq.hp === day.hq.max && !day.hq.dead);
});
const drop = planDrop(day, raid.lifts), pins = planPins(day, drop);
test('parachutes come down everywhere: on the sand, behind the wall, in the village and behind the command post', () => {
  assert.ok(drop.length > 400, `${drop.length}`); const at = (f) => drop.filter(f).length, u = (m) => m.gx - coast(m.gz); for (const [n, f] of [['on the sand', (m) => u(m) > 0], ['behind the wall', (m) => u(m) < -8 && u(m) > -60], ['in the village', (m) => m.gx < -90 && m.gx > -180], ['behind the command post', (m) => m.gx < day.hq.x - 8]]) assert.ok(at(f) > 15, `${at(f)} ${n}`);
  for (const m of drop) { assert.ok(!day.nav.solid[cellOf(m.gx, m.gz)]); assert.notEqual(m.end, 'cheer', 'nobody is glad to see them, and they are not here to be cheered'); assert.ok(m.tl > RAID.jump + 8 && m.tl < 50, `lands at ${m.tl}`); const a = hang(m, m.te), b = hang(m, m.tl); assert.ok(a.y > 90 && Math.abs(b.y - m.y1) < 0.1 && Math.hypot(b.x - m.x, b.z - m.z) < 0.1); }
  const near = drop.filter((m) => [...pins.values()].some((p) => Math.hypot(p.x - m.gx, p.z - m.gz) < 20)); assert.ok(near.filter((m) => m.end === 'aim' || m.end === 'kneel').length > near.length * 0.8, 'rifles on us'); assert.ok(pins.size >= 20, `${pins.size} of us`); for (const p of pins.values()) assert.ok(['aim', 'kneel', 'squat', 'cower'].includes(p.name));
});
test('the last of us stand back to back in a ring of theirs that is closed on every side', () => {
  const s = planStand(day), us = [...s.ours.values()]; assert.ok(us.length >= 9, `${us.length}`); assert.ok(s.theirs.length >= 15, `${s.theirs.length}`); for (const o of us) assert.ok(Math.hypot(o.x - s.x, o.z - s.z) < 6); const dirs = s.theirs.map((t) => Math.atan2(t.gx - s.x, t.gz - s.z)).sort((a, b) => a - b); assert.ok(Math.max(...dirs.map((d, i) => (i ? d - dirs[i - 1] : d + 2 * Math.PI - dirs.at(-1)))) < 1.3, 'no way out');
  for (const t of s.theirs) { const r = Math.hypot(t.gx - s.x, t.gz - s.z); assert.ok(r > 8 && r < 20 && open(day, t.gx, t.gz)); const w = Math.atan2(s.x - t.gx, s.z - t.gz) - t.yaw; assert.ok(Math.cos(w) > 0.95, 'facing us'); } assert.ok(us.filter((o) => o.name !== 'squat').length >= 5, 'some still hold their rifles'); for (const o of us) assert.ok(o.lay < SEA.flag, 'all of them are laid down before the flag is');
});
test('what is fighting when the film begins goes on fighting: nothing vanishes, and only what is missing is added', () => {
  const s = new Sim({ map: buildMap(), seed: 31 }); for (let i = 0; i < 20; i++) s._soldier('rifle', -9, i * 4 - 40); lastStand(s, { many: 500 }); const before = s.monsters.map((m) => [m, m.x, m.z]); assert.ok(before.length >= 500); lastStand(s, { many: 430 }); assert.equal(s.monsters.length, before.length); for (const [m, x, z] of before) assert.ok(s.monsters.includes(m) && m.x === x && m.z === z); assert.equal(s.monsters.filter((m) => m.def.boss).length, 1);
});

// --- the words -------------------------------------------------------------------------------------------------------
const pack = (f) => { const b = readFileSync(new URL(`../assets/voice/${f}`, import.meta.url)); assert.equal(b.toString('latin1', 0, 4), 'VOX1'); return JSON.parse(b.toString('utf8', 8, 8 + b.readUInt32LE(4))); };
test('the film has a spoken line for each thing it shows, in both languages', () => {
  assert.equal(STORY.win.length, 15); for (const l of STORY.win) assert.ok(l[0].length > 8 && l[1].length > 8); const say = (i, vi, en) => { assert.match(STORY.win[i][0], vi); assert.match(STORY.win[i][1], en); }; say(5, /cả bãi biển/, /whole beach/); say(6, /lính dù/, /parachut|paratroop/i); say(9, /hoặc đầu hàng/, /surrender/); say(10, /mệt mỏi.*giải thoát/, /worn out.*free/); say(11, /phản bội/, /betrayed/); say(12, /cờ trắng/, /white/); say(13, /cứu những người còn sống/, /alive/);
  for (const l of ['vi', 'en']) { const v = pack(`story-${l}.bin`).win; assert.deepEqual(Object.keys(v).map(Number).sort((a, b) => a - b), STORY.win.map((_, i) => i), l); for (const [i, c] of Object.entries(v)) { const rate = STORY.win[i][l === 'vi' ? 0 : 1].length / c[2]; assert.ok(rate > 7 && rate < 26, `${l} ${i}: ${rate.toFixed(1)} letters a second`); } }
});
test('the Allied memorandum does not promise what the film does not keep', () => {
  const c = CLUES.find((q) => q.id === 'memo'), all = JSON.stringify(c); assert.doesNotMatch(all, /Không bắn vào đơn vị Đức|Do not fire on the Germans/); assert.match(c.lines[2][0], /toàn bộ bãi biển.*Cố gắng bắt sống bộ chỉ huy Đức ở đây/); assert.match(c.lines[2][1], /whole beach.*German command there alive/);
});
