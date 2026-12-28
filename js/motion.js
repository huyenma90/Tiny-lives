// How bodies walk through the opposite tower. The simulation only says which
// column and floor someone belongs on; this turns that into a continuous walk
// that uses the doorways and the stairs. No THREE and no DOM, so it is tested in Node.
import { CLIMB, STAIR_X, DOOR_X, ZOMBIE_TYPES, hunger } from './sim.js';

// Metres. The stairwell is one column in the rules, but wider than the others here so a crowd fits in it.
export const FL = 3.2, COL = 3.4, WELL = 5.4, HALF = COL * 4 + WELL / 2, DEEP = 7.4, STEPS = -3.4, FLIGHT = 1.35; // stairs start at STEPS; each flight runs FLIGHT left or right of the middle
export const wx = (col) => (col < 4 ? (col - 4) * COL - WELL / 2 : col > 5 ? (col - 5) * COL + WELL / 2 : (col - 4.5) * WELL);
export const colOf = (x) => (x < -WELL / 2 ? 4 + (x + WELL / 2) / COL : x > WELL / 2 ? 5 + (x - WELL / 2) / COL : 4.5 + x / WELL);
const apart = (a, b) => Math.abs(wx(a) - wx(b)); // metres between two columns
const shift = (col, m) => colOf(wx(col) + m);
export const DOOR_COL = DOOR_X; // the partition holding each flat's door
export const doorZ = (col) => (col === 4 || col === 5 ? -1.8 : -2.4);

const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (v) => v * v * (3 - 2 * v);
const toward = (v, goal, step) => v + clamp(goal - v, -step, step);
const WALLS = DOOR_COL.map((c) => ({ c, z: doorZ(c), reach: c === 4 || c === 5 ? 1.4 : 0.55 })); // a long approach, so nobody charges at the window
const FOOT = [-2.95, -2.3, -1.65].flatMap((z, row) => [-2.2, -1.58, -0.96, -0.34].map((x) => [x + row * 0.3, z])); // spots on the landing below a barricade
const ABOVE = 0.27; // how far up the flight one stands to be just behind it
const BASE = 0.14; // floor surface above the slab line

