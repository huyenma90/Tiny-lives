// Realistic people and zombies for the opposite tower. Fourteen scanned-style
// bodies (Microsoft Rocketbox, MIT) share one compact set of motion clips.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/three/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/libs/meshopt_decoder.module.js';
import { clipOf } from './motion.js';
import { clone } from '../vendor/three/utils/SkeletonUtils.js';

const DIR = 'assets/people/';
const WOMEN = ['f02', 'f05', 'f08', 'f09', 'f14'], MEN = ['m01', 'm02', 'm03', 'm07', 'm08', 'm11', 'm14'];
const ADULTS = [...WOMEN, ...MEN];
const LOOKS = [...ADULTS, 'c01', 'guard'];
const DUY = 'm01';

/** The same person keeps the same body, alive or turned. */
export const bodyOf = (seed, key) => (key === 'duy' ? DUY : seed % 11 === 0 ? 'c01' : ADULTS[seed % ADULTS.length]);

const TURN = new THREE.Quaternion(), AIM = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ALONG = new THREE.Vector3(1, 0, 0); // bones point along their x axis
const Q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

export class People {
  constructor(scene) {
    this.scene = scene; this.bodies = {}; this.all = new Map(); this.tick = 0;
  }

  async load() {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const tex = new THREE.TextureLoader();
    const paint = async (n) => { const t = await tex.loadAsync(`${DIR}${n}.webp`); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t; };
    const [meta, bin] = await Promise.all([fetch(`${DIR}clips.json`).then((r) => r.json()), fetch(`${DIR}clips.bin`).then((r) => r.arrayBuffer())]);
    this.meta = meta; this.data = new Int16Array(bin); this.size = meta.bones.length * 4 + 3; this.settle();
    await Promise.all(LOOKS.map(async (k) => {
      const [hi, lo, map, dead] = await Promise.all([loader.loadAsync(`${DIR}${k}.glb`), loader.loadAsync(`${DIR}${k}-lo.glb`), paint(k), paint(`${k}-z`)]);
      let low; lo.scene.traverse((o) => { if (o.isSkinnedMesh) low = o; });
      this.bodies[k] = { root: hi.scene, low, map, dead };
    }));
  }

  /**
   * The recorded walks travel forward and would snap back on every loop, so that
   * travel is taken out here: where a body is, is up to motion.js. Clips that stand
   * still end in a slightly different pose than they start, so their tail is eased into the start.
   */
  settle() {
    const n = this.data, W = this.size, TAIL = 8;
    for (const { frames, offset, speed } of Object.values(this.meta.clips)) {
      if (speed) { for (let i = 0; i < frames; i++) n[offset + i * W + 2] -= Math.round((i / this.meta.fps) * speed * 100 * 50); continue; }
      for (const j of [0, 2]) { // centred, so a body stands where it is put and not half a step ahead
        let mid = 0; for (let i = 0; i < frames; i++) mid += n[offset + i * W + j] / frames;
        for (let i = 0; i < frames; i++) n[offset + i * W + j] -= mid;
      }
      for (let i = Math.max(1, frames - TAIL); i < frames; i++) {
        const k = 1 - (frames - i) / (TAIL + 1), e = k * k * (3 - 2 * k), at = offset + i * W;
        for (let j = 0; j < 3; j++) n[at + j] += (n[offset + j] - n[at + j]) * e;
        for (let j = 3; j < W; j += 4) {
          let d = 0; for (let q = 0; q < 4; q++) d += n[at + j + q] * n[offset + j + q];
          const v = [0, 1, 2, 3].map((q) => n[at + j + q] * (1 - e) + n[offset + j + q] * e * (d < 0 ? -1 : 1)), l = 32767 / (Math.hypot(...v) || 1);
          for (let q = 0; q < 4; q++) n[at + j + q] = v[q] * l;
        }
      }
    }
  }

