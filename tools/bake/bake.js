// Turns downloaded GLB sources into the compact files under assets/models.
// Runs inside headless Chromium (see run.mjs), because that gives us image codecs and three.js for free.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptSimplifier } from '/work/npm/node_modules/meshoptimizer/index.js';
import { buildSoldier } from './soldier.js';
import { limp } from './limp.js';
import { unpack } from '/js/view/crowd.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, Q4 = THREE.Quaternion;
await MeshoptSimplifier.ready;
const loader = new GLTFLoader();
export const load = (id) => loader.loadAsync(`/work/glb/${window.FILES.find((f) => f.startsWith(id))}`);
const half = THREE.DataUtils.toHalfFloat;

/** Gathers every mesh of a scene into one vertex soup plus an atlas of its textures. */
export function gather(root, { skip, only, cells, bones = null, world = false, matOf = () => ({}) } = {}) {
  root.updateMatrixWorld(true);
  const out = { pos: [], nor: [], uv: [], si: [], sw: [], mat: [], idx: [] }, boneList = bones || [], boneAt = new Map(boneList.map((b, i) => [b, i]));
  const mats = [], meshes = [];
  root.traverse((o) => { if (o.isMesh && o.visible) meshes.push(o); });
  const used = meshes.filter((o) => { const n = `${o.name}/${o.material.name}`; return !(skip && skip.test(n)) && (!only || only.test(n)); });
  for (const o of used) if (!mats.includes(o.material)) mats.push(o.material);
  const grid = cells || Math.ceil(Math.sqrt(mats.length));
  // Repeating textures are written several times into their cell, so every triangle can stay inside it.
  const spans = [], reps = mats.map(() => 1), shifts = new Map();
  if (world) for (const o of used) {
    const g = o.geometry, U = g.attributes.uv, mi = mats.indexOf(o.material), n = g.index ? g.index.count : g.attributes.position.count, list = []; if (!U) continue;
    for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k)), u = t.map((q) => U.getX(q)), v = t.map((q) => U.getY(q)), a = Math.floor(Math.min(...u) + 1e-3), b = Math.floor(Math.min(...v) + 1e-3); list.push(a, b); reps[mi] = Math.max(reps[mi], Math.min(6, Math.ceil(Math.max(Math.max(...u) - a, Math.max(...v) - b) - 2e-3))); }
    shifts.set(o, list);
  }
  const v = new V3();
  for (const o of used) {
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal), U = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
    const mi = mats.indexOf(o.material), cx = mi % grid, cy = Math.floor(mi / grid), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), rep = reps[mi], sh = shifts.get(o);
    const info = matOf(o.name, o.material.name, o.material) || {}, flip = world && o.matrixWorld.determinant() < 0;
    const map = o.isSkinnedMesh ? o.skeleton.bones.map((b, i) => { let k = boneAt.get(b); if (k == null) { k = boneList.length; boneList.push(b); b.userData.inv = new M4().multiplyMatrices(o.skeleton.boneInverses[i], o.bindMatrix); boneAt.set(b, k); } return k; }) : null;
    const done = new Map();
    const vert = (i, sx, sy) => {
      const key = sh ? `${i},${sx},${sy}` : i; let k = done.get(key); if (k != null) return k; k = out.pos.length / 3; done.set(key, k);
      v.fromBufferAttribute(P, i); if (world) v.applyMatrix4(o.matrixWorld); out.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i); if (world) v.applyMatrix3(nm); v.normalize(); out.nor.push(v.x, v.y, v.z);
      let a = U ? U.getX(i) : 0.5, b = U ? U.getY(i) : 0.5;
      if (sh) { a = (a - sx) / rep; b = (b - sy) / rep; } else { if (a < -0.001 || a > 1.001) a -= Math.floor(a); if (b < -0.001 || b > 1.001) b -= Math.floor(b); }
      out.uv.push((cx + Math.min(0.999, Math.max(0.001, a))) / grid, (cy + Math.min(0.999, Math.max(0.001, b))) / grid);
      if (map) { out.si.push(map[SI.getX(i)], map[SI.getY(i)], map[SI.getZ(i)], map[SI.getW(i)]); out.sw.push(SW.getX(i), SW.getY(i), SW.getZ(i), SW.getW(i)); } else { out.si.push(info.bone || 0, 0, 0, 0); out.sw.push(1, 0, 0, 0); }
      out.mat.push(info.rough ?? 0.85, info.metal ?? 0, info.tint ?? 0, info.part ?? 0); return k;
    };
    const before = out.pos.length / 3, n = g.index ? g.index.count : P.count; if (!sh) for (let i = 0; i < P.count; i++) vert(i, 0, 0);
    for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => vert(g.index ? g.index.getX(i + k) : i + k, sh ? sh[(i / 3) * 2] : 0, sh ? sh[(i / 3) * 2 + 1] : 0)); if (flip) t.reverse(); out.idx.push(...t); }
    spans.push([`${o.name}/${o.material.name}`, out.pos.length / 3 - before]);
  }
  mats.forEach((m, i) => { m.userData.rep = reps[i]; }); out.spans = spans;
  return { ...out, mats, grid, bones: boneList };
}