/** Corners of one dog-leg flight, starting and ending at this body's own spot on the landing. */
function flight(p) {
  const l = p.side, a = [p.sx, 0, p.sz], b = [p.sx, FL, p.sz];
  const pts = [a, [l - FLIGHT, 0, STEPS + 0.1], [l - FLIGHT, 1.53, STEPS - 2.7], [l - FLIGHT, 1.58, STEPS - 3.35], [l + FLIGHT, 1.58, STEPS - 3.35], [l + FLIGHT, 1.7, STEPS - 2.7], [l + FLIGHT, 3.1, STEPS - 0.05], b];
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

const GAP = 0.6, ROOMY = 1.15;
/** Slow `p` down behind `q`, who is `d` metres away in direction dx,dz. */
function give(p, q, dx, dz, d) {
  if (p.moving && between(p) && between(q) && p.way !== -q.way && d < GAP) { // side by side on narrow steps: one goes first
    const lead = (q.f - p.f) * p.way; if (lead > 1e-6 || (Math.abs(lead) <= 1e-6 && q.id < p.id)) p.brake = 0; return;
  }
  if (!p.moving || !q.moving || p.hx * dx + p.hz * dz < 0.6) return; // someone who stands is walked around
  const same = p.hx * q.hx + p.hz * q.hz > 0.2;
  if (!same && !(atDoor(q) && !atDoor(p))) return; // meeting head on: whoever is in the doorway goes first
  p.brake = Math.min(p.brake, clamp((d - GAP) / 0.35, 0, 1));
}
const atDoor = (p) => !between(p) && DOOR_COL.some((c) => apart(p.col, c) < 0.55);

/** The patch of floor a body may be nudged around in: x0, x1, z0, z1. */
function room(p) {
  if (between(p)) return p.z > STEPS - 2.75 ? [Math.sign(p.x) * FLIGHT - 0.85, Math.sign(p.x) * FLIGHT + 0.85, p.z, p.z] : [-2.2, 2.2, STEPS - 3.5, STEPS - 3];
  const i = DOOR_COL.findIndex((c) => p.col < c), a = i === 0 ? 0 : i < 0 ? 7 : DOOR_COL[i - 1], b = i < 0 ? 9 : DOOR_COL[i];
  let [x0, x1, z0, z1] = a === 4 ? [-2.25, 2.25, STEPS + 0.35, -0.75] : [wx(a) + 0.4, wx(b) - 0.4, -5.1, -0.9];
  for (const c of [a, b]) if (c > 0 && c < 9) { // a funnel into each doorway
    const far = apart(p.col, c), half = 0.2 + Math.max(0, far - 0.2) * 1.1, z = doorZ(c);
    x0 = Math.max(x0, p.x - far * 0.8); x1 = Math.min(x1, p.x + far * 0.8); z0 = Math.max(z0, z - half); z1 = Math.min(z1, z + half);
  }
  return [Math.min(x0, p.x), Math.max(x1, p.x), Math.min(z0, p.z), Math.max(z1, p.z)];
}

export class Motion {
  constructor() { this.all = new Map(); }
  get(id) { return this.all.get(id); }

  /**
   * Walk one body towards `goal`: col, f (a fraction is a spot on the stairs),
   * lane, side, sx and sz (optional, where to stand), pace in m/s, simX for how far it lags.
   * `from` is the id of the body it used to be, so a person who turns stays put.
   */
  step(id, seed, goal, dt, from) {
    const home = -1.8 - hash(seed * 3.3 + 1) * 2.8; let p = this.all.get(id);
    if (!p) {
      const old = this.all.get(from);
      p = old ? { ...old } : {
        col: goal.col, f: goal.f, lane: goal.lane ?? home, side: 0, v: 0, moving: false, yaw: null,
        off: (hash(seed * 5.1) - 0.5) * 1.1, sx: (hash(seed * 2.7 + 4) - 0.5) * 3.8, sz: -1 - hash(seed * 7.9 + 2) * 1.9,
      };
      p.home = old?.home ?? home; p.spot = old?.spot ?? [p.sx, p.sz];
      p.id = id; this.all.set(id, p); Object.assign(p, pointOf(p));
      if (!old) Object.assign(p, { fresh: true, ox: 0, oz: 0, X: p.x, Y: p.y, Z: p.z, hx: 0, hz: 0, brake: 1, stuck: 0, push: 0, speed: 0, going: false, calm: false });
    }
    p.seen = true;
    const sill = DOOR_COL.find((c) => apart(goal.col, c) < 0.78); if (sill) goal.col = shift(sill, goal.col < sill ? -0.78 : 0.78); // doorways are for passing through
    for (let left = dt; left > 1e-6; left -= 0.05) this.walk(p, goal, Math.min(left, 0.05));
    return p;
  }

  walk(p, goal, dt) {
    if (Math.abs(goal.f - p.f) > 2.5) { p.f = goal.f; p.col = goal.col; Object.assign(p, pointOf(p)); p.v = 0; p.fresh = true; return; } // rescued across many floors at once
    const lane = goal.lane ?? p.home, sx = goal.sx ?? p.spot[0], sz = goal.sz ?? p.spot[1], len = flight(p).total, df = goal.f - p.f, climb = Math.abs(df) > 1e-4;
    const dist = climb ? Math.abs(df) * len + (between(p) ? 0 : apart(STAIR_X, p.col)) : apart(goal.col, p.col) + Math.abs(lane - p.lane) + (Math.abs(goal.col - STAIR_X) < 0.5 ? Math.hypot(sx - p.sx, sz - p.sz) : 0);
    p.way = Math.sign(df);
    // Setting off needs a real reason, so nobody shuffles on the spot.
    if (!p.moving && dist > 0.45) p.moving = true; else if (p.moving && dist < 0.02) { p.moving = false; p.f = goal.f; if (!climb) { p.col = goal.col; p.lane = lane; } Object.assign(p, pointOf(p)); }
    const lag = apart(goal.simX ?? goal.col, p.col) + Math.abs(df) * len;
    let want = p.moving ? goal.pace * (1 + clamp((lag - 3) * 0.25, 0, 1.2)) * clamp(dist / 0.7, 0.4, 1) : 0;
    if (between(p)) want = Math.min(want, lag > len * 0.7 ? 2.9 : goal.hurry ? 2.4 : 1.5); // nobody sprints on stairs
    if (p.panic) p.brake = Math.max(p.brake, 0.45); // they shove their way past
    p.v = Math.min(toward(p.v, want * p.brake, dt * (p.panic ? 7 : 4)), Math.max(p.brake * 3, 0));
    if (!p.moving) return;
    const step = p.v * dt;
    p.side = toward(p.side, goal.side ?? (climb ? Math.sign(df) * 0.5 : 0), p.v * dt * 0.4); // keep to one side on the stairs
    if (climb && !between(p) && Math.abs(STAIR_X - p.col) > 1e-4) this.along(p, STAIR_X, step);
    else if (climb) { p.col = STAIR_X; p.f = toward(p.f, goal.f, step / len); if (Math.abs(p.f - Math.round(p.f)) < 1e-4) p.f = Math.round(p.f); }
    else { this.along(p, goal.col, step); p.lane = toward(p.lane, lane, step * 0.7); p.sx = toward(p.sx, sx, step * 0.7); p.sz = toward(p.sz, sz, step * 0.7); }
    const q = pointOf(p), dx = q.x - p.x, dz = q.z - p.z;
    const l = Math.hypot(dx, dz); if (l > 1e-5) { p.hx = dx / l; p.hz = dz / l; }
    p.x = q.x; p.y = q.y; p.z = q.z;
  }

  /** Move along the floor by `step` metres of real path, not of columns. */
  along(p, col, step) {
    const dir = Math.sign(col - p.col); if (!dir) return;
    for (let left = step, a = onFloor(p), i = 0; left > 1e-5 && p.col !== col && i < 40; i++) { // in small bites: the path bends sharply near the stairs
      const next = toward(p.col, col, 0.01), b = onFloor(p, next), d = Math.hypot(b.x - a.x, b.z - a.z), k = d > left ? left / d : 1;
      p.col += (next - p.col) * k; left -= d; a = b;
    }
    if (Math.abs(p.col - col) < 1e-6) p.col = col;
  }

  /**
   * Bodies are solid. Call once a frame after everyone has stepped: people keep
   * `GAP` metres apart, queue behind whoever is ahead and give way at doors.
   * The result is where they are drawn (X, Z) and whether their legs move (going).
   */
  crowd(dt) {
    for (const [id, p] of this.all) if (!p.seen) this.all.delete(id); else p.seen = false;
    const all = [...this.all.values()], fresh = all.filter((p) => p.fresh);
    if (fresh.length) for (let i = 0; i < 60; i++) this.part(all, 0.05, true); // newcomers find their own spot at once
    for (let left = dt; left > 1e-6; left -= 0.05) this.part(all, Math.min(left, 0.05), false);
    for (const p of all) {
      const X = p.x + p.ox, Z = p.z + p.oz;
      if (p.fresh) { p.fresh = false; p.speed = 0; p.going = false; } else if (dt > 1e-6) {
        const dx = X - p.X, dz = Z - p.Z, now = Math.hypot(dx, p.y - p.Y, dz) / dt;
        p.speed += (now - p.speed) * Math.min(1, dt * 9);
        p.going = p.speed > (p.going ? 0.14 : 0.26);
        if (p.going && Math.hypot(dx, dz) > dt * 0.1) p.yaw = Math.atan2(dx, dz); // look where you are going
      }
      p.X = X; p.Z = Z; p.Y = p.y;
    }
  }

  part(all, dt, settle) {
    for (const p of all) { p.px = p.pz = 0; p.brake = 1; }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (Math.abs(a.y - b.y) > 1.3) continue;
      let dx = b.x + b.ox - a.x - a.ox, dz = b.z + b.oz - a.z - a.oz, d = Math.hypot(dx, dz); if (d > ROOMY) continue;
      if (d < 0.01) { const t = i * 2.4 + j; dx = Math.cos(t); dz = Math.sin(t); d = 1; } else { dx /= d; dz /= d; }
      if (!settle) { give(a, b, dx, dz, d); give(b, a, -dx, -dz, d); }
      const now = Math.hypot(b.x + b.ox - a.x - a.ox, b.z + b.oz - a.z - a.oz), ease = a.calm && b.calm && !a.moving && !b.moving; // at ease, people like more room
      const over = now < GAP ? GAP - now : ease ? (ROOMY - now) * 0.12 : 0; if (over <= 0) continue;
      // Walkers slip past on their right; those standing make a little room.
      const side = a.moving !== b.moving || a.hx * b.hx + a.hz * b.hz < 0 ? 0.7 : 0, k = over * 0.55;
      a.px -= (dx + dz * side) * k; a.pz -= (dz - dx * side) * k; b.px += (dx + dz * side) * k; b.pz += (dz - dx * side) * k;
    }
    const most = settle ? 0.2 : dt * 0.9;
    for (const p of all) {
      if (settle && !p.fresh) continue;
      const l = Math.hypot(p.px, p.pz), k = l > most ? most / l : 1; let ox = p.ox + p.px * k, oz = p.oz + p.pz * k;
      if (p.moving && !l) { ox = toward(ox, 0, dt * 0.25); oz = toward(oz, 0, dt * 0.25); }
      const [x0, x1, z0, z1] = room(p), cx = clamp(p.x + ox, x0, x1) - p.x, cz = clamp(p.z + oz, z0, z1) - p.z, back = settle ? 9 : dt * 2.6;
      p.ox = Math.abs(cx - ox) > back ? ox + Math.sign(cx - ox) * back : cx; p.oz = Math.abs(cz - oz) > back ? oz + Math.sign(cz - oz) * back : cz;
      p.stuck = p.brake < 0.3 ? p.stuck + dt : Math.max(0, p.stuck - dt * 2);
      if (p.stuck > 4) p.push = 1.5; // nobody waits for ever
      p.push = Math.max(0, p.push - dt); if (p.push) p.brake = 1;
    }
  }
}