  make(id, look, zombie, type) {
    const src = this.bodies[look], root = clone(src.root), holder = new THREE.Group();
    let mesh; root.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    const material = new THREE.MeshLambertMaterial({ map: zombie ? src.dead : src.map, alphaTest: 0.42, side: THREE.DoubleSide });
    mesh.material = material; mesh.frustumCulled = false;
    // The simple version is worn by the same bones, for when the tower is far away.
    const by = new Map(); root.traverse((o) => by.set(o.name.replace('Bip02', 'Bip01'), o)); // the child's skeleton is numbered differently
    const low = new THREE.SkinnedMesh(src.low.geometry, material);
    low.frustumCulled = false; mesh.parent.add(low);
    low.position.copy(src.low.position); low.quaternion.copy(src.low.quaternion); low.scale.copy(src.low.scale);
    low.bindMode = mesh.bindMode;
    low.bind(new THREE.Skeleton(src.low.skeleton.bones.map((b) => by.get(b.name.replace('Bip02', 'Bip01'))), src.low.skeleton.boneInverses), new THREE.Matrix4());
    const s = 0.01 * (type === 'brute' ? 1.27 : look === 'c01' ? 0.92 : 0.96);
    root.scale.set(s * (type === 'brute' ? 1.35 : 1), s, s * (type === 'brute' ? 1.3 : 1));
    holder.add(root); this.scene.add(holder);
    const c = {
      id, look, zombie, type, woman: WOMEN.includes(look), v: 0, holder, material, mesh, low, bones: this.meta.bones.map((n) => by.get(n)), head: by.get('Bip01_Head'), neck: by.get('Bip01_Neck'), spine: by.get('Bip01_Spine1'),
      arms: [by.get('Bip01_L_UpperArm'), by.get('Bip01_R_UpperArm')], fore: [by.get('Bip01_L_Forearm'), by.get('Bip01_R_Forearm')], reach: 0, clip: null, from: null, mix: 1, time: Math.random() * 20, yaw: 0, hip: by.get('Bip01').position.y / 90, light: new THREE.Color(0.2, 0.2, 0.2), pose: new Float32Array(this.size), seen: 0,
    };
    this.all.set(id, c);
    return c;
  }

  /** Place one body for this frame. `o`: x,y,z,yaw,act,moving,zombie,type,look,sick,light */
  show(id, o) {
    let c = this.all.get(id);
    if (!c) { c = this.make(id, o.look, o.zombie, o.type); c.light.copy(o.light); c.yaw = o.yaw; }
    c.grab = o.act === 'attack' ? 1 : o.act === 'fight' && !o.moving ? 0.8 : 0; c.raid = o.zombie && !o.moving && ['bash', 'reach'].includes(o.act) ? o.act : null; c.alarm = !o.zombie && o.moving && ['fight', 'cower'].includes(o.act) ? 1 : 0; c.sick = o.sick; c.v = o.v ?? 0; c.seen = this.tick;
    c.holder.position.set(o.x, o.y, o.z);
    const turn = Math.atan2(Math.sin(o.yaw - c.yaw), Math.cos(o.yaw - c.yaw));
    c.yaw += turn * Math.min(1, o.dt * 6); c.holder.rotation.set(-(o.fall ?? 0) * 1.5, c.yaw, 0, 'YXZ');
    const clip = clipOf(c, o.act, o.moving);
    if (clip !== c.clip) { c.from = c.clip ? c.pose.slice() : null; c.mix = c.from ? 0 : 1; c.clip = clip; }
    const stride = this.meta.clips[clip].speed; // feet keep pace with the ground
    c.rate = stride && o.moving ? Math.max(0.35, Math.min(1.8, c.v / (stride * c.hip * 0.96))) : c.type === 'brute' ? 0.7 : 1;
    c.light.lerp(o.light, Math.min(1, o.dt * 6)); c.material.color.copy(c.light);
    return c;
  }

