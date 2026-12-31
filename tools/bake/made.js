// Things nobody has given away as a model, built here from their measured drawings: the Flammenwerfer 41 with its later, shorter
// gun, and the 8 cm Granatwerfer 34. Metres throughout. bake.js treats them like any downloaded model.
import * as THREE from 'three';
import { MOUTH, UP } from '../../js/sim/drill.js';

const V = (a) => new THREE.Vector3(...a), noise = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise that repeats after n cells. */
const cloud = (x, y, n) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), q = (a, b) => noise(((i + a) % n + n) % n, ((j + b) % n + n) % n); return (q(0, 0) * (1 - u) + q(1, 0) * u) * (1 - v) + (q(0, 1) * (1 - u) + q(1, 1) * u) * v; };
/** Paint on metal: base colour, what shows where it is worn off, how worn it is. */
function paint(name, base, bare, worn, weave = 0) {
  const n = 256, c = new OffscreenCanvas(n, n), g = c.getContext('2d'), d = g.createImageData(n, n), p = d.data;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = cloud(x / 32, y / 32, 8), b = cloud(x / 8, y / 8, 32), f = noise(x, y), dirt = 0.8 + 0.3 * a + 0.08 * b, chip = cloud(x / 4, y / 4, 64) * 0.45 + b * 0.35 + a * 0.2 + f * 0.1 > 1.03 - worn ? 1 : 0, w = weave ? 0.8 + 0.2 * (((x >> 1) + (y >> 1)) % 2) : 1, o = (y * n + x) * 4;
    for (let k = 0; k < 3; k++) p[o + k] = Math.min(255, (chip ? bare[k] * (0.8 + 0.4 * f) : base[k] * dirt * (0.96 + 0.08 * f)) * w); p[o + 3] = 255;
  }
  g.putImageData(d, 0, 0); const m = new THREE.MeshStandardMaterial({ name }); m.map = new THREE.Texture(c); return m;
}
const MATS = {
  sand: () => paint('sand', [139, 124, 82], [70, 66, 60], 0.2), grey: () => paint('grey', [79, 86, 78], [96, 96, 92], 0.18), steel: () => paint('steel', [76, 76, 72], [128, 124, 116], 0.16), rubber: () => paint('rubber', [36, 34, 32], [70, 66, 58], 0.06, 1), web: () => paint('web', [112, 104, 78], [80, 74, 56], 0.1, 1), brass: () => paint('brass', [150, 122, 62], [96, 78, 44], 0.15), bore: () => paint('bore', [16, 15, 14], [22, 20, 18], 0),
};
/** Paint has the same grain on every piece, long or short: so many metres to one picture. */
const GRAIN = 0.36, grain = (g, f) => { const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) { const [a, b] = f(u.getX(i), u.getY(i), i, p); u.setXY(i, a / GRAIN, b / GRAIN); } return g; };
class Shop {
  constructor() { this.group = new THREE.Group(); this.mats = {}; }
  add(geo, mat, name = '') { const m = new THREE.Mesh(geo, (this.mats[mat] ||= MATS[mat]())); m.name = name || mat; this.group.add(m); return m; }
  /** A round bar from a to b; `r2`: the radius at b. */
  bar(a, b, r, mat, { r2 = r, seg = 14, open = false, name = '' } = {}) { const p = V(a), q = V(b), l = p.distanceTo(q), g = grain(new THREE.CylinderGeometry(r2, r, l, seg, 1, open), (u, v) => [u * Math.PI * 2 * r, v * l]); const m = this.add(g, mat, name); m.position.copy(p).lerp(q, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()); return m; }
  /** Turned on a lathe along a to b: `line` is [how far along, radius] in metres. */
  turn(a, b, line, mat, seg = 20) { const p = V(a), d = V(b).sub(p).normalize(), w = Math.max(...line.map((q) => q[1])), g = grain(new THREE.LatheGeometry(line.map(([y, r]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg), (u, v, i, q) => [u * Math.PI * 2 * w, q.getY(i) + Math.hypot(q.getX(i), q.getZ(i)) * 0.5]); const m = this.add(g, mat); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); return m; }
  box(at, size, mat, rot = [0, 0, 0]) { const [x, y, z] = size, m = this.add(grain(new THREE.BoxGeometry(x, y, z), (u, v, i) => (i < 8 ? [u * z, v * y] : i < 16 ? [u * x, v * z] : [u * x, v * y])), mat); m.position.set(...at); m.rotation.set(...rot); return m; }
  /** A pipe or a hose through the given points. */
  pipe(pts, r, mat, { steps = 24, seg = 8, name = '', closed = false } = {}) { const c = new THREE.CatmullRomCurve3(pts.map(V), closed, 'centripetal'), l = c.getLength(); return this.add(grain(new THREE.TubeGeometry(c, steps, r, seg, closed), (u, v) => [u * l, v * 0.12]), mat, name); }
  wheel(at, axis, r, mat = 'steel', spokes = 3) { const z = V(axis).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), z), t = this.add(new THREE.TorusGeometry(r, r * 0.13, 6, 18), mat); t.position.set(...at); t.quaternion.copy(q); for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2, e = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(q).add(V(at)); this.bar(at, e.toArray(), r * 0.08, mat, { seg: 6 }); } }
}