/** Metres a second for a zombie: a little over what the rules cover, so it keeps up. */
export const paceOf = (z, now) => (z.type === 'runner' ? 2.2 : Math.max(0.4, ZOMBIE_TYPES[z.type].speed * hunger(now) * COL * 0.28));

/** Where a zombie belongs right now, which way it faces there, and `act` if it cannot reach what it wants. */
export function zombieGoal(z, ctx, pace) {
  const g = { col: z.toX ?? z.x, f: z.f, simX: z.x, pace };
  if (z.toX !== undefined && Math.abs(z.toX - z.x) > 0.05) g.face = Math.sign(z.toX - z.x) * Math.PI / 2; // eyes on where it is headed
  const rank = (key) => { const n = ctx.ranks.get(key) ?? 0; ctx.ranks.set(key, n + 1); return n; };
  if (z.act === 'climb') { g.col = STAIR_X; g.f = z.f + z.dir * Math.min(0.76 + hash(z.id) * 0.22, z.climbT / z.climbs); }
  else if (z.act === 'stare') { g.col = 8.8 - hash(z.look) * 1.3; g.face = 0.5; }
  else if (z.act === 'bash' && z.gate !== undefined && z.dir > 0) { // crowd the foot of the stairs, backs to the window
    const r = rank(`g${z.gate}`), spot = FOOT[r];
    if (spot) { g.col = STAIR_X; [g.sx, g.sz] = spot; g.look = { x: spot[0] * 0.7 - 0.4, z: STEPS - 1 }; } else { const s = r % 2 ? 1 : -1; g.col = STAIR_X + s * (0.7 + 0.2 * Math.min(5, (r - FOOT.length) >> 1)); g.face = -s * Math.PI / 2; }
    if (r > 3) g.act = spot ? 'reach' : 'idle'; // the second row claws over the shoulders of the first
  } else if (z.act === 'bash' && z.gate !== undefined) { // coming down onto it
    const r = rank(`h${z.gate}`); g.col = STAIR_X; g.f = z.f - 1 + ABOVE + Math.min(6, Math.floor(r / 3)) * 0.06; g.side = (r % 3 - 1) * 0.65; g.face = 0; if (r > 2) g.act = 'reach';
  } else if (z.act === 'bash' && z.door !== undefined) { // in front of the door, never through it
    const out = z.x > DOOR_COL[z.door] ? 1 : -1, r = rank(`d${z.f}${z.door}${out}`); g.col = shift(DOOR_COL[z.door], out * (0.78 + 0.6 * Math.min(9, r))); g.face = -out * Math.PI / 2; if (r > 0) g.act = r > 3 ? 'idle' : 'reach';
  } else if (z.act === 'attack') { // close in on the prey, from both sides
    const v = ctx.at(z.prey); if (v) g.col = v.col;
    if (v && Math.abs(v.f - z.f) < 0.05 && Math.abs(v.col - z.x) < 1.5) {
      const r = rank(`p${z.prey}`), a = ((z.x < v.col) !== r > 2 ? Math.PI : 0) + [0, 0.45, -0.45][r % 3];
      if (r < 6 && Math.abs(v.col - STAIR_X) < 0.5) { g.col = v.col; g.sx = clamp(v.sx + Math.cos(a) * 0.7, -2.2, 2.2); g.sz = clamp(v.sz + Math.sin(a) * 0.7, STEPS + 0.35, -0.8); } else if (r < 6) { g.col = shift(v.col, Math.cos(a) * 0.7); g.lane = clamp(v.lane + Math.sin(a) * 0.7, -5, -1.7); } else g.col = v.col + (r % 2 ? 1 : -1) * (0.5 + 0.2 * ((r - 6) >> 1)); // no room left: press in from behind
      g.col = clamp(g.col, 0.3, 8.7); g.look = v; g.act = 'attack';
    }
  }
  return g;
}

