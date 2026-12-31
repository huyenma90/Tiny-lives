// The infantryman. The body and cloth come from one source, the helmet from another; belts, pouches and tins are
// built here. Legs move with recorded walks and runs, while arms are solved so the hands stay on the weapon.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '/work/npm/node_modules/meshoptimizer/index.js';
import { gather, pruneBones, atlas, lod, boundsOf, pack, sampler, load, curve } from './bake.js';
import { bombAt } from '/js/sim/drill.js';
import { unpack } from '/js/view/crowd.js';
import { field } from './grip.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, Q4 = THREE.Quaternion, rad = THREE.MathUtils.degToRad;
const v3 = (a) => new V3(...a), eul = (x, y, z) => new Q4().setFromEuler(new THREE.Euler(rad(x), rad(y), rad(z), 'YXZ'));
const lerp = (a, b, t) => a + (b - a) * t;

export async function buildSoldier(cfg) {
  const gl = await load(cfg.src), root = gl.scene; root.updateMatrixWorld(true);
  const bone = {}; root.traverse((o) => { if (o.isBone) bone[o.name.replace(/_0?\d+$/, '')] = o; });
  let skin; root.traverse((o) => { if (o.isSkinnedMesh) skin ||= o; }); root.updateMatrixWorld(true);
  const src = gather(root, { skip: /Hat|Eyelash|Material\.?003/, cells: 2, matOf: (n, m) => (/Body/.test(m) ? { rough: 0.62, tint: 0.25, part: 0 } : { rough: 0.92, tint: 1, part: 1 }) });
  // World placement of the bind pose, so that things can be laid on the body in metres.
  const bindW = src.bones.map((b) => new M4().multiplyMatrices(b.matrixWorld, b.userData.inv)), P = new V3();
  const wpos = []; for (let i = 0; i < src.pos.length / 3; i++) wpos.push(P.fromArray(src.pos, i * 3).applyMatrix4(bindW[src.si[i * 4]]).clone());
  let lo = 1e9, hi = -1e9; for (const p of wpos) { lo = Math.min(lo, p.y); hi = Math.max(hi, p.y); }
  const S = cfg.height / (hi - lo), off = new V3(0, -lo * S, 0), norm = new M4().makeTranslation(off.x, off.y, off.z).multiply(new M4().makeScale(S, S, S)), inv = norm.clone().invert();
  const M = wpos.map((p) => p.clone().applyMatrix4(norm)); // the body in metres, feet at 0, facing +z
  // The neck is drawn in under the collar, so that no skin comes through the cloth when he turns.
  const cut3 = []; for (let i = 0; i < src.idx.length; i += 3) { const t = [src.idx[i], src.idx[i + 1], src.idx[i + 2]]; if (t.every((v) => src.mat[v * 4 + 3] === 1)) cut3.push(t); }
  /** Where a line first meets the cloth. */
  const meet = (o, d) => { const ray = new THREE.Ray(o, d), h = new V3(); let best = null, bd = 1e9; for (const [a, b, c] of cut3) if (ray.intersectTriangle(M[a], M[b], M[c], false, h)) { const e = h.distanceToSquared(o); if (e < bd) { bd = e; best = h.clone(); } } return best; };
  { const N = bone.neck_01.getWorldPosition(new V3()).applyMatrix4(norm), un = norm.clone().invert(); let inn = 0, low = 0;
    for (let i = 0; i < M.length; i++) { const p = M[i]; if (src.mat[i * 4 + 3] !== 0 || Math.abs(p.x) > 0.26 || p.y > N.y + 0.1 || p.y < N.y - 0.22) continue; const o = new V3(N.x, p.y, N.z), d = p.clone().sub(o), r = d.length(); if (r < 1e-4) continue; d.divideScalar(r);
      const h = meet(o, d), R = h ? h.distanceTo(o) - 0.014 : 9; if (r > R && r < R + 0.09) { p.copy(o).addScaledVector(d, Math.max(0.01, R)); inn++; } else if (h || p.y < N.y) { const u = meet(new V3(p.x, 2, p.z), new V3(0, -1, 0)); if (u && p.y > u.y - 0.016) { p.y = u.y - 0.016; low++; } else if (!u || r < 0.09) continue; } else continue;
      P.copy(p).applyMatrix4(un).applyMatrix4(bindW[src.si[i * 4]].clone().invert()); src.pos[i * 3] = P.x; src.pos[i * 3 + 1] = P.y; src.pos[i * 3 + 2] = P.z; } window.NECK = [inn, low, N.toArray()]; }
  const boneIndex = (b) => { let i = src.bones.indexOf(b); if (i < 0) { i = src.bones.length; src.bones.push(b); b.userData.inv = new M4().copy(b.matrixWorld).invert(); } return i; };

  // --- kit -----------------------------------------------------------------------------------------------
  const kit = [new THREE.MeshStandardMaterial({ name: 'helmet' }), new THREE.MeshStandardMaterial({ name: 'gear' })];
  const cell = (k, u, v) => [((k % 2) + u) / 2, (Math.floor(k / 2) + v) / 2];
  /** Adds triangles given in metres, tied to bones by `tie(point)`. */
  const add = (geo, tie, { rough = 0.7, metal = 0, tint = 0.3, k = 3, uv = null } = {}) => {
    const g = geo.index ? geo : geo, PP = g.attributes.position, NN = g.attributes.normal, U = g.attributes.uv, base = src.pos.length / 3, nrm = new V3();
    for (let i = 0; i < PP.count; i++) {
      const p = P.fromBufferAttribute(PP, i).clone(), t = tie(p), raw = p.clone().applyMatrix4(inv), B = bindW[t[0][0]] || new M4().multiplyMatrices(src.bones[t[0][0]].matrixWorld, src.bones[t[0][0]].userData.inv), bi = B.clone().invert();
      raw.applyMatrix4(bi); src.pos.push(raw.x, raw.y, raw.z); nrm.fromBufferAttribute(NN, i).transformDirection(bi); src.nor.push(nrm.x, nrm.y, nrm.z);
      const [a, b] = uv ? uv(U, i) : [U.getX(i), U.getY(i)]; src.uv.push(...cell(k, Math.min(0.995, Math.max(0.005, a)), Math.min(0.995, Math.max(0.005, b))));
      for (let q = 0; q < 4; q++) { src.si.push(t[q]?.[0] ?? 0); src.sw.push(t[q]?.[1] ?? 0); } src.mat.push(rough, metal, tint, 2);
    }
    const n = g.index ? g.index.count : PP.count; for (let i = 0; i < n; i++) src.idx.push(base + (g.index ? g.index.getX(i) : i));
  };
  const to = (name) => { const i = boneIndex(bone[name]); return () => [[i, 1]]; };
  /** Follows whatever the body does right there. */
  const cloth = []; for (let i = 0; i < M.length; i++) if (src.mat[i * 4 + 3] === 1) cloth.push(i);
  const follow = (p) => { let b = 0, d = 1e9; for (const i of cloth) { const e = M[i].distanceToSquared(p); if (e < d) { d = e; b = i; } } return [0, 1, 2, 3].map((q) => [src.si[b * 4 + q], src.sw[b * 4 + q]]); };
  /** The same, but only what the arm itself does: a band round the arm must not catch on the chest. */
  const onArm = (s) => { const re = new RegExp(`(upperarm|lowerarm).*_${s}(_|$)`), own = src.bones.map((b) => re.test(b.name)), L = cloth.filter((i) => { let w = 0; for (let q = 0; q < 4; q++) if (own[src.si[i * 4 + q]]) w += src.sw[i * 4 + q]; return w > 0.7; }); return { L, tie: (p) => { let b = 0, d = 1e9; for (const i of L) { const e = M[i].distanceToSquared(p); if (e < d) { d = e; b = i; } } return [0, 1, 2, 3].map((q) => [src.si[b * 4 + q], own[src.si[b * 4 + q]] ? src.sw[b * 4 + q] : 0]); } }; };
  const headPos = bone.head.getWorldPosition(new V3()).applyMatrix4(norm); let helm = null;
  { // helmet: sized to the head it has to cover
    const h = await load(cfg.helmet); h.scene.updateMatrixWorld(true); const g = gather(h.scene, { world: true, only: cfg.helmetOnly }), [a, b] = boundsOf(g.pos), sc = (cfg.helmetSize || 0.285) / (b[2] - a[2]);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(g.uv, 2)); geo.setIndex(g.idx);
    geo.applyMatrix4(new M4().makeTranslation(-(a[0] + b[0]) / 2, -a[1], -(a[2] + b[2]) / 2)); geo.applyMatrix4(new M4().makeRotationY(cfg.helmetYaw || 0)); geo.scale(sc * 0.96, sc * 1.02, sc);
    if (cfg.helmetPaint) geo.attributes.uv?.array.fill(0.5); geo.rotateX(rad(-4)); geo.translate(0, headPos.y + cfg.helmetUp, headPos.z + cfg.helmetFwd); add(geo, to('head'), { rough: 0.55, metal: 0.25, tint: 0.4, k: 2 }); helm = geo.attributes.position; kit[0].map = g.mats[0].map;
  }
  const beltY = cfg.belt, col = (r) => (U, i) => [(r + 0.15 + 0.7 * U.getX(i)) / 8, 0.02 + 0.96 * U.getY(i)]; // the gear cell is eight vertical bands of material
  const LEATHER = 0, TIN = 1, CANVAS = 2, FELT = 3, STEEL = 4, WOOD = 5;
  const box = (w, h, d, r = 0.012) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 2 }); g.translate(0, 0, -(d - 0.008) / 2); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; };
  /** The surface of the uniform at a height and a direction around the body. */
  const surface = (y, ang, from = new V3(0, 0, 0.0)) => { const d = new V3(Math.sin(ang), 0, Math.cos(ang)); let best = 0; for (const i of cloth) { const p = M[i]; if (Math.abs(p.y - y) > 0.028 || Math.abs(p.x) > 0.24) continue; const q = P.copy(p).sub(from).setY(0), al = q.dot(d); if (al > 0 && q.addScaledVector(d, -al).length() < 0.03) best = Math.max(best, al); } return new V3(from.x + d.x * best, y, from.z + d.z * best); };
  const put = (g, y, deg, out, tie = 'pelvis', tilt = 0) => { const a = rad(deg), p = surface(y, a); g.rotateX(rad(tilt)); g.rotateY(a); g.translate(p.x + Math.sin(a) * out, y, p.z + Math.cos(a) * out); return g; };
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { add(put(box(0.062, 0.105, 0.036), beltY - 0.012, s * (27 + i * 17), 0.018), to('pelvis'), { rough: 0.5, tint: 0.2, uv: col(LEATHER) }); add(put(box(0.064, 0.045, 0.04), beltY + 0.026, s * (27 + i * 17), 0.019), to('pelvis'), { rough: 0.45, tint: 0.2, uv: col(LEATHER) }); }
  { const c = new THREE.CylinderGeometry(0.055, 0.055, 0.25, 14, 1), lid = new THREE.CylinderGeometry(0.059, 0.059, 0.045, 14, 1); lid.translate(0, 0.12, 0); for (const g of [c, lid]) { g.rotateZ(rad(68)); add(put(g, beltY + 0.0, 172, 0.06), to('pelvis'), { rough: 0.5, metal: 0.4, tint: 0.4, uv: col(TIN) }); } }
  add(put(box(0.24, 0.2, 0.055, 0.03), beltY - 0.12, -138, 0.03), to('pelvis'), { rough: 0.95, tint: 0.6, uv: col(CANVAS) }); add(put(box(0.24, 0.12, 0.06, 0.03), beltY - 0.075, -138, 0.034), to('pelvis'), { rough: 0.95, tint: 0.6, uv: col(CANVAS) });
  { const c = new THREE.CapsuleGeometry(0.055, 0.09, 3, 10); c.scale(1, 1, 0.66); add(put(c, beltY - 0.12, -112, 0.05), to('pelvis'), { rough: 0.95, tint: 0.2, uv: col(FELT) }); const k = new THREE.CylinderGeometry(0.03, 0.033, 0.05, 8); add(put(k, beltY - 0.03, -112, 0.05), to('pelvis'), { rough: 0.45, metal: 0.4, tint: 0, uv: col(STEEL) }); }
  add(put(box(0.13, 0.2, 0.02), beltY - 0.13, 122, 0.03), to('pelvis'), { rough: 0.6, tint: 0.2, uv: col(LEATHER) }); { const h = new THREE.CylinderGeometry(0.014, 0.014, 0.2, 7); add(put(h, beltY + 0.0, 122, 0.035), to('pelvis'), { rough: 0.7, tint: 0, uv: col(WOOD) }); }
  // Y-straps: up the front, over the shoulders, together at the back
  const strap = (pts, w = 0.024) => { const pos = [], uv = [], idx = [], n = pts.length; const c = new THREE.CatmullRomCurve3(pts), N = n, C = new V3(0, 1.25, -0.02); for (let i = 0; i <= N; i++) { const p = c.getPointAt(i / N), t = c.getTangentAt(i / N), out = p.clone().sub(C).setY(p.y > 1.42 ? (p.y - 1.3) * 1.3 : 0).normalize(), side = new V3().crossVectors(t, out).normalize(); for (const s of [-1, 1]) { const q = p.clone().addScaledVector(side, s * w / 2).addScaledVector(out, 0.015); pos.push(q.x, q.y, q.z); uv.push(s * 0.4 + 0.5, i / N); } if (i) { const a = i * 2; idx.push(a - 2, a - 1, a, a - 1, a + 1, a); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const front = (x, y, dir) => meet(new V3(x, y, dir), new V3(0, 0, -dir)) || new V3(x, y, dir * 0.12);
  /** From belt to belt over one shoulder, felt out on the cloth step by step so that it lies on it everywhere. */
  const over = (s) => { const L = [], o = new V3(0, 1.3, -0.03); let n = 26; for (let i = 0; i <= n; i++) L.push(front(s * lerp(0.102, 0.112, i / n), beltY + 0.03 + (i / n) * 0.33, 1)); for (let a = 50; a <= 130; a += 5) { const d = new V3(0, Math.sin(rad(a)), Math.cos(rad(a))), h = meet(o.clone().setX(s * lerp(0.112, 0.09, (a - 50) / 80)).addScaledVector(d, 0.6), d.clone().negate()); if (h && h.y > beltY + 0.37) L.push(h); } n = 24; for (let i = 0; i <= n; i++) L.push(front(s * lerp(0.08, 0.013, Math.min(1, (i / n) * 1.25)), beltY + 0.36 - (i / n) * 0.33, -1)); return L.filter((p, i) => !i || p.distanceTo(L[i - 1]) > 0.006); };
  for (const s of [1, -1]) add(strap(over(s)), follow, { rough: 0.55, tint: 0.2, uv: col(LEATHER) });

  // What marks a medic, kept as a small mesh of its own on the same bones: armbands, roundels on the helmet, a bag. Cell 0 is the cross on white, cell 1 the bag.
  const cut = { v: src.pos.length / 3, i: src.idx.length };
  if (cfg.medic) {
    const metres = (b) => b.getWorldPosition(new V3()).applyMatrix4(norm);
    for (const s of ['l', 'r']) { // a sleeve round the upper arm that bends with the cloth, the cross facing out
      const arm = onArm(s), A = metres(bone[`upperarm_${s}`]), B = metres(bone[`lowerarm_${s}`]), ax = B.clone().sub(A), len = ax.length(); ax.normalize(); const X = s === 'l' ? 1 : -1, o = new V3(X * 0.35, 1, 0.12), u = o.addScaledVector(ax, -o.dot(ax)).normalize(), w = new V3().crossVectors(ax, u), N = 20, pos = [], uv = [], idx = [];
      const girth = (h, a) => { let r = 0.045; const d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); for (const i of arm.L) { const q = P.copy(M[i]).sub(A), t = q.dot(ax); if (Math.abs(t - h) > 0.02) continue; q.addScaledVector(ax, -t); const al = q.dot(d); if (al > 0 && al < 0.13 && q.addScaledVector(d, -al).length() < 0.022) r = Math.max(r, al); } return r + 0.006; };
      for (let j = 0; j <= 3; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2 - Math.PI, h = len * 0.4 + j * 0.034, r = girth(h, a), q = A.clone().addScaledVector(ax, h).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); pos.push(q.x, q.y, q.z); uv.push(Math.min(0.99, Math.max(0.01, 0.5 + a / 1.9)), j / 3); if (i && j) { const c = j * (N + 1) + i; idx.push(c - 1, c - N - 2, c, c, c - N - 2, c - N - 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, arm.tie, { rough: 0.9, tint: 0, k: 0 });
    }
    for (const X of [1, -1]) { // roundels: a disc laid on the side of the helmet
      const pos = [], uv = [], idx = [], R = 0.05, c = new V3(0, headPos.y + cfg.helmetUp + 0.085, headPos.z + cfg.helmetFwd), out = (y, z) => { let x = 0.05; for (let i = 0; i < helm.count; i++) if (Math.abs(helm.getY(i) - y) < 0.016 && Math.abs(helm.getZ(i) - z) < 0.016) x = Math.max(x, helm.getX(i) * X); return X * (x + 0.005); };
      const pt = (r, a) => { const y = c.y + Math.sin(a) * r, z = c.z + Math.cos(a) * r; pos.push(out(y, z), y, z); uv.push(0.5 + Math.cos(a) * r / R * 0.5, 0.5 + Math.sin(a) * r / R * 0.5); }; pt(0, 0); for (const r of [0.5, 1]) for (let i = 0; i < 16; i++) pt(R * r, (i / 16) * Math.PI * 2);
      for (let i = 0; i < 16; i++) { const a = 1 + i, b = 1 + ((i + 1) % 16), t = X > 0 ? (p, q, r) => idx.push(p, r, q) : (p, q, r) => idx.push(p, q, r); t(0, a, b); t(a, a + 16, b); t(b, a + 16, b + 16); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); add(g, to('head'), { rough: 0.6, tint: 0, k: 0 });
    }
    add(put(box(0.23, 0.18, 0.085, 0.02), beltY - 0.17, 86, 0.05), to('pelvis'), { rough: 0.9, tint: 0, k: 1 });
  }

  // --- a second pair of legs to learn walking from ----------------------------------------------------------
  const rbl = new GLTFLoader(); rbl.setMeshoptDecoder(MeshoptDecoder); const rb = await rbl.loadAsync('/work/rb/m01.glb'), rbone = {}; let rsk; rb.scene.traverse((o) => { rbone[o.name] = o; if (o.isSkinnedMesh) rsk = o; }); rb.scene.updateMatrixWorld(true);
  const rm = await (await fetch('/work/rb/clips.json')).json(), rd = new Int16Array(await (await fetch('/work/rb/clips.bin')).arrayBuffer()), RW = rm.bones.length * 4 + 3;
  const PAIR = { Pelvis: 'pelvis', Spine: 'spine_01', Spine1: 'spine_02', Spine2: 'spine_03', Neck: 'neck_01', Head: 'head', L_Clavicle: 'clavicle_l', L_UpperArm: 'upperarm_l', L_Forearm: 'lowerarm_l', L_Hand: 'hand_l', R_Clavicle: 'clavicle_r', R_UpperArm: 'upperarm_r', R_Forearm: 'lowerarm_r', R_Hand: 'hand_r', L_Thigh: 'thigh_l', L_Calf: 'calf_l', L_Foot: 'foot_l', L_Toe0: 'ball_l', R_Thigh: 'thigh_r', R_Calf: 'calf_r', R_Foot: 'foot_r', R_Toe0: 'ball_r' };
  const NEXT = { L_UpperArm: 'L_Forearm', L_Forearm: 'L_Hand', L_Hand: 'L_Finger2', R_UpperArm: 'R_Forearm', R_Forearm: 'R_Hand', R_Hand: 'R_Finger2', L_Thigh: 'L_Calf', L_Calf: 'L_Foot', R_Thigh: 'R_Calf', R_Calf: 'R_Foot', L_Clavicle: 'L_UpperArm', R_Clavicle: 'R_UpperArm' };
  const wq = (o) => o.getWorldQuaternion(new Q4()), wp = (o) => o.getWorldPosition(new V3());
  const rest = {}, srcInv = {}, fix = {}, order = []; root.traverse((o) => { if (o.isBone) { rest[o.uuid] = { q: o.quaternion.clone(), p: o.position.clone(), wq: wq(o) }; order.push(o); } });
  for (const [a, b] of Object.entries(PAIR)) { const A = rbone[`Bip01_${a}`], B = bone[b]; srcInv[a] = wq(A).invert(); fix[a] = new Q4(); if (NEXT[a]) { const n = NEXT[a], da = wp(rbone[`Bip01_${n}`]).sub(wp(A)).normalize(), db = wp(n.includes('Finger') ? bone[`middle_01_${b.at(-1)}`] : bone[PAIR[n]]).sub(wp(B)).normalize(); fix[a].setFromUnitVectors(db, da); } fix[a].multiply(rest[B.uuid].wq); }
  const hipSrc = wp(rbone.Bip01_Pelvis).y, hipDst = wp(bone.pelvis), ratio = hipDst.y * S / hipSrc;
  const setWorldQ = (b, q) => { b.quaternion.copy(wq(b.parent).invert().multiply(q)); b.updateMatrixWorld(true); };
  const reset = () => { for (const o of order) { o.quaternion.copy(rest[o.uuid].q); o.position.copy(rest[o.uuid].p); } root.updateMatrixWorld(true); };
  /** Poses the soldier like frame f of a recorded clip. */
  const mimic = (name, t, { arms = false } = {}) => {
    const c = rm.clips[name], f = (((t % 1) + 1) % 1) * c.frames, i = Math.floor(f), k = f - i, a = c.offset + i * RW, b = c.offset + ((i + 1) % c.frames) * RW, q0 = new Q4(), q1 = new Q4();
    const wrap = i + 1 >= c.frames, at = (j) => { const u = rd[a + j] - (c.speed && j === 2 ? (i / rm.fps) * c.speed * 5000 : 0), w = rd[b + j] - (c.speed && j === 2 ? ((wrap ? 0 : i + 1) / rm.fps) * c.speed * 5000 : 0); return lerp(u, w, k) / 50; };
    rbone.Bip01.position.set(at(0), at(1), at(2));
    rm.bones.forEach((n, j) => { q0.fromArray(rd, a + 3 + j * 4); q1.fromArray(rd, b + 3 + j * 4); q0.normalize(); q1.normalize(); rbone[n].quaternion.copy(q0.slerp(q1, k)); }); rb.scene.updateMatrixWorld(true);
    reset(); const h = wp(rbone.Bip01_Pelvis);
    setPelvis(new V3(h.x * ratio, h.y * ratio, h.z * ratio));
    for (const [s, d] of Object.entries(PAIR)) { if (!arms && /Arm|arm|Hand/.test(s)) continue; setWorldQ(bone[d], wq(rbone[`Bip01_${s}`]).multiply(srcInv[s]).multiply(fix[s])); }
  };
  const setPelvis = (m) => { const w = m.clone().applyMatrix4(inv); bone.pelvis.position.copy(bone.pelvis.parent.worldToLocal(w)); bone.pelvis.updateMatrixWorld(true); };
  const at = (b) => wp(b).applyMatrix4(norm);
  /** Two-bone reach. Everything is in metres in the soldier's own space. */
  const reach = (up, low, end, target, pole, endQ) => {
    const a = at(up), b = at(low), c = at(end), l1 = a.distanceTo(b), l2 = b.distanceTo(c), d = target.clone().sub(a), len = Math.min(d.length(), (l1 + l2) * 0.999), dir = d.normalize();
    const cos = (l1 * l1 + len * len - l2 * l2) / (2 * l1 * len), h = l1 * Math.sqrt(Math.max(0, 1 - cos * cos)), side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const knee = a.clone().addScaledVector(dir, l1 * cos).addScaledVector(side, h);
    const aim = (o, from, tip, goal) => { const q = new Q4().setFromUnitVectors(tip.clone().sub(from).normalize(), goal.clone().sub(from).normalize()); setWorldQ(o, q.multiply(wq(o))); };
    aim(up, a, b, knee); aim(low, at(low), at(end), a.clone().addScaledVector(dir, len)); if (endQ) setWorldQ(end, endQ);
  };
  // which way hands point and palms face, read off the bind pose
  reset(); const hand = {}; for (const s of ['l', 'r']) { const H = bone[`hand_${s}`], q = wq(H).invert(), f = wp(bone[`middle_01_${s}`]).sub(wp(H)).normalize(), across = wp(bone[`index_01_${s}`]).sub(wp(bone[`pinky_01_${s}`])).normalize(), n = new V3().crossVectors(f, across).multiplyScalar(s === 'l' ? 1 : -1).normalize(); hand[s] = { f: f.applyQuaternion(q), n: n.applyQuaternion(q) }; }
  const Hd = {}; { // the bare hands as they are bound, in metres: what tools/bake/grip.js closes round a weapon
    const toM = (v) => v.clone().applyMatrix4(norm); for (const s of ['l', 'r']) { const names = [`hand_${s}`, ...['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap((k) => [1, 2, 3].map((j) => `${k}_0${j}_${s}`))], ids = names.map((n) => src.bones.indexOf(bone[n])), V = [], map = new Map(), tri = [];
      for (let i = 0; i < M.length; i++) { if (src.mat[i * 4 + 3] !== 0) continue; const w = names.map(() => 0); let t = 0; for (let q = 0; q < 4; q++) { const j = ids.indexOf(src.si[i * 4 + q]); if (j >= 0) { w[j] += src.sw[i * 4 + q]; t += src.sw[i * 4 + q]; } } if (t > 0.5) { map.set(i, V.length); V.push([...M[i].toArray(), ...w.map((x) => x / t)]); } }
      for (let i = 0; i < src.idx.length; i += 3) { const t = [0, 1, 2].map((k) => map.get(src.idx[i + k])); if (t.every((x) => x !== undefined)) tri.push(...t); }
      const hq = wq(bone[names[0]]); Hd[s] = { names, at: names.map((n) => bone[n] ? toM(wp(bone[n])).toArray() : null), q: names.map((n) => bone[n] ? wq(bone[n]).toArray() : null), f: hand[s].f.clone().applyQuaternion(hq).toArray(), n: hand[s].n.clone().applyQuaternion(hq).toArray(), V, tri }; }
    if (window.HANDS) { window.HANDS = Hd; throw new Error("only the hands were wanted"); } }
  const basis = (f, n) => { const z = f.clone().normalize(), y = n.clone().addScaledVector(z, -n.dot(z)).normalize(); return new Q4().setFromRotationMatrix(new M4().makeBasis(new V3().crossVectors(y, z), y, z)); };
  const handQ = (s, f, n) => basis(f, n).multiply(basis(hand[s].f, hand[s].n).invert());
  const curl = (s, deg, thumb = 25) => { const H = bone[`hand_${s}`], hq = wq(H), f = hand[s].f.clone().applyQuaternion(hq), n = hand[s].n.clone().applyQuaternion(hq), ax = new V3().crossVectors(f, n); for (const k of ['index', 'middle', 'ring', 'pinky']) for (const j of [1, 2, 3]) { const b = bone[`${k}_0${j}_${s}`]; if (b) setWorldQ(b, new Q4().setFromAxisAngle(ax, rad(deg)).multiply(wq(b))); } };
  const weapon = new THREE.Bone(); weapon.name = 'weapon'; root.add(weapon); weapon.userData.inv = new M4(); root.updateMatrixWorld(true);
  const lay = (b, q, bend) => { setWorldQ(b, eul(...bend).multiply(q ? q : wq(b))); };
  const spine = (p, y, r = 0) => { for (const n of ['spine_01', 'spine_02', 'spine_03']) lay(bone[n], null, [p / 3, y / 3, r / 3]); };
  const head = (p, y, r = 0) => { lay(bone.neck_01, null, [p * 0.4, y * 0.4, r * 0.4]); lay(bone.head, null, [p * 0.6, y * 0.6, r * 0.6]); };
  const legs = (o) => { for (const s of ['l', 'r']) { const f = o[s]; if (!f) continue; const x = s === 'l' ? 1 : -1; reach(bone[`thigh_${s}`], bone[`calf_${s}`], bone[`foot_${s}`], v3(f.p), v3(f.knee || [x * 0.25, 0, 1]), eul(f.pitch || 0, f.yaw || 0, 0).multiply(rest[bone[`foot_${s}`].uuid].wq)); if (f.toe) lay(bone[`ball_${s}`], null, [f.toe, 0, 0]); } };
  let doing = ''; const SHORT = {}; // arms that did not reach, in millimetres
  const GRIPS = await (await fetch('/tools/bake/grips.json')).json();
  // how far any point is from a weapon's surface: a hand on its way to or from the weapon goes round it, never through it
  const SOLID = {}; for (const id of ['gewehr', 'kar98', 'mp40', 'mg42', 'flamer', 'm712']) { const m = unpack(await (await fetch(`/assets/models/${id}.bin`)).arrayBuffer()), L = m.lods[0], [lo, hi] = m.bbox; SOLID[id] = field(Array.from({ length: L.count }, (_, i) => [0, 1, 2].map((k) => lo[k] + L.pos[i * 4 + k] / 65535 * (hi[k] - lo[k]))), Array.from(L.idx), [0, 0.02, 0.12], 0.34, 0.007, 0.035); }
  /** How deep the hand's skin is in weapon `on`, lying at g and turned by q, and the way out. */
  const inside = (s, on, g, q) => { const h = Hd[s], f = SOLID[on], iq = q.clone().invert(), B = h.names.map((n, i) => { const b = bone[n]; return b && { r: wq(b).multiply(new Q4().fromArray(h.q[i]).invert()), o: v3(h.at[i]), p: at(b) }; }), v = new V3(), p = new V3(); let deep = 0; const out = new V3(), e = 0.007;
    for (const V of h.V) { p.set(0, 0, 0); for (let i = 0; i < 16; i++) { const w = V[3 + i]; if (w > 0.02) p.addScaledVector(v.set(V[0], V[1], V[2]).sub(B[i].o).applyQuaternion(B[i].r).add(B[i].p), w); } p.sub(g).applyQuaternion(iq); const d = f(p.x, p.y, p.z); if (d >= 0) continue; if (d < deep) deep = d; const { x, y, z } = p; out.x += (f(x + e, y, z) - f(x - e, y, z)) * -d; out.y += (f(x, y + e, z) - f(x, y - e, z)) * -d; out.z += (f(x, y, z + e) - f(x, y, z - e)) * -d; }
    return [-deep, out.normalize().applyQuaternion(q).addScaledVector(hand[s].n.clone().applyQuaternion(wq(bone[`hand_${s}`])), -0.25).normalize()]; };
  /** The shoulder goes along with a hand that reaches far, as it does on a living man: up to 26 degrees, so that the elbow keeps a bend. */
  const shrug = (s, to) => { const C = bone[`clavicle_${s}`], A = bone[`upperarm_${s}`], full = at(A).distanceTo(at(bone[`lowerarm_${s}`])) + at(bone[`lowerarm_${s}`]).distanceTo(at(bone[`hand_${s}`])); for (let i = 0, left = 26; i < 13 && left > 0; i++) { const a = at(A), short = a.distanceTo(to) - full * 0.955; if (short <= 0) return; const c = at(C), u = a.clone().sub(c), w = to.clone().sub(c), ax = u.clone().cross(w); if (ax.lengthSq() < 1e-8) return; const step = Math.min(left, 2, THREE.MathUtils.radToDeg(u.angleTo(w))); setWorldQ(C, new Q4().setFromAxisAngle(ax.normalize(), rad(step)).multiply(wq(C))); left -= step; } };
  /** Puts one hand somewhere. o.to: what it holds (see holds.js) with that thing's place g and turn q, o.w: how firmly, from 0 (the free pose) to 1.
   *  o.free: palm, fingers and palm side in the weapon's space, or in his own if o.free.own is set. */
  const hand1 = (s, o) => {
    const G = o.to && GRIPS[o.to], t = !G ? 0 : o.free ? o.w ?? 0 : 1, fr = o.free; let wrist, hq, pole = v3(o.pole);
    if (t < 1) { const R = fr.own ? new Q4() : o.q, F = v3(fr.f).applyQuaternion(R), N = v3(fr.n).applyQuaternion(R), pa = v3(fr.p).applyQuaternion(R); if (!fr.own) pa.add(o.g); wrist = pa.addScaledVector(F.clone().normalize(), -0.075).addScaledVector(N.clone().normalize(), -0.028); hq = handQ(s, F, N); if (fr.pole) pole = pole.lerp(v3(fr.pole), 1 - t); }
    if (t > 0) { const w = v3(G.p).applyQuaternion(o.q).add(o.g), h = handQ(s, v3(G.f).applyQuaternion(o.q), v3(G.n).applyQuaternion(o.q)); if (t < 1) { wrist.lerp(w, t); hq.slerp(h, t); } else { wrist = w; hq = h; } }
    const parts = [`clavicle_${s}`, `upperarm_${s}`, `lowerarm_${s}`, ...Hd[s].names].map((n) => bone[n]).filter(Boolean), as = parts.map((b) => b.quaternion.clone()), L = G ? Object.entries(G.fingers) : [], way = new V3();
    for (let go = 0; ; go++) {
    shrug(s, wrist); reach(bone[`upperarm_${s}`], bone[`lowerarm_${s}`], bone[`hand_${s}`], wrist, pole, hq); { const e = at(bone[`hand_${s}`]).distanceTo(wrist); if (e > 0.001) { const k = `${doing} ${s}`; SHORT[k] = Math.max(SHORT[k] || 0, Math.round(e * 1000)); } } if (t < 1) curl(s, fr.grip ?? 20);
    if (t) { const was = L.map(([n]) => wq(bone[n])), h = wq(bone[`hand_${s}`]); L.forEach(([n, f], i) => setWorldQ(bone[n], was[i].slerp(h.clone().multiply(new Q4().fromArray(f)), t))); }
    if (t === 1 || !o.solid) return; if (go > 23) { const d = Math.round(inside(s, o.solid, o.g, o.q)[0] * 1000); if (d > 2) (SHORT[`${doing} ${s} inside`] ||= []).push(d); return; } const [deep, out] = inside(s, o.solid, o.g, o.q); if (deep < 0.0015) return; if (out.dot(way) < 0) out.copy(way).normalize(); way.addScaledVector(out, deep * 0.8 + 0.001); wrist.addScaledVector(out, deep * 0.8 + 0.001); parts.forEach((b, i) => b.quaternion.copy(as[i])); root.updateMatrixWorld(true); }
  };
  /** Puts the weapon somewhere and both hands on it. on: which weapon it is. free: a hand that is busy elsewhere, wl and wr: how much of it is still on the weapon. */
  const hold = (p, rot, { on = 'gewehr', left = 'l', elbowL = [0.35, -1, 0.15], elbowR = [-0.75, -0.75, -0.2], wl = 0, wr = 0, free = null, hide = false } = {}) => {
    const q = eul(...rot), g = v3(p), one = (s, slot, w, fr, pole) => fr?.to ? hand1(s, { to: fr.to, g: v3(fr.at), q: eul(...(fr.rot || [0, 0, 0])), w: fr.w, free: fr.p ? { ...fr, own: true } : null, pole: fr.pole || pole }) : hand1(s, { to: `${on}.${slot}`, g, q, w, free: fr, pole, solid: hide ? null : on });
    one('r', 'r', wr, free?.r, elbowR); one('l', left, wl, free?.l, elbowL);
    const m = new M4().compose(g, q, new V3(1, 1, 1)); if (hide) m.makeScale(0, 0, 0); weapon.matrixWorld.copy(inv).multiply(m);
  };
  const body = (o) => { reset(); setPelvis(v3(o.hips)); setWorldQ(bone.pelvis, eul(...(o.tilt || [0, 0, 0])).multiply(rest[bone.pelvis.uuid].wq)); legs(o); if (o.spine) spine(...o.spine); if (o.head) head(...o.head); };
  const mix = (a, b, t) => { if (typeof a === 'number') return lerp(a, b, t); if (Array.isArray(a)) return a.map((x, i) => mix(x, b[i], t)); if (a && typeof a === 'object') return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k], b[k] ?? a[k], t)])); return a; };
  const keyed = (keys, t) => { for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; let k = (t - a) / (b - a || 1); k = k * k * (3 - 2 * k); return mix(x, y, k); } return keys.at(-1)[1]; };

  // --- poses -----------------------------------------------------------------------------------------------
  const H = hipDst.y * S, ankle = at(bone.foot_l).y;
  const STAND = { hips: [0, H - 0.05, -0.02], tilt: [4, -22, 0], l: { p: [0.13, ankle, 0.24], yaw: 6 }, r: { p: [-0.13, ankle + 0.015, -0.24], yaw: -42, pitch: 6 }, spine: [12, 5, 0], head: [4, 15, 0] };
  const KNEEL = { hips: [-0.03, 0.46, -0.1], tilt: [6, -24, 0], l: { p: [0.12, ankle, 0.27], yaw: 2, knee: [0.15, 0.5, 1] }, r: { p: [-0.13, 0.213, -0.42], yaw: -12, pitch: 62, knee: [-0.35, -0.9, 0.6], toe: -45 }, spine: [12, 5, 0], head: [2, 17, 0] };
  const AIM_S = [-0.115, 1.465, 0.36], AIM_K = [-0.12, 1.02, 0.29];
  const kick = (t) => (t < 0.16 ? t / 0.16 : Math.max(0, 1 - (t - 0.16) / 0.6));
  /** Where the weapon is when he aims: a telescope and the sights of a machine gun sit higher than a rifle's, so those lie lower. */
  const at4 = (G, on) => [G[0], G[1] - ({ kar98: 0.032, mg42: 0.075 }[on] || 0), G[2] - (on === 'mg42' ? 0.02 : 0)];
  const aimAt = (B, G, t = 1, on) => { const k = kick(t); G = at4(G, on); body({ ...B, spine: [B.spine[0] - k * 1.6, B.spine[1], 0] }); lay(bone.head, null, [2, 13, -13]); hold([G[0], G[1] + k * 0.006, G[2] - k * 0.028], [-k * 1.6, 0, 0], { on }); };
  /** Where the magazine goes in and how the hand comes to it. */
  const WELL = { gewehr: { p: [0.02, -0.075, 0.22], f: [-0.5, 0.35, 0.6], n: [-0.3, 0.95, 0.05], grip: 24 }, mp40: { p: [0.024, -0.1, 0.3], f: [-0.35, 0.25, 0.9], n: [-0.9, 0.35, -0.2], grip: 44 }, mg42: { p: [0.05, 0.06, 0.16], f: [-0.5, 0.35, 0.6], n: [-0.7, 0.6, 0.1], grip: 24 } };
  const reload = (B, G, t, on) => { // magazine out, hand to the pouch, magazine in
    const down = curve([[0, 0], [0.18, 1], [0.82, 1], [1, 0]], t), H4 = at4(G, on), g = [lerp(H4[0], H4[0] + 0.02, down), lerp(H4[1], H4[1] - 0.24, down), lerp(H4[2], H4[2] - 0.12, down)], tip = [lerp(0, -14, down), lerp(0, 24, down), lerp(0, -24, down)];
    body({ ...B, spine: [B.spine[0] + 4 * down, B.spine[1] - 6 * down, 0], head: [B.head[0] + 16 * down, B.head[1] + 4 * down, 0] });
    const q = eul(...tip).invert(), P0 = new V3(0.15, B.hips[1] + 0.06, 0.17).sub(v3(g)).applyQuaternion(q).toArray(), W = WELL[on], go = curve([[0, 0], [0.24, 0], [0.42, 1], [0.52, 1], [0.7, 0], [1, 0]], t), wl = curve([[0, 1], [0.08, 1], [0.22, 0], [0.8, 0], [0.94, 1], [1, 1]], t);
    hold(g, tip, { on, wl, free: { l: { p: W.p.map((x, i) => lerp(x, P0[i], go)), f: W.f, n: W.n, pole: [0.75, -0.85, 0.1], grip: W.grip } } });
  };
  const back = { name: 'back', matrixWorld: bone.spine_03.matrixWorld, userData: { inv: bone.spine_03.userData.inv.clone().multiply(bindW[src.bones.indexOf(bone.spine_03)].clone().invert()).multiply(norm.clone().invert()) } }; // carries stiff loads given in metres, as he stands at rest
  const T = new M4(); src.bones.push(weapon, back); pruneBones(src, [weapon, back]); const extra = cfg.medic ? { pos: src.pos.splice(cut.v * 3), nor: src.nor.splice(cut.v * 3), uv: src.uv.splice(cut.v * 2), si: src.si.splice(cut.v * 4), sw: src.sw.splice(cut.v * 4), mat: src.mat.splice(cut.v * 4), idx: src.idx.splice(cut.i).map((i) => i - cut.v) } : null; const S2 = sampler(src, norm), feet = [bone.ball_l, bone.ball_r];
  const clip = (name, n, fps, loop, pose, o) => (!cfg.only || cfg.only.includes(name)) && (doing = name, 1) && S2.add(name, n, fps, loop, (f) => pose(loop ? f / n : f / (n - 1)), o);
  const carry = (t, on, sway = 1) => { const s = Math.sin(t * Math.PI * 4) * sway, c = at(bone.spine_03); hold([c.x - 0.1, c.y - 0.2 + s * 0.012, c.z + 0.23], [20 + s * 2, 46, 6], { on }); };
  // The bolt of the sniper's rifle: up, back, forward, down. The left hand and the shoulder keep the rifle where it is.
  const KNOB = [-0.052, 0.045, 0.03], OPEN = [-0.05, 0.09, 0.03], BACK = [-0.05, 0.09, -0.07], BF = { f: [0.45, 0.1, 0.88], n: [0.88, -0.3, -0.35] }, path = (K, t) => [0, 1, 2].map((i) => curve(K.map(([a, q]) => [a, q[i]]), t)), HOME = [-0.03, 0, -0.03];
  const work = (B, G0, t) => { const G = at4(G0, 'kar98'), u = curve([[0, 0], [0.17, 1], [0.8, 1], [1, 0]], t); body({ ...B, spine: [B.spine[0], B.spine[1], 0] }); lay(bone.head, null, [2 - 3 * u, 13, -13 + 5 * u]); hold([G[0], G[1] - 0.012 * u, G[2]], [-1.5 * u, 0, 4 * u], { on: 'kar98', wr: curve([[0, 1], [0.15, 0], [0.83, 0], [1, 1]], t), free: { r: { p: path([[0, HOME], [0.17, KNOB], [0.3, OPEN], [0.48, BACK], [0.66, OPEN], [0.8, KNOB], [1, HOME]], t), ...BF, pole: [-0.8, -0.6, -0.2], grip: 40 } } }); };
  /** Loading it: bolt open, rounds from the pouch on the right pressed in from above, bolt shut. */
  const feed = (B, G0, t) => { const G = at4(G0, 'kar98'), down = curve([[0, 0], [0.16, 1], [0.84, 1], [1, 0]], t), g = [G[0] + 0.03 * down, G[1] - 0.2 * down, G[2] - 0.06 * down], rot = [-10 * down, 22 * down, 16 * down], q = eul(...rot).invert(), pouch = new V3(-0.16, B.hips[1] + 0.06, 0.16).sub(v3(g)).applyQuaternion(q).toArray(), top = [-0.045, 0.1, 0.09];
    body({ ...B, spine: [B.spine[0] + 4 * down, B.spine[1] - 2 * down, 0], head: [B.head[0] + 15 * down, B.head[1] - 6 * down, 0] });
    hold(g, rot, { on: 'kar98', wr: curve([[0, 1], [0.1, 0], [0.9, 0], [1, 1]], t), free: { r: { p: path([[0, HOME], [0.11, KNOB], [0.16, OPEN], [0.23, BACK], [0.38, pouch], [0.44, pouch], [0.58, top], [0.66, [top[0], top[1] - 0.012, top[2]]], [0.73, BACK], [0.81, OPEN], [0.87, KNOB], [1, HOME]], t), ...BF, pole: [-0.85, -0.6, -0.1], grip: 34 } } }); };
  // Seated in the half-track (js/sim/truck.js says where): the driver with both hands on the wheel, whoever has empty hands with them on his knees.
  // In all of these he sits over the point of the floor where he is drawn.
  const SITTING = (h, z, o = {}) => ({ hips: [0, h, 0], tilt: [-9, 0, 0], l: { p: [0.115, ankle, z], yaw: 7, knee: [0.25, 1, 0.7] }, r: { p: [-0.115, ankle, z - 0.03], yaw: -7, knee: [-0.25, 1, 0.7] }, spine: [12, 0, 0], head: [2, 0, 0], ...o });
  // Everything he does with a weapon in his hands exists once for every kind of weapon, because every kind is held differently: 'walk' with the
  // rifle, 'walk.mp40' with the submachine gun and so on. The variants of slow movements get by with half the frames.
  for (const on of ['gewehr', 'kar98', 'mp40', 'mg42', 'flamer']) {
    const own = on === 'gewehr' ? '' : `.${on}`, h = own ? 0.5 : 1, C = (name, n, fps, loop, pose, o) => clip(name + own, n, fps, loop, pose, o), twice = (name, from) => { if (S2.clips[from + own]) S2.clips[name + own] = S2.clips[from + own]; };
    C('idle', 30 * h, 10 * h, true, (t) => { mimic('idle', t); spine(3, 0); head(2, Math.sin(t * Math.PI * 2) * 16); carry(t, on, 0); });
    C('walk', 24, 24, true, (t) => { mimic('walk', t); carry(t, on); }, { foot: feet });
    C('run', 18, 24, true, (t) => { mimic('run', t); spine(9, 0); head(-8, 0); const c = at(bone.spine_03), s = Math.sin(t * Math.PI * 4), w = Math.sin(t * Math.PI * 2); hold([c.x - 0.12, c.y - 0.2 + s * 0.02, c.z + 0.22], [-24 + s * 4, 52 + w * 6, 4], { on }); }, { foot: feet });
    C('duck', 20 * h, 10 * h, true, (t) => { const b = Math.sin(t * Math.PI * 2); body({ ...KNEEL, hips: [-0.02, 0.42, -0.1], spine: [34 + b * 2, 6, 0], head: [-4 + b * 2, 14 * b, 0] }); hold([-0.12, 0.64, 0.27], [-38, 34, 0], { on }); });
    C('melee', 16, 24, false, (t) => { const k = curve([[0, 0], [0.35, -1], [0.55, 1.2], [1, 0]], t); body({ ...STAND, hips: [0, H - 0.09, -0.02 + k * 0.07], spine: [12 + k * 12, 16 - k * 20, 0] }); hold([-0.13, 1.2, (on === 'flamer' ? 0.23 : 0.27) + k * 0.16], [-2, 4, -14], { on }); });
    // a grenade: the left hand keeps the weapon by its fore-end, the right arm throws
    if (on === 'gewehr' || on === 'mg42') C('throw', 26, 24, false, (t) => { const w = curve([[0, 0], [0.45, 1], [0.62, -0.6], [1, 0]], t), wr = curve([[0, 1], [0.12, 0], [0.86, 0], [1, 1]], t), rot = [30, 60, 0], z = -GRIPS[`${on}.l`].p[2] + 0.02, g = v3([0.16, 1.05, 0.2]).add(v3([0, 0, z * 0.8]).applyQuaternion(eul(...rot))).toArray(); body({ ...STAND, spine: [10 - w * 16, 12 - w * 34, 0], head: [-6, 8, 0] }); hold(g, rot, { on, wr, elbowL: [0.6, -0.8, -0.1], free: { r: { own: true, p: [lerp(-0.3, -0.2, w), 1.15 + Math.max(0, w) * 0.6 + (w < 0 ? 0.2 : 0), 0.12 - w * 0.42], f: [0.7, 0.35, 0.6], n: [-0.45, 0.2, 0.9], grip: 35, pole: [-1, 0.1, -0.2] } } }); });
    // on a seat of the half-track, the weapon upright between his knees with its butt on the floor
    for (const [name, hip, z, f] of [['bench', 0.31, 0.29, 0.31], ['beside', 0.45, 0.47, 0.33]]) C(name, 20 * h, 8 * h, true, (t) => { const w = Math.sin(t * Math.PI * 2), butt = { gewehr: 0.36, kar98: 0.34, mp40: 0.3, mg42: 0.42, flamer: 0.36 }[on]; body(SITTING(hip, z, { spine: [18 + w * 1.2, 0, 0], head: [-2, 16 * w, 0] })); const k = at(bone.calf_r).toArray(); hold([0, butt, f], [-84 + w * 0.6, 0, 0], { on, elbowL: [0.7, -0.8, 0], free: { r: { own: true, p: [k[0], k[1] + 0.075, k[2] - 0.05], f: [0.2, -0.25, 0.95], n: [0, -1, -0.2], pole: [-0.9, -0.4, -0.2], grip: 16 } } }); });
    if (on === 'flamer') { // held low with both hands on its two grips, and leaned into; it is filled at the depot, so a reload is only a look at the valve
      const low = (B) => (t) => { const b = Math.sin(t * Math.PI * 2); body({ ...B, spine: [B.spine[0] + 4 + b, B.spine[1] - 4, 0], head: [B.head[0] + 12 + b * 2, B.head[1] + 4, 0] }); hold([-0.16, B.hips[1] + 0.2, 0.22], [8 + b, 16, 0], { on }); }, ready = (B) => () => { body({ ...B, spine: [12, 14, 0], head: [-2, 8, 0] }); hold([-0.17, B.hips[1] + 0.22, B.hips[2] + 0.19], [2, 0, 0], { on }); };
      C('aim', 2, 10, true, ready(STAND)); C('kneel', 2, 10, true, ready(KNEEL)); C('reload', 12, 5, true, low(STAND)); C('kreload', 12, 5, true, low(KNEEL));
      // seen through his own eyes he carries it higher, or the player would not see it at all
      const EYE = [AIM_S[0], AIM_S[1] - 0.02, AIM_S[2] - 0.05]; clip('aim.eye', 2, 10, true, () => aimAt(STAND, EYE, 1, on)); clip('kneel.eye', 2, 10, true, () => aimAt(KNEEL, [AIM_K[0], AIM_K[1] - 0.02, AIM_K[2] - 0.05], 1, on));
      clip('awalk.eye', 24, 24, true, (t) => { mimic('walk', t); spine(5, 6); lay(bone.head, null, [2, -3, -11]); const s = Math.sin(t * Math.PI * 4), c = at(bone.spine_03); hold([EYE[0], c.y + 0.095 + s * 0.004, c.z + 0.26], [s * 0.5, 0, 0], { on }); }, { foot: feet }); continue; }
    C('kneel', 2, 10, true, () => aimAt(KNEEL, AIM_K, 1, on)); C('reload', 40 * h, 18 * h, false, (t) => (on === 'kar98' ? feed : reload)(STAND, AIM_S, t, on)); if (on === 'mg42') { twice('aim', 'kneel'); twice('kreload', 'reload'); continue; }
    C('aim', 2, 10, true, () => aimAt(STAND, AIM_S, 1, on)); C('fire', 8, 30, false, (t) => aimAt(STAND, AIM_S, t, on)); C('kfire', 8, 30, false, (t) => aimAt(KNEEL, AIM_K, t, on)); C('kreload', 40 * h, 18 * h, false, (t) => (on === 'kar98' ? feed : reload)(KNEEL, AIM_K, t, on));
    // walking with the weapon up, for the man the player has become: he fires as he goes
    C('awalk', 24, 24, true, (t) => { mimic('walk', t); spine(5, 6); lay(bone.head, null, [2, -3, -11]); const s = Math.sin(t * Math.PI * 4), c = at(bone.spine_03); hold([AIM_S[0], c.y + 0.115 + s * 0.004 + at4(AIM_S, on)[1] - AIM_S[1], c.z + 0.31], [s * 0.5, 0, 0], { on }); }, { foot: feet });
  }
  clip('bolt', 30, 26, false, (t) => work(STAND, AIM_S, t)); clip('kbolt', 30, 26, false, (t) => work(KNEEL, AIM_K, t));
  // The Mauser is fired with one arm stretched out, side on, as it was taught; the left hand rests on the belt.
  const pistol = (t) => { const k = kick(t); body({ ...STAND, tilt: [4, -34, 0], spine: [4 - k * 2, 8, 0], head: [2, 26, 0] }); const c = at(bone.upperarm_r); hold([c.x + 0.05, c.y + 0.03 + k * 0.022, c.z + 0.52 - k * 0.03], [-k * 9, 0, 0], { on: 'm712', elbowR: [-0.5, -1, 0], free: { l: { own: true, p: [0.2, 1.03, 0.1], f: [-0.75, -0.25, 0.6], n: [-0.7, 0, -0.7], pole: [1, -0.1, -0.7], grip: 24 } } }); };
  // The flamethrower at work.
  clip('flame', 20, 20, true, (t) => { const a = Math.sin(t * Math.PI * 4) * 0.004, b = Math.sin(t * Math.PI * 2) * 0.006; body({ ...STAND, hips: [0, H - 0.09, -0.05], tilt: [8, -26, 0], spine: [12 + b * 90, 14, 0], head: [-2, 8, 0] }); hold([-0.17 + b, 1.12 + a, 0.2], [2 + a * 120, 0, 0], { on: 'flamer' }); });
  clip('fwalk', 24, 24, true, (t) => { mimic('walk', t); spine(8, 4); const s = Math.sin(t * Math.PI * 4), c = at(bone.spine_03); hold([-0.17, c.y - 0.2 + s * 0.006, c.z + 0.16], [2 + s, 0, 0], { on: 'flamer' }); }, { foot: feet });
  clip('paim', 2, 10, true, () => pistol(1)); clip('pfire', 8, 30, false, pistol);
  // behind the machine gun: chest down on it, cheek to the stock, both hands on the grips. The gun itself belongs to its mount.
  const GUNNER = { hips: [0.1, 0.792, -0.5], tilt: [16, -14, 0], l: { p: [0.27, ankle - 0.008, -0.28], yaw: 10 }, r: { p: [-0.1, ankle + 0.002, -0.8], yaw: -30, pitch: 8 }, spine: [18, 2, 0], head: [-14, 11, -8] };
  clip('gunner', 6, 30, true, (t) => { const s = Math.sin(t * Math.PI * 6) * 0.004; body({ ...GUNNER, hips: [0.1, 0.792 + s, -0.5 + s] }); hold([0, 1.1, 0.12], [0, 0, 0], { on: 'mg42', left: 's', elbowL: [0.8, -0.7, 0], hide: true }); });
  clip('drive', 24, 12, true, (t) => { const w = Math.sin(t * Math.PI * 2), v = Math.sin(t * Math.PI * 6) * 0.3 + w, a = v * 0.13, rim = (q) => [-0.055 + Math.cos(q) * 0.2, 0.855 + Math.sin(q) * 0.205, 0.365 - Math.sin(q) * 0.055]; body(SITTING(0.45, 0.47, { spine: [15, v * 2, 0], head: [-3, w * 7, 0] })); const L = rim(0.35 + a), R = rim(Math.PI - 0.35 + a); hold([0, 0, 0], [0, 0, 0], { hide: true, free: { l: { p: L, f: [-0.1, 0.5, 0.85], n: [-0.9, -0.1, -0.1], pole: [0.75, -0.9, 0], grip: 58 }, r: { p: R, f: [0.1, 0.5, 0.85], n: [0.9, -0.1, -0.1], pole: [-0.75, -0.9, 0], grip: 58 } } }); });
  clip('sit', 24, 10, true, (t) => { const w = Math.sin(t * Math.PI * 2); body(SITTING(0.31, 0.29, { spine: [20 + w, 0, 0], head: [-4, w * 14, 0] })); const K = (s) => at(bone[`calf_${s}`]).toArray(), kl = K('l'), kr = K('r'); hold([0, 0, 0], [0, 0, 0], { hide: true, free: { l: { p: [kl[0], kl[1] + 0.075, kl[2] - 0.05], f: [-0.2, -0.25, 0.95], n: [0, -1, -0.2], pole: [0.9, -0.4, -0.2], grip: 16 }, r: { p: [kr[0], kr[1] + 0.075, kr[2] - 0.05], f: [0.2, -0.25, 0.95], n: [0, -1, -0.2], pole: [-0.9, -0.4, -0.2], grip: 16 } } }); });
  clip('crew', 24, 12, true, (t) => { const b = Math.sin(t * Math.PI * 2); body({ ...KNEEL, spine: [16 + b * 2, 10, 0], head: [6, -6 + 8 * b, 0] }); hold([-0.02, 0.72, 0.38], [0, 0, 0], { hide: true, free: { l: { p: [0.12, 0.06 + b * 0.02, 0.05], f: [-0.4, 0, 0.9], n: [-1, 0, 0], pole: [0.35, -1, 0.15], grip: 44 }, r: { p: [-0.14, 0.0 - b * 0.02, 0.02], f: [0.3, 0.1, 0.9], n: [1, 0, 0] } } }); });
  // The mortar team kneels round its tube. js/sim/drill.js says where the tube is and where the bomb goes; these are the bodies that belong to it.
  const V = (a, b, t) => a.map((x, q) => lerp(x, b[q], t)), ears = (s) => { const x = s === 'l' ? 1 : -1, c = at(bone.head), h = wq(bone.head).multiply(rest[bone.head.uuid].wq.clone().invert()), d = (v) => v3(v).applyQuaternion(h).toArray(); return { p: c.clone().add(v3([x * 0.1, 0.055, 0.03]).applyQuaternion(h)).toArray(), f: d([-x * 0.12, 0.85, -0.5]), n: d([-x, 0.05, 0]), pole: d([x, -0.55, 0.3]) }; };
  const two = (L, R) => hold([0, 0, 0], [0, 0, 0], { hide: true, free: { l: L, r: R } }), blend = (a, b, t) => ({ p: V(a.p, b.p, t), f: V(a.f, b.f, t), n: V(a.n, b.n, t), pole: V(a.pole, b.pole, t), grip: lerp(a.grip ?? 20, b.grip ?? 20, t) });
  // the gunner, on the tube's right: one hand steadies the barrel, the other turns the wheel, his eye goes to the sight
  const laying = (t, k) => { const b = Math.sin(t * Math.PI * 2), a = t * Math.PI * 4; body({ ...KNEEL, hips: [-0.03, 0.46 - k * 0.02, -0.1 - k * 0.03], spine: [15 + b * 1.5 + k * 22, 20 - k * 44, 0], head: [8 + b * 2 + k * 18, 12 + 5 * b - k * 26, 0] });
    const l = { p: [0.31, 0.6, 0.27], f: [0.35, 0.5, 0.8], n: [0.95, -0.1, -0.3], pole: [0.8, -0.7, -0.1], grip: 34 }, r = { p: [0.17 + Math.sin(a) * 0.022, 0.74 + Math.cos(a) * 0.022, 0.4], f: [0.45, 0.25, 0.85], n: [0.85, -0.3, -0.4], pole: [-0.7, -0.8, 0], grip: 44 }, q = Math.min(1, k * 1.15); two(blend(l, ears('l'), q), blend(r, ears('r'), q)); };
  clip('tube', 24, 12, true, (t) => laying(t, 0)); clip('tubefire', 26, 20, false, (t) => laying(0, curve([[0, 0], [0.26, 1], [0.66, 1], [1, 0]], t)));
  // the loader, on its left and facing it: takes a bomb from the box at his right, holds it over the mouth, lets go and ducks
  clip('loader', 64, 20, false, (u) => {
    const down = curve([[0, 1], [0.08, 1], [0.2, 0], [0.88, 0], [0.96, 1], [1, 1]], u), box = curve([[0.1, 0], [0.24, 1], [0.32, 1], [0.44, 0], [1, 0]], u), top = curve([[0.42, 0], [0.55, 1], [0.86, 1], [0.94, 0], [1, 0]], u), b = bombAt(u), sn = Math.sin(b.lean), cs = Math.cos(b.lean);
    body({ ...KNEEL, hips: [-0.03 + top * 0.05, 0.46 - down * 0.02 - box * 0.04 + top * 0.16, -0.1 + top * 0.05], tilt: [6 + box * 8, -24, 0], spine: [12 + down * 24 + box * 44 - top * 4, 12 - down * 38 - box * 34 + top * 2, 0], head: [6 + down * 16 - box * 6 - top * 6, 4 - down * 14 - box * 12 + top * 10, 0] });
    const c = b.p, side = (x) => ({ p: [c[0] + x * cs * 0.05, c[1] - x * sn * 0.05 - 0.03 * cs, c[2] - 0.012], f: [-x * 0.25 + sn * 0.4, 0.45, 0.8], n: [-x * cs, x * sn, 0.12], pole: [x * 0.8, -0.75, 0], grip: 30 }), L = side(1), R = side(-1), knee = { p: [0.14, 0.52, 0.24], f: [-0.2, -0.2, 0.95], n: [0, -1, -0.1], pole: [0.9, -0.3, -0.1], grip: 14 };
    const eL = ears('l'), eR = ears('r'), away = curve([[0, 1], [0.08, 1], [0.24, 0], [0.86, 0], [0.955, 1], [1, 1]], u), join = curve([[0, 0], [0.32, 0], [0.42, 1], [1, 1]], u); const grip = (s, w) => ({ to: `round.${s}`, at: c, rot: [0, 0, -THREE.MathUtils.radToDeg(b.lean)], w: b.shown || u < 0.96 ? w * (1 - away) : 0 }); two({ ...blend(blend(knee, L, join), eL, away), ...grip('l', join) }, { ...blend(R, eR, away), ...grip('r', 1) });
  });
  // nothing to shoot at: both sit back on a heel, a hand on the knee, and look about
  clip('squat', 60, 10, true, (t) => { const b = Math.sin(t * Math.PI * 4), w = Math.sin(t * Math.PI * 2); body({ ...KNEEL, hips: [-0.03, 0.45, -0.12], spine: [14 + b * 1.2, 10 + w * 3, 0], head: [-2 + b, 2 + 24 * w, 0] }); two({ p: [0.13, 0.53, 0.27], f: [-0.25, -0.25, 0.9], n: [0, -1, -0.15], pole: [0.9, -0.2, -0.2], grip: 16 }, { p: [-0.17, 0.5, 0.12], f: [0.45, -0.3, 0.8], n: [0.1, -1, 0], pole: [-0.9, -0.1, -0.4], grip: 16 }); });
  const bare = (name, t) => { mimic(name, t, { arms: true }); weapon.matrixWorld.makeScale(0, 0, 0); };
  const slung = () => { const c = at(bone.spine_02), q = wq(bone.spine_02).multiply(rest[bone.spine_02.uuid].wq.clone().invert()); const o = new V3(-0.02, 0.0, -0.2).applyQuaternion(q); weapon.matrixWorld.copy(inv).multiply(new M4().compose(c.add(o), q.multiply(eul(-62, 90, 0)), new V3(1, 1, 1))); };
  clip('build', 45, 15, true, (t) => { bare('build', t); slung(); }); clip('cower', 30, 10, true, (t) => { bare('cower', t); slung(); }); clip('cheer', 28, 14, true, (t) => { bare('wave', t); slung(); });
  // Empty hands: standing, walking and running with the arms hanging and swinging.
  clip('stand', 30, 10, true, (t) => { bare('idle', t); head(2, Math.sin(t * Math.PI * 2) * 16); }); clip('stroll', 24, 24, true, (t) => bare('walk', t), { foot: feet }); clip('dash', 18, 24, true, (t) => bare('run', t), { foot: feet });
  // Dressing a wound: one kneels and winds the bandage, the other kneels and holds the arm out to him.
  clip('tend', 36, 14, true, (t) => { const a = t * Math.PI * 4, b = Math.sin(t * Math.PI * 2); body({ ...KNEEL, spine: [20 + b * 2, 12, 0], head: [16, -4 + 5 * b, 0] }); hold([0, 0, 0], [0, 0, 0], { hide: true, free: { l: { p: [0.1, 0.93, 0.46], f: [-0.5, 0.25, 0.8], n: [-0.75, 0.1, -0.4], pole: [0.8, -0.7, 0], grip: 34 }, r: { p: [-0.05 + Math.sin(a) * 0.055, 0.97 + Math.cos(a) * 0.075, 0.45], f: [0.45, 0.1, 0.85], n: [0.7, -0.35, -0.3], pole: [-0.8, -0.6, 0], grip: 38 } } }); });
  clip('treat', 40, 10, true, (t) => { const b = Math.sin(t * Math.PI * 2); body({ ...KNEEL, spine: [16 + b * 1.6, -4, 4], head: [14 + b * 3, 16, 0] }); const g = [-0.2, 0.62, 0.3], r = [-70, 8, 0], iq = eul(...r).invert(), loc = (p) => v3(p).sub(v3(g)).applyQuaternion(iq).toArray(), d2 = (p) => v3(p).applyQuaternion(iq).toArray(); hold(g, r, { free: { l: { p: loc([0.2, 0.96 + b * 0.008, 0.43]), f: d2([0.15, -0.1, 1]), n: d2([0.3, 1, 0]), pole: d2([0.7, -0.9, 0]), grip: 22 }, r: { p: loc([-0.2, 0.86, 0.3]), f: d2([0.25, -0.2, 0.9]), n: d2([0.9, 0, -0.2]), pole: d2([-0.8, -0.6, -0.2]), grip: 40 } } }); });
  clip('hang', 20, 10, true, (t) => { const b = Math.sin(t * Math.PI * 2); body({ hips: [0, 0.95, 0], tilt: [-6 + b * 3, 0, b * 3], l: { p: [0.11, 0.16, 0.12 + b * 0.04], pitch: 28 }, r: { p: [-0.11, 0.2, -0.04 - b * 0.04], pitch: 34 }, spine: [6, 0, 0], head: [18, b * 10, 0] }); hold([0, 0, 0], [0, 0, 0], { free: { l: { p: [0.24, 1.92, 0.02], f: [0, 1, 0], n: [0, 0, 1], grip: 34, pole: [1, 0, 0.3] }, r: { p: [-0.24, 1.92, 0.02], f: [0, 1, 0], n: [0, 0, 1], grip: 34, pole: [-1, 0, 0.3] } } }); slung(); });
  // Falling: the feet let go last, the weapon stays with the right hand and then drops
  const dead = (dir, live = false) => (now) => {
    const t = live ? 1 : now, w = live ? Math.sin(now * Math.PI * 2) : 0, v = live ? Math.sin(now * Math.PI * 4 + 0.8) : 0; const B = keyed(dir < 0 ? [[0, { ...STAND }], [0.28, { hips: [0, 0.74, -0.16], tilt: [-18, -10, 4], l: { p: [0.15, ankle, 0.22], yaw: 10, pitch: 0 }, r: { p: [-0.16, ankle, -0.12], yaw: -20, pitch: 0 }, spine: [-14, 0, 6], head: [-16, 10, 0] }], [0.66, { hips: [0.02, 0.2, -0.5], tilt: [-74, 0, 6], l: { p: [0.2, 0.12, 0.26], yaw: 24, pitch: -40 }, r: { p: [-0.2, ankle, -0.02], yaw: -30, pitch: 0 }, spine: [-8, 0, 0], head: [16, 14, 0] }], [0.8, { hips: [0.02, 0.13, -0.54], tilt: [-86, 0, 6], l: { p: [0.24, 0.09, 0.34], yaw: 30, pitch: -50 }, r: { p: [-0.22, 0.1, 0.14], yaw: -40, pitch: -20 }, spine: [-3, 0, 0], head: [-8, 26, 0] }], [1, { hips: [0.02, 0.13, -0.54], tilt: [-87, 0, 6], l: { p: [0.26, 0.08, 0.36], yaw: 34, pitch: -56 }, r: { p: [-0.24, 0.1, 0.16], yaw: -44, pitch: -24 }, spine: [-2, 0, 0], head: [-9, 30, 0] }]]
      : [[0, { ...STAND }], [0.3, { hips: [0, 0.62, 0.02], tilt: [24, -10, 0], l: { p: [0.13, ankle, 0.2], yaw: 6, pitch: 0 }, r: { p: [-0.14, 0.12, -0.34], yaw: -10, pitch: 50 }, spine: [24, 0, 4], head: [20, 0, 0] }], [0.68, { hips: [0, 0.2, 0.3], tilt: [76, -6, 0], l: { p: [0.14, 0.12, -0.42], yaw: 0, pitch: 72 }, r: { p: [-0.16, 0.12, -0.5], yaw: 0, pitch: 76 }, spine: [10, 0, 0], head: [-10, 20, 0] }], [0.82, { hips: [0, 0.12, 0.34], tilt: [90, -6, 0], l: { p: [0.17, 0.1, -0.5], yaw: 0, pitch: 80 }, r: { p: [-0.18, 0.1, -0.56], yaw: 0, pitch: 80 }, spine: [2, 0, 0], head: [-6, 34, 0] }], [1, { hips: [0, 0.12, 0.34], tilt: [90, -6, 0], l: { p: [0.18, 0.1, -0.5], yaw: 0, pitch: 80 }, r: { p: [-0.19, 0.1, -0.56], yaw: 0, pitch: 80 }, spine: [1, 0, 0], head: [-6, 36, 0] }]], t);
    if (live) { const up = 0.5 + 0.5 * w; if (dir < 0) { B.l.p = [0.2, ankle + 0.02, lerp(0.3, 0.16, up)]; B.l.pitch = -10; B.spine = [-2 + v * 1.8, w * 2, 0]; B.head = [-9 + v * 3, 6 + 26 * w, 0]; } else { B.l.p = [0.2, 0.1, lerp(-0.5, -0.36, up)]; B.spine = [1 - up * 4 + v, w * 3, 0]; B.head = [-10 - up * 10, 24 + 14 * w, 0]; } } // still breathing
    B.r.knee = [-0.3, 0.3, 1]; B.l.knee = [0.3, 0.3, 1]; body(B); const c = at(bone.spine_03), k = curve([[0, 0], [0.3, 0.5], [0.75, 1], [1, 1]], t), gy = Math.max(0.06, lerp(1.2, 0.05, k)), side = dir < 0 ? -0.34 : -0.42;
    const g = [lerp(-0.12, side, k), gy, c.z + lerp(0.3, dir < 0 ? 0.05 : 0.2, k)], rot = [lerp(0, 0, k), lerp(10, 40, k), lerp(0, 86, k)], iq = eul(...rot).invert(), loc = (p) => v3(p).sub(v3(g)).applyQuaternion(iq).toArray(), d2 = (p) => v3(p).applyQuaternion(iq).toArray();
    const L = live && dir < 0 ? [0.07, 0.3 + v * 0.012, c.z + 0.2] : [lerp(0.1, 0.52, k) - (live ? 0.1 : 0), Math.max(0.05, lerp(1.25, 0.05, k)), c.z + lerp(0.35, dir < 0 ? 0.25 : 0.3, k) + (live ? 0.1 + 0.07 * w : 0)];
    hold(g, rot, { wr: live ? 0 : curve([[0, 1], [0.3, 1], [0.42, 0], [1, 0]], k), wl: live ? 0 : curve([[0, 1], [0.02, 1], [0.16, 0], [1, 0]], t), free: { r: { p: loc([lerp(-0.12, -0.46, k), Math.max(0.05, lerp(1.2, 0.05, k)), c.z + lerp(0.25, dir < 0 ? -0.05 : 0.12, k)]), f: d2([-0.6, -0.05, 0.6]), n: d2([0, -1, 0]), pole: [-1, 0.4, 0], grip: 18 }, l: { p: loc(L), f: d2(live && dir < 0 ? [-0.9, 0.05, 0.35] : [0.7, 0, 0.6]), n: d2([0, -1, 0]), pole: [1, 0.4, 0], grip: 14 } } });
  };
  clip('die', 22, 18, false, dead(-1)); clip('die2', 22, 18, false, dead(1)); clip('moan', 54, 12, true, dead(-1, true)); clip('moan2', 54, 12, true, dead(1, true));
  // Carried: on his back along the stretcher, head behind. Carrying: arms straight down on the two poles.
  clip('lie', 40, 10, true, (t) => { const w = Math.sin(t * Math.PI * 2), v = Math.sin(t * Math.PI * 4); body({ hips: [0, 0.12, 0.02], tilt: [-88, 0, 0], l: { p: [0.12, 0.08, 0.93], yaw: 14, pitch: -52, knee: [0.2, 0.6, 1] }, r: { p: [-0.12, 0.08, 0.93], yaw: -14, pitch: -52, knee: [-0.2, 0.6, 1] }, spine: [-2 + v * 1.6, 0, 0], head: [-6, 12 * w, 0] }); const c = at(bone.spine_03); hold([0, 0, 0], [0, 0, 0], { hide: true, free: { l: { p: [0.06, c.y + 0.16 + v * 0.01, c.z + 0.24], f: [-0.9, 0.05, 0.4], n: [0, -1, 0], pole: [1, 0.3, 0], grip: 20 }, r: { p: [-0.3, 0.09, c.z + 0.42], f: [0, -0.05, 1], n: [0, -1, 0], pole: [-1, 0.2, 0], grip: 24 } } }); });
  const poles = (name, lean) => (t) => { mimic(name, t); spine(lean, 0); head(-lean * 0.7, 0); const hip = at(bone.pelvis); hold([0, 0, 0], [0, 0, 0], { hide: true, free: { l: { to: 'pole.l', at: [0.29, 0.8, hip.z + 0.05], pole: [0.5, 0, -1] }, r: { to: 'pole.r', at: [-0.29, 0.8, hip.z + 0.05], pole: [-0.5, 0, -1] } } }); };
  clip('bear', 30, 10, true, poles('idle', 3)); clip('bearwalk', 24, 24, true, poles('walk', 6), { foot: feet }); clip('bearrun', 18, 24, true, poles('run', 11), { foot: feet });

  // --- paint ------------------------------------------------------------------------------------------------
  const mats = [...src.mats, ...kit], paint = (r, g, b, name, u, v) => {
    const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255, sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (name === 'Clothes') {
      if (l < 0.13 && sat < 26) return [r * 0.95, g * 0.93, b * 0.9]; // boots
      if (r > g * 1.35 && r > 40) return l > 0.2 && l < 0.34 && r - b < 46 ? [r * 0.7, g * 0.62, b * 0.55] : [170 * l + 60, 170 * l + 62, 170 * l + 58]; // piping goes from red to white
      if (g > r * 1.12) return [30 + l * 60, 44 + l * 74, 38 + l * 62]; // shoulder boards
      const k = l * 255; const C = cfg.cloth || [0.88, 1.0, 0.86]; return [k * C[0], k * C[1], k * C[2]]; // field grey unless told otherwise
    }
    if (name === 'Body') return [r * 0.93, g * 0.86, b * 0.82];
    return [r, g, b];
  };
  // helmet paint: field grey, no insignia
  { const c = new OffscreenCanvas(512, 512), g = c.getContext('2d'); const hc = cfg.helmetPaint || [72, 79, 68]; g.fillStyle = '#4a5248'; g.fillRect(0, 0, 512, 512); const im = kit[0].map?.image || c, t = new OffscreenCanvas(512, 512), tg = t.getContext('2d'); tg.drawImage(im, 0, 0, 512, 512); const d = tg.getImageData(0, 0, 512, 512), p = d.data; for (let i = 0; i < p.length; i += 4) { const L = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11); const k = Math.min(1.25, Math.max(0.6, L / 84)); const decal = L > 130 || p[i + 2] > p[i] * 1.02 && L > 60 || L < 18; const q = decal ? 1 : k, n = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 5; p[i] = hc[0] * q + n; p[i + 1] = hc[1] * q + n; p[i + 2] = hc[2] * q + n; p[i + 3] = 255; } g.putImageData(d, 0, 0); kit[0].map = { image: c }; }
  { const c = new OffscreenCanvas(512, 512), g = c.getContext('2d'); ['#211a14', '#55604f', '#6f6a52', '#5b4632', '#7d7f7a', '#7a5a38', '#8a8578', '#333'].forEach((h, i) => { g.fillStyle = h; g.fillRect(i * 64, 0, 64, 512); }); const d = g.getImageData(0, 0, 512, 512), p = d.data; for (let i = 0; i < p.length; i += 4) { const x = (i / 4) % 512, y = Math.floor(i / 4 / 512), e = Math.min(x % 64, 63 - (x % 64), y, 511 - y), n = 0.86 + ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1) * 0.12 + Math.sin(y * 0.11 + x) * 0.03, k = n * (e < 3 ? 1.35 : 1); for (let q = 0; q < 3; q++) p[i + q] *= k; } g.putImageData(d, 0, 0); kit[1].map = { image: c }; }
  mats.forEach((m) => { m.color = new THREE.Color(1, 1, 1); });
  const bbox = boundsOf(src.pos), lods = cfg.lods.map((n, i) => lod(src, n, { bbox, sloppy: i > 0, error: 0.02 })), data = S2.data;
  const meta = { name: cfg.id, kind: 'skinned', bones: src.bones.length, bbox, height: cfg.height, size: [0.7, cfg.height, 0.5], clips: S2.clips, weapon: src.bones.indexOf(weapon), back: src.bones.indexOf(back), head: src.bones.indexOf(bone.head), hands: Object.fromEntries(['l', 'r'].map((s) => [s, ['hand', 'thumb_01', 'thumb_02', 'thumb_03', 'index_01', 'index_02', 'index_03', 'middle_01', 'middle_02', 'middle_03', 'ring_01', 'ring_02', 'ring_03', 'pinky_01', 'pinky_02', 'pinky_03'].map((n) => src.bones.indexOf(bone[`${n}_${s}`]))])) };
  const files = { [`${cfg.id}.bin`]: pack(meta, lods, { anim: data }) }; for (const [k, b] of Object.entries(await atlas(mats, 2, cfg.tex, { paint, normal: true }))) files[cfg.id + k] = b;
  if (extra) {
    const pic = (bg, scale, ring) => { const c = new OffscreenCanvas(256, 256), g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 256); if (ring) { g.fillStyle = '#d9d6c8'; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill(); } g.fillStyle = '#a3201c'; const a = 128 * scale, b = a * 0.34; g.fillRect(128 - a, 128 - b, a * 2, b * 2); g.fillRect(128 - b, 128 - a, b * 2, a * 2); return { image: c }; };
    const M2 = ['cross', 'bag'].map((n, i) => { const m = new THREE.MeshStandardMaterial({ name: n }); m.map = i ? pic('#5d5a44', 0.5, true) : pic('#d9d6c8', 0.62); return m; }), box2 = boundsOf(extra.pos), L2 = [900, 500, 220, 90].map((n, i) => lod(extra, n, { bbox: box2, sloppy: i > 1, error: 0.03 }));
    files['medkit.bin'] = pack({ name: 'medkit', kind: 'skinned', bones: src.bones.length, bbox: box2, height: cfg.height, size: meta.size, clips: {}, head: meta.head }, L2, {}); for (const [k, b] of Object.entries(await atlas(M2, 2, 256, { paint: (r, g, b) => [r, g, b], normal: false }))) if (b) files['medkit' + k] = b;
  }
  return { files, info: { id: cfg.id, bones: meta.bones, lods: lods.map((l) => l.tris), rows: data.length / (meta.bones * 12), clips: Object.fromEntries(Object.entries(S2.clips).map(([k, c]) => [k, `${c.frames}@${c.speed}`])), H, ankle, headPos: headPos.toArray(), neck: window.NECK, short: SHORT } };
}