/** The gun of the FmW 41 as it was made from 1942 on: the fuel tube with its valve and trigger lever, ten blank cartridges in a
 * magazine above it, and the steel cover round both. In the hand's space: barrel along +z, the right hand near 0. */
export const REAR = -0.21;
export function flamer() {
  const s = new Shop();
  s.turn([0, 0, -0.18], [0, 0, 1], [[0, 0], [0, 0.017], [0.012, 0.017], [0.016, 0.024], [0.05, 0.024], [0.055, 0.02], [0.07, 0.018], [0.07, 0]], 'steel'); // valve body
  s.bar([0, 0, REAR], [0, 0, -0.175], 0.0145, 'brass', { seg: 6 }); s.bar([0, -0.018, -0.148], [0, -0.046, -0.148], 0.009, 'steel', { seg: 8 }); // union nut and the drain cock
  s.bar([0, 0, -0.112], [0, 0, 0.085], 0.0175, 'web'); s.bar([0, 0, 0.085], [0, 0, 0.62], 0.0105, 'sand', { seg: 12 }); // the grip is wound with webbing
  s.turn([0, 0, 0.083], [0, 0, 1], [[0, 0], [0, 0.021], [0.012, 0.021], [0.016, 0.012]], 'steel', 14);
  // the trigger lever lies along the top, hinged at the valve
  s.box([0, 0.028, -0.125], [0.018, 0.026, 0.022], 'steel'); s.box([0, 0.0335, -0.05], [0.013, 0.005, 0.15], 'steel', [-0.05, 0, 0]); s.box([0, 0.0345, 0.03], [0.013, 0.005, 0.02], 'steel', [-0.5, 0, 0]);
  // cover, with its row of holes, and the magazine that shows behind it
  s.turn([0, 0.012, 0.2], [0, 0, 1], [[0, 0.012], [0, 0.03], [0.006, 0.0325], [0.02, 0.0325], [0.022, 0.03], [0.36, 0.03], [0.362, 0.033], [0.385, 0.033], [0.39, 0.029], [0.42, 0.027], [0.425, 0.0235], [0.2, 0.0225], [0.2, 0]], 'sand', 18);
  s.bar([0, 0.034, 0.12], [0, 0.034, 0.21], 0.0095, 'steel', { seg: 10 }); s.bar([0, 0.034, 0.108], [0, 0.034, 0.122], 0.012, 'brass', { seg: 10 });
  for (let i = 0; i < 6; i++) for (const x of [-1, 1]) { const m = s.add(new THREE.CylinderGeometry(0.0062, 0.0062, 0.003, 8), 'bore'); m.position.set(x * 0.0297, 0.014, 0.3 + i * 0.042); m.rotation.z = Math.PI / 2; }
  s.bar([0, 0.004, 0.6], [0, 0.004, 0.632], 0.0085, 'bore', { seg: 10 }); s.bar([0, 0.026, 0.602], [0, 0.026, 0.63], 0.007, 'brass', { seg: 8 });
  return s.group;
}