/** The same for a person. */
export function personGoal(p, ctx) {
  const fleeing = p.act === 'run', g = { col: p.toX !== undefined && (p.act === 'walk' || p.act === 'go' || fleeing || Math.abs(p.toX - p.x) < 0.9) ? p.toX : p.x, f: p.f, simX: p.x, pace: fleeing ? 2.3 : p.work && p.act === 'go' ? 2.1 : p.state === 'bitten' ? 0.8 : 1.15 };
  if ((fleeing || p.act === 'walk') && p.toX === STAIR_X) g.f = p.f + clamp((p.moveT - 3) / 4, 0, 0.72 + hash(p.id) * 0.26); // on their way up, not waiting on the landing
  if (p.work?.dir) { g.hurry = true; g.col = STAIR_X; g.f = p.f + p.work.dir * Math.min(0.97, p.moveT / CLIMB); return g; } // on an errand to another floor
  const v = p.work && p.act !== 'go' && ctx.at(p.work.who); // in front of whoever they came to see
  if (v && Math.abs(v.f - p.f) < 0.05 && Math.abs(v.col - p.x) < 0.9) { g.look = v; g.lane = clamp(v.lane + 0.25, -4.8, -1.2); }
  if (p.act === 'build') { // two at a time work from the steps above the furniture
    const key = `b${p.f}`, n = ctx.ranks.get(key) ?? 0; ctx.ranks.set(key, n + 1);
    if (ctx.wall?.(p.f) && n < 2) { g.col = STAIR_X; g.f = p.f - 1 + ABOVE; g.side = n ? 0.55 : -0.55; g.face = 0; } else { // the rest wait in the flats next to the stairs
      const s = p.look % 2 ? 1 : -1; g.act = 'idle'; g.col = STAIR_X + s * (0.85 + 0.25 * ((n >> 1) % 5)); g.face = -s * Math.PI / 2;
    }
  }
  return g;
}