/** One colour (and optionally normal) atlas for all the materials in `mats`. */
export async function atlas(mats, grid, size, { paint, normal = false, alpha = false } = {}) {
  const draw = (pick, fill, fn) => {
    const c = new OffscreenCanvas(size, size), g = c.getContext('2d', { willReadFrequently: true }), s = size / grid;
    if (!alpha) { g.fillStyle = fill; g.fillRect(0, 0, size, size); }
    mats.forEach((m, i) => {
      const x = (i % grid) * s, y = Math.floor(i / grid) * s, t = pick(m);
      const q = m.userData.rep || 1; if (t?.image) for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) g.drawImage(t.image, x + (i * s) / q, y + (j * s) / q, s / q, s / q); else if (fn) { g.fillStyle = `#${(m.color || new THREE.Color(1, 1, 1)).getHexString()}`; g.fillRect(x, y, s, s); }
      if (fn && (paint || (t?.image && m.color && m.color.getHex() !== 0xffffff))) {
        const d = g.getImageData(x, y, s, s), p = d.data, col = m.color, tint = t?.image && col.getHex() !== 0xffffff ? new THREE.Color().copy(col).convertLinearToSRGB() : null;
        for (let k = 0; k < p.length; k += 4) {
          let r = p[k], gg = p[k + 1], b = p[k + 2]; if (tint) { r *= tint.r; gg *= tint.g; b *= tint.b; }
          if (paint) [r, gg, b] = paint(r, gg, b, m.name, ((k / 4) % s) / s, Math.floor(k / 4 / s) / s);
          p[k] = r; p[k + 1] = gg; p[k + 2] = b; if (!alpha) p[k + 3] = 255;
        }
        g.putImageData(d, x, y);
      }
    });
    return c.convertToBlob({ type: 'image/webp', quality: fn ? 0.84 : 0.8 }).then((b) => b.arrayBuffer());
  };
  const files = { '.webp': await draw((m) => m.map, '#888', true) };
  if (normal && mats.some((m) => m.normalMap)) files['-n.webp'] = await draw((m) => m.normalMap, '#8080ff', false);
  return files;
}

/** Simplifies to about `target` triangles and packs the vertices. */
export function lod(src, target, { sloppy = false, error = 0.05, bbox } = {}) {
  const P = new Float32Array(src.pos), n = P.length / 3; let I = new Uint32Array(src.idx);
  if (target && I.length / 3 > target * 1.05) {
    const A = new Float32Array(n * 5); for (let i = 0; i < n; i++) { A[i * 5] = src.nor[i * 3]; A[i * 5 + 1] = src.nor[i * 3 + 1]; A[i * 5 + 2] = src.nor[i * 3 + 2]; A[i * 5 + 3] = src.uv[i * 2]; A[i * 5 + 4] = src.uv[i * 2 + 1]; }
    const want = Math.floor(target) * 3;
    let [r, e] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, 5, [0.25, 0.25, 0.25, 0.6, 0.6], null, want, error, ['Prune']);
    if (r.length > want * 1.5) [r, e] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, 5, [0.05, 0.05, 0.05, 0.1, 0.1], null, want, 1, ['Prune', 'Permissive']);
    if (sloppy && r.length > want * 1.6) [r, e] = MeshoptSimplifier.simplifySloppy(I, P, 3, null, want, 1);
    I = r;
  }
  const map = new Map(), order = []; const idx = new Uint32Array(I.length);
  for (let i = 0; i < I.length; i++) { let k = map.get(I[i]); if (k == null) { k = order.length; order.push(I[i]); map.set(I[i], k); } idx[i] = k; }
  const c = order.length, [lo, hi] = bbox, sp = [0, 1, 2].map((k) => (hi[k] - lo[k]) || 1);
  const pos = new Uint16Array(c * 4), nor = new Int8Array(c * 4), uv = new Uint16Array(c * 2), si = new Uint8Array(c * 4), sw = new Uint8Array(c * 4), mat = new Uint8Array(c * 4);
  order.forEach((o, i) => {
    for (let k = 0; k < 3; k++) { pos[i * 4 + k] = Math.round(((src.pos[o * 3 + k] - lo[k]) / sp[k]) * 65535); nor[i * 4 + k] = Math.round(src.nor[o * 3 + k] * 127); }
    uv[i * 2] = Math.round(src.uv[o * 2] * 65535); uv[i * 2 + 1] = Math.round(src.uv[o * 2 + 1] * 65535);
    let s = 0; for (let k = 0; k < 4; k++) s += src.sw[o * 4 + k]; let left = 255, best = 0;
    for (let k = 0; k < 4; k++) { const w = Math.round((src.sw[o * 4 + k] / (s || 1)) * 255); sw[i * 4 + k] = w; si[i * 4 + k] = src.si[o * 4 + k]; left -= w; if (w > sw[i * 4 + best]) best = k; }
    sw[i * 4 + best] += left;
    for (let k = 0; k < 4; k++) mat[i * 4 + k] = Math.round(src.mat[o * 4 + k] * (k === 3 ? 1 : 255));
  });
  return { count: c, tris: idx.length / 3, chunks: { pos, nor, uv, si, sw, mat, idx: c < 65536 ? new Uint16Array(idx) : idx } };
}