/** Where the hose leaves the fuel tank, on the carrier's right, in the space of the back. */
export const COCK = [-0.232, 1.075, -0.292];
/** The load: a fuel tank 33 cm long and 18 thick, above it the nitrogen bottle, 33 long and 13 thick, both lying across the back
 * on a cloth-covered frame with two cradles. `hose`: points the hose passes on its way to the gun; bake.js makes it bend with him. */
export function pack(hose) {
  const s = new Shop(), F = [0, 1.075, -0.292], N = [0, 1.268, -0.262], Z = -0.172, end = (r, l) => { const e = 0.035; return [[0, 0], [0.001, r * 0.45], [0.012, r * 0.82], [e, r], [l - e, r], [l - 0.012, r * 0.82], [l - 0.001, r * 0.45], [l, 0]]; };
  s.turn([-0.165, F[1], F[2]], [1, F[1], F[2]], end(0.089, 0.33), 'sand', 26); s.turn([-0.165, N[1], N[2]], [1, N[1], N[2]], end(0.0635, 0.33), 'grey', 22);
  for (const x of [-0.105, 0.105]) { // cradles and the clasps that hold the tanks down
    for (const [c, r] of [[F, 0.0915], [N, 0.066]]) { const m = s.add(new THREE.CylinderGeometry(r, r, 0.026, 26, 1, false), 'steel'); m.position.set(x, c[1], c[2]); m.rotation.z = Math.PI / 2; s.box([x, c[1] + (c === F ? 0.02 : -0.01), c[2] - r - 0.004], [0.03, 0.045, 0.012], 'steel'); }
    s.bar([x, 1.0, Z], [x, 1.345, Z], 0.011, 'steel', { seg: 8 });
  }
  for (const y of [1.0, 1.345]) s.bar([-0.17, y, Z], [0.17, y, Z], 0.011, 'steel', { seg: 8 }); for (const x of [-0.17, 0.17]) s.bar([x, 1.0, Z], [x, 1.345, Z], 0.011, 'steel', { seg: 8 });
  s.box([0, 1.172, Z + 0.004], [0.33, 0.335, 0.016], 'web'); // the cloth over the frame
  // from the bottle down into the tank, with its hand wheel and gauge
  s.bar([-0.16, N[1], N[2]], [-0.205, N[1], N[2]], 0.015, 'brass', { seg: 8 }); s.wheel([-0.205, N[1] + 0.034, N[2]], [0, 1, 0], 0.02, 'steel', 3); s.bar([-0.2, N[1], N[2]], [-0.2, N[1] + 0.034, N[2]], 0.005, 'steel', { seg: 6 });
  s.pipe([[-0.205, N[1], N[2]], [-0.215, N[1] - 0.04, N[2] - 0.004], [-0.21, F[1] + 0.1, F[2] - 0.004], [-0.165, F[1] + 0.055, F[2]]], 0.0065, 'brass', { steps: 14, seg: 6 });
  s.bar([0.16, N[1], N[2]], [0.186, N[1], N[2]], 0.013, 'brass', { seg: 8 }); s.bar([0.16, F[1] + 0.02, F[2]], [0.18, F[1] + 0.02, F[2]], 0.022, 'brass', { seg: 6 }); // filler caps
  s.bar([-0.16, F[1], F[2]], [COCK[0] + 0.012, F[1], F[2]], 0.02, 'brass', { seg: 8 }); s.wheel([-0.2, F[1], F[2] - 0.045], [0, 0, 1], 0.026, 'steel', 3); s.bar([-0.2, F[1], F[2]], [-0.2, F[1], F[2] - 0.045], 0.006, 'steel', { seg: 6 });
  if (hose) s.pipe(hose, 0.0165, 'rubber', { steps: 44, seg: 9, name: 'hose' });
  return s.group;
}