const roomOf = (p) => { const i = DOOR_COL.findIndex((c) => p.col < c); return i < 0 ? 4 : i; };
const EDGE = [0, 2, 4, 5, 7, 9];
/** Closest of `others` that `p` can see: same room, same level, within `reach` metres. */
function nearest(p, others, reach) {
  let best = null, bd = reach;
  for (const q of others) { if (!q || q === p || Math.abs(q.y - p.y) > 1 || roomOf(q) !== roomOf(p)) continue; const d = Math.hypot(q.X - p.X, q.Z - p.Z); if (d < bd) { bd = d; best = q; } }
  return best && { q: best, d: bd };
}

/**
 * Nobody stands calmly beside a zombie. Whatever the rules have a person do, one who
 * sees a zombie backs into the far corner facing it, and hits out once it is in reach.
 * Changes the goal and returns what the person is seen doing.
 */
export function fear(m, goal, act, zombies, living = []) {
  if (act === 'build' && goal.f % 1) { // the furniture is between them: they hit back over it
    const over = m && nearest(m, zombies, 1.75); if (!over) return act;
    goal.look = over.q; m.calm = false; return 'fight';
  }
  const near = m && nearest(m, zombies, 4.5);
  if (m) m.calm = !near && ['idle', 'look', 'talk', 'wave', 'phone', 'check', 'inspect', 'recruit', 'gather', 'meet'].includes(act);
  if (!near) { if (m) { m.corner = null; m.panic = false; } return act; }
  const { q, d } = near; goal.look = q; goal.act = undefined;
  m.panic = true; goal.hurry = true;
  const leaving = act === 'run' || Math.abs(goal.f - m.f) > 0.05, stairs = between(m) || roomOf(m) === 2;
  if (leaving || stairs) goal.pace = Math.max(goal.pace, 2.3);
  else if (act !== 'fight') {
    const r = roomOf(m), a = EDGE[r] + 0.35, b = EDGE[r + 1] - 0.35;
    if (m.corner?.r !== r) { // a place of their own along the far wall, not all in one heap
      const left = Math.abs(a - q.col) > Math.abs(b - q.col), taken = (i) => living.some((o) => o && o !== m && o.corner?.r === r && o.corner.i === i && Math.round(o.f) === Math.round(m.f));
      let i = 0; while (i < 11 && taken(i)) i++;
      m.corner = { r, i, col: left ? a + Math.floor(i / 3) * 0.36 : b - Math.floor(i / 3) * 0.36, lane: -4.8 + (i % 3) * 0.85 };
    }
    goal.col = goal.simX = m.corner.col; goal.lane = m.corner.lane; goal.pace = Math.max(goal.pace, 1.8);
  }
  return d < 1.25 ? 'fight' : 'cower';
}