  /** Advance motion. Far away, each body is posed every third frame. */
  update(dt, near) {
    const n = this.data, W = this.size;
    for (const [id, c] of this.all) {
      if (c.seen !== this.tick) { this.scene.remove(c.holder); c.material.dispose(); c.mesh.skeleton.dispose(); c.low.skeleton.dispose(); this.all.delete(id); continue; }
      const close = near ? near(c.holder.position) : false;
      c.mesh.visible = close; c.low.visible = !close;
      c.time += dt * c.rate; c.wait = (c.wait ?? 0) + dt;
      if (c.raid || c.fury) this.lunge(c, dt);
      if (!close && (this.tick + c.id) % 3 && c.posed === c.clip) continue;
      const { frames, offset } = this.meta.clips[c.clip];
      const f = (c.time * this.meta.fps) % frames, i = Math.floor(f), k = f - i, a = offset + i * W, b = offset + ((i + 1) % frames) * W, p = c.pose;
      if (c.mix < 1) c.mix = Math.min(1, c.mix + c.wait / 0.3);
      const m = c.mix, ease = m * m * (3 - 2 * m);
      for (let j = 0; j < 3; j++) { let v = (n[a + j] + (n[b + j] - n[a + j]) * k) / 50; if (m < 1) v = c.from[j] + (v - c.from[j]) * ease; p[j] = v; }
      for (let j = 3; j < W; j += 4) {
        const s = n[a + j] * n[b + j] + n[a + j + 1] * n[b + j + 1] + n[a + j + 2] * n[b + j + 2] + n[a + j + 3] * n[b + j + 3] < 0 ? -1 : 1;
        let l = 0, d = 0; const v = [0, 0, 0, 0];
        for (let q = 0; q < 4; q++) { v[q] = (n[a + j + q] * (1 - k) + n[b + j + q] * k * s) / 32767; if (m < 1) d += v[q] * c.from[j + q]; }
        for (let q = 0; q < 4; q++) { if (m < 1) v[q] = c.from[j + q] * (1 - ease) * (d < 0 ? -1 : 1) + v[q] * ease; l += v[q] * v[q]; }
        l = 1 / Math.sqrt(l || 1); for (let q = 0; q < 4; q++) p[j + q] = v[q] * l;
      }
      c.bones[0].position.set(p[0] * c.hip, p[1] * c.hip, p[2] * c.hip);
      for (let q = 0; q < c.bones.length; q++) c.bones[q].quaternion.set(p[3 + q * 4], p[4 + q * 4], p[5 + q * 4], p[6 + q * 4]);
      if (c.zombie) this.haunt(c);
      c.reach += (c.grab - c.reach) * Math.min(1, c.wait * 6); if (c.reach > 0.02) this.grapple(c); if (c.fury > 0.02) this.assault(c); c.flight = (c.flight ?? 0) + ((c.alarm ?? 0) - (c.flight ?? 0)) * Math.min(1, c.wait * 6); if (c.flight > 0.02) this.dash(c);
      c.wait = 0; c.posed = c.clip;
    }
    this.tick++;
  }

  /** Hands at work on whoever is in front: zombies claw forward, people guard their face and strike out in turn. */
  grapple(c) {
    for (const i of [0, 1]) {
      const side = i ? -1 : 1, beat = Math.sin(c.time * (c.zombie ? 4 : 5) + c.id + i * Math.PI);
      if (c.zombie) { this.point(c, c.arms[i], -side * 0.05, -0.4 + beat * 0.12, 0.9); this.point(c, c.fore[i], -side * 0.2, 0.12 + beat * 0.35, 1); continue; }
      const hit = Math.max(0, beat) ** 3; // 1 at the end of a blow
      this.point(c, c.arms[i], side * 0.15 * (1 - hit), -0.85 + hit * 0.7, 0.5 + hit * 0.5); this.point(c, c.fore[i], -side * 0.2, 0.85 - hit * 0.8, 0.5 + hit * 0.5);
    }
  }

  /** The whole body thrown at a barricade or a door. `blow` is 1 at the moment it lands. */
  lunge(c, dt) {
    c.fury = Math.max(0, Math.min(1, (c.fury ?? 0) + (c.raid ? dt : -dt) * 4)); c.rage = (c.rage ?? Math.abs(c.id) * 0.37) + dt * (c.type === 'brute' ? 0.75 : 1.05 + (Math.abs(c.id) % 5) * 0.09);
    const k = c.rage % 1, wind = k < 0.55 ? k / 0.55 : 1; // slow to wind up, sudden to strike
    c.blow = k < 0.55 ? 0 : k < 0.68 ? (k - 0.55) / 0.13 : 1 - (k - 0.68) / 0.32; c.wind = k < 0.55 ? wind * wind * (3 - 2 * wind) : Math.max(0, 1 - (k - 0.55) / 0.1);
    const near = c.raid === 'reach' ? 0.3 : 1, go = (c.blow * 0.2 - c.wind * 0.12) * near * c.fury;
    c.holder.position.x += Math.sin(c.yaw) * go; c.holder.position.z += Math.cos(c.yaw) * go;
    c.holder.rotation.set((0.1 + c.blow * 0.2 - c.wind * 0.1) * c.fury, c.yaw, 0, 'YXZ');
  }

