// The opposite tower in 3D, live from the simulation: real rooms with depth,
// furniture, stairs and moving people. Same interface as the flat drawing in
// tower.js, which stays as the fallback for browsers without WebGL.
// Units are metres. The facade is the plane z = 0 and rooms reach back to z = -6.
import * as THREE from 'three';
import { FLOORS, UNITS, alive, line } from './sim.js';
import { Motion, personGoal, zombieGoal, fear, hungerFor, paceOf, Routine, pairUp, hosted, doorZ, wx, colOf, COL, WELL, HALF, FL, DEEP, STEPS, FLIGHT } from './motion.js';
import { intro, BOOTH, BREAK, FALL } from './intro.js';
import { People, bodyOf } from './people3d.js';

const W = 1600, H = 900, FH = 82, GROUND = 838, S = 82 / 3.2; // the 2D world the interface speaks
const TOP = FLOORS * FL;
const EYE = new THREE.Vector3(15, 18.5, 46);
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const unitOf = (x) => (x < 2 ? 0 : x < 4 ? 1 : x < 5 ? -1 : x < 7 ? 2 : 3);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const UNLIT = new THREE.Color(0.018, 0.024, 0.034), MOON = new THREE.Color(0.05, 0.068, 0.095);
const HEAP = [0x94775c, 0x7b6a5c, 0xaa9f8a, 0x7b8a92, 0x8a6a5c]; // furniture in a barricade
const WARM = new THREE.Color(1, 0.76, 0.47), COOL = new THREE.Color(0.78, 0.92, 0.95), STAIRLIGHT = new THREE.Color(0.42, 0.55, 0.5);