/** A zombie turns on any living person in reach, unless the flare outside holds its eyes. */
export function hungerFor(m, goal, act, people) {
  if (act === 'stare') return act;
  const near = nearest(m, people, 1.35); if (!near || (act === 'bash' && between(near.q))) return goal.act ?? act; // or keeps tearing at the furniture they stand behind
  goal.look = near.q; goal.act = undefined; return 'attack';
}

// A fight borrows the stance of 'bash'; people3d.js aims the arms. 
const STILL = { idle: 'idle', look: 'lookout', walk: 'idle', run: 'idle', talk: 'talk', chat: 'worry', window: 'lookout', text: 'text', listen: 'listen', check: 'build', inspect: 'build', care: 'build', fetch: 'build', gather: 'talk', recruit: 'talk', meet: 'talk', go: 'idle', nervous: 'nervous', think: 'think', build: 'build', fight: 'bash', wave: 'wave', phone: 'phone', cower: 'cower' };
export const GAITS = ['walk', 'walkf', 'run', 'hurt', 'zwalk', 'zwalk2', 'zrun'];

/**
 * The one place that picks a motion clip. Legs walk exactly when the body travels:
 * a moving body always gets a gait and a standing one never does.
 */
export function clipOf({ id, zombie, type, woman, sick, v, clip }, act, moving) {
  if (moving) {
    if (!zombie && !sick && (act === 'fight' || act === 'cower')) return 'run'; // a zombie is in the room: nobody strolls
    const fast = v > (clip === 'run' || clip === 'zrun' ? 1.5 : 1.9);
    if (zombie) return type === 'runner' && fast ? 'zrun' : ['zwalk', 'zwalk2', 'hurt'][Math.abs(id) % 3];
    return fast ? 'run' : sick ? 'hurt' : woman ? 'walkf' : 'walk';
  }
  if (zombie && act === 'feed') return 'cower'; // crouched over somebody
  if (zombie) return act === 'attack' ? 'bash' : 'zidle'; // 'bash' and 'reach' are posed in people3d.js: the recorded clip is a polite knock on a door
  const still = STILL[act] ?? 'idle';
  return sick && still === 'idle' ? 'zidle' : still;
}

