// A wall stops fire. The man with the flamethrower raises the nozzle over it, and where he cannot reach anything he looks for another place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { take } from '../js/sim/soldiers.js';
import { strike } from '../js/sim/solid.js';

const quiet = () => { const s = new Sim({ seed: 9, plain: true }); s.waves = []; s.soldiers.length = 0; s.phase = 'night'; s.phaseT = 1e4; s.tech.flamer = 1; return s; };
const foe = (s, x, z) => { const m = spawnMonster(s, 'drowned', x, z); m.rise = -1; m.out = true; m.hp = m.max = 1e7; m.def = { ...m.def, speed: 0.0001, dmg: 0 }; return m; };
const wallTop = (w, s) => { const q = s.map.statics.find((o) => o.k === 'wall' && o.x === w.x && o.z === w.z); return q.y + (q.dy || 0); };
const behind = (s) => s.posts.filter((p) => !p.s && s.map.walls.some((w) => Math.abs(w.x - p.x - 0.9) < 0.02 && Math.abs(w.z - p.z) < 0.02)).sort((a, b) => Math.abs(a.z - 20) - Math.abs(b.z - 20))[0];

test('from behind the sea wall he burns what is in front of it, over the top and not through the concrete', () => {
  const s = quiet(), p = behind(s), m = s._soldier('flamer', p.x - 0.3, p.z); take(s, m, p); m.order = { x: p.x, z: p.z, cx: p.x, cz: p.z }; const q = foe(s, p.x + 9, p.z + 0.3), E = []; for (let i = 0; i < 5 / DT; i++) { s.step(DT); E.push(...s.events.filter((e) => e.t === 'flame')); s.events.length = 0; }
  assert.ok(E.length > 3, 'he fires'); assert.ok(q.hp < q.max, 'and it burns'); const w = s.map.walls.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)), top = wallTop(w, s); assert.ok(top); const low = E.filter((e) => e.y < s.map.height(p.x, p.z) + 1.3); assert.equal(low.length, 0, 'the nozzle is above the wall'); assert.equal(m.way.grip, 'high');
});
test('a creature right behind a bunker is not burnt through it', () => {
  const s = quiet(); s._put('casemate', -60, 30, Math.PI / 2, 1); s._restruct(); const m = s._soldier('flamer', -67, 30); m.order = { x: -67, z: 30, cx: -67, cz: 30 }; const q = foe(s, -54.5, 30); let hurt = 0; for (let i = 0; i < 2 / DT; i++) { m.x = m.px = -67; m.z = m.pz = 30; s.step(DT); s.events.length = 0; hurt = Math.max(hurt, q.max - q.hp); } assert.equal(hurt, 0);
});
test("the sea wall stops the player's rounds as well", () => {
  const s = quiet(), p = behind(s), y = s.map.height(p.x, p.z), low = strike(s, p.x - 1, y + 0.6, p.z, 1, 0, 0, 12), high = strike(s, p.x - 1, y + 1.55, p.z, 1, 0, 0, 3); assert.ok(low && low.d < 2.6, 'below the edge'); assert.equal(high, null, 'over it');
});