  /** Running for their life: bent low, one arm over the head, the other shoving whoever is in the way. */
  dash(c) {
    const keep = c.reach, beat = Math.sin(c.time * 6 + c.id), up = Math.abs(c.id) % 2; c.reach = c.flight;
    c.spine.quaternion.multiply(Q(0, 0, 0.3 * c.flight)); c.head.quaternion.multiply(Q(0, beat * 0.5 * c.flight, 0.12 * c.flight));
    for (const i of [0, 1]) {
      const side = i ? -1 : 1;
      if (i === up) { this.point(c, c.arms[i], side * 0.35, 0.45, 0.7); this.point(c, c.fore[i], -side * 0.7, 0.75, -0.1); } else { this.point(c, c.arms[i], side * 0.35, -0.15 + beat * 0.2, 0.8); this.point(c, c.fore[i], side * 0.1, 0.35 + beat * 0.3, 0.9); }
    }
    c.reach = keep;
  }

  /** What the arms do meanwhile: hammer with both fists, tear with alternate hands, or shove. */
  assault(c) {
    const way = c.raid === 'reach' ? 1 : Math.abs(c.id) % 3, { blow, wind, fury } = c, keep = c.reach; c.reach = fury;
    c.spine.quaternion.multiply(Q(0, 0, (0.12 + blow * 0.3 - wind * 0.18) * fury));
    for (const i of [0, 1]) {
      const side = i ? -1 : 1;
      if (way === 0) { this.point(c, c.arms[i], side * 0.18, 0.15 + wind * 1.1 - blow * 0.35, 0.9 - wind * 0.45); this.point(c, c.fore[i], -side * 0.12, 0.5 + wind * 0.6 - blow * 1.1, 0.75 - wind * 0.9 + blow * 0.3); }
      else if (way === 1) { const s = Math.sin((c.rage + i * 0.5) * Math.PI * 2), up = s * 0.5 + 0.5; this.point(c, c.arms[i], side * 0.12, -0.15 + up * 0.75, 0.9); this.point(c, c.fore[i], -side * 0.15, -0.35 + up * 0.9, 0.95); }
      else { this.point(c, c.arms[i], side * 0.22, -0.35 + blow * 0.25, 0.45 + blow * 0.6); this.point(c, c.fore[i], -side * 0.05, 0.45 - blow * 0.4, 0.5 + blow * 0.6); }
    }
    c.reach = keep;
  }

  /** Turn one arm bone to a direction given as seen from the body: its left, up, ahead. */
  point(c, bone, x, y, z) {
    bone.parent.updateWorldMatrix(true, false); bone.parent.getWorldQuaternion(TURN).invert();
    AIM.set(x, y, z).normalize().applyAxisAngle(UP, c.yaw).applyQuaternion(TURN); bone.quaternion.slerp(TURN.setFromUnitVectors(ALONG, AIM), c.reach);
  }

  /** What makes a body read as wrong: a dropped, tilted head and a forward hunch. */
  haunt(c) {
    const s = (c.id % 7) / 7 - 0.5, w = Math.sin(c.time * 1.3 + c.id) * 0.12;
    if (c.type === 'screamer') { c.neck.quaternion.multiply(Q(0, 0, -0.5)); c.head.quaternion.multiply(Q(0, w, -0.45)); return; }
    c.spine.quaternion.multiply(Q(0, 0, 0.16 + w * 0.4));
    c.head.quaternion.multiply(Q(s * 0.4, s * 1.1 + w, 0.22));
  }
}