const FACING = ['check', 'inspect', 'recruit', 'meet', 'care', 'gather'];
/** Two places in a room, a step apart, where neither the pillars nor the curtains hide anyone. `n` counts the pairs already there. */
function pairSpots(r, n) {
  const a = EDGE[r], w = EDGE[r + 1] - a, [l, k] = r < 2 ? [0.6, 0.82] : [0.36, 0.58];
  return [a + w * l, a + w * k, [-1.3, -2.5, -3.5][n % 3]];
}
const together = (a, b) => !a.going && !b.going && Math.hypot(a.X - b.X, a.Z - b.Z) < 1.7;
/** Stand `m` and the person they talk to side by side in view. The other one goes along with it through `hosted`. */
function face(m, v, goal, r, n) {
  const [a, b, lane] = pairSpots(r, n), first = m.col < v.col;
  goal.col = goal.simX = first ? a : b; goal.lane = lane; goal.look = v; v.host = { col: first ? b : a, lane, by: m, r };
  const near = (q, col) => Math.abs(q.col - col) * COL + Math.abs(q.lane - lane) < 0.46; // close enough not to set off again
  return near(m, goal.col) && near(v, v.host.col);
}
/** Somebody on an errand meets the person they came for. Returns what they are seen doing. */
export function pairUp(m, p, goal, act, ctx) {
  m.host = null; if (!FACING.includes(act)) return act;
  const v = ctx.at(p.work.who), r = roomOf(m); let ready = true; if (!v) return 'idle';
  if (r !== 2 && !v.busy && roomOf(v) === r && Math.abs(v.f - m.f) < 0.05) { const key = `t${Math.round(m.f)}${r}`, n = ctx.ranks.get(key) ?? 0; ctx.ranks.set(key, n + 1); ready = face(m, v, goal, r, n); }
  return ready && together(m, v) ? act : 'idle';
}
/** The one who is spoken to comes and stands where the talk is. */
export function hosted(m, goal, act) {
  const h = m.host; m.host = null;
  if (!h || !CALM.includes(act) || roomOf(m) !== h.r || Math.abs(goal.f - m.f) > 0.05) return act;
  goal.col = goal.simX = h.col; goal.lane = h.lane; goal.look = h.by; goal.pace = 1.15; return together(m, h.by) ? 'talk' : 'idle';
}

