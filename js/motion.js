// How bodies walk through the opposite tower. The simulation only says which
// column and floor someone belongs on; this turns that into a continuous walk
// that uses the doorways and the stairs. No THREE and no DOM, so it is tested in Node.
import { STAIR_X } from './sim.js';

export const FL = 3.2, COL = 664 / 9 / (82 / 3.2), HALF = COL * 4.5;
export const wx = (col) => (col - 4.5) * COL;
export const DOOR_COL = [2, 4, 5, 7]; // the partition holding each flat's door
export const doorZ = (col) => (col === 4 || col === 5 ? -0.68 : -2); // the stairs start at z = -1.1, so their doors open in front of them

const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (v) => v * v * (3 - 2 * v);
const toward = (v, goal, step) => v + clamp(goal - v, -step, step);
const WALLS = DOOR_COL.map((c) => ({ c, z: doorZ(c), reach: c === 4 || c === 5 ? 0.8 : 0.55 }));
const BASE = 0.14; // floor surface above the slab line

/** Corners of one dog-leg flight, starting and ending at this body's own spot on the landing. */
function flight(p) {
  const l = p.side, a = [p.sx, 0, p.sz], b = [p.sx, FL, p.sz];
  const pts = [a, [-0.68 + l, 0, -1.1], [-0.68 + l, 1.53, -4.5], [-0.68 + l, 1.58, -5.2], [0.68 + l, 1.58, -5.2], [0.68 + l, 1.7, -4.5], [0.68 + l, 3.1, -1.2], b];
  const len = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(...pts[i].map((v, j) => v - pts[i - 1][j])); len.push(d); total += d; }
  return { pts, len, total };
}

function onStairs(p) {
  const up = Math.floor(p.f), { pts, len, total } = flight(p); let s = (p.f - up) * total, i = 0;
  while (i < len.length - 1 && s > len[i]) s -= len[i++];
  const k = len[i] ? clamp(s / len[i], 0, 1) : 0, a = pts[i], b = pts[i + 1];
  return { x: a[0] + (b[0] - a[0]) * k, y: up * FL + BASE + a[1] + (b[1] - a[1]) * k, z: a[2] + (b[2] - a[2]) * k };
}

function onFloor(p, col = p.col) {
  const y = Math.round(p.f) * FL + BASE, from = Math.abs(col - STAIR_X);
  if (from < 0.5) { const k = smooth(1 - from / 0.5); return { x: wx(col) + p.sx * k, y, z: doorZ(4) + (p.sz - doorZ(4)) * k }; }
  let k = 0, z = 0;
  for (const w of WALLS) { const q = smooth(clamp((w.reach - Math.abs(col - w.c)) / (w.reach - 0.17), 0, 1)); if (q > k) { k = q; z = w.z; } }
  return { x: clamp(wx(col) + p.off * (1 - k), 0.45 - HALF, HALF - 0.45), y, z: p.lane + (z - p.lane) * k };
}

const between = (p) => Math.abs(p.f - Math.round(p.f)) > 1e-4;
export const pointOf = (p) => (between(p) ? onStairs(p) : onFloor(p));

export class Motion {
  constructor() { this.all = new Map(); }
  get(id) { return this.all.get(id); }

  /**
   * Walk one body towards `goal`: col, f (a fraction is a spot on the stairs),
   * lane and side (optional, where to stand), pace in m/s, simX for how far it lags.
   * `from` is the id of the body it used to be, so a person who turns stays put.
   */
  step(id, seed, goal, dt, from) {
    let p = this.all.get(id);
    if (!p) {
      const old = this.all.get(from);
      p = old ? { ...old } : {
        col: goal.col, f: goal.f, lane: goal.lane ?? -1.5 - hash(seed * 3.3 + 1) * 2.1, side: 0, v: 0, moving: false, yaw: null,
        off: (hash(seed * 5.1) - 0.5) * 1.1, sx: (hash(seed * 2.7 + 4) - 0.5) * 1.4, sz: -0.35 - hash(seed * 7.9 + 2) * 0.6,
      };
      p.home = old?.home ?? -1.5 - hash(seed * 3.3 + 1) * 2.1;
      this.all.set(id, p); Object.assign(p, pointOf(p));
    }
    p.seen = true;
    for (let left = dt; left > 1e-6; left -= 0.05) this.walk(p, goal, Math.min(left, 0.05));
    return p;
  }

