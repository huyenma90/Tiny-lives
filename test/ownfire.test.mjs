// An explosion does not ask whose it was: our own shells, bombs, mines and grenades hurt our own men, and they know it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';

const quiet = (seed = 3) => { const sim = new Sim({ seed, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; sim.doom.man = sim.doom.car = 0; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); if (each?.(sim)) return i * DT; sim.events.length = 0; } return s; };
const beast = (sim, k, x, z) => { const m = spawnMonster(sim, k, x, z); m.rise = -1; m.out = true; m.hp = 1e6; m.stun = 1e9; m.def = { ...m.def, speed: 0, aggro: 0 }; return m; };
const post = (sim, k, x, z) => { const m = sim._soldier(k, x, z); m.order = { x, z, cx: x, cz: z }; return m; };

test('every kind of explosion of ours hurts a man of ours, as much as the enemy\'s would', () => {
  for (const [k, dmg, r] of [['mortar', 190, 6.6], ['ap', 460, 4.2], ['bomb', 1500, 13], ['mine', 210, 3.4], ['nade', 135, 4.4], ['arty', 260, 7]]) { const a = quiet(), m = post(a, 'rifle', -60, 14), n = post(a, 'rifle', -60, 14 + r + 2), b = quiet(), o = post(b, 'rifle', -60, 14); a.blast(-60, m.y, 15, r, dmg, { k }); b.blast(-60, o.y, 15, r, dmg, { k, foe: 1 }); assert.ok(m.hp < m.max * 0.5 || m.down, `${k} hurts`); assert.ok(Math.abs(m.hp - o.hp) < 1e-6, `${k}: ours ${m.hp.toFixed(0)}, theirs ${o.hp.toFixed(0)}`); assert.equal(n.hp, n.max, 'out of reach'); }
});

test('concrete keeps it out, a trench keeps most of it out', () => {
  const sim = quiet(), c = sim._put('casemate', -92, 20, Math.PI / 2, 1), t = sim._put('trench', -92, -30, Math.PI / 2, 1); sim._restruct(); const sit = (s, i) => { const p = sim.posts.filter((q) => q.s === s)[i], m = sim._soldier('rifle', p.x, p.z); Object.assign(m, { post: p, at: true }); p.by = m.id; return m; }, a = sit(c, 1), L = [0, 1, 2, 3].map((i) => sit(t, i)); let hits = 0;
  for (let i = 0; i < 60; i++) { sim.blast(-88, 0, 20, 7, 100, { k: 'mortar' }); assert.equal(a.hp, a.max); sim.blast(-88, 0, -30, 9, 100, { k: 'mortar' }); for (const m of L) { if (m.hp < m.max) hits++; m.hp = m.max; } } assert.ok(hits > 20 && hits < 170, `${hits} of 240`);
});

test('a tank, a gun and a mortar hold their fire while our men stand where the shell would land', () => {
  const sim = quiet(); beast(sim, 'brute', -40, 14); const m = post(sim, 'rifle', -41, 15.5), g = sim._put('pak40', -92, 14, Math.PI / 2, 1); sim._restruct(); const p = sim.posts.filter((q) => q.s === g); p.forEach((q, i) => { const c = sim._soldier('rifle', q.x, q.z); Object.assign(c, { post: q, at: true, order: { x: q.x, z: q.z, cx: q.x, cz: q.z } }); q.by = c.id; void i; }); let shells = 0; run(sim, 20, () => { shells += sim.events.filter((e) => e.type === 'cannon' || e.t === 'cannon' || e[0] === 'cannon').length; shells += sim.shells.length; m.hp = m.max; }); assert.equal(shells, 0, 'silent'); m.dead = true; sim.soldiers.splice(sim.soldiers.indexOf(m), 1); run(sim, 20, () => { shells += sim.shells.length; }); assert.ok(shells > 0, 'fires once he is gone');
});

test('men run out of a place that the guns are about to pound', () => {
  const sim = quiet(); sim.tech.barrage = 1; sim._charges?.(); sim.support.barrage = { left: 1, cd: 0 }; const L = [0, 1, 2, 3, 4, 5].map((i) => post(sim, 'rifle', -60 + (i % 3) * 3, 10 + i * 2)); run(sim, 1); assert.equal(sim.call('barrage', -57, 15), ''); run(sim, 3); const near = L.filter((m) => !m.down && Math.hypot(m.x + 57, m.z - 15) < 13).length; assert.ok(near <= 1, `${near} still inside when the first shell lands`); run(sim, 30); assert.ok(L.filter((m) => !m.down && !m.dead).length >= 4, 'most of them live'); assert.ok(L.every((m) => !m.dodge));
});

test('the jet of a flamethrower lights the ground in front of it', () => {
  const sim = quiet(); delete sim.lightAt; sim.light.ambient = 0.1; for (const l of sim.map.lamps) l.out = 1; const m = post(sim, 'flamer', -40, 60); run(sim, 1); const dark = sim.lightAt(-30, 60); beast(sim, 'drowned', -30, 60); let lit = 0; run(sim, 6, () => { lit = Math.max(lit, sim.lightAt(-24, 60)); }); void m; assert.ok(dark < 0.3, `dark before: ${dark.toFixed(2)}`); assert.ok(lit > 0.5, `lit: ${lit.toFixed(2)}`);
});
