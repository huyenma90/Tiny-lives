// Vehicles on the move: their wheels and tracks turn as far as they drive, the gun is one straight piece, whoever rides on them leans with them, and they do not park on a trench.
import test from 'node:test'; import assert from 'node:assert/strict'; import { register } from 'node:module'; import { readFileSync } from 'node:fs';
const THREE_AT = new URL('../vendor/three/three.module.js', import.meta.url).href;
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(THREE_AT)}, shortCircuit: true } : next(s, c));`));
const { Battle } = await import('../js/view/battle.js'), { Sim, DT } = await import('../js/sim/sim.js'), { spawnMonster } = await import('../js/sim/monsters.js'), { newVehicle, CREW } = await import('../js/sim/soldiers.js'), { inTheWay } = await import('../js/sim/hull.js');
const CARS = ['halftrack', 'panzer', 'tiger'], T = { Uint16Array, Int8Array, Uint8Array, Uint32Array };
const model = (k) => { const b = readFileSync(new URL(`../assets/models/${k}.bin`, import.meta.url)), n = b.readUInt32LE(0), m = JSON.parse(b.subarray(4, 4 + n)), at = b.byteOffset + 4 + n; for (const l of m.lods) for (const [q, v] of Object.entries(l)) if (Array.isArray(v)) l[q] = new T[v[2]](b.buffer.slice(at + v[0], at + v[0] + v[1] * T[v[2]].BYTES_PER_ELEMENT)); return m; };
const quiet = () => { const sim = new Sim({ seed: 3, plain: true }); sim.waves = []; sim.phase = 'night'; sim.phaseT = sim.len = 1e4; sim.soldiers.length = 0; sim.lightAt = () => 1; return sim; };
const run = (sim, s, each) => { for (let i = 0; i < s / DT; i++) { sim.step(DT); each?.(); sim.events.length = 0; } };
const manned = (sim, k, x, z) => { const v = newVehicle(sim, k, x, z); v.home = [x, z]; sim.vehicles.push(v); if (v.u.tank) for (let i = 0; i < CREW; i++) { const m = sim._soldier('rifle', x, z); m.ride = v; m.up = m.inside = true; v.crew.push(m); } return v; };
/** A steep place on the bluff with nothing built on it, and which way it falls. */
const steep = (sim) => { const M = sim.map; let best = null; for (let x = -130; x < -40; x += 3) for (let z = -90; z < 90; z += 3) { const s = M.slope(x, z); if (s > 0.25 && s < 0.5 && sim.nav.roomy(x, z)[0] === x && (!best || s > best[2])) best = [x, z, s]; } return best; };

test('every wheel and every track of the three vehicles is known, on both sides and in both versions of the model', () => {
  for (const k of CARS) { const m = model(k), R = m.roll; assert.ok(R.wheels.length >= 18 && R.half > 0.5, k); for (const [y, , r] of R.wheels) assert.ok(y > 0 && y < 1.3 && r > 1 && r < 12, `${k}: a wheel at ${y}, 1/r ${r}`);
    for (const [i, l] of m.lods.entries()) { const n = l.count, seen = new Set(); let track = 0; assert.equal(l.roll.length, n * 4); for (let j = 0; j < n; j++) { const q = l.roll[j * 4]; if (q >= 100) track++; else if (q) seen.add(q); } assert.ok(seen.size >= (i ? 18 : R.wheels.length), `${k} ${i}: all its wheels turn (the far model has no small rollers)`); assert.ok(track > 100, `${k} ${i}: its tracks run`); } }
});

test('the wheels turn as far as it drives: back when it backs, not at all when it stands, and further on the outside of a bend', () => {
  const b = Object.create(Battle.prototype); b.odo = new WeakMap(); b.props = { tiger: { meta: model('tiger') } }; const v = { k: 'tiger' }, half = b.props.tiger.meta.roll.half; let x = 0, z = 0, w = 0.6; const go = (d, turn = 0) => { w += turn; x += Math.sin(w) * d; z += Math.cos(w) * d; const o = b._rolled(v, x, z, w); return [o.l, o.r]; };
  go(0); let [l, r] = go(0); assert.deepEqual([l, r], [0, 0]); for (let i = 0; i < 20; i++) [l, r] = go(0.1); assert.ok(Math.abs(l - 2) < 1e-6 && Math.abs(r - 2) < 1e-6, `${l} ${r}`); for (let i = 0; i < 5; i++) [l, r] = go(0); assert.ok(Math.abs(l - 2) < 1e-6, 'it stands'); for (let i = 0; i < 30; i++) [l, r] = go(-0.1); assert.ok(Math.abs(l + 1) < 1e-6 && Math.abs(r + 1) < 1e-6, 'it backs');
  const [l0, r0] = [l, r]; for (let i = 0; i < 20; i++) [l, r] = go(0, 0.05); assert.ok(Math.abs((r - r0) - half) < 1e-6 && Math.abs((l - l0) + half) < 1e-6, 'on the spot one side goes forwards and the other back');
});

test('a gun has one axle: the shield goes up and down with the barrel, and the axle lies inside it', () => {
  for (const [k, kin] of [['panzer', 2], ['tiger', 1]]) { const m = model(k), [, ay, az] = m.pivots[1]; for (const l of m.lods) { let n = 0, lo = 9, hi = -9; for (let i = 0; i < l.count; i++) { const part = l.mat[i * 4 + 3]; if (part !== 5) continue; n++; const z = m.bbox[0][2] + l.pos[i * 4 + 2] / 65535 * (m.bbox[1][2] - m.bbox[0][2]); lo = Math.min(lo, z); hi = Math.max(hi, z); } assert.ok(n > 20 * kin, `${k}: what holds the barrel goes with it (${n})`); assert.ok(ay > 1.5 && az > lo - 0.3 && az < hi, `${k}: the axle at ${az} is at the shield, ${lo.toFixed(2)} to ${hi.toFixed(2)}`); } }
});

test('on a slope the gun still points at what it shoots at, and it does not fire before it does', () => {
  for (const k of ['panzer', 'tiger']) for (const a of [0, 2, 4]) { const sim = quiet(), [x, z] = steep(sim), v = manned(sim, k, x, z); v.yaw = a; v.order = v.did = { x, z }; run(sim, 2); const q = spawnMonster(sim, 'brute', x + 45, z); q.rise = -1; q.out = true; q.hp = q.max = 1e6; q.def = { ...q.def, speed: 0 }; let n = 0; assert.ok(Math.hypot(v.tx, v.tz) > 0.2, 'it stands aslant');
    run(sim, 25, () => { for (const e of sim.events) if (e.t === 'cannon') { n++; const up = Math.atan2(q.y + q.def.h * 0.5 - v.y - 2.1, Math.hypot(q.x - v.x, q.z - v.z)), low = v.pitch <= -0.19 || v.pitch >= 0.34; assert.ok(low || Math.abs(e.p - up) < 0.07, `${k} turned ${a}: points ${e.p.toFixed(2)}, should be ${up.toFixed(2)}`); } }); assert.ok(n > 0, `${k} turned ${a} fires`); }
});

test('whoever stands on a vehicle on a slope leans as far as it does', () => {
  const sim = quiet(), [x, z] = steep(sim), drawn = [], b = Object.create(Battle.prototype); Object.assign(b, { time: 0, men: { meta: { clips: { idle: { loop: true } } } }, _man: (m, X, Y, Z, yaw, name, t, dt, cp, o) => drawn.push(o.lean) }); for (const k of ['panzer', 'tiger']) { const v = manned(sim, k, x, z); v.order = v.did = { x, z }; sim.vehicles = [v]; run(sim, 1); const m = v.crew[0]; m.hatch = 1; drawn.length = 0; b._commander(m, 1, DT, null);
    const [tx, tz] = drawn[0], M = sim.map, h = 1.5, gx = (M.height(v.x + h, v.z) - M.height(v.x - h, v.z)) / (2 * h), gz = (M.height(v.x, v.z + h) - M.height(v.x, v.z - h)) / (2 * h); assert.ok(Math.hypot(tx, tz) > 0.2, `${k}: he leans`); assert.ok(Math.hypot(tx - gx, tz - gz) < 0.2, `${k}: leans ${tx.toFixed(2)}, ${tz.toFixed(2)} on ground that rises ${gx.toFixed(2)}, ${gz.toFixed(2)}`); }
});

test('a tank rolls over a foxhole or a trench but makes room when one is dug where it is parked', () => {
  for (const w of ['foxhole', 'trench', 'nest', 'bags']) for (const [dx, dz] of [[0, 0], [2.4, 1]]) { const sim = quiet(), v = manned(sim, 'tiger', -86, 10); run(sim, 1); const s = sim._put(w, -86 + dx, 10 + dz, Math.PI / 2, 1); sim._restruct(); assert.ok(inTheWay(sim, v)); run(sim, 25); assert.ok(!inTheWay(sim, v), `${w} at ${dx}, ${dz}: still on it, ${Math.hypot(v.x - s.x, v.z - s.z).toFixed(1)} m from its middle`); assert.ok(Math.hypot(v.x - s.x, v.z - s.z) < 14); }
});

test('a tank shows no light, neither on the ground nor to the men who aim; the half-track keeps its lamps', () => {
  for (const k of CARS) {
    const sim = quiet(); delete sim.lightAt; for (const l of sim.map.lamps) l.out = true; sim.structs = sim.structs.filter((s) => !s.def.light); const v = manned(sim, k, -30, 0), drawn = []; v.yaw = Math.PI / 2; sim._lights();
    const aim = sim.lightAt(-15, 0) - sim.light.ambient, lights = { begin() {}, render() {}, pool() {}, beam: (...a) => drawn.push(a) }; Battle.prototype._lamps.call({ lights, day: 0, lampK: () => 1, flash: [], stage: {}, fx: { add() {} }, beams: { add() {} }, time: 0, _rooms() {} }, sim, DT, { x: 0, y: 60, z: 0 });
    if (v.u.tank) { assert.equal(drawn.length, 0, `${k}: no beam is drawn`); assert.ok(aim < 0.01, `${k}: ${aim.toFixed(2)} brighter in front of it`); } else { assert.equal(drawn.length, 1, k); assert.ok(aim > 0.2, `${k}: ${aim.toFixed(2)}`); }
  }
});