  walk(p, goal, dt) {
    if (Math.abs(goal.f - p.f) > 2.5) { p.f = goal.f; p.col = goal.col; Object.assign(p, pointOf(p)); p.v = 0; return; } // rescued across many floors at once
    const lane = goal.lane ?? p.home, side = goal.side ?? 0, len = flight(p).total, df = goal.f - p.f, climb = Math.abs(df) > 1e-4;
    const dist = climb ? Math.abs(df) * len + (between(p) ? 0 : Math.abs(STAIR_X - p.col) * COL) : Math.abs(goal.col - p.col) * COL + Math.abs(lane - p.lane);
    // Setting off needs a real reason, so nobody shuffles on the spot.
    if (!p.moving && dist > 0.45) p.moving = true; else if (p.moving && dist < 0.02) p.moving = false;
    const lag = Math.abs((goal.simX ?? goal.col) - p.col) * COL + Math.abs(df) * len;
    const want = p.moving ? goal.pace * (1 + clamp((lag - 3) * 0.25, 0, 1.2)) : 0;
    p.v = toward(p.v, want, dt * 4);
    if (!p.moving) return;
    const step = p.v * dt;
    p.side = toward(p.side, side, dt * 0.4);
    if (climb && !between(p) && Math.abs(STAIR_X - p.col) > 1e-4) this.along(p, STAIR_X, step);
    else if (climb) { p.col = STAIR_X; p.f = toward(p.f, goal.f, step / len); if (Math.abs(p.f - Math.round(p.f)) < 1e-4) p.f = Math.round(p.f); }
    else { this.along(p, goal.col, step); p.lane = toward(p.lane, lane, dt * 0.7); }
    const q = pointOf(p), dx = q.x - p.x, dz = q.z - p.z;
    if (Math.hypot(dx, dz) > dt * 0.05) p.yaw = Math.atan2(dx, dz); // look where you are going
    p.x = q.x; p.y = q.y; p.z = q.z;
  }

  /** Move along the floor by `step` metres of real path, not of columns. */
  along(p, col, step) {
    const dir = Math.sign(col - p.col); if (!dir) return;
    const a = onFloor(p), b = onFloor(p, p.col + dir * 0.02), slope = Math.max(0.6, Math.hypot(b.x - a.x, b.z - a.z) / 0.02);
    p.col = toward(p.col, col, step / slope);
  }

  /** Forget everybody who was not stepped since the last sweep. */
  sweep() { for (const [id, p] of this.all) { if (!p.seen) this.all.delete(id); p.seen = false; } }
}

/** Where a zombie belongs right now, and which way it faces once it is there. */
export function zombieGoal(z, ctx, pace) {
  const g = { col: z.toX ?? z.x, f: z.f, simX: z.x, pace };
  const rank = (key) => { const n = ctx.ranks.get(key) ?? 0; ctx.ranks.set(key, n + 1); return n; };
  if (z.act === 'climb') { g.col = STAIR_X; g.f = z.f + z.dir * Math.min(0.98, z.climbT / z.climbs); }
  else if (z.act === 'stare') { g.col = 8.8 - hash(z.look) * 1.3; g.face = 0.5; }
  else if (z.act === 'bash' && z.gate !== undefined) { // queue two abreast on the steps, facing the barricade
    const r = Math.min(13, rank(`g${z.gate}`)), row = Math.floor(r / 2) * 0.06;
    g.col = STAIR_X; g.f = z.dir > 0 ? z.gate - 0.12 - row : z.f + 0.12 + row; g.side = r % 2 ? 0.28 : -0.28; g.face = 0;
  } else if (z.act === 'bash' && z.door !== undefined) { // in front of the door, never through it
    const out = z.door < 2 ? 1 : -1; g.col = DOOR_COL[z.door] + out * (0.2 + 0.16 * Math.min(4, rank(`d${z.f}${z.door}`))); g.face = -out * Math.PI / 2;
  } else if (z.act === 'attack') { // close in on the prey, from all sides
    const v = ctx.at(z.prey);
    if (v && Math.round(v.f) === z.f && Math.abs(v.col - z.x) < 1.5) {
      const r = rank(`p${z.prey}`), a = (z.x < v.col ? Math.PI : 0) + [0, 0.8, -0.8, 1.6, -1.6, 2.4][r % 6];
      g.col = v.col + Math.cos(a) * 0.24; g.lane = clamp(v.lane + Math.sin(a) * 0.6, -3.7, -1.1); g.look = v;
    }
  }
  return g;
}

/** The same for a person. `blocked`: a barricade stands on their landing. */
export function personGoal(p, ctx, blocked = false) {
  const fleeing = p.act === 'run', g = { col: p.toX !== undefined && (p.act === 'walk' || fleeing || Math.abs(p.toX - p.x) < 0.9) ? p.toX : p.x, f: p.f, simX: p.x, pace: fleeing ? 2.3 : p.state === 'bitten' ? 0.8 : 1.15 };
  if (p.act === 'build') { // reach in from the doorways on both sides of the stairs
    const s = p.look % 2 ? 1 : -1, key = `b${p.f}${s}`, n = ctx.ranks.get(key) ?? 0; ctx.ranks.set(key, n + 1);
    g.col = STAIR_X + s * (0.5 + 0.24 * Math.min(5, n)); g.face = -s * Math.PI / 2; g.waits = n > 0; // only the first in line can reach
  } else if (blocked && Math.abs(g.col - STAIR_X) < 0.55) g.col = STAIR_X + (p.look % 2 ? 0.55 : -0.55); // furniture fills the landing
  return g;
}
