// The flash of a shot is at the mouth of the barrel: what the rules say about it is held against the soldier's own model with the weapon in his hands.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { MUZZLE, muzzle, onTripod, CRADLE } from '../js/sim/muzzle.js';
import { carried, mouthOf } from '../js/view/muzzle.js';
import { Sim, DT } from '../js/sim/sim.js';
import { spawnMonster } from '../js/sim/monsters.js';
import { WEAPONS } from '../js/sim/data.js';
const TYPES = { Uint16Array, Int8Array, Uint8Array, Uint32Array };
const load = (id) => { const b = readFileSync(new URL(`../assets/models/${id}.bin`, import.meta.url)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), v = ([at, l, t]) => new TYPES[t](buf, 4 + n + at, l); m.lods = [Object.fromEntries(Object.entries(m.lods[0]).map(([k, x]) => [k, Array.isArray(x) ? v(x) : x]))]; if (m.anim) m.anim = v(m.anim); return m; };
const M = load('soldier'), TIP = Object.fromEntries(['gewehr', 'kar98', 'mp40', 'mg42', 'm712', 'flamer'].map((id) => [id, mouthOf(load(id))]));
/** The mouth of the weapon of a man who is drawn in the first frame of a clip. */
const seen = (m, id, clip, { pivot = 1.05, tx = 0, tz = 0 } = {}) => carried(M, [m.x, m.y, m.z, m.yaw, M.clips[clip].start, M.clips[clip].start, 0, 0, 0, 1, 0, 0, -m.pitch, pivot, tx, tz], TIP[id]);
const off = (a, b) => Math.hypot(a.x - b[0], a.y - b[1], a.z - b[2]) * 100;
const HELD = [['g43', 'gewehr', 'aim', 'kneel'], ['kar98', 'kar98', 'aim.kar98', 'kneel.kar98'], ['mp40', 'mp40', 'aim.mp40', 'kneel.mp40'], ['mg42', 'mg42', 'aim.mg42', 'kneel.mg42'], ['m712', 'm712', 'paim'], ['flame', 'flamer', 'aim.eye', 'kneel.eye'], ['low', 'flamer', 'flame']];

test('the rules know where the mouth of every weapon is, whichever way he looks', () => {
  for (const [w, id, ...clips] of HELD) { assert.equal(MUZZLE[w].length, clips.length, w); clips.forEach((c, i) => { for (const pitch of [0, 0.5, -0.5]) { const m = { x: 3, y: 2, z: -4, yaw: 0.7, pitch }, d = off(muzzle(m, w, i === 1), seen(m, id, c)); assert.ok(d < (id === 'flamer' ? 4 : 0.5), `${w} ${c} at ${pitch}: ${d.toFixed(1)} cm`); } }); }
});
test('the mouth of a rifle is below its front sight and before it', () => { const m = load('gewehr'), { pos, count } = m.lods[0], [lo, hi] = m.bbox; let top = -1, at = 0; for (let i = 0; i < count; i++) { const [y, z] = [1, 2].map((k) => lo[k] + (pos[i * 4 + k] / 65535) * (hi[k] - lo[k])); if (z > hi[2] - 0.1 && y > top) { top = y; at = z; } } assert.ok(top - TIP.gewehr[1] > 0.03); assert.ok(TIP.gewehr[2] > at); });
test('he leans with the tank he stands in, and the mouth of his rifle with him', () => { const m = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, t = 0.2, n = Math.hypot(1, t), a = seen(m, 'gewehr', 'aim'), b = seen(m, 'gewehr', 'aim', { pivot: 120, tz: t }); assert.ok(Math.abs(Math.hypot(...a) - Math.hypot(...b)) < 1e-6, 'nothing is stretched'); assert.ok(Math.abs(b[1] - (a[1] + a[2] * t) / n) < 1e-6, 'up where the hull goes up'); });
test('a machine gun on its tripod', () => { const p = onTripod(0, 0, 0, 0, 0); assert.ok(off(p, [TIP.mg42[0], CRADLE.high + TIP.mg42[1], TIP.mg42[2] - CRADLE.back]) < 0.2); });
test('men fire from the mouth of what they hold', () => {
  for (const [k, far] of [['rifle', 24], ['smg', 20], ['sniper', 40], ['officer', 12]]) { const s = new Sim({ seed: 3 }); s.waves = []; s.phase = 'night'; s.phaseT = s.len = 1e4; s.soldiers.length = 0; s.lightAt = () => 1; const m = s._soldier(k, -60, 0), q = spawnMonster(s, 'brute', -60 + far, 2); q.rise = -1; q.out = true; q.hp = q.max = 1e7; q.def = { ...q.def, speed: 0, dmg: 0 }; let n = 0;
    for (let i = 0; i < 12 / DT; i++) { m.order = { x: -60, z: 0, cx: -60, cz: 0 }; s.step(DT); for (const e of s.events) if (e.t === 'shot') { n++; const id = WEAPONS[e.w].model, low = m.anim === 'kneel' || m.anim === 'kfire', c = id === 'm712' ? 'paim' : `${low ? 'kneel' : 'aim'}${id === 'gewehr' ? '' : `.${id}`}`, d = off(e, seen(m, id, c)); assert.equal(e.m, m); assert.ok(d < 1, `${k} ${c}: ${d.toFixed(1)} cm`); } s.events.length = 0; } assert.ok(n > 1, `${k}: ${n} shots`); }
});
