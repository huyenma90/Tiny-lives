// The player takes a fixed machine gun: the one in a nest of sandbags, and the one in a bunker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim, DT, place } from '../js/sim/sim.js';
import { angDiff } from '../js/sim/util.js';
import { armNow, fullMags } from '../js/sim/soldiers.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { eyeAt, gunBy, gunOf, keepGun, layGun, muzzleAt, short, takeGun } from '../js/sim/gunner.js';
import { through } from '../js/sim/solid.js';
import { into } from '../js/sim/room.js';

const field = (k, kind = 'rifle', at = [0, -1.3]) => {
  const sim = new Sim({ seed: 3 }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.step(DT); const s = sim.structs.find((o) => o.k === k), [x, z] = place(s, ...at), m = sim._soldier(kind, x, z); m.y = s.y + 0.15; m.hero = true; sim.hero = m; sim.input = { yaw: s.yaw, pitch: 0, mx: 0, mz: 0, tap: {} }; run(sim, 0.2); return [sim, m, s];
};
const run = (sim, sec, each) => { for (let i = 0; i < sec / DT - 1e-6; i++) { sim.step(DT); each?.(sim.events); sim.events.length = 0; } };
const press = (sim, k = 'use') => { sim.input.tap[k] = true; run(sim, DT); };

for (const k of ['nest', 'casemate']) {
  test(`F takes the gun in a ${k}, and F again lets go of it`, () => {
    const [sim, m, s] = field(k); assert.equal(m.gunNear, s); press(sim); assert.equal(m.gun, s); assert.equal(gunOf(m), s); assert.equal(s.crew[0].by, m.id); assert.equal(armNow(sim, m), s.arm);
    run(sim, 0.5); assert.equal(m.anim, 'gunner'); press(sim); assert.equal(m.gun, null); assert.equal(m.at, false); assert.equal(s.crew[0].by, 0); run(sim, 0.3); sim.input.mz = -1; const x = m.x, z = m.z; run(sim, 0.5); assert.ok(Math.hypot(m.x - x, m.z - z) > 0.4, 'and can walk away from it');
  });

  test(`the gun in a ${k} fires its own belt, as fast as a machine gun, and his own rounds stay with him`, () => {
    const [sim, m, s] = field(k), own = m.arm.mag; press(sim); run(sim, 0.3); sim.input.fire = true; let n = 0; run(sim, 2, (E) => { n += E.filter((v) => v.t === 'shot' && v.hero && v.w === 'mg42').length; }); assert.ok(n >= 22 && n <= 26, `${n} rounds in two seconds`); assert.equal(s.arm.mag, 150 - n); assert.equal(m.arm.mag, own);
  });

  test(`wherever he points the gun in a ${k}, neither his eye nor the barrel looks into the work itself`, () => {
    const [sim, , s] = field(k); for (let w = -2.4; w <= 2.4; w += 0.1) { const [yaw, pitch] = layGun(s, s.yaw + w, -1.2); for (const o of [eyeAt(s, yaw, pitch, 1), eyeAt(s, yaw, pitch, 0), muzzleAt(s, yaw, pitch)]) { const c = Math.cos(pitch), b = [o.x + Math.sin(yaw) * c * 8, o.y + Math.sin(pitch) * 8, o.z + Math.cos(yaw) * c * 8]; if (k === 'nest') assert.ok(!through(sim, s, [o.x, o.y, o.z], b), `bags in the way at ${w.toFixed(1)}`); else if (into(s, o.x, o.z)[1] < 1.4) assert.ok(sim.wallAt(o.x, o.y, o.z, ...b) > 1, `concrete in the way at ${w.toFixed(1)}`); } }
  });
}

test('his eye is tipped with the gun, so that the sights stay in line however low or high it points', () => {
  const [, , s] = field('nest'), far = (p) => { const e = eyeAt(s, s.yaw, p, 1), b = muzzleAt(s, s.yaw, p), d = [b.x - e.x, b.y - e.y, b.z - e.z], on = (d[0] * Math.sin(s.yaw) + d[2] * Math.cos(s.yaw)) * Math.cos(p) + d[1] * Math.sin(p); return [Math.hypot(...d), on]; }, [a, b] = far(0); for (const p of [-0.6, -0.3, 0.4, 0.9]) { const [c, d] = far(p); assert.ok(Math.abs(a - c) < 0.002 && Math.abs(b - d) < 0.002, `${p}`); }
});

test('the gun does not turn round on its own crew', () => {
  const [sim, m, s] = field('casemate'); press(sim); sim.input.yaw = s.yaw + 3; sim.input.pitch = 1; run(sim, 0.1); assert.ok(Math.abs(angDiff(s.yaw, m.yaw)) < 1); assert.ok(m.pitch < 0.5); assert.ok(Math.abs(s.turret - angDiff(s.yaw, m.yaw)) < 1e-6);
});

test('whoever is at the gun moves over, waits beside him, and takes it back when he goes', () => {
  const [sim, m, s] = field('nest'), o = sim._soldier('mg', m.x, m.z); takeGun(sim, o, s); o.gun = null; run(sim, 0.5); assert.equal(s.crew[0].by, o.id); press(sim); assert.equal(s.crew[0].by, m.id); run(sim, 20); assert.equal(s.crew[0].by, m.id); assert.ok(o.at); assert.equal(o.post.s, s); assert.ok(o.post.crew < 0);
  press(sim); run(sim, 2); assert.equal(s.crew[0].by, o.id); assert.equal(gunOf(o), s);
});

test('he cannot take it from in front, from outside a bunker, or before it is built', () => {
  const [sim, m, s] = field('nest'), stand = (w, a, b) => { [m.x, m.z] = place(w, a, b); run(sim, DT); return gunBy(sim, m); }; assert.equal(stand(s, 0, -1.3), s); assert.equal(stand(s, 0, 1.1), null); s.built = 0.5; assert.equal(stand(s, 0, -1.3), null); const c = sim.structs.find((q) => q.k === 'casemate'); assert.equal(stand(c, 0, -2.9), null); assert.equal(stand(c, 0, -1), c);
});

test('a burst kills what it hits, and checks what stands beside it', () => {
  const [sim, m, s] = field('nest'); press(sim); const [x, z] = place(s, 0, 30), q = spawnMonster(sim, 'drowned', x, z); q.hp = q.max = 1e5; let held = 0, hp = q.hp; sim.input.fire = true; run(sim, 2, () => { const e = eyeAt(s, m.yaw, m.pitch); sim.input.yaw = Math.atan2(q.x - e.x, q.z - e.z); sim.input.pitch = Math.atan2(q.y + 1 - e.y, Math.hypot(q.x - e.x, q.z - e.z)); if (q.stun > 0) held++; }); assert.ok(hp - q.hp > 200, `${hp - q.hp} harm`); assert.ok(held > 5);
});

test('an empty gun is filled again when he fetches ammunition after leaving it', () => {
  const [sim, m, s] = field('nest'); press(sim); s.arm.mag = 0; s.arm.mags = 0; run(sim, 0.2); let clicks = 0; sim.input.fire = true; run(sim, 1, (E) => { clicks += E.filter((v) => v.t === 'click').length; }); assert.ok(clicks > 0); sim.input.fire = false; press(sim); assert.equal(m.gunRef, s); assert.ok(short(sim, s));
  m.x = sim.hq.x + 11; m.z = sim.hq.z; run(sim, 0.2); assert.ok(m.depotNear); sim.input.use = true; run(sim, 1.6); sim.input.use = false; assert.equal(s.arm.mag, 150); assert.equal(s.arm.mags, fullMags(sim, s.arm)); assert.equal(m.gunRef, null);
});

test('he loads a new belt when the first is gone', () => {
  const [sim, m, s] = field('nest'); press(sim); s.arm.mag = 2; const was = s.arm.mags; sim.input.fire = true; run(sim, 1); assert.ok(m.reloadT > 0); sim.input.fire = false; run(sim, 5); assert.equal(s.arm.mag, 150); assert.equal(s.arm.mags, was - 1);
});

test('when the nest is torn down he stands there with his own rifle again', () => {
  const [sim, m, s] = field('nest'); press(sim); sim.wreck(s); run(sim, 0.2); assert.equal(m.gun, null); assert.equal(armNow(sim, m), m.arm); const n = m.arm.mag; press(sim, 'fire'); run(sim, 0.2); assert.equal(m.arm.mag, n - 1);
});

test('the player leaves: a rifleman stays at the gun, a sniper goes back to his own work', () => {
  for (const [k, stays] of [['rifle', true], ['sniper', false]]) { const [sim, m, s] = field('nest', k); press(sim); keepGun(sim, m); m.hero = false; sim.hero = sim.input = null; assert.equal(gunOf(m) === s, stays); assert.equal(m.gun, null); run(sim, 1); }
});
