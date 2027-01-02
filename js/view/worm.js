// The sand worm as it is drawn. It is far too long to stand on the ground like the others, so its body is threaded on a line:
// 27 points a metre apart, from the jaws to the tail. This works out that line; the shader in crowd.js bends the model along it.
import { clamp, lerp, smooth, angDiff } from '../sim/util.js';
import { LONG, JAWS, along } from '../sim/worm.js';
import { sill } from '../sim/wall.js';

export const N = LONG + 1;
/** How high the middle of the body is above the ground it lies on. */
const AXIS = 1.45;
/** How much of it stays below when it stands out of its hole. */
const HOLE = 9;
/** Which way it faces between two steps of the battle. */
const facing = (m, k) => (m.pyaw == null ? m.yaw : m.pyaw + angDiff(m.pyaw, m.yaw) * k);
const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), T = new Float32Array(N);

/** Crawling, leaping ashore or going down: the tail goes where the head has gone. */
function trail(m, map, k, t) {
  const x = lerp(m.px ?? m.x, m.x, k), z = lerp(m.pz ?? m.z, m.z, k), lift = lerp(m.plift ?? m.lift, m.lift, k), back = Math.hypot(x - m.x, z - m.z), face = facing(m, k), s = Math.sin(face), c = Math.cos(face), still = m.dead ? 0 : 1, sink = m.dead ? Math.max(0, m.animT - 34) * 0.12 : 0;
  const run = m.run + Math.hypot(m.x - m.hx, m.z - m.hz) - back, rise = m.leap > 0 ? (m.lift - m.plift) / (Math.hypot(m.x - m.px, m.z - m.pz) || 1) : m.dive > 0 ? -0.9 : 0;
  const a = m.atk > 0 ? 1.5 - m.atk - (1 - k) * 0.05 : 9, rear = m.dead ? 0 : smooth(0, 0.55, a) * (1 - smooth(0.6, 0.76, a)); // it rears up, and throws itself down at the moment the blow falls
  for (let i = 0; i < N; i++) {
    const d = i - JAWS; let px, pz, up; if (d <= 0) { px = x - s * d; pz = z - c * d; up = lift + clamp(-d * rise, -6, 6); } else { const u = m.run - run + d, p = u <= 0 ? [x, z, lift] : along(m, u); const w = clamp(d); px = lerp(x - s * d, p[0], w); pz = lerp(z - c * d, p[1], w); up = lerp(lift, p[2], w); }
    const f = clamp(1 - i / 11), q = f * f * (3 - 2 * f); up += q * (rear * 4.6 + still * (0.9 + 0.35 * Math.sin(t * 1.9 + m.id)) * (lift > -0.5 ? 1 : 0)); const sway = still * q * Math.sin(t * 1.3 + m.id) * 1.1 * (1 - rear); px += c * sway; pz -= s * sway;
    X[i] = px; Z[i] = pz; Y[i] = map.height(px, pz) + up + AXIS - sink; T[i] = map.height(px, pz);
  }
  for (let n = 0; n < 3; n++) { let was = Y[0]; for (let i = 1; i < N - 1; i++) { const y = (was + Y[i] * 2 + Y[i + 1]) / 4; was = Y[i]; Y[i] = y; } } // it is too stout to dip into every hollow
  for (let i = 0; i < N; i++) { const over = Y[i] - AXIS - T[i]; if (over > -1) Y[i] += sill(map, X[i], Z[i], 2.6) * clamp(1 - over / 2.5) * clamp(over + 1); } // and lies over the sea wall
}
/** Burst out of the sand under a work: the tail stays below, the rest stands bent over the hole, rears up, and throws itself down on what is near. */
function arc(m, map, k, t) {
  const late = (1 - k) * 0.05, face = facing(m, k), out = clamp((m.up - late) / 0.7) * clamp((m.upFor - m.up + late) / 1.2), dead = m.dead ? smooth(0, 1.3, m.animT) : 0, sink = m.dead ? Math.max(0, m.animT - 34) * 0.12 : 0, cd = m.cd + late;
  const down = m.dead ? 0 : Math.max(smooth(0, 0.6, (m.lash || 0) + late), smooth(0.2, 0, cd)), rear = smooth(0.75, 0.3, cd), tip = lerp(lerp(-0.25, 0.7, rear), -1.62, down), high = (N - 1 - HOLE) * out; // tip: how steeply it points at the jaws, in radians; high: how much of it is out
  let x = m.x - Math.sin(face) * 4.5, z = m.z - Math.cos(face) * 4.5; const g = map.height(x, z); let y = g - (N - 1 - high);
  for (let i = N - 1; i >= 0; i--) {
    X[i] = x; Z[i] = z; Y[i] = y - sink; T[i] = map.height(x, z); const e = clamp((high - i) / Math.max(4, high)), a = e > 0 ? lerp(lerp(1.5, tip, Math.pow(e, 0.8)), -0.06, dead) : 1.5, yaw = face + Math.sin(t * 1.25 + m.id + i * 0.16) * 0.34 * (1 - down) * (1 - dead) * e;
    x += Math.sin(yaw) * Math.cos(a); z += Math.cos(yaw) * Math.cos(a); y += Math.sin(a); if (e > 0.2) y = Math.max(y, map.height(x, z) + AXIS * 0.75);
  }
}

/** Writes the line of one worm into row `row` of the texture `data`: x, y, z and which way it faces there. Returns whether anything of it is to be seen. */
export function thread(m, map, k, t, data, row) {
  if (m.under && !(m.run && m.spoor?.some((p) => p[2] > -2.5))) return false; if (m.land || m.under) trail(m, map, k, t); else arc(m, map, k, t);
  let yaw = facing(m, k), seen = false; for (let i = 0; i < N; i++) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = X[a] - X[b], dz = Z[a] - Z[b]; if (Math.hypot(dx, dz) > 0.25) yaw = Math.atan2(dx, dz); const o = (row * N + i) * 4; data[o] = X[i]; data[o + 1] = Y[i]; data[o + 2] = Z[i]; data[o + 3] = yaw; if (Y[i] > T[i] - 1.5) seen = true; } return seen;
}