/** Tube 1143 mm long, the bipod with its screw, yoke and two spring buckets, and the ribbed plate. Stands as drill.js says. */
export function mortar() {
  const s = new Shop(), L = 1.143, up = V(UP).normalize(), at = (d, y = 0, x = 0) => { const n = new THREE.Vector3(0, up.z, -up.y), p = V(MOUTH).addScaledVector(up, d - L).addScaledVector(n, -y); p.x += x; return p.toArray(); }; // d: along the tube from the breech, y: out of it, up and back
  s.turn(at(0), at(1), [[0, 0.03], [0.004, 0.052], [0.07, 0.052], [0.078, 0.047], [0.62, 0.0465], [L - 0.05, 0.0465], [L - 0.046, 0.0495], [L - 0.004, 0.0495], [L, 0.047], [L, 0.0407], [L - 0.45, 0.0407], [L - 0.45, 0]], 'sand', 26);
  s.bar(at(L - 0.44), at(L - 0.445), 0.0405, 'bore', { seg: 20 }); s.bar(at(L - 0.43), at(L - 0.012), 0.0402, 'bore', { seg: 22, open: true }).material.side = THREE.DoubleSide;
  const ball = s.add(new THREE.SphereGeometry(0.03, 14, 10), 'steel'); ball.position.set(...at(-0.03)); s.bar(at(-0.02), at(0.006), 0.024, 'steel');
  // the plate: pressed steel with raised edges, a socket in the middle, ribs and spades beneath
  const plate = new THREE.Group(); plate.position.set(0, at(-0.05)[1] - 0.03, at(-0.05)[2] - 0.02); plate.rotation.x = 0.36; const k = new Shop(); k.mats = s.mats;
  k.box([0, 0, 0], [0.56, 0.014, 0.36], 'sand'); for (const z of [-0.18, 0.18]) k.box([0, 0.012, z], [0.56, 0.034, 0.014], 'sand'); for (const x of [-0.28, 0.28]) k.box([x, 0.012, 0], [0.014, 0.034, 0.36], 'sand');
  for (const x of [-0.17, -0.085, 0.085, 0.17]) k.box([x, 0.011, 0], [0.018, 0.012, 0.33], 'sand'); for (const x of [-0.2, 0, 0.2]) k.box([x, -0.05, 0], [0.012, 0.09, 0.3], 'steel'); k.box([0, -0.055, -0.14], [0.5, 0.1, 0.012], 'steel');
  k.turn([0, 0.004, 0], [0, 1, 0], [[0, 0.085], [0.014, 0.08], [0.03, 0.05], [0.052, 0.045], [0.052, 0.032], [0.02, 0.028], [0.02, 0]], 'steel', 18); k.pipe([[-0.06, 0.02, -0.16], [-0.055, 0.075, -0.165], [0.055, 0.075, -0.165], [0.06, 0.02, -0.16]], 0.008, 'steel', { steps: 12, seg: 6 });
  plate.add(k.group); s.group.add(plate);
  // clamp round the tube, the two spring buckets under it, the yoke with its traversing screw
  const C = 0.71; s.turn(at(C - 0.03), at(C + 1), [[0, 0.047], [0, 0.057], [0.06, 0.057], [0.06, 0.047]], 'steel', 22); for (const x of [-0.062, 0.062]) s.box(at(C, 0, x), [0.026, 0.05, 0.024], 'steel', [Math.PI / 2 - Math.atan2(UP[1], UP[2]), 0, 0]);
  for (const x of [-0.043, 0.043]) { s.bar(at(C - 0.11, 0.075, x), at(C + 0.09, 0.075, x), 0.0175, 'sand', { seg: 12 }); s.bar(at(C - 0.125, 0.075, x), at(C + 0.105, 0.075, x), 0.009, 'steel', { seg: 8 }); } s.box(at(C, 0.062), [0.125, 0.05, 0.034], 'steel', [Math.PI / 2 - Math.atan2(UP[1], UP[2]), 0, 0]);
  const Y = at(C - 0.02, 0.118), foot = 0.63; s.bar([-0.135, Y[1], Y[2]], [0.135, Y[1], Y[2]], 0.0125, 'steel', { seg: 10 }); for (const x of [-0.085, 0.085]) s.box([x, Y[1] + 0.006, Y[2]], [0.022, 0.05, 0.05], 'sand'); s.wheel([-0.15, Y[1], Y[2]], [1, 0, 0], 0.036); s.bar([-0.19, Y[1] + 0.034, Y[2]], [-0.15, Y[1] + 0.034, Y[2]], 0.006, 'steel', { seg: 6 });
  // the elevating screw in its housing, its crank, and the legs
  const T = [0, 0.4, Y[2] + 0.115], down = (t) => [0, Y[1] + (T[1] - Y[1]) * t, Y[2] + (T[2] - Y[2]) * t]; s.bar(down(0), down(0.55), 0.0125, 'steel', { seg: 10 }); s.bar(down(0.35), down(1.12), 0.024, 'sand', { seg: 14 }); s.bar(down(0.33), down(0.4), 0.03, 'steel', { seg: 14 });
  s.bar(down(0.95), [0.075, down(0.95)[1], down(0.95)[2]], 0.009, 'steel', { seg: 8 }); s.bar([0.075, down(0.95)[1], down(0.95)[2]], [0.075, down(0.95)[1] + 0.06, down(0.95)[2] + 0.015], 0.006, 'steel', { seg: 6 }); s.bar([0.075, down(0.95)[1] + 0.06, down(0.95)[2] + 0.015], [0.115, down(0.95)[1] + 0.06, down(0.95)[2] + 0.015], 0.0095, 'web', { seg: 8 });
  const hip = down(0.62); for (const x of [-1, 1]) { const a = [x * 0.03, hip[1], hip[2]], b = [x * 0.37, 0.05, foot]; s.bar(a, b, 0.0165, 'sand', { seg: 12 }); s.bar([x * 0.355, 0.075, foot - 0.01], [x * 0.385, 0.0, foot + 0.012], 0.013, 'steel', { r2: 0.003, seg: 8 }); s.turn([x * 0.372, 0.03, foot], [x * 0.372, 1, foot], [[0, 0], [0, 0.048], [0.006, 0.05], [0.012, 0.02], [0.02, 0.018]], 'steel', 14); s.box(a, [0.03, 0.05, 0.05], 'steel'); }
  // the cross-level: a strut from one leg to the housing, with its hand wheel, and the chain that keeps the legs from spreading
  s.bar([-0.2, 0.245, hip[2] + (foot - hip[2]) * 0.5], down(1.1), 0.0095, 'steel', { seg: 8 }); s.wheel([-0.11, 0.315, hip[2] + (foot - hip[2]) * 0.32], [-0.75, -0.5, 0.2], 0.034);
  s.pipe([[-0.24, 0.2, hip[2] + (foot - hip[2]) * 0.62], [-0.08, 0.155, foot - 0.09], [0.08, 0.155, foot - 0.09], [0.24, 0.2, hip[2] + (foot - hip[2]) * 0.62]], 0.0045, 'steel', { steps: 16, seg: 5 });
  // the panoramic sight on the left of the yoke
  s.bar([0.115, Y[1], Y[2]], [0.15, Y[1] + 0.02, Y[2]], 0.009, 'steel', { seg: 6 }); s.box([0.158, Y[1] + 0.045, Y[2]], [0.034, 0.06, 0.05], 'grey'); s.bar([0.158, Y[1] + 0.07, Y[2]], [0.158, Y[1] + 0.13, Y[2]], 0.012, 'grey', { seg: 10 }); s.bar([0.158, Y[1] + 0.122, Y[2] - 0.045], [0.158, Y[1] + 0.122, Y[2] + 0.03], 0.0105, 'grey', { seg: 10 });
  return s.group;
}
