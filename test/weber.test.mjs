// The sergeant who meets the player has a body of his own, but he moves with the bones of the others.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
const T = new URL('../vendor/three/three.module.js', import.meta.url).href; register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(T)}, shortCircuit: true } : next(s, c));`));
const { unpack } = await import('../js/view/crowd.js'), { poses } = await import('../js/view/officer.js'), THREE = await import('three');
const load = (id) => { const b = readFileSync(new URL(`../assets/models/${id}.bin`, import.meta.url)); return unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }, he = load('weber'), man = load('soldier'), l = he.lods[0];

test('he is one whole body on the bones of the soldier', () => {
  assert.equal(he.bones, man.bones); assert.equal(l.pos.length, l.count * 4); assert.ok(l.idx.every((i) => i < l.count)); assert.ok(l.si.every((b) => b < man.bones));
  for (let i = 0; i < l.count; i++) { let s = 0; for (let k = 0; k < 4; k++) s += l.sw[i * 4 + k]; assert.equal(s, 255); }
});

test('nothing of him flies away when he stands, and he looks straight ahead', () => {
  poses(man); const c = man.clips.face, H = THREE.DataUtils.fromHalfFloat, [lo, hi] = he.bbox; assert.ok(c && c.loop); assert.ok(c.start + c.frames <= man.anim.length / (man.bones * 12));
  const row = (r, b) => Array.from({ length: 12 }, (_, i) => H(man.anim[(r * man.bones + b) * 12 + i]));
  for (const f of [0, c.frames >> 1]) {
    const B = Array.from({ length: man.bones }, (_, b) => row(c.start + f, b)), a = [9, 9, 9], z = [-9, -9, -9];
    for (let i = 0; i < l.count; i += 3) { const p = [0, 1, 2].map((k) => lo[k] + ((hi[k] - lo[k]) * l.pos[i * 4 + k]) / 65535); for (let k = 0; k < 3; k++) { let v = 0; for (let j = 0; j < 4; j++) { const w = l.sw[i * 4 + j] / 255, R = B[l.si[i * 4 + j]]; if (w) v += w * (R[k * 4] * p[0] + R[k * 4 + 1] * p[1] + R[k * 4 + 2] * p[2] + R[k * 4 + 3]); } a[k] = Math.min(a[k], v); z[k] = Math.max(z[k], v); } }
    assert.ok(a[1] > -0.03 && z[1] > 1.78 && z[1] < 1.95, `${a[1]} ${z[1]}`); assert.ok(a[0] > -0.5 && z[0] < 0.5 && a[2] > -0.45 && z[2] < 0.5, `${a} ${z}`);
    const h = B[man.head], d = [h[2], h[6], h[10]], n = Math.hypot(...d); assert.ok(d[2] / n > 0.99, `${d}`);
  }
});

test('whoever made his head and his coat is named', async () => { const { CREDITS } = await import('../js/credits.js'); for (const id of ['d56a7cdd', '7bc3cfcf']) assert.ok(CREDITS.some((c) => c[3].includes(id)), id); });
