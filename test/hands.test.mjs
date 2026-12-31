// Hands close round what they hold: no finger inside the metal, none hovering beside it, and nobody kneels in the air.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { field } from '../tools/bake/grip.js';
const TYPES = { Uint16Array, Int8Array, Uint8Array, Uint32Array };
const h2f = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023; return e ? s * 2 ** (e - 15) * (1 + f / 1024) : s * 2 ** -14 * (f / 1024); };
const load = (id) => { const b = readFileSync(new URL(`../assets/models/${id}.bin`, import.meta.url)), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), n = new DataView(buf).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), v = ([at, l, t]) => new TYPES[t](buf, 4 + n + at, l); m.L = Object.fromEntries(Object.entries(m.lods[0]).map(([k, x]) => [k, Array.isArray(x) ? v(x) : x])); if (m.anim) m.anim = v(m.anim); return m; };
const point = (m, i) => [0, 1, 2].map((k) => m.bbox[0][k] + m.L.pos[i * 4 + k] / 65535 * (m.bbox[1][k] - m.bbox[0][k]));
const M = load('soldier'), L = M.L, bone = (row, b) => { const at = (row * M.bones + b) * 12; return Array.from(M.anim.subarray(at, at + 12), h2f); };
const skin = (row, list) => { const B = {}; return list.map((i) => { const v = point(M, i), p = [0, 0, 0]; let t = 0; for (let q = 0; q < 4; q++) { const w = L.sw[i * 4 + q]; if (!w) continue; t += w; const b = L.si[i * 4 + q], m = (B[b] ||= bone(row, b)); for (let j = 0; j < 3; j++) p[j] += w * (m[j * 4] * v[0] + m[j * 4 + 1] * v[1] + m[j * 4 + 2] * v[2] + m[j * 4 + 3]); } return p.map((x) => x / t); }); };
const hands = Object.fromEntries(['l', 'r'].map((s) => { const set = new Set(M.hands[s]), out = []; for (let i = 0; i < L.count; i++) { let t = 0; for (let q = 0; q < 4; q++) if (set.has(L.si[i * 4 + q])) t += L.sw[i * 4 + q]; if (t > 140 && L.mat[i * 4 + 3] === 0) out.push(i); } return [s, out]; }));
const solids = {}, solid = (id) => (solids[id] ||= (() => { const m = load(id); return field(Array.from({ length: m.L.count }, (_, i) => point(m, i)), Array.from(m.L.idx), [0, 0.02, 0.13], 0.32, 0.005, 0.02); })());
/** Millimetres between a hand and a weapon: how deep the skin goes in, and how close it comes. */
const touch = (clip, u, s, id, W = null) => { const c = M.clips[clip], row = c.start + Math.round(u * (c.frames - 1)), w = W || bone(row, M.weapon), k = w[0] ** 2 + w[4] ** 2 + w[8] ** 2, f = solid(id); let low = 1; for (const p of skin(row, hands[s])) { const d = [p[0] - w[3], p[1] - w[7], p[2] - w[11]]; low = Math.min(low, f(...[0, 1, 2].map((j) => (w[j] * d[0] + w[4 + j] * d[1] + w[8 + j] * d[2]) / k))); } return low * 1000; };
const KINDS = ['gewehr', 'kar98', 'mp40', 'mg42', 'flamer'], name = (c, id) => (id === 'gewehr' ? c : `${c}.${id}`);

test('every weapon is held with both hands, and no finger goes through it', () => {
  for (const id of KINDS) for (const c of ['idle', 'walk', 'run', 'duck', 'aim', 'kneel', 'melee']) for (const s of ['l', 'r']) { assert.ok(M.clips[name(c, id)], `${name(c, id)} is baked`); const d = touch(name(c, id), 0.5, s, id); assert.ok(d > -3.5 && d < 2, `${name(c, id)}: the ${s} hand is ${d.toFixed(1)} mm from the ${id}`); }
  for (const [c, id] of [['fire', 'gewehr'], ['kfire.mp40', 'mp40'], ['awalk.kar98', 'kar98'], ['flame', 'flamer'], ['fwalk', 'flamer'], ['aim.eye', 'flamer'], ['awalk.eye', 'flamer']]) for (const s of ['l', 'r']) { const d = touch(c, 0.4, s, id); assert.ok(d > -3.5 && d < 2, `${c}: the ${s} hand is ${d.toFixed(1)} mm from the ${id}`); }
  const d = touch('paim', 0, 'r', 'm712'); assert.ok(d > -3.5 && d < 2, `pistol ${d.toFixed(1)}`);
});
test('a hand that lets go of the weapon moves round it', () => {
  for (const [c, id] of [['reload', 'gewehr'], ['reload.mp40', 'mp40'], ['reload.kar98', 'kar98'], ['bolt', 'kar98'], ['throw', 'gewehr']]) for (const s of ['l', 'r']) for (let u = 0.05; u < 1; u += 0.15) { const d = touch(c, u, s, id); assert.ok(d > -6, `${c} at ${u.toFixed(2)}: the ${s} hand is ${(-d).toFixed(1)} mm deep`); }
});
test('the gunner holds the gun where it stands on its tripod', () => { for (const s of ['l', 'r']) { const d = touch('gunner', 0.5, s, 'mg42', [1, 0, 0, 0, 0, 1, 0, 1.1, 0, 0, 1, 0.12]); assert.ok(d > -3.5 && d < 3, `${s} ${d.toFixed(1)} mm`); } });
test('a kneeling man has his front foot and his knee on the ground', () => {
  const all = Array.from({ length: Math.floor(L.count / 3) }, (_, i) => i * 3);
  for (const c of ['kneel', 'kfire', 'kreload', 'tube', 'squat', 'tend']) { const P = skin(M.clips[c].start, all), low = (f) => Math.min(...P.filter(f).map((p) => p[1])); assert.ok(Math.abs(low((p) => p[2] > 0.2 && p[0] > 0)) < 0.03, `${c}: front foot`); assert.ok(Math.abs(low((p) => p[2] > -0.2 && p[2] < 0.1 && p[0] < 0)) < 0.04, `${c}: knee ${low((p) => p[2] > -0.2 && p[2] < 0.1 && p[0] < 0).toFixed(3)}`); }
});
test('a man who aims up or down bends at the waist, and weapon and hands go along whole', () => {
  const B = M.bend; assert.equal(B.of.length, M.bones); for (const b of [M.weapon, M.back, M.head, ...M.hands.l, ...M.hands.r]) assert.equal(B.of[b], 1); assert.ok(B.of.filter((x) => x === 0).length >= 10, 'hips and legs stay');
  const [k, ...v] = B.waist, at = (c) => { const m = bone(M.clips[c].start, k); return m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7] + 0.053; };
  assert.ok(Math.abs(at('aim') - 1.05) < 0.01, `standing ${at('aim')}`); assert.ok(Math.abs(at('kneel') - 0.62) < 0.01, `kneeling ${at('kneel')}`); assert.ok(Math.abs(at('flame') - 1.01) < 0.01, `with the flamethrower ${at('flame')}`); // the rules count with these for where the muzzle is
});
