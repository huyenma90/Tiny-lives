// Everything on the map that nobody builds: obstacles, village, trees, hedges, lamps, signs, grass.
import * as THREE from 'three';
import { Prop } from './props.js';
import { build, BUILDS } from './kit.js';
import { model, texture } from './assets.js';
import { rng, fbm } from '../sim/util.js';
import { coast, HQ, FLAG, X0, X1, Z0, Z1, W } from '../sim/map.js';
import { Flag } from './flag.js';
import { layOf } from '../sim/lay.js';
import { inBox } from '../sim/nav.js';
import { growth } from './outland.js';
import { dress } from './shade.js';

const FAR = { oak: [70, 420], house: [120, 900], church: [160, 1200], barn: [120, 900], lamp: [45, 500], crate: [999, 160], barrel: [999, 140], grave: [999, 170], sign: [999, 260], opel: [60, 500], stake: [999, 420], ramp: [999, 420], gate: [999, 420], hedgehog: [40, 420], wall: [999, 600], tent: [999, 500], ruin: [999, 900] };
const RADIUS = { church: 26, house: 12, barn: 10, oak: 8, ruin: 9, lamp: 6 };

export class Scenery {
  /** `ground`: the land it stands on, for what follows every hole that is dug in it. */
  constructor(map, ground = null) { this.map = map; this.ground = ground; this.group = new THREE.Group(); this.sets = []; this.frustum = new THREE.Frustum(); this.m = new THREE.Matrix4(); this.sphere = new THREE.Sphere(); }
  static needs() { return ['oak', 'grass', 'house', 'church', 'barn', 'lamp', 'crate', 'opel'].map((n) => () => model(n)).concat([() => texture('ground/kit.webp'), () => texture('ground/house.webp')]); }
  async init(few = false) {
    this.out = growth(few); const kinds = new Map(); for (const s of [...this.map.statics, ...this.out.statics]) { if (!kinds.has(s.k)) kinds.set(s.k, []); kinds.get(s.k).push(s); } const kit = await texture('ground/kit.webp'), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const [k, items] of kinds) {
      for (const s of items) { q.setFromEuler(e.set(s.tx || 0, s.yaw || 0, s.tz || 0, 'YXZ')); s.q = q.clone(); s.shade = Math.abs(Math.sin(s.x * 12.7 + s.z * 3.1)); }
      const cap = items.length + 4; let p; if (BUILDS[k]) p = new Prop(build(k), { map: kit, capacity: cap, ...(k === 'ruin' && this.ground ? { drape: 2, ground: this.ground.u } : {}) }); else { const a = await model(k); p = new Prop(a.meta, { map: a.map, normalMap: a.normalMap, capacity: cap, params: k === 'oak' ? { alphaTest: 0.42, color: 0x8b9a6c } : k === 'barn' ? { normalScale: new THREE.Vector2(0.45, 0.45) } : {}, sway: k === 'oak' ? 0.012 : 0, emissive: k === 'lamp' ? 'if (vL.y > 4.05 && vL.y < 4.55 && vL.x < -.12) outgoingLight += vec3(1., .72, .38) * 9. * vI.w;' : k === 'house' || k === 'church' ? '' : '' }); }
      this.sets.push({ k, prop: p, items, near: FAR[k]?.[0] ?? 60, far: FAR[k]?.[1] ?? 400, r: RADIUS[k] || 3 }); this.group.add(p.group);
    }
    await this._hedges(); await this._grass(); this._signs(); this._glass(); this.flag = new Flag({ x: FLAG[0], y: this.map.height(...FLAG), z: FLAG[1] }); this.group.add(this.flag.group); return this;
  }
  /** Leaf cards around a dark core, borrowed from the oak's leaves. */
  async _hedges() {
    const oak = await model('oak'), R = rng(5), P = [], N = [], T = [], M = [], I = [], C = []; const quad = (x, y, z, s, yaw, tilt) => { const b = P.length / 3, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')), new THREE.Vector3(s, s, s)), v = new THREE.Vector3(); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(a, c, 0).applyMatrix4(m); P.push(v.x, v.y, v.z); const n = new THREE.Vector3(x, y - 0.4, z).normalize(); N.push(n.x, n.y * 0.6 + 0.5, n.z); T.push(this.leaf[0] + (a * 0.5 + 0.5) * this.leaf[2], this.leaf[1] + (0.5 - c * 0.5) * this.leaf[3]); M.push(235, 0, 90, 0); const k = 0.45 + 0.55 * Math.min(1, Math.hypot(x, y - 0.5, z)); C.push(k, k, k); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    // the leaf material is the second cell of the oak's two-by-two atlas; the full cluster fills its upper left
    this.leaf = [0.5 + 0.005, 0.03, 0.27, 0.36]; for (let i = 0; i < 44; i++) { const a = R.range(0, 6.28), u = R(), r = Math.sqrt(R()) * 0.95; quad(Math.cos(a) * r, 0.1 + u * 0.9, Math.sin(a) * r, R.range(0.4, 0.62), R.range(0, 6.28), R.range(-0.5, 0.5)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aMat', new THREE.Uint8BufferAttribute(new Uint8Array(M), 4, true)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    const p = new Prop({ lods: [g], bbox: [[-1, 0, -1], [1, 1.2, 1]] }, { map: oak.map, capacity: this.map.hedges.length + 4, params: { alphaTest: 0.4, color: 0x7d8c5c }, sway: 0.02 }), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const items = this.map.hedges.map((h) => ({ x: h.x, y: this.map.height(h.x, h.z) - 0.15, z: h.z, s: h.r * 1.15, q: q.clone().setFromAxisAngle(up, h.x * 7), shade: Math.abs(Math.sin(h.x * 3)) })); this.sets.push({ k: 'hedge', prop: p, items, near: 999, far: 600, r: 3 }); this.group.add(p.group);
    // the same leaves, a tree at a time, for hedges and woods in the country around: cheap enough for a thousand of them
    const w = new Prop({ lods: [g], bbox: [[-1, 0, -1], [1, 1.2, 1]] }, { map: oak.map, capacity: this.out.woods.length + 4, shadow: false, params: { alphaTest: 0.4, color: 0x6f7f52 } }), wood = this.out.woods.map((h) => ({ x: h.x, y: h.y, z: h.z, s: h.r, q: q.clone().setFromAxisAngle(up, h.x * 7), shade: Math.abs(Math.sin(h.x * 3)) })); this.sets.push({ k: 'wood', prop: w, items: wood, near: 999, far: 900, r: 1.3 }); this.group.add(w.group);
  }
  async _grass() {
    const a = await model('grass'), p = this.grass = new Prop(a.meta, { map: a.map, capacity: 190, shadow: false, drape: 1, params: { alphaTest: 0.3, color: new THREE.Color(1.9, 2.3, 1.25) }, sway: 0.1 }); this.group.add(p.group); const R = rng(11); this.tufts = [];
    for (let z = Z0 + 4; z < Z1 - 4; z += 3.1) for (let x = HQ.x - 28; x < 12; x += 3.1) { const X = x + R.range(-1.2, 1.2), Z = z + R.range(-1.2, 1.2), k = (Math.round(Z - Z0) * W + Math.round(X - X0)) * 4, L = this.map.L; if (L[k] < 150 || L[k + 3] > 30 || L[k + 2] > 120) continue; const dune = X - coast(Z) > -42; if (!dune && fbm(X * 0.06, Z * 0.06, 3) < 0.42) continue; const sl = Math.abs(this.map.height(X + 1.5, Z) - this.map.height(X - 1.5, Z)); if (sl > 2.6) continue; this.tufts.push({ x: X, z: Z, y: this.map.height(X, Z), s: dune ? R.range(0.75, 1.15) : R.range(0.45, 0.8), yaw: R.range(0, 6.28), shade: R() }); }
    void X1;
  }
  _signs() {
    const text = { mines: ['Achtung', 'Minen!'], vierville: ['VIERVILLE', 'SUR-MER'], vierville2: ['D-1', 'VIERVILLE'], colleville: ['COLLEVILLE', 'SUR-MER'], laurent: ['ST-LAURENT', 'SUR-MER'] };
    for (const s of this.map.statics) if (s.k === 'sign') { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), mine = s.t === 'mines'; g.fillStyle = mine ? '#1c1a17' : '#d9d3c0'; g.fillRect(0, 0, 256, 128); g.strokeStyle = mine ? '#d8d2c0' : '#24324d'; g.lineWidth = 7; g.strokeRect(6, 6, 244, 116); g.fillStyle = mine ? '#e6e0cf' : '#1c2338'; g.textAlign = 'center'; g.font = `700 ${mine ? 46 : 40}px Georgia, serif`; g.fillText(text[s.t][0], 128, 56, 226); g.fillText(text[s.t][1], 128, 104, 226); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(70,50,30,${Math.random() * 0.25})`; g.fillRect(Math.random() * 256, Math.random() * 128, Math.random() * 7, Math.random() * 3); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide }); dress(m, { key: 'sign' }); const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.04), m); b.position.set(s.x, s.y + 1.08, s.z); b.rotation.y = s.yaw; b.castShadow = true; this.group.add(b); }
  }
  /** Lit windows: a few warm panes on houses near the command post. */
  _glass() { this.windows = []; }
  /** Picks what is in sight and how finely to draw it. `focus` is where the camera looks. */
  update(camera, lampsOn = () => 1) {
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const cp = camera.position; let li = 0;
    for (const s of this.sets) { s.prop.begin(); for (const i of s.items) { const d = Math.hypot(i.x - cp.x, i.y - cp.y, i.z - cp.z), glow = s.k === 'lamp' ? lampsOn(li++) : 0; if (d > s.far) continue; this.sphere.center.set(i.x, i.y + s.r * 0.6, i.z); this.sphere.radius = s.r * (i.s || 1) * 1.2 + 4; if (!this.frustum.intersectsSphere(this.sphere)) continue; s.prop.push(d < s.near ? 0 : 1, i.x, i.y, i.z, i.s || 1, i.q.x, i.q.y, i.q.z, i.q.w, 0, 0, 0, 1, i.shade, 0, i.burnt || 0, glow); } s.prop.end(); }
    this.grass.begin(); if (this.seen !== this.map.version) { this.seen = this.map.version; for (const t of this.tufts) { t.y = this.map.height(t.x, t.z); t.cut = this.map.pits.some((p) => inBox(p, t.x, t.z, 0.5)); } } let n = 0; if (cp.y < 90) { const R = 48; for (const t of this.tufts) { if (t.cut) continue; const dx = t.x - cp.x, dz = t.z - cp.z, dy = t.y - cp.y; if (Math.abs(dx) > R || Math.abs(dz) > R || dx * dx + dz * dz + dy * dy > R * R) continue; this.sphere.center.set(t.x, t.y + 0.5, t.z); this.sphere.radius = 3; if (!this.frustum.intersectsSphere(this.sphere)) continue; if (n++ > 185) break; if (t.v !== this.map.version) { t.v = this.map.version; const f = layOf(this.map, t.x, t.z, t.yaw, [2 * t.s, 2 * t.s]); t.h = f.y; t.lay = f.lay; } const [a, b, c, d, e] = t.lay; this.grass.push(0, t.x, t.h - 0.03, t.z, t.s, d * t.s, Math.sin(t.yaw / 2), e * t.s, Math.cos(t.yaw / 2), a, b, c * t.s, 1, t.shade, 0, 0, 0); } /* every blade starts on the ground under it */ } this.grass.end();
  }
}
