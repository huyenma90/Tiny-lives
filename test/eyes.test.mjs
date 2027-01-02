// What the player sees through a man's own eyes: two arms that reach what they hold in every moment, and sights that lie on the middle of the picture.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(new URL('../vendor/three/three.module.js', import.meta.url).href)}, shortCircuit: true } : next(s, c));`));
const { PerspectiveCamera, Vector3 } = await import('../vendor/three/three.module.js'), { Hands, HOLD, pieces } = await import('../js/view/hands.js'), { poses } = await import('../js/view/officer.js'), { WEAPONS } = await import('../js/sim/data.js'), { RUNGS, WAY } = await import('../js/sim/climb.js'), { place } = await import('../js/sim/sim.js');
const TYPES = { Uint16Array, Int8Array, Uint8Array, Uint32Array };
const load = (id) => { const b = readFileSync(new URL(`../assets/models/${id}.bin`, import.meta.url)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), v = ([at, l, t]) => new TYPES[t](buf, 4 + n + at, l); m.lods = m.lods.map((l) => Object.fromEntries(Object.entries(l).map(([k, x]) => [k, Array.isArray(x) ? v(x) : x]))); if (m.anim) m.anim = v(m.anim); return m; };
const S = load('soldier'); poses(S); const ARMS = Object.fromEntries(Object.keys(HOLD).map((k) => [k, { meta: load(k), map: null }])), hands = new Hands({ meta: S, map: null, normalMap: null }, ARMS);
const KINDS = { gewehr: ['rifle', 'g43'], mp40: ['smg', 'mp40'], kar98: ['sniper', 'kar98'], m712: ['officer', 'm712'], flamer: ['flamer', 'flame'] }, DT = 1 / 30;
/** He stands there for a while, with this going on, and is seen once. */
function look(key, o = {}, { ads = 0, yaw = 0, pitch = 0 } = {}) {
  const [k, w] = KINDS[key], m = { k, arm: { w, d: { ...WEAPONS[w], model: key }, mag: 5 }, shotT: -9, speed: 0, shade: 0.5, ...o }, cam = new PerspectiveCamera(58, 16 / 9, 0.1, 100), v = { yaw, pitch, ads, step: 0, low: 0 }; cam.position.set(3, 2, -4); cam.up.set(0, 1, 0); cam.lookAt(3 + Math.sin(yaw) * Math.cos(pitch), 2 + Math.sin(pitch), -4 + Math.cos(yaw) * Math.cos(pitch)); cam.updateMatrixWorld();
  hands.m = null; for (let i = 0; i < 40; i++) { hands.begin(); assert.ok(hands.frame({ t: 100 }, m, DT, 0, cam, v), key); hands.end(); } return { m, cam };
}
const reach = (what) => hands.miss.forEach((d, i) => assert.ok(d < 0.03, `${what}: the ${i ? 'right' : 'left'} arm is ${(d * 100).toFixed(1)} cm too short`));

test('both hands reach the weapon, from the hip, on the run and at his eye', () => { for (const k of Object.keys(HOLD)) { look(k); reach(`${k} at the hip`); look(k, { run: true, moving: true, speed: 4 }); reach(`${k} on the run`); if (k !== 'm712') { look(k, {}, { ads: 1 }); reach(`${k} at his eye`); } } });
test('and in every moment of a reload, a thrust and a throw', () => {
  for (const k of Object.keys(HOLD)) { const all = WEAPONS[KINDS[k][1]].reload; for (let u = 0.02; u < 1; u += 0.06) { look(k, { reloadT: all * (1 - u) }); reach(`${k} reloads, ${u.toFixed(2)}`); look(k, { meleeT: 0.75 * (1 - u) }); reach(`${k} strikes, ${u.toFixed(2)}`); } }
  for (let u = 0.02; u < 1; u += 0.06) { look('m712', { throwT: 1.1 * (1 - u) }); reach(`he throws, ${u.toFixed(2)}`); look('kar98', { shotT: 100 - 0.25 - 1.15 * u }); reach(`the bolt, ${u.toFixed(2)}`); }
});
test('when he aims, both sights lie on the line of his eye', () => { for (const k of ['gewehr', 'mp40', 'kar98', 'flamer']) { look(k, {}, { ads: 1 }); for (const p of HOLD[k].line) { const q = new Vector3(...p).applyMatrix4(hands.G); assert.ok(Math.hypot(q.x, q.y) < 0.003 && q.z > 0.1, `${k}: ${(q.x * 1000).toFixed(1)} ${(q.y * 1000).toFixed(1)} mm beside it`); } } });
test('the mouth of the barrel is where he sees it, and points where he looks', () => {
  for (const k of Object.keys(HOLD)) for (const [yaw, pitch] of [[0, 0], [2, 0.4], [-1, -0.6]]) { const { cam } = look(k, {}, { yaw, pitch }), [p, d] = hands.mouth(), f = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)); assert.ok(d.angleTo(f) < 0.13, `${k}: ${d.angleTo(f)}`); const q = p.clone().project(cam); assert.ok(Math.abs(q.x) < 0.5 && q.y < 0.1 && q.y > -0.9, `${k} ${q.x} ${q.y}`); }
});
test('magazine and bolt are pieces of their own', () => { const at = S.bones; for (const [k, H] of Object.entries(HOLD)) { const { si } = pieces(ARMS[k].meta, at, H).lods[0], n = [0, 0, 0]; for (let i = 0; i < si.length; i += 4) n[si[i] - at]++; assert.ok(n[0] > 100, `${k}: ${n}`); assert.equal(n[1] > 0, !!H.mag, `${k}: magazine`); assert.equal(n[2] > 0, !!H.bolt, `${k}: bolt`); assert.ok(n[1] + n[2] < n[0], `${k}: ${n}`); } });
test('on a ladder his hands are on the rungs all the way', () => {
  for (const [k, R] of Object.entries(RUNGS)) { const s = { k, x: 5, y: 1, z: -7, yaw: 0.6 }, P = WAY[k].pts, i = P.findIndex((p) => p[3] === 'l'), [a, b] = [P[i], P[i + 1]], [ax, az] = place(s, a[0], a[2]), [bx, bz] = place(s, b[0], b[2]), yaw = Math.atan2(bx - ax, bz - az); assert.ok(Math.abs(R.at[0] - a[0]) < 0.01);
    for (let u = 0; u <= 1; u += 0.02) { const x = ax + (bx - ax) * u - Math.sin(yaw) * 0.21, z = az + (bz - az) * u - Math.cos(yaw) * 0.21, y = s.y + b[1] * u + 1.62, cam = new PerspectiveCamera(58, 16 / 9, 0.1, 100); cam.position.set(x, y, z); cam.updateMatrixWorld(); hands.begin(); assert.ok(hands.climb({}, { shade: 0.5, stair: { s, yaw, how: 'l' } }, 0, cam)); hands.end(); reach(`${k} at ${u.toFixed(2)}`); } }
});