const CALM = ['idle', 'look', 'talk', 'walk'];
/**
 * What Duy does while the rules leave them alone: they move around the room from one
 * thing to the next, and wave only now and then, when you look over or hang up.
 * One of these per tower view. It changes the picture, never the rules.
 */
export class Routine {
  constructor() { this.what = 'window'; this.left = 0; this.turn = 0; this.wave = 0; this.rest = 0; this.watched = this.called = false; }

  /** Advance `dt` seconds. `s`: watched, calling, danger (a zombie on this floor), sick, company (someone calm in the room). */
  next(dt, s) {
    this.rest = Math.max(0, this.rest - dt); this.wave = Math.max(0, this.wave - dt); this.left -= dt;
    if (((s.watched && !this.watched) || (!s.calling && this.called)) && !this.rest && !s.danger) { this.wave = 3.5; this.rest = 75; }
    this.watched = !!s.watched; this.called = !!s.calling;
    if (s.calling) return 'phone';
    const can = s.danger ? ['listen', 'nervous'] : s.sick ? ['nervous', 'think', 'window'] : ['window', 'text', 'listen', 'nervous', 'think', ...(s.company ? ['chat', 'chat'] : [])];
    if (this.left <= 0 || !can.includes(this.what)) {
      const other = can.filter((k) => k !== this.what); this.turn++;
      this.what = other[Math.floor(hash(this.turn * 4.7 + 3) * other.length)]; this.left = 11 + hash(this.turn * 2.3) * 9;
    }
    return this.wave > 0 && !s.danger ? 'wave' : this.what;
  }

  /** Swap the goal and act of a calm Duy for the next thing they do. `m` is the body, `mates` the calm bodies around. */
  apply(dt, m, p, goal, act, mates, s) {
    const r = roomOf({ col: p.x }), stays = p.toX === undefined || p.act !== 'walk' || (p.toX !== STAIR_X && roomOf({ col: p.toX }) === r);
    if (!m || !CALM.includes(act) || !stays || Math.abs(goal.f - m.f) > 0.05) { this.called = !!s.calling; this.watched = !!s.watched; return s.calling && CALM.includes(act) ? 'phone' : act; }
    const near = nearest(m, mates.filter((q) => !q.moving || q.host || q === this.mate), 6), what = this.next(dt, { ...s, company: !!near });
    if (r === 2) { goal.face = 0; return what === 'listen' || what === 'chat' ? 'nervous' : what; }
    if (what === 'chat') { this.mate = near.q; const ready = face(m, near.q, goal, r, 0); goal.pace = 1; return ready && together(m, near.q) ? 'chat' : 'idle'; } // never to thin air
    this.mate = null; // on the landing there is no room to wander
    const a = EDGE[r], b = EDGE[r + 1], exit = r < 2 ? b : a, out = r < 2 ? 1 : -1; // the door is on the side of the stairs
    const at = { window: [0.7, -1], text: [0.76, -2.4], nervous: [0.6, -1.7], think: [0.66, -2.9], listen: [0, null] }[this.what]; // clear of pillars and curtains, so you can see them
    if (what === 'phone' || what === 'wave') { goal.col = m.col; goal.lane = m.lane; } else { // stay put for these, or go where the next thing is done
      goal.col = what === 'listen' ? exit - out * 0.4 : a + (b - a) * at[0]; goal.lane = at[1] ?? undefined;
    }
    goal.simX = goal.col; goal.pace = s.sick ? 0.8 : 1;
    goal.face = what === 'listen' ? out * Math.PI / 2 : what === 'text' ? out * -0.7 : what === 'nervous' ? 0.5 : 0;
    return what;
  }
}