export const boundsOf = (pos) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pos[i + k]); hi[k] = Math.max(hi[k], pos[i + k]); } return [lo, hi]; };

/** Header + aligned chunks in one ArrayBuffer. */
export function pack(meta, lods, extra = {}) {
  const parts = []; let at = 0;
  const put = (a) => { const r = [at, a.length, a.constructor.name]; parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); at += a.byteLength; const pad = -at & 3; if (pad) { parts.push(new Uint8Array(pad)); at += pad; } return r; };
  meta.lods = lods.map((l) => ({ count: l.count, tris: l.tris, ...Object.fromEntries(Object.entries(l.chunks).map(([k, a]) => [k, put(a)])) }));
  for (const [k, a] of Object.entries(extra)) meta[k] = put(a);
  let head = new TextEncoder().encode(JSON.stringify(meta)); const padded = new Uint8Array(Math.ceil((head.length + 4) / 4) * 4 - 4).fill(32); padded.set(head); head = padded;
  const out = new Uint8Array(4 + head.length + at); new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); let o = 4 + head.length; for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}

/** Drops bones nothing is weighted to. */
export function pruneBones(src, keep = []) {
  const w = new Float64Array(src.bones.length); for (let i = 0; i < src.si.length; i++) w[src.si[i]] += src.sw[i];
  const map = [], bones = []; src.bones.forEach((b, i) => { if (w[i] > 1e-4 || keep.includes(b)) { map[i] = bones.length; bones.push(b); } });
  src.si = src.si.map((i) => map[i] ?? 0); src.bones = bones; return src;
}

const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** keys: [[t, value], ...] with t in 0..1, eased. */
export const curve = (keys, t) => { for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; return x + (y - x) * smooth((t - a) / ((b - a) || 1)); } return keys.at(-1)[1]; };

/** Rotates a bone about an axis given in the model's own space (x: its left, y: up, z: forward). */
export function turn(bone, axisWorld, rad) {
  bone.updateWorldMatrix(true, false); const pw = new Q4(); bone.parent.getWorldQuaternion(pw); const axis = axisWorld.clone().applyQuaternion(pw.invert()).normalize();
  bone.quaternion.premultiply(new Q4().setFromAxisAngle(axis, rad));
}

/** Samples clips into rows of 3x4 matrices. `pose(name, frame, frames)` must leave the skeleton posed. */
export function sampler(src, norm) {
  const data = [], clips = {}, B = src.bones.length, m = new M4(), rows = () => data.length / (B * 12);
  return {
    /** Rows that were worked out elsewhere: a list of frames, each one Matrix4 per bone. */
    raw(name, F, fps, extra = {}) { const start = rows(); for (const f of F) for (const m of f) { const e = m.elements; data.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]); } return (clips[name] = { start, frames: F.length, fps, loop: false, speed: 0, ...extra }); },
    clips, get data() { return new Uint16Array(data.map(half)); },
    add(name, frames, fps, loop, pose, { root = null, foot = null, inPlace = false, fall = null } = {}) {
      const start = rows(), F = [], feet = [], r0 = new V3(), r1 = new V3(), P = new V3();
      if (inPlace) { pose(0); root.getWorldPosition(r0); pose(frames); root.getWorldPosition(r1); r0.applyMatrix4(norm); r1.applyMatrix4(norm); r1.sub(r0).divideScalar(frames); r1.y = 0; }
      for (let f = 0; f < frames; f++) {
        pose(f); const shift = new M4(); if (inPlace) shift.makeTranslation(-r1.x * f - r0.x * 0, 0, -r1.z * f);
        if (fall) shift.premultiply(fall(f / (frames - 1)));
        const N = new M4().multiplyMatrices(shift, norm), row = [];
        for (const b of src.bones) { m.multiplyMatrices(N, b.matrixWorld).multiply(b.userData.inv); const e = m.elements; row.push(e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]); }
        F.push(row); if (foot) feet.push(foot.map((b) => b.getWorldPosition(P).applyMatrix4(N).toArray()));
      }
      if (loop) { // whatever gap is left between the end and the start is spread over the whole cycle
        pose(frames); const N = inPlace ? new M4().makeTranslation(-r1.x * frames, 0, -r1.z * frames).multiply(norm) : norm; let j = 0;
        for (const b of src.bones) { m.multiplyMatrices(N, b.matrixWorld).multiply(b.userData.inv); const e = m.elements; for (const x of [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]) { const gap = F[0][j] - x; for (let f = 1; f < frames; f++) F[f][j] += gap * smooth(f / frames); j++; } }
      }
      let speed = 0;
      if (foot) { const lows = foot.map((_, i) => Math.min(...feet.map((q) => q[i][1]))), v = []; for (let f = 1; f < frames; f++) foot.forEach((_, i) => { if (feet[f][i][1] < lows[i] + 0.05 && feet[f - 1][i][1] < lows[i] + 0.05) v.push(-(feet[f][i][2] - feet[f - 1][i][2]) * fps); }); v.sort((a, b) => a - b); speed = v.length ? +v[Math.floor(v.length * 0.6)].toFixed(3) : 0; }
      for (const r of F) for (const x of r) data.push(x);
      clips[name] = { start, frames, fps, loop: !!loop, speed }; return clips[name];
    },
  };
}