/** A box whose faces carry their own shading, so rooms need no real lamps. */
function shadedBox(front = 0.72) {
  const g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.normal, c = new Float32Array(n.count * 3);
  for (let i = 0; i < n.count; i++) c.fill(n.getY(i) > 0.5 ? 1 : n.getY(i) < -0.5 ? 0.34 : n.getX(i) ? 0.56 : n.getZ(i) > 0 ? front : 0.4, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** Many boxes in one draw call, each remembering which room lights it. */
class Boxes {
  constructor(map = null, geometry = shadedBox(), size = 4) { this.size = size; this.list = []; this.map = map; this.geometry = geometry; }
  add(room, x, y, z, w, h, d, color, ry = 0, rz = 0, glow = 0) { this.list.push({ room, x, y, z, w, h, d, c: new THREE.Color(color), ry, rz, glow }); return this.list.length - 1; }
  build(scene) {
    const material = new THREE.MeshBasicMaterial({ map: this.map ?? null, vertexColors: true });
    if (this.map) material.onBeforeCompile = (sh) => { // texture sized in metres, whatever the shape of the box
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
        vec3 at = (instanceMatrix * vec4(position, 1.0)).xyz;
        vMapUv = (abs(normal.y) > 0.5 ? at.xz : abs(normal.x) > 0.5 ? at.zy : at.xy) * ${(1 / this.size).toFixed(3)};`);
    };
    const m = this.mesh = new THREE.InstancedMesh(this.geometry, material, this.list.length);
    const o = new THREE.Object3D(); this.byRoom = new Map();
    this.list.forEach((b, i) => {
      o.position.set(b.x, b.y, b.z); o.rotation.set(0, b.ry, b.rz); o.scale.set(b.w, b.h, b.d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, b.c);
      if (!this.byRoom.has(b.room)) this.byRoom.set(b.room, []); this.byRoom.get(b.room).push(i);
    });
    m.frustumCulled = false; scene.add(m);
  }
  light(room, color, k = 1) {
    const ids = this.byRoom.get(room); if (!ids) return;
    const c = new THREE.Color();
    for (const i of ids) { const b = this.list[i]; c.copy(b.c).multiply(color); if (b.glow) c.multiplyScalar(0.2).lerp(b.c, b.glow * k); /* a dead screen is dark */ this.mesh.setColorAt(i, c); }
    this.mesh.instanceColor.needsUpdate = true;
  }
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
function bloodTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
  for (let s = 0; s < 4; s++) {
    const x = 50 + hash(s) * 150, y = 50 + hash(s + 9) * 70;
    for (let i = 0; i < 46; i++) { const a = hash(i + s * 60) * 6.3, d = hash(i * 3 + s) ** 2 * 62, r = 2 + (1 - d / 62) * 13 * hash(i * 7 + s); g.fillStyle = `rgba(${70 + hash(i) * 40},8,6,${0.5 + hash(i + 2) * 0.4})`; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d, r, r * 0.8, a, 0, 7); g.fill(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(80,8,6,.75)'; g.fillRect(x - 24 + hash(i + s * 5) * 48, y, 1.5 + hash(i) * 3, 25 + hash(i * 3 + s) * 95); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Tower3D {
  static async create(el, lens) { const t = new Tower3D(el, lens); await t.load(); return t; }

  constructor(el, lens) {
    this.el = el; this.lensEl = lens; this.g = lens.getContext('2d');
    this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(40, 1, 1, 400);
    this.motion = new Motion(); this.routine = new Routine(); this.look = { x: 800, y: 520 }; this.binoculars = false; this.zoom = 0; this.t = 0; this.power = 1; this.slow = 0;
    this.rooms = Array.from({ length: FLOORS }, (_, f) => Array.from({ length: UNITS + 1 }, (_, u) => ({ on: hash(f * 13 + u * 7 + 3) > 0.36, warm: hash(f * 5 + u * 11) > 0.35, a: -1, color: new THREE.Color() })));
    this.street = Array.from({ length: 8 }, (_, i) => ({ id: -1 - i, x: (hash(i + 60) - 0.5) * 44, z: 5 + hash(i + 7) * 11, seed: i * 7 + 3, dir: i % 2 ? 1 : -1 }));
  }

  async load() {
    const L = new THREE.TextureLoader(), tex = async (n) => { const t = await L.loadAsync(`assets/tower/${n}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
    this.people = new People(this.scene);
    const [city, dark, concrete, wood] = await Promise.all([tex('city'), tex('city-dark'), tex('concrete'), tex('wood'), this.people.load()]);
    this.glow = glowTexture();
    // Constant neutral light gives bodies their form; how bright they are comes from the room they stand in.
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x54565c, 2.1)); const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(6, 10, 14); this.scene.add(key);
    this.backdrop(city, dark); this.shell(concrete); this.interiors(wood, concrete); this.ground(concrete);
    this.resize();
  }

  // ------------------------------------------------------------------ building
  backdrop(city, dark) {
    const g = new THREE.PlaneGeometry(445, 254), at = (m) => { m.position.set(-28, -40, -150); m.renderOrder = -2; this.scene.add(m); return m; };
    for (const t of [city, dark]) { t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; }
    this.cityDark = at(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: dark, depthWrite: false })));
    this.cityLit = at(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: city, transparent: true, depthWrite: false, color: 0x8d8d95 }))); this.cityLit.renderOrder = -1;
    this.scene.background = new THREE.Color(0x10121a);
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ color: 0xffb489, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); at(this.sky).renderOrder = 0;
  }

  shell(concrete) {
    const b = this.facade = new Boxes(concrete, shadedBox(0.8)), wall = 0x9aa19b, trim = 0x7d8583, frame = new Boxes(null, shadedBox(0.8));
    const put = (x, y, z, w, h, d, c = wall) => b.add('out', x, y, z, w, h, d, c);
    for (let f = 0; f < FLOORS; f++) {
      const y = f * FL;
      put(0, y - 0.02, 0.06, HALF * 2 + 0.5, 0.3, 0.42, trim); // floor band
      for (let c = 0; c <= 9; c++) put(wx(c), y + FL / 2, 0, c === 0 || c === 9 ? 0.7 : 0.42, FL, 0.34);
      for (let c = 0; c < 9; c++) {
        const x = wx(c + 0.5), balcony = c === 0 || c === 8, stair = c === 4, pane = COL / 2 - 0.23;
        put(x, y + 2.86, 0, stair ? WELL : COL, 0.44, 0.3);
        if (!balcony && !stair) {
          put(x, y + 0.32, 0, COL, 0.42, 0.3); put(x, y + 0.56, 0.12, COL - 0.3, 0.07, 0.34, 0xb9bdb4);
          for (const dx of [-pane, 0, pane]) frame.add('out', x + dx, y + 1.6, 0.02, dx ? 0.07 : 0.05, 2.1, 0.08, 0x3b4547);
          frame.add('out', x, y + 2.61, 0.02, pane * 2 + 0.04, 0.07, 0.08, 0x3b4547); frame.add('out', x, y + 2.08, 0.02, pane * 2 + 0.04, 0.04, 0.05, 0x3b4547);
          if (hash(f * 17 + c * 5) > 0.55) { // air conditioner, rust below it
            frame.add('out', x + 0.45, y + 0.2, 0.5, 0.95, 0.62, 0.42, 0xb4b8b2); frame.add('out', x + 0.3, y + 0.2, 0.72, 0.5, 0.5, 0.02, 0x59605f); frame.add('out', x + 0.45, y - 0.55, 0.19, 0.08, 0.85, 0.01, 0x6b4630);
          }
        }
        if (stair) for (const dx of [-WELL / 6, WELL / 6]) frame.add('out', x + dx, y + 1.4, 0.05, 0.05, 2.6, 0.05, 0x4a5455);
        if (balcony) {
          put(x, y - 0.05, 0.85, COL + 0.3, 0.2, 1.5, trim);
          frame.add('out', x, y + 1.02, 1.55, COL + 0.24, 0.06, 0.06, 0x566163);
          for (let i = 0; i < 17; i++) frame.add('out', x - COL / 2 - 0.08 + i * (COL + 0.16) / 16, y + 0.55, 1.55, 0.028, 0.95, 0.028, 0x465052);
          for (const e of [-1, 1]) { frame.add('out', x + e * (COL / 2 + 0.1), y + 1.02, 0.85, 0.05, 0.06, 1.4, 0x566163); for (let i = 1; i < 6; i++) frame.add('out', x + e * (COL / 2 + 0.1), y + 0.55, 0.12 + i * 0.24, 0.028, 0.95, 0.028, 0x465052); }
          const h = hash(f * 7 + c);
          if (h > 0.5) for (let p = 0; p < 3; p++) { // potted plants
            const px = x - 0.95 + p * 0.55, r = hash(f + p * 3 + c); frame.add('out', px, y + 0.19, 1.28, 0.3, 0.3, 0.3, 0x8a5138);
            for (let k = 0; k < 9; k++) frame.add('out', px + (hash(k + p) - 0.5) * 0.36, y + 0.42 + hash(k * 3 + p) * 0.4 * (0.6 + r), 1.28 + (hash(k * 5) - 0.5) * 0.3, 0.05, 0.3, 0.12, [0x4c6f42, 0x3c5a3a, 0x5f7f49][k % 3], hash(k) * 3, (hash(k * 7) - 0.5) * 1.5);
          } else if (h > 0.18) { // laundry
            frame.add('out', x, y + 2.35, 1.2, COL, 0.02, 0.02, 0xaaaaaa);
            for (let k = 0; k < 4; k++) frame.add('out', x - 0.95 + k * 0.6, y + 2.0 - hash(k + f) * 0.14, 1.2, 0.42, 0.62 + hash(k + f) * 0.28, 0.03, [0x8296a8, 0xa8685a, 0xc4bda8, 0x6a7f63, 0x9c86a0][(f + k * 3) % 5], (hash(k * 5 + f) - 0.5) * 0.4);
          }
        }
      }
    }
    for (const e of [-1, 1]) put(e * (HALF + 0.12), TOP / 2, -DEEP / 2, 0.3, TOP, DEEP + 0.4, 0x7d8583); // gable walls
    put(0, TOP + 0.1, -DEEP / 2, HALF * 2 + 0.7, 0.4, DEEP + 0.7, trim); put(0, TOP + 0.7, 0.1, HALF * 2 + 0.7, 0.9, 0.22);
    for (const e of [-1, 1]) put(e * (HALF + 0.24), TOP + 0.7, -DEEP / 2, 0.22, 0.9, DEEP + 0.5);
    put(0, TOP + 1.7, -3.6, 4.6, 2.6, 3.4, 0x858c87); // stair head
    put(0, 3.0, 1.3, WELL + 0.6, 0.18, 2.4, trim);
    const steel = new THREE.MeshLambertMaterial({ color: 0x2b3238 }), cyl = new THREE.CylinderGeometry(1, 1, 1, 24); this.outdoor = [steel];
    for (const [x, r, h] of [[-10.4, 1.15, 2.3], [-7.5, 0.95, 1.9], [10.6, 1.05, 2.1]]) { const m = new THREE.Mesh(cyl, steel); m.scale.set(r, h, r); m.position.set(x, TOP + 1.3 + h / 2, -2.6); this.scene.add(m); for (const s of [-1, 1]) put(x + s * r * 0.6, TOP + 0.7, -2.6, 0.12, 1.3, 1.4, 0x3a4143); }
    for (const [x, h] of [[4.4, 3.4], [5.1, 2.4], [-13.4, 2.8]]) { frame.add('out', x, TOP + h / 2, -1.4, 0.05, h, 0.05, 0x3a4143); for (let i = 0; i < 4; i++) frame.add('out', x, TOP + h - 0.2 - i * 0.26, -1.4, 1.05 - i * 0.16, 0.03, 0.03, 0x3a4143); }
    // Low houses around the tower fill the ground between it and the skyline.
    for (let i = 0; i < 46; i++) {
      const left = i % 2 ? 1 : -1, w = 5 + hash(i) * 7, h = 3 + hash(i + 3) * 8, z = -7 - hash(i + 5) * 24, x = left * (HALF + 5 + hash(i + 8) * 46), d = 5 + hash(i + 11) * 5;
      put(x, h / 2, z, w, h, d, [0x5f6a6c, 0x6d6460, 0x556064][i % 3]); put(x, h + 0.2, z, w + 0.3, 0.4, d + 0.3, 0x4a5254); if (i % 3 === 0) put(x + w * 0.2, h + 1, z, 1.6, 1.8, 1.6, 0x4a5254);
      for (let r = 0; r < Math.floor(h / 2.9); r++) for (let k = 0; k < Math.floor(w / 1.9); k++) frame.add(hash(i * 7 + r * 5 + k * 3) > 0.7 ? 'town' : 'out', x - w / 2 + 1.1 + k * 1.9, 1.7 + r * 2.9, z + d / 2 + 0.03, 1.0, 1.25, 0.05, hash(i * 7 + r * 5 + k * 3) > 0.7 ? (hash(k + i) > 0.4 ? 0xe0a35a : 0x9fc3c8) : 0x1b2225);
    }
    this.frame = frame; b.build(this.scene); frame.build(this.scene);
  }

  interiors(wood, concrete) {
    const w = this.walls = new Boxes(concrete, shadedBox(), 7), fl = this.floors = new Boxes(wood, shadedBox(), 2.6), b = this.goods = new Boxes();
    this.doors = []; this.lamps = []; this.blood = [];
    const stain = bloodTexture(), panel = new THREE.BoxGeometry(0.06, 2.15, 1.05); panel.translate(0, 1.075, -0.525);
    const papers = [0xb9a98b, 0x9fae9f, 0xb79b8f, 0x9aa7b4, 0xc2b79a, 0xa9a08f];
    for (let f = 0; f < FLOORS; f++) {
      const y = f * FL + 0.13;
      for (let u = 0; u < UNITS; u++) {
        const id = `${f}${u}`, a = u < 2 ? u * 2 : u * 2 + 1, x0 = wx(a), x1 = wx(a + 2), cx = (x0 + x1) / 2, wide = x1 - x0, s = f * 31 + u * 17, paper = papers[Math.floor(hash(s + 8) * 6)];
        fl.add(id, cx, y - 0.04, -DEEP / 2, wide, 0.08, DEEP, 0xb48f6d); w.add(id, cx, y + 1.45, -DEEP, wide, 2.95, 0.1, paper); w.add(id, cx, y + 2.98, -DEEP / 2, wide, 0.06, DEEP, 0xcfcabd);
        for (const [x, inner] of [[x0 + 0.05, u === 1 || u === 3 ? 1 : u === 2], [x1 - 0.05, u === 0 || u === 2 ? 1 : u === 1]]) {
          if (!inner) { w.add(id, x, y + 1.45, -DEEP / 2, 0.08, 2.95, DEEP, paper); continue; }
          const dz = doorZ(a + (x < cx ? 0 : 2)), back = dz - 0.55, front = dz + 0.53; // a doorway around dz
          w.add(id, x, y + 1.45, (back - DEEP) / 2, 0.08, 2.95, DEEP + back, paper); w.add(id, x, y + 1.45, front / 2, 0.08, 2.95, -front, paper); w.add(id, x, y + 2.6, dz, 0.08, 0.7, 1.12, paper);
        }
        this.furnish(b, id, x0, x1, y, s, u);
        const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
        lamp.position.set(cx, y + 2.5, -3.3); lamp.scale.set(5.2, 4.2, 1); this.scene.add(lamp); this.lamps.push({ f, u, s: lamp });
        const stainMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: stain, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
        stainMesh.position.set(cx + (hash(s + 3) - 0.5) * 2.2, y + 1.3, -DEEP + 0.07); stainMesh.visible = false; this.scene.add(stainMesh); this.blood.push({ f, u, m: stainMesh });
        const side = u < 2 ? a + 2 : a, hinge = new THREE.Group(), leaf = new THREE.Mesh(panel, new THREE.MeshLambertMaterial({ color: 0x6e5b4b })); // the door towards the stairs
        hinge.position.set(wx(side), y, doorZ(side) + 0.53); hinge.add(leaf); this.scene.add(hinge); this.doors.push({ f, u, col: side, hinge, leaf, open: 0 });
      }
      // Dog-leg stairs: up and back on the left, forward again on the right.
      const id = `${f}4`, st = 0x8d938e;
      w.add(id, 0, y + 1.45, -DEEP, WELL, 2.95, 0.1, 0xa8b0a6); w.add(id, 0, y - 0.04, STEPS / 2, WELL, 0.1, -STEPS, st);
      w.add(id, 0, y + 1.52, (STEPS - 2.84 - DEEP) / 2, WELL - 0.1, 0.12, DEEP + STEPS - 2.84, st);
      for (let i = 0; i < 9; i++) { const z = STEPS - 0.16 - i * 0.32; w.add(id, -FLIGHT, y + (i + 0.5) * 0.17, z, WELL / 2 - 0.1, 0.17, 0.36, st); w.add(id, FLIGHT, y + 3.1 - (i + 0.5) * 0.17, z, WELL / 2 - 0.1, 0.17, 0.36, st); }
      b.add(id, -0.02, y + 1.25, STEPS - 1.4, 0.05, 0.05, 2.8, 0x4a5455); b.add(id, 0, y + 2.75, 0.1 - DEEP, 0.5, 0.1, 0.05, 0xffffff, 0, 0, 1);
    }
    w.build(this.scene); fl.build(this.scene); b.build(this.scene);
    // Barricade: barrier f chokes the lower flight that leads up to floor f. Pieces appear as it grows.
    this.heaps = Array.from({ length: FLOORS }, (_, f) => {
      const g = new THREE.Group(), mats = HEAP.map((c) => new THREE.MeshLambertMaterial({ color: c, map: wood })), box = new THREE.BoxGeometry(1, 1, 1);
      for (let i = 0; i < 26; i++) {
        const row = Math.floor(i / 4), m = new THREE.Mesh(box, mats[(i + f) % 5]), h = hash(i * 3 + f);
        m.scale.set(0.5 + hash(i + f * 5) * 0.4, 0.34 + h * 0.3, 0.45 + hash(i * 5) * 0.4); m.position.set(-2.25 + (i % 4) * 0.58 + (row % 2) * 0.12, 0.3 + row * 0.42, STEPS - 0.1 - (i % 3 === 1 ? 0.3 : 0) - hash(i * 9 + f) * 0.3);
        m.rotation.set((hash(i) - 0.5) * 0.3, (hash(i * 7 + f) - 0.5) * 0.8, (hash(i * 11 + f) - 0.5) * 0.45); g.add(m);
        if (i % 4 === 1) for (const [lx, lz] of [[-0.42, -0.4], [0.42, -0.4], [-0.42, 0.4], [0.42, 0.4]]) { const l = new THREE.Mesh(box, mats[0]); l.scale.set(0.08, 1.5, 0.1); l.position.set(lx, 0.9, lz); m.add(l); } // an upturned table
      }
      g.position.y = (f - 1) * FL + 0.13; g.userData.mats = mats; this.scene.add(g); return g;
    });
  }

  furnish(b, id, x0, x1, y, s, u) {
    const back = 6 - DEEP, add = (x, h, z, w, t, d, c, ry = 0, glow = 0) => b.add(id, x, y + h, z < -4 ? z + back : z, w, t, d, new THREE.Color(c).offsetHSL(0, -0.1, 0), ry, 0, glow), wide = x1 - x0;
    const cloth = [0x6f7f8c, 0x94614f, 0x6f8060, 0x8b7a5a, 0x7b6480][Math.floor(hash(s + 1) * 5)], woodC = [0x7d573a, 0x5d4331, 0x97734e][Math.floor(hash(s + 2) * 3)], flip = hash(s + 4) > 0.5;
    const X = (v) => (flip ? x1 - v : x0 + v);
    // Bed or sofa, along the back wall.
    if (hash(s) > 0.45) {
      add(X(1.35), 0.24, -5.2, 2.1, 0.32, 1.35, woodC); add(X(1.35), 0.47, -5.2, 2.0, 0.2, 1.28, 0xd8d2c4); add(X(1.65), 0.55, -5.2, 1.4, 0.14, 1.34, cloth); add(X(0.6), 0.63, -5.2, 0.42, 0.14, 0.85, 0xeae6da); add(X(0.28), 0.65, -5.2, 0.08, 0.95, 1.4, woodC);
    } else {
      add(X(1.4), 0.26, -5.3, 1.9, 0.34, 0.85, cloth); add(X(1.4), 0.66, -5.68, 1.9, 0.6, 0.2, cloth); for (const e of [-1, 1]) { add(X(1.4) + e * 0.98, 0.42, -5.3, 0.18, 0.56, 0.9, cloth); add(X(1.4) + e * 0.45, 0.48, -5.26, 0.82, 0.13, 0.76, new THREE.Color(cloth).multiplyScalar(1.25)); }
      add(X(1.4), 0.32, -4.25, 1.0, 0.05, 0.55, woodC); for (const e of [-1, 1]) for (const d of [-0.2, 0.2]) add(X(1.4) + e * 0.44, 0.15, -4.25 + d, 0.05, 0.3, 0.05, woodC);
    }
    // Wardrobe or bookshelf.
    const q = X(wide - 0.75);
    if (hash(s + 5) > 0.45) { add(q, 1.05, -5.6, 1.15, 2.1, 0.6, woodC); add(q, 1.05, -5.29, 0.02, 2.0, 0.02, 0x2c2019); for (const e of [-0.09, 0.09]) add(q + e, 1.05, -5.27, 0.03, 0.18, 0.03, 0xc8b88a); } else {
      add(q, 1.0, -5.86, 1.2, 2.0, 0.05, new THREE.Color(woodC).multiplyScalar(0.6)); for (let r = 0; r < 5; r++) { add(q, 0.06 + r * 0.48, -5.66, 1.2, 0.05, 0.38, woodC); if (r < 4) for (let k = 0; k < 9; k++) if (hash(k + r * 9 + s) > 0.22) add(q - 0.5 + k * 0.12, 0.24 + r * 0.48, -5.64, 0.085, 0.24 + hash(k * 3 + s + r) * 0.12, 0.24, [0x9c4a3c, 0x4d6a80, 0xb99a58, 0x5a7355, 0xc9c1ad][Math.floor(hash(k + r + s) * 5)]); }
      for (const e of [-0.6, 0.6]) add(q + e, 1, -5.66, 0.05, 2.0, 0.38, woodC);
    }
    // Table with chairs, or a television on a low cabinet.
    if (hash(s + 6) > 0.5) {
      const tx = X(wide - 1.5), tz = -4.35; add(tx, 0.74, tz, 1.25, 0.05, 0.75, woodC); for (const e of [-0.56, 0.56]) for (const d of [-0.32, 0.32]) add(tx + e, 0.37, tz + d, 0.06, 0.74, 0.06, woodC);
      for (const e of [-0.9, 0.9]) { add(tx + e, 0.44, tz, 0.42, 0.05, 0.42, woodC); add(tx + e * 1.22, 0.7, tz, 0.05, 0.55, 0.4, woodC); for (const d of [-0.17, 0.17]) { add(tx + e * 0.82, 0.22, tz + d, 0.04, 0.44, 0.04, woodC); add(tx + e * 1.2, 0.22, tz + d, 0.04, 0.44, 0.04, woodC); } }
      add(tx - 0.2, 0.8, tz, 0.22, 0.07, 0.22, 0xe5e0d2); add(tx + 0.25, 0.86, tz + 0.1, 0.09, 0.2, 0.09, 0x6fa0a0);
    } else { const tx = X(3.1); add(tx, 0.24, -5.65, 1.4, 0.42, 0.45, woodC); add(tx, 0.86, -5.7, 1.05, 0.64, 0.07, 0x101416); add(tx, 0.86, -5.65, 0.98, 0.56, 0.02, 0x86b6c8, 0, hash(s + 9) > 0.4 ? 1 : 0); }
    for (let k = 0; k < 2; k++) { const px = X(1.2 + k * 1.5), pw = 0.45 + hash(s + k) * 0.35; add(px, 1.85, -5.93, pw + 0.08, 0.5, 0.04, 0x3a2b20); add(px, 1.85, -5.9, pw, 0.42, 0.02, [0xb7a27c, 0x7d95a0, 0xa57262][(s + k) % 3]); }
    add((x0 + x1) / 2, 2.72, -3.3, 0.03, 0.45, 0.03, 0x222222); add((x0 + x1) / 2, 2.46, -3.3, 0.34, 0.16, 0.34, 0xffe2b0, 0, 1);
    add((x0 + x1) / 2, 0.02, -3.9, 3, 0.02, 1.9, new THREE.Color(cloth).multiplyScalar(0.8)); // rug
    const windows = u === 0 ? [1] : u === 3 ? [0] : [0, 1];
    for (const c of windows) if (hash(s + c * 3 + 7) > 0.35) for (const e of hash(s + c) > 0.5 ? [-1, 1] : [-1]) for (let k = 0; k < 5; k++) add(x0 + COL * (c + 0.5) + e * (COL / 2 - 0.36 - k * 0.1), 1.45, -0.3 - (k % 2) * 0.05, 0.11, 2.35, 0.04, new THREE.Color(cloth).offsetHSL(0.05, -0.1, 0.14 - (k % 2) * 0.1));
  }

  ground(concrete) {
    const road = concrete.clone(); road.repeat.set(28, 12); road.needsUpdate = true; const path = concrete.clone(); path.repeat.set(50, 1.25); path.needsUpdate = true;
    const plane = (w, d, x, y, z, c, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color: c, map: map ?? null })); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); this.scene.add(m); this.outdoor.push(m.material); return m; };
    plane(200, 60, 0, -0.02, 20, 0x14181b, road); plane(200, 5, 0, 0.05, 2.7, 0x33393a, path); plane(260, 24, 0, -0.05, -18, 0x0b0f12);
    for (let i = -9; i < 10; i++) plane(2.2, 0.16, i * 5, 0.0, 12, 0x6a6650);
    this.shine = [];
    const pole = new THREE.CylinderGeometry(0.07, 0.1, 6, 8), steel = this.outdoor[0];
    for (const x of [-21, -7.5, 8.5, 22]) {
      const m = new THREE.Mesh(pole, steel); m.position.set(x, 3, 5.4); this.scene.add(m); const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.5), steel); arm.position.set(x, 6, 6.1); this.scene.add(arm);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xffc27a, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(x, 5.9, 6.8); s.scale.set(7, 7, 1); this.scene.add(s); this.shine.push(s);
      const p = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ map: this.glow, color: 0x9a6a36, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.07, 7); this.scene.add(p); this.shine.push(p);
    }
    // Parked cars: a real side profile, extruded.
    const side = new THREE.Shape(); side.moveTo(-2.1, 0.35); side.lineTo(-2.12, 0.78); side.quadraticCurveTo(-2.05, 0.95, -1.5, 0.98); side.quadraticCurveTo(-1.0, 1.42, -0.55, 1.46); side.lineTo(0.45, 1.46); side.quadraticCurveTo(0.8, 1.42, 1.25, 0.98); side.quadraticCurveTo(2.0, 0.9, 2.12, 0.7); side.lineTo(2.12, 0.35);
    const glass = new THREE.Shape(); glass.moveTo(-1.3, 1.0); glass.quadraticCurveTo(-0.95, 1.34, -0.52, 1.38); glass.lineTo(0.42, 1.38); glass.quadraticCurveTo(0.7, 1.32, 1.02, 1.0);
    const bodyG = new THREE.ExtrudeGeometry(side, { depth: 1.55, bevelSize: 0.08, bevelThickness: 0.1, bevelSegments: 3, curveSegments: 8 }), glassG = new THREE.ExtrudeGeometry(glass, { depth: 1.72, bevelEnabled: false }), wheel = new THREE.CylinderGeometry(0.33, 0.33, 0.2, 20); wheel.rotateX(Math.PI / 2);
    const tyre = new THREE.MeshLambertMaterial({ color: 0x0a0b0c }), pane = new THREE.MeshLambertMaterial({ color: 0x0c1318 }); this.outdoor.push(tyre, pane);
    for (const [x, z, c, r] of [[-15, 8.6, 0x3a4c56, 0.05], [-9.4, 9, 0x5b3630, -0.04], [12.4, 8.8, 0x51565c, 0.03], [17.6, 13, 0x6c6a5c, 2.7]]) {
      const g = new THREE.Group(), paint = new THREE.MeshLambertMaterial({ color: c }); this.outdoor.push(paint); g.add(new THREE.Mesh(bodyG, paint)); const w = new THREE.Mesh(glassG, pane); w.position.z = -0.085; g.add(w);
      for (const wx2 of [-1.35, 1.35]) for (const wz of [0, 1.55]) { const t = new THREE.Mesh(wheel, tyre); t.position.set(wx2, 0.33, wz); g.add(t); }
      g.position.set(x, 0, z); g.rotation.y = r; this.scene.add(g);
    }
    this.booth();
    for (const m of this.outdoor) m.userData.base = m.color.clone();
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0xff4a34, blending: THREE.AdditiveBlending, depthWrite: false })); this.flare.position.set(17, 0.8, 7); this.flare.visible = false; this.scene.add(this.flare);
    this.flareLight = new THREE.PointLight(0xff3a28, 0, 60, 1.4); this.flareLight.position.set(17, 1.4, 7); this.scene.add(this.flareLight);
    this.badges = []; { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 32; g.fillStyle = '#fff'; g.arc(16, 16, 13, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#1a1206'; g.stroke(); this.dot = new THREE.CanvasTexture(c); }
    this.candle = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: 0x9fc4d8, blending: THREE.AdditiveBlending, depthWrite: false })); this.candle.scale.set(0.9, 0.9, 1); this.scene.add(this.candle); // Duy's phone, once the power is gone
  }

  /** The guard's room beside the entrance: a small lit cabin with glass on three sides. */
  booth() {
    const { x, z, w, d, h } = BOOTH, g = new THREE.Group(), box = (bx, by, bz, bw, bh, bd, c, lit) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), lit ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshLambertMaterial({ color: c })); m.position.set(bx, by, bz); g.add(m); if (!lit) this.outdoor.push(m.material); return m;
    };
    box(0, 0.45, -d / 2, w, 0.9, 0.08, 0x5f7f86); box(0, h / 2, -d / 2, w, h, 0.05, 0x86938f); box(0, 0.45, d / 2, w, 0.9, 0.08, 0x5f7f86); box(-w / 2, 0.45, 0, 0.08, 0.9, d, 0x5f7f86); // low walls
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) box(cx * w / 2, h / 2, cz * d / 2, 0.1, h, 0.1, 0xb9c2bd);
    box(0, h, 0, w + 0.4, 0.12, d + 0.4, 0x7a8a8a); box(-0.55, 0.8, 0.45, 0.9, 0.06, 0.6, 0x6d5138);
    this.boothLamp = box(0, h - 0.1, 0, 0.8, 0.05, 0.3, 0xffe9b8, true);
    this.boothDoor = new THREE.Group(); const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, h - 0.15, d - 0.15), new THREE.MeshLambertMaterial({ color: 0x9fb4b6, transparent: true, opacity: 0.55 })); leaf.position.y = (h - 0.15) / 2; this.boothDoor.add(leaf); this.boothDoor.position.set(w / 2, 0, 0); g.add(this.boothDoor); this.outdoor.push(leaf.material);
    const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 256; c.height = 64; k.fillStyle = '#1d3f6b'; k.fillRect(0, 0, 256, 64); k.fillStyle = '#fff'; k.font = 'bold 44px sans-serif'; k.textAlign = 'center'; k.fillText('BẢO VỆ', 128, 48);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshLambertMaterial({ map })); sign.position.set(0, h + 0.27, d / 2 + 0.15); g.add(sign); this.outdoor.push(sign.material);
    g.position.set(x, 0.05, z); this.scene.add(g);
    const pool = (px, pz, r, col, add) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ map: this.glow, color: col, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })); m.rotation.x = -Math.PI / 2; m.position.set(px, 0.09, pz); this.scene.add(m); return m; };
    this.boothPool = pool(x + 1.6, z + 1.2, 5.5, 0x9a7a48, true); this.guardBlood = pool(-3.6, 4.1, 1.3, 0x4a0505, false);
  }

  /** The night begins: they come down the street and take the guard. */
  stage(t, dt) {
    const light = new THREE.Color(0.86, 0.78, 0.66), broke = t > BREAK;
    for (const a of intro(t)) this.people.show(a.id, { ...a, y: 0.06 + (a.fall ?? 0) * 0.16, type: 'walker', look: a.guard ? 'guard' : bodyOf(a.seed), light, dt: Math.max(dt, 0.001) });
    const hit = t > 5.2 && !broke ? Math.max(0, Math.sin(t * 9)) ** 6 * 0.1 : 0;
    this.boothDoor.rotation.z = broke ? -Math.min(1.53, (t - BREAK) * 6) : -hit;
    this.boothLamp.material.color.set(broke && hash(Math.floor(t * 9)) > 0.6 ? 0x5a4a30 : 0xffe9b8);
    this.guardBlood.visible = t > FALL; this.guardBlood.scale.setScalar(Math.min(1, 0.25 + (t - FALL) * 0.14));
  }

  // -------------------------------------------------------------------- camera
  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(this.slow > 40 ? 1 : 2, devicePixelRatio || 1);
    this.vw = r.width || innerWidth; this.vh = r.height || innerHeight; this.d = d;
    this.renderer.setPixelRatio(d); this.renderer.setSize(this.vw, this.vh, false);
    this.lensEl.width = Math.round(this.vw * d); this.lensEl.height = Math.round(this.vh * d); this.lensDrawn = false;
  }
  baseScale() { return Math.min(this.vw / (HALF * 2 * S + 90), this.vh / H); }
  lens() { const r = Math.min(this.vh * 0.4, this.vw * 0.36); return { r, off: Math.min(0.62, (this.vw / 2 - r) / r) }; }
  scale() { const a = this.baseScale(), b = this.lens().r / 84; return a + (b - a) * this.zoom; }
  target() { return { f: Math.floor((GROUND - this.look.y) / FH), x: colOf((this.look.x - W / 2) / S) }; }
  move(dx, dy) { this.look.x = clamp(this.look.x + dx, W / 2 - HALF * S - 120, W / 2 + HALF * S + 120); this.look.y = clamp(this.look.y + dy, 90, GROUND + 10); }

  aim() {
    const k = this.zoom, s = this.scale(), rest = 455;
    const x = (800 + (this.look.x - 800) * k - 800) / S, y = (GROUND - (rest + (this.look.y - rest) * k)) / S;
    const at = new THREE.Vector3(x, y, 0), dist = EYE.distanceTo(at);
    this.camera.position.copy(EYE); this.camera.aspect = this.vw / this.vh;
    this.camera.fov = 2 * Math.atan(this.vh / (s * S) / 2 / dist) * 180 / Math.PI;
    this.camera.lookAt(at); this.camera.updateProjectionMatrix(); this.focus = at;
  }

  // ---------------------------------------------------------------------- live
  draw(tower, dt, { power = true, speed = 1, now = 1320, friend = true, calling = false, story = null } = {}) {
    if (dt > 0.05) this.slow++; else this.slow = Math.max(0, this.slow - 0.1);
    if (this.slow > 40 && this.d > 1) this.resize(); // a weak graphics card gets fewer pixels
    this.t += dt; const t = this.t, go = dt * (speed || 0);
    this.zoom += ((this.binoculars ? 1 : 0) - this.zoom) * Math.min(1, dt * 9);
    this.power += ((power ? 1 : 0) - this.power) * Math.min(1, dt * 14); if (Math.abs(this.power - (power ? 1 : 0)) < 0.004) this.power = power ? 1 : 0;
    const dawn = clamp((now - 28 * 60) / 120, 0, 1), P = this.power;
    this.aim();

    // Outdoors: moonlight, then the first grey of morning.
    const night = new THREE.Color(0.42, 0.45, 0.5).multiplyScalar(0.42 + 0.58 * P).lerp(new THREE.Color(0.95, 0.84, 0.82), dawn * 0.85);
    const nightKey = `${P.toFixed(2)}|${dawn.toFixed(3)}`;
    if (this.nightKey !== nightKey) {
      this.nightKey = nightKey; this.facade.light('out', night); this.frame.light('out', night); this.frame.light('town', new THREE.Color(0.03, 0.045, 0.07).lerp(new THREE.Color(0.8, 0.8, 0.8), P));
      for (const m of this.outdoor) m.color.copy(m.userData.base).multiplyScalar(0.35 + 0.2 * P + dawn * 1.2);
    }
    this.cityLit.material.opacity = P; this.sky.material.opacity = dawn * 0.3;
    for (const s of this.shine) s.material.opacity = P * (1 - dawn * 0.7) * 0.8;
    const lure = tower.lure > 0; this.flare.visible = lure;
    if (lure) { const a = 1 + Math.sin(t * 17) * 0.1 + Math.sin(t * 41) * 0.07; this.flare.scale.set(11 * a, 11 * a, 1); this.flareLight.intensity = 420 * a; } else this.flareLight.intensity = 0;

    // Who is where decides which lamps are on.
    const people = tower.people.filter(alive), dead = Array.from({ length: FLOORS }, () => Array(UNITS).fill(0)), folk = Array.from({ length: FLOORS }, () => Array(UNITS).fill(0));
    for (const z of tower.zombies) { const u = unitOf(z.x); if (u >= 0) dead[z.f][u]++; }
    for (const p of people) { const u = unitOf(p.x); if (u >= 0) folk[p.f][u]++; }
    const off = UNLIT.clone().lerp(MOON, 0.35 + this.zoom * 0.5).lerp(new THREE.Color(0.3, 0.29, 0.31), dawn * 0.7);
    for (let f = 0; f < FLOORS; f++) for (let u = 0; u <= UNITS; u++) {
      const r = this.rooms[f][u]; let want = u === UNITS ? 0.55 : r.on && !(dead[f][u] && !folk[f][u]) ? 1 : 0;
      if (friend && f === 7 && u === 1) want = 1;
      if (u < UNITS && dead[f][u] && folk[f][u]) want *= hash(Math.floor(t * 9) + f * 4 + u) > 0.45 ? 1 : 0.3; // a struggle knocks the lamp about
      want *= P; // no power, no lamps: every window goes black
      const a = r.a < 0 ? want : r.a + (want - r.a) * Math.min(1, dt * 9), key = `${a.toFixed(2)}${off.r.toFixed(3)}`;
      r.a = a; if (key === r.key) continue; r.key = key;
      const tone = u === UNITS ? STAIRLIGHT : r.warm ? WARM : COOL; r.color.copy(tone).multiplyScalar(a * 0.92).add(off);
      const id = `${f}${u}`; for (const b of [this.walls, this.floors, this.goods]) b.light(id, r.color, a);
    }
    for (const l of this.lamps) { const r = this.rooms[l.f][l.u]; l.s.visible = r.a > 0.03; l.s.material.opacity = r.a * 0.3; l.s.material.color.copy(r.warm ? WARM : COOL); }
    for (const b of this.blood) { b.m.visible = tower.doors[b.f][b.u] <= 0 || (dead[b.f][b.u] > 0 && !folk[b.f][b.u]); if (b.m.visible) b.m.material.color.copy(this.rooms[b.f][b.u].color).multiplyScalar(1.3); }
    for (let f = 0; f < FLOORS; f++) { const g = this.heaps[f], n = Math.ceil(tower.barrier[f] / 9); g.visible = n > 0 && f > 0; const hit = tower.zombies.some((z) => z.act === 'bash' && z.gate === f) ? Math.max(0, Math.sin(this.people.tick * 0.12 + f)) ** 6 : 0; g.position.x = hit * 0.035; g.rotation.z = -hit * 0.012; g.children.forEach((m, i) => { m.visible = i < n * 2; }); if (n) g.userData.mats.forEach((m, i) => m.color.set(HEAP[i]).multiply(this.rooms[Math.max(0, f - 1)][4].color).multiplyScalar(1.7)); }

    const passing = [], light = new THREE.Color(), ranks = new Map(), ctx = { ranks, at: (id) => this.motion.get(id), wall: (f) => tower.barrier[f] > 0 }, bitten = new Map();
    for (const z of tower.zombies) if (z.act === 'attack') bitten.set(z.prey, z.id);
    const place = (id, seed, goal, from) => { this.motion.step(id, seed, goal, go, from); return goal; };
    const body = (id, seed, goal, o) => {
      const p = this.motion.get(id), u = unitOf(p.col);
      light.copy(this.rooms[clamp(Math.round(p.f), 0, 8)][u < 0 ? 4 : u].color).multiplyScalar(0.62); light.r += 0.02; light.g += 0.024; light.b += 0.034;
      let yaw = goal.face ?? (hash(seed) - 0.5) * 2.2;
      if (p.going && p.yaw !== null) yaw = p.yaw; else if (goal.look) yaw = Math.atan2((goal.look.X ?? goal.look.x) - p.X, (goal.look.Z ?? goal.look.z) - p.Z);
      if (p.moving) passing.push(p);
      if (goal.act) o.act = goal.act;
      if (goal.look?.id !== undefined && !p.going && ['attack', 'fight'].includes(o.act) && Math.hypot(goal.look.X - p.X, goal.look.y - p.y, goal.look.Z - p.Z) > (o.zombie ? 3.2 : 1.8)) o.act = o.zombie ? 'idle' : 'cower'; // nobody swings at thin air
      return this.people.show(id, { x: p.X, y: p.y, z: p.Z, yaw, moving: p.going, v: p.speed, light, dt: Math.max(dt, 0.001), ...o });
    };
    // Everyone takes a step, the crowd sorts itself out, and only then are they drawn.
    if (Math.abs(now - this.clock) > 1.5) this.motion.all.clear(); // you looked away for a while: they are where they are
    this.clock = now; const goals = new Map();
    const siege = new Set(tower.zombies.filter((z) => z.act === 'bash' && z.door !== undefined).map((z) => z.f * 4 + z.door)); // doors being broken down right now
    const threat = new Set(tower.zombies.map((z) => z.f)); // floors with a zombie on them
    const acts = new Map(), undead = tower.zombies.map((z) => this.motion.get(z.id)), living = people.map((p) => this.motion.get(p.id));
    for (const p of people) { const m = this.motion.get(p.id), goal = personGoal(p, ctx); if (m) m.busy = !!p.work; let act = fear(m, goal, p.act, undead, living);
      if (m) act = p.work ? pairUp(m, p, goal, act, ctx) : hosted(m, goal, act);
      if (siege.has(p.f * 4 + p.u) && ['idle', 'look', 'talk'].includes(act)) act = 'cower';
      if (p.key === 'duy' && p.work) { if (calling && !m?.going && !['fight', 'cower'].includes(act)) act = 'phone'; } else if (p.key === 'duy') act = this.routine.apply(go, m, p, goal, act, living.filter((q) => q?.calm), { watched: this.binoculars, calling, danger: threat.has(p.f), sick: p.state === 'bitten' });
      acts.set(p.id, act); goals.set(p.id, place(p.id, p.look, goal)); }
    for (const z of tower.zombies) goals.set(z.id, place(z.id, z.look, zombieGoal(z, ctx, paceOf(z, now)), z.was));
    this.motion.crowd(go);
    this.friend = null; let duy = null, badges = 0;
    for (const p of people) {
      let act = acts.get(p.id); if (['idle', 'look', 'talk'].includes(act) && threat.has(p.f)) act = 'cower';
      const goal = goals.get(p.id), foe = bitten.has(p.id) && this.motion.get(bitten.get(p.id)); if (foe) goal.look ??= foe;
      if (act === 'fight' && !goal.look) act = 'cower';
      const isDuy = p.key === 'duy', m = this.motion.get(p.id);
      const c = body(p.id, p.look, goal, { act, look: bodyOf(p.look, p.key), sick: p.state === 'bitten' }); if (isDuy) duy = c;
      if (isDuy) this.mark(m, act);
      if (p.team && !isDuy && this.zoom > 0.3) this.badge(m, badges++);
    }
    for (const z of tower.zombies) {
      const goal = goals.get(z.id), act = hungerFor(this.motion.get(z.id), goal, z.act, living);
      body(z.id, z.look, goal, { act, zombie: true, type: z.type, look: bodyOf(z.look, z.from) });
      if (z.from === 'duy') this.mark(this.motion.get(z.id), 'zombie');
    }
    this.badges.forEach((b, i) => { b.visible = i < badges; });
    this.candle.visible = !!duy && P < 0.5; if (duy) { this.candle.position.copy(duy.holder.position); this.candle.position.y += 1.25; this.candle.position.z += 0.35; this.candle.material.opacity = 0.34 + Math.sin(t * 3) * 0.04; if (P < 0.5) duy.material.color.addScalar(0.05); }
    if (story !== null) this.stage(story, dt); else { this.boothDoor.rotation.z = -1.53; this.boothLamp.material.color.set(P > 0.5 ? 0xffe9b8 : 0x15120c); this.guardBlood.visible = true; this.guardBlood.scale.setScalar(1); }
    this.boothPool.material.opacity = P * (story !== null ? 1 : 0.45);
    for (const z of this.street) {
      if (story !== null) break; // the street is still empty when it starts
      const goal = lure ? 15 : z.dir * 99; z.x += Math.sign(goal - z.x) * (Math.abs(goal - z.x) > 1 ? 1 : 0) * go * 0.45; if (Math.abs(z.x) > 26) z.dir = -Math.sign(z.x);
      const moving = Math.abs(goal - z.x) > 1; light.setRGB(0.12, 0.125, 0.14).multiplyScalar(0.6 + P * 0.9 + dawn * 2);
      this.people.show(z.id, { x: z.x, y: 0.02, z: z.z, yaw: Math.sign(goal - z.x) * Math.PI / 2, act: 'shamble', moving, v: 0.45, zombie: true, type: 'walker', look: z.id === -8 ? 'guard' : bodyOf(z.seed), light, dt: Math.max(dt, 0.001) });
    }
    this.people.update(go, this.zoom > 0.3 ? (v) => Math.abs(v.x - this.focus.x) < 8 && Math.abs(v.y - this.focus.y) < 7 : null);

    for (const d of this.doors) { // swings for whoever passes, lies on the floor once it is broken
      const broken = tower.doors[d.f][d.u] <= 0, pass = passing.some((p) => Math.abs(p.f - d.f) < 0.05 && Math.abs(p.col - d.col) < 0.45);
      d.open += ((broken || pass ? 1 : 0) - d.open) * Math.min(1, dt * 6); const jolt = !broken && siege.has(d.f * 4 + d.u) ? Math.max(0, Math.sin(t * 9 + d.f)) ** 6 * 0.09 : 0; // it jumps in its frame at every blow
      const side = d.u < 2 ? 1 : -1; if (broken) d.hinge.rotation.set(0, 0, side * d.open * 1.52); /* flat on the floor of the flat */ else d.hinge.rotation.set(0, side * (d.open * 1.45 + jolt), 0);
      d.leaf.material.color.set(0x6e5b4b).multiply(this.rooms[d.f][d.u].color).multiplyScalar(0.75);
    }
    this.renderer.render(this.scene, this.camera); this.hold = line(tower);
    this.drawLens();
  }

  /** A small yellow dot over somebody on Duy's team. */
  badge(p, i) {
    let b = this.badges[i]; if (!b) { b = this.badges[i] = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xf2b04a, depthTest: false, transparent: true })); this.scene.add(b); }
    b.scale.setScalar(0.13); b.position.set(p.X, p.y + 2, p.Z);
  }

  /** Remember where the friend is on screen, for the marker drawn over the picture. */
  mark(p, act) {
    const v = new THREE.Vector3(p.X, p.y + 2.05, p.Z).project(this.camera);
    this.friend = { x: (v.x + 1) / 2 * this.vw, y: (1 - v.y) / 2 * this.vh, f: Math.round(p.f), stairs: Math.abs(p.f - Math.round(p.f)) > 0.02, moving: p.going, v: p.speed, act };
  }

  drawLens() {
    const k = this.zoom, show = k > 0.45; this.lensEl.hidden = !show; if (!show || this.lensDrawn) return; this.lensDrawn = true;
    const { g, d } = this, { r: lr, off } = this.lens(), r = lr * d, w = this.lensEl.width, h = this.lensEl.height, mx = w / 2, my = h / 2;
    g.clearRect(0, 0, w, h); g.fillStyle = '#04070a'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out'; g.filter = `blur(${3 * d}px)`; g.beginPath(); g.arc(mx - r * off, my, r, 0, 7); g.fill(); g.beginPath(); g.arc(mx + r * off, my, r, 0, 7); g.fill(); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
    const v = g.createRadialGradient(mx, my, r * 0.8, mx, my, r * 1.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(230,240,230,.4)'; g.lineWidth = d; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(mx + a * 5 * d, my + b * 5 * d); g.lineTo(mx + a * 14 * d, my + b * 14 * d); } g.stroke();
  }
}