/** Skinned bounds in the current pose after `norm`. */
function posedBounds(src, norm) {
  const M = src.bones.map((b) => new M4().multiplyMatrices(norm, b.matrixWorld).multiply(b.userData.inv)), lo = new V3(1e9, 1e9, 1e9), hi = new V3(-1e9, -1e9, -1e9), v = new V3(), a = new V3();
  for (let i = 0; i < src.pos.length / 3; i += 3) { a.set(0, 0, 0); let s = 0; for (let k = 0; k < 4; k++) { const w = src.sw[i * 4 + k]; if (w) { v.fromArray(src.pos, i * 3).applyMatrix4(M[src.si[i * 4 + k]]); a.addScaledVector(v, w); s += w; } } a.divideScalar(s || 1); lo.min(a); hi.max(a); }
  return [lo, hi];
}

/** A creature: a rigged source, its own clips, plus clips made here where the source has none. */
export async function creature(cfg) {
  const gl = await load(cfg.src), root = gl.scene; cfg.prepare?.(root);
  const src = gather(root, { skip: cfg.skip, matOf: cfg.matOf || (() => ({ rough: cfg.rough ?? 0.6, tint: 1 })) });
  const find = (re) => { let r; root.traverse((o) => { if (!r && re.test(o.name) && (o.isBone || src.bones.includes(o))) r = o; }); return r; };
  const all = (list) => (list || []).map((re) => find(re)).filter(Boolean);
  pruneBones(src);
  const mixer = new THREE.AnimationMixer(root); let act = null, cur = -1;
  const rest = new Map(); root.traverse((o) => rest.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
  let donor = null; if (cfg.donor) { const d = await load(cfg.donor.src), dm = new THREE.AnimationMixer(d.scene); dm.clipAction(d.animations[cfg.donor.i || 0]).play(); const key = (n) => n.replace(/_\d+$/, ''), by = new Map(); d.scene.traverse((o) => o.isBone && by.set(key(o.name), o)); const pairs = []; root.traverse((o) => { if (o.isBone && cfg.donor.bones.test(o.name) && by.has(key(o.name))) pairs.push([o, by.get(key(o.name))]); }); donor = (sec) => { dm.setTime(sec); for (const [a, b] of pairs) a.quaternion.copy(b.quaternion); }; }
  const at = (ci, sec) => {
    if (ci < 0 || !gl.animations.length) { for (const [o, [p, q, s]] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } } else {
      if (cur !== ci) { mixer.stopAllAction(); act = mixer.clipAction(gl.animations[ci]); act.play(); cur = ci; }
      for (const [o, [p, q, s]] of rest) if (!o.isMesh) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
      mixer.setTime(0); mixer.setTime(Math.max(0.004, Math.min(sec, gl.animations[ci].duration - 1e-3)));
    }
    root.updateMatrixWorld(true);
  };
  at(cfg.ref?.[0] ?? 0, (cfg.ref?.[1] ?? 0) / 30);
  const yaw = new M4().makeRotationY(cfg.yaw || 0); if (cfg.tilt) yaw.multiply(new M4().makeRotationX(cfg.tilt)); let [lo, hi] = posedBounds(src, yaw); const s = cfg.height / (hi.y - lo.y);
  const hub = cfg.center === 'box' ? new V3((lo.x + hi.x) / 2, 0, (lo.z + hi.z) / 2) : (find(cfg.root || /hip|pelvis/i) || src.bones[0]).getWorldPosition(new V3()).applyMatrix4(yaw);
  const norm = new M4().makeTranslation(-hub.x * s, -lo.y * s - (cfg.sink || 0), -hub.z * s).multiply(new M4().makeScale(s, s, s)).multiply(yaw);
  // Axes of the finished model expressed in the source's space, for the hand-made clips.
  const inv = new M4().copy(yaw).invert(), ax = { x: new V3(1, 0, 0).transformDirection(inv), y: new V3(0, 1, 0).transformDirection(inv), z: new V3(0, 0, 1).transformDirection(inv) };
  const S = sampler(src, norm), hip = find(cfg.root || /hip|pelvis/i), foot = all(cfg.feet || [/L_ankle|LeftFoot|L_Foot/i, /R_ankle|RightFoot|R_Foot/i]);
  // Legs that reach for a place: [upper, lower, tip, (t) => [x, y, z] in metres from where the tip rests]. Solved by turning the joints in turn.
  const back = norm.clone().invert(), A = new V3(), G = new V3(), J = new V3(), qw = new Q4(), qp = new Q4(), rest0 = new Map(), restOf = (re) => { if (!rest0.has(re)) { at(cfg.ref?.[0] ?? 0, (cfg.ref?.[1] ?? 0) / 30); rest0.set(re, find(re).getWorldPosition(new V3()).applyMatrix4(norm)); } return rest0.get(re); };
  const reachFor = (legs, t) => { for (const [a, b, tip, path] of legs) { const chain = [...[b].flat().map(find), find(a)], end = find(tip), o = path(t); G.copy(restOf(tip)).add(J.set(...o)).applyMatrix4(back); for (let i = 0; i < 14; i++) for (const n of chain) { n.getWorldPosition(J); end.getWorldPosition(A).sub(J).normalize(); qw.setFromUnitVectors(A, J.negate().add(G).normalize()); n.parent.getWorldQuaternion(qp); n.quaternion.premultiply(qp.clone().invert().multiply(new Q4().slerp(qw, 0.6)).multiply(qp)); n.updateMatrixWorld(true); } } };
  // A pace between two that were recorded: another step from the same source, `f`, that begins on the same foot, and how much of it there is, `k`.
  const blend = ({ i = 0, f, k }, t) => { const was = [...rest.keys()].filter((o) => !o.isMesh).map((o) => [o, o.position.clone(), o.quaternion.clone()]); at(i, (f[0] + (f[1] - f[0]) * t) / 30); for (const [o, p, q] of was) { o.position.lerpVectors(p, o.position, k); o.quaternion.copy(q.slerp(o.quaternion, k)); } root.updateMatrixWorld(true); };
  for (const [name, c] of Object.entries(cfg.clips)) { for (const l of c.legsTo || []) restOf(l[2]);
    const fps = c.fps || 20, a = c.f[0], b = c.f[1], rate = c.rate || 1, frames = Math.max(2, Math.round(((b - a) / 30 / rate) * fps) || c.n || 2);
    const n = c.n || frames;
    const pose = (f) => { const t = c.n ? f / (n - 1) : f / frames; at(c.i ?? 0, (a + (b - a) * (c.n ? (c.hold ? 0 : t) : t)) / 30); if (c.mix) blend(c.mix, t); if (c.legs) { donor((c.legs[0] + (c.legs[1] - c.legs[0]) * t) / 30); root.updateMatrixWorld(true); } if (c.over) { for (const [re, axis, keys] of c.over) { const bone = find(re); if (bone) { turn(bone, ax[axis], THREE.MathUtils.degToRad(curve(keys, t))); bone.updateMatrixWorld(true); } } root.updateMatrixWorld(true); } if (c.legsTo) reachFor(c.legsTo, t); };
    const fall = c.fall && ((t) => { const k = curve(c.fall.keys || [[0, 0], [0.75, 1], [1, 1]], t), q = new M4(); const ang = THREE.MathUtils.degToRad(c.fall.deg) * k; if (c.fall.axis === 'z') q.makeRotationZ(ang); else q.makeRotationX(ang); return new M4().makeTranslation(0, (c.fall.lift || 0) * k, 0).multiply(q); });
    if (c.limp) { // the recorded part, if there is one, and then nothing holds it any more
      const F = [], now = () => src.bones.map((b) => new M4().multiplyMatrices(norm, b.matrixWorld).multiply(b.userData.inv)), lead = c.lead || 0; for (let f = 0; f < lead; f++) { pose(f); F.push(now()); } pose(lead);
      const J = src.bones.map((b) => b.getWorldPosition(new V3()).applyMatrix4(norm)), r = limp(src, now(), J, cfg.height, { fps, ...c.limp, log: (s) => console.log(cfg.id, name, s) }); S.raw(name, [...F, ...r.frames], fps, { limp: 1 }); continue;
    }
    const out = S.add(name, n, fps, c.loop, pose, { root: hip, foot: c.loop && c.move ? foot : null, inPlace: c.move, fall }); if (c.speed) out.speed = c.speed;
  }
  const bbox = boundsOf(src.pos), lods = cfg.lods.map((t, i) => lod(src, t, { bbox, sloppy: i > 0 }));
  at(cfg.ref?.[0] ?? 0, (cfg.ref?.[1] ?? 0) / 30); [lo, hi] = posedBounds(src, norm);
  const meta = { name: cfg.id, kind: 'skinned', bones: src.bones.length, bbox, height: cfg.height, size: hi.clone().sub(lo).toArray().map((x) => +x.toFixed(2)), clips: S.clips };
  const files = { [`${cfg.id}.bin`]: pack(meta, lods, { anim: S.data }) };
  if (cfg.texture) files[`${cfg.id}.webp`] = await cfg.texture(cfg.tex || 1024);
  else for (const [k, v] of Object.entries(await atlas(src.mats, src.grid, cfg.tex || 1024, { paint: cfg.paint, normal: cfg.normal }))) files[cfg.id + k] = v;
  const kin = (b) => { for (let o = b.parent; o; o = o.parent) { const i = src.bones.indexOf(o); if (i >= 0) return i; } return -1; }; // the skeleton, for parts.mjs: name, parent, and where the joint is in the model's own space
  const rig = src.bones.map((b) => [b.name, kin(b), ...new V3().applyMatrix4(b.userData.inv.clone().invert()).toArray().map((x) => +x.toPrecision(4))]);
  return { files, rig, info: { id: cfg.id, bones: meta.bones, lods: lods.map((l) => l.tris), rows: S.data.length / (meta.bones * 12), size: meta.size, clips: Object.fromEntries(Object.entries(S.clips).map(([k, c]) => [k, `${c.frames}@${c.speed}`])) } };
}

/** A load on the soldier's back with a hose to what he holds. The load moves with his back, the far end of the hose with the weapon and
 * all between with something of both, so that it bends as he moves. It is laid out in one pose, `clip`; every point of it is then put
 * where the two bones together bring it to just that place. */
async function hoseOn({ clip, points }) {
  const m = unpack(await (await fetch('/assets/models/soldier.bin')).arrayBuffer()), row = m.clips[clip].start * m.bones * 12, h = (x) => { const s = x & 0x8000 ? -1 : 1, e = (x >> 10) & 31, f = x & 1023; return e ? s * 2 ** (e - 15) * (1 + f / 1024) : (s * 2 ** -14 * f) / 1024; };
  const bone = (b) => [...m.anim.subarray(row + b * 12, row + b * 12 + 12)].map(h), B = bone(m.back), W = bone(m.weapon), mix = (w) => new M4().set(...B.map((x, i) => x * (1 - w) + W[i] * w), 0, 0, 0, 1), at = (M) => (p) => new V3(...p).applyMatrix4(M);
  const path = points(at(mix(0)), at(mix(1))), curve = new THREE.CatmullRomCurve3(path, false, 'centripetal'), P = curve.getSpacedPoints(200);
  return { path: path.map((p) => p.clone().toArray()), meta: { kind: 'skinned', bones: m.bones, height: m.height, head: m.head, clips: {} }, tie(src) { let from = 0; const v = new V3(); for (const [name, n] of src.spans) { for (let i = from; i < from + n; i++) { let w = 0; if (name.startsWith('hose')) { v.fromArray(src.pos, i * 3); let k = 0, d = 1e9; P.forEach((p, q) => { const e = p.distanceToSquared(v); if (e < d) { d = e; k = q; } }); w = Math.round(255 * THREE.MathUtils.smoothstep(k / 200, 0.06, 0.93)) / 255; const I = mix(w).invert(); v.applyMatrix4(I).toArray(src.pos, i * 3); v.fromArray(src.nor, i * 3).transformDirection(I).toArray(src.nor, i * 3); } src.si.splice(i * 4, 4, m.back, m.weapon, 0, 0); src.sw.splice(i * 4, 4, 1 - w, w, 0, 0); } from += n; } } };
}
/** Something that does not bend: weapons, vehicles, bunkers, houses. `parts` lets a turret turn on its own. */
export async function prop(cfg) {
  const worn = cfg.hose && (await hoseOn(cfg.hose)), gl = cfg.make ? { scene: (await import('./made.js'))[cfg.make](worn?.path), parser: { associations: new Map() }, animations: [] } : await load(cfg.src), root = gl.scene; cfg.prepare?.(root, gl);
  root.traverse((o) => { const i = gl.parser.associations.get(o)?.nodes, m = i != null && gl.parser.json.nodes[i].matrix; if (m) { o.matrix.fromArray(m); o.matrixAutoUpdate = false; } }); // keeps the shear that a position/turn/scale split would lose
  if (cfg.clip != null) { const m = new THREE.AnimationMixer(root); m.clipAction(gl.animations[cfg.clip]).play(); m.setTime(cfg.at || 0); }
  root.updateMatrixWorld(true);
  const src = gather(root, { skip: cfg.skip, only: cfg.only, world: true, matOf: cfg.matOf || (() => ({ rough: cfg.rough ?? 0.75, metal: cfg.metal ?? 0 })) });
  const R = new M4().makeRotationFromEuler(new THREE.Euler(...(cfg.rot || [0, 0, 0]), 'YXZ')), v = new V3();
  const each = (a, fn) => { for (let i = 0; i < a.length; i += 3) { v.fromArray(a, i); fn(v); v.toArray(a, i); } };
  each(src.pos, (p) => p.applyMatrix4(R)); each(src.nor, (p) => p.transformDirection(R));
  if (cfg.square) { // sources stand at odd angles: find the turn that gives the tightest box near the guess
    let best = 0, area = 1e18; for (let d = -20; d <= 20; d += 0.25) { const a = THREE.MathUtils.degToRad(d), c = Math.cos(a), q = Math.sin(a); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < src.pos.length; i += 3) { const x = src.pos[i] * c + src.pos[i + 2] * q, z = -src.pos[i] * q + src.pos[i + 2] * c; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } if ((x1 - x0) * (z1 - z0) < area) { area = (x1 - x0) * (z1 - z0); best = a; } }
    const T = new M4().makeRotationY(best); each(src.pos, (p) => p.applyMatrix4(T)); each(src.nor, (p) => p.transformDirection(T));
  }
  if (cfg.mirror) { // the tightest box around an aeroplane is not the straight one: look for the turn that makes left and right alike
    const P = src.pos, [lo, hi] = boundsOf(P), cell = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 75, step = Math.max(3, Math.floor(P.length / 3 / 9000) * 3), like = (d) => { const a = THREE.MathUtils.degToRad(d), c = Math.cos(a), q = Math.sin(a), X = [], Y = [], Z = []; for (let i = 0; i < P.length; i += step) { X.push(P[i] * c + P[i + 2] * q); Y.push(Math.round(P[i + 1] / cell)); Z.push(Math.round((-P[i] * q + P[i + 2] * c) / cell)); } const m = (Math.min(...X) + Math.max(...X)) / 2; let top = 0; for (let o = -4; o <= 4; o++) { const S = new Set(X.map((x, i) => `${Math.round((x - m) / cell + o / 2)},${Y[i]},${Z[i]}`)); let n = 0; for (let i = 0; i < X.length; i++) if (S.has(`${Math.round(-((X[i] - m) / cell + o / 2))},${Y[i]},${Z[i]}`)) n++; top = Math.max(top, n / X.length); } return top; };
    let best = 0, top = 0; for (let d = -35; d <= 35; d++) { const v = like(d); if (v > top) { top = v; best = d; } } for (const k of [0.4, 0.15]) for (const o of [-2, -1, 1, 2]) { const v = like(best + o * k); if (v > top) { top = v; best += o * k; } }
    const T = new M4().makeRotationY(THREE.MathUtils.degToRad(best)); each(src.pos, (p) => p.applyMatrix4(T)); each(src.nor, (p) => p.transformDirection(T)); console.log(cfg.id, 'turned', best.toFixed(2), 'degrees, left matches right', (top * 100).toFixed(0) + '%');
  }
  if (cfg.roll) { const T = new M4().makeRotationZ(THREE.MathUtils.degToRad(cfg.roll)); each(src.pos, (p) => p.applyMatrix4(T)); each(src.nor, (p) => p.transformDirection(T)); } // a source that banks
  if (cfg.cut) { const [lo, hi] = boundsOf(src.pos), keep = []; for (let i = 0; i < src.idx.length; i += 3) { const c = new V3(); for (let k = 0; k < 3; k++) c.add(v.fromArray(src.pos, src.idx[i + k] * 3)); c.divideScalar(3); if (cfg.cut(c.set((c.x - lo[0]) / (hi[0] - lo[0]), (c.y - lo[1]) / (hi[1] - lo[1]), (c.z - lo[2]) / (hi[2] - lo[2])))) keep.push(src.idx[i], src.idx[i + 1], src.idx[i + 2]); } src.idx = keep; const used = new Set(keep); for (let i = 0; i < src.pos.length / 3; i++) if (!used.has(i)) for (let k = 0; k < 3; k++) src.pos[i * 3 + k] = src.pos[keep[0] * 3 + k]; }
  let [lo, hi] = boundsOf(src.pos); const ext = [0, 1, 2].map((k) => hi[k] - lo[k]), s = cfg.scale || cfg.size[1] / ext[cfg.size[0]];
  const org = cfg.origin === 'raw' ? [0, 0, 0] : [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]; if (cfg.pivot) for (let k = 0; k < 3; k++) if (cfg.pivot[k] != null) org[k] = lo[k] + ext[k] * cfg.pivot[k];
  each(src.pos, (p) => p.set((p.x - org[0]) * s, (p.y - org[1]) * s, (p.z - org[2]) * s));
  if (cfg.grip) each(src.pos, (p) => { p.y -= cfg.grip[0]; p.z -= cfg.grip[1]; });
  const by = {}; if (cfg.probe) { let at = 0; root.traverse((o) => { void o; }); for (const [name, n] of src.spans) { const [a, b] = boundsOf(src.pos.slice(at * 3, (at + n) * 3)); by[name] = [a, b].map((q) => q.map((x) => +x.toFixed(2)).join(',')).join(' | '); at += n; } }
  if (cfg.loose) { // whole pieces that touch nothing else (wheels, airscrews) can be left out by their box, in metres
    const P = src.pos, I = src.idx, up = Array.from({ length: P.length / 3 }, (_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = new Map(), box = new Map();
    for (let i = 0; i < up.length; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 200)).join(); if (at.has(k)) up[root(i)] = root(at.get(k)); else at.set(k, i); } for (let i = 0; i < I.length; i += 3) { up[root(I[i])] = root(I[i + 1]); up[root(I[i + 2])] = root(I[i + 1]); }
    for (let i = 0; i < I.length; i++) { const r = root(I[i]); let b = box.get(r); if (!b) box.set(r, (b = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], n: 0 })); b.n += 1 / 3; for (let k = 0; k < 3; k++) { b.lo[k] = Math.min(b.lo[k], P[I[i] * 3 + k]); b.hi[k] = Math.max(b.hi[k], P[I[i] * 3 + k]); } }
    const keep = []; for (let i = 0; i < I.length; i += 3) { const b = box.get(root(I[i])); if (!cfg.loose(b.lo, b.hi, Math.round(b.n))) keep.push(I[i], I[i + 1], I[i + 2]); } console.log(cfg.id, 'left out', (I.length - keep.length) / 3, 'triangles'); src.idx = keep; const used = new Set(keep); for (let i = 0; i < up.length; i++) if (!used.has(i)) for (let k = 0; k < 3; k++) P[i * 3 + k] = P[keep[0] * 3 + k];
  }
  if (cfg.pin) cfg.pin(src, each); if (worn) worn.tie(src);
  if (cfg.leaf) { // a door is told from what it hangs on by whole triangles, because the two halves of it share their corners
    const A = [new V3(), new V3(), new V3()], made = new Map(), stride = { pos: 3, nor: 3, uv: 2, si: 4, sw: 4, mat: 4 }; for (let i = 0; i < src.idx.length; i += 3) { const T = [0, 1, 2].map((k) => src.idx[i + k]); T.forEach((q, k) => A[k].fromArray(src.pos, q * 3)); const part = cfg.leaf(...A); if (!part) continue; T.forEach((q, k) => { const key = `${q},${part}`; let n = made.get(key); if (n == null) { n = src.pos.length / 3; made.set(key, n); for (const [a, w] of Object.entries(stride)) for (let j = 0; j < w; j++) src[a].push(src[a][q * w + j]); src.mat[n * 4 + 3] = part; } src.idx[i + k] = n; }); }
    const kept = cfg.part; cfg = { ...cfg, part: kept && ((p, k) => (k > 2 ? k : kept(p, k))) }; console.log(cfg.id, 'loose corners', made.size); }
  if (cfg.part) for (let i = 0; i < src.pos.length / 3; i++) src.mat[i * 4 + 3] = cfg.part(v.fromArray(src.pos, i * 3), src.mat[i * 4 + 3]) || 0;
  const bbox = boundsOf(src.pos), lods = cfg.lods.map((t, i) => lod(src, t, { bbox, sloppy: i > 0, error: cfg.error || 0.02 }));
  if (!worn) for (const l of lods) { delete l.chunks.si; delete l.chunks.sw; }
  const meta = { name: cfg.id, kind: 'static', bbox: bbox.map((b) => b.map((x) => +x.toFixed(4))), size: bbox[1].map((x, k) => +(x - bbox[0][k]).toFixed(2)) };
  if (worn) Object.assign(meta, worn.meta); meta.bbox = bbox; if (cfg.pivots) meta.pivots = cfg.pivots; if (cfg.alpha) meta.alpha = true; const files = { [`${cfg.id}.bin`]: pack(meta, lods) };
  for (const [k, b] of Object.entries(await atlas(src.mats, src.grid, cfg.tex || 1024, { paint: cfg.paint, normal: cfg.normal, alpha: cfg.alpha }))) files[cfg.id + k] = b;
  return { files, info: { id: cfg.id, size: meta.size, lods: lods.map((l) => l.tris), mats: src.mats.length, ...(cfg.probe ? { by } : {}) } };
}

const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const { MODELS } = await import('./models.js');
window.names = Object.keys(MODELS);
window.bake = async (id) => { const m = MODELS[id], r = await (m.kind === 'soldier' ? buildSoldier(m) : m.kind === 'prop' ? prop(m) : creature(m)); return { info: r.info, rig: r.rig, files: Object.fromEntries(Object.entries(r.files).map(([k, v]) => [k, b64(v)])) }; };
window.ready = true;
