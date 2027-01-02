// The sand worm. It digs through sand and through nothing else: where the sand ends it has to come up, and from there on it
// crawls over open ground, in plain sight, until it finds sand again.
//   under  it travels beneath the sand: nobody sees it and nothing hurts it
//   up     it has burst out beneath a work and thrashes there; afterwards it goes down again
//   land   it is on firm ground. It moves and fights like the others (monsters.js), only its body is drawn along behind it
import { clamp, lerp, turnTo } from './util.js';
import { coast } from './map.js';

/** How long it is, how far its jaws reach ahead of the spot it is said to stand on, and how deep it travels. Metres. */
export const LONG = 26, JAWS = 5, DEEP = 6;
/** The leap out of the sand: seconds, metres a second, and how high the head goes. */
const LEAP = { t: 1.25, v: 8.5, h: 6 };
/** How long the head takes to go back into the sand, and how far from the edge of it the sand is deep enough. */
const DIVE = 1.3, INTO = 6;

const level = (sim, m) => { m.y = sim.map.height(m.x, m.z); };
/** What its tail will follow: where the head has been, a metre at a time, and how high above the ground (or below it). */
function record(m) {
  const P = m.spoor ||= [], s = Math.sin(m.yaw), c = Math.cos(m.yaw); if (!P.length) { m.run = 0; for (let d = -LONG; d <= 0; d++) P.push([m.x + s * d, m.z + c * d, m.lift, d]); m.hx = m.x; m.hz = m.z; }
  m.run += Math.hypot(m.x - m.hx, m.z - m.hz); m.hx = m.x; m.hz = m.z; if (m.run - P[P.length - 1][3] >= 1) { P.push([m.x, m.z, m.lift, m.run]); while (P.length > LONG + 4) P.shift(); }
}
/** Whatever of it hangs in the air comes down. */
const sag = (m, dt) => { if (!(m.leap > 0)) for (const p of m.spoor) if (p[2] > 0) p[2] = Math.max(0, p[2] - dt * 5); };

/** One moment of its life. Returns false when it is out on firm ground and the common rules apply. */
export function worm(sim, m, dt) {
  if (m.lift == null) m.lift = -DEEP; m.plift = m.lift; record(m); sag(m, dt); m.lash = Math.max(0, (m.lash || 0) - dt * 1.1); if (m.under) return tunnel(sim, m, dt); if (m.land) return crawl(sim, m, dt); return thrash(sim, m, dt);
}

/** What it goes for next: where many men are together, rather what stands on sand, and the command post once the night grows old. */
function prey(sim, m) {
  let best = null, bs = -1e9; for (const s of sim.structs) {
    if (!s.def.box || s.def.pass || s.built < 0.5) continue; let men = 0; sim.sb.each(s.x, s.z, 7, () => { men++; });
    const v = -Math.hypot(s.x - m.x, s.z - m.z) * 0.03 + men * 0.8 + (sim.map.sandy(s.x, s.z) ? 1 : 0) + (s.k === 'hq' ? (sim.progress() > 0.7 ? 2 : -3) : 0) + sim.R(); if (v > bs) { bs = v; best = s; }
  } return best || sim.hq;
}
function tunnel(sim, m, dt) {
  const R = sim.R, d = m.def; m.thinkT -= dt; if (!m.target || m.target.dead || m.thinkT <= 0) { m.thinkT = 6; m.target = prey(sim, m); m.tk = 's'; }
  const T = m.target; let ax = T.x, az = T.z; if (!sim.map.sandy(ax, az)) { az = lerp(m.home ??= m.z, az, 0.4); ax = coast(az) - 5; } // they do not all come ashore at the same spot
  const dx = ax - m.x, dz = az - m.z, l = Math.hypot(dx, dz) || 1, x = m.x + (dx / l) * d.speed * dt, z = m.z + (dz / l) * d.speed * dt; m.yaw = Math.atan2(dx, dz);
  if (!sim.map.sandy(x, z)) { surface(sim, m); return true; }
  m.x = x; m.z = z; level(sim, m); m.lift = Math.max(-DEEP, m.lift - dt * 5); if (sim.tick % 3 === 0) sim.emit('burrow', { x, y: Math.max(0, m.y), z });
  if (l < 3) { m.under = false; m.up = 0; m.upFor = 9 + R() * 3; m.cd = 1.6; burst(sim, m, 7, d.dmg); } return true;
}
const burst = (sim, m, r, dmg) => { sim.blast(m.x, m.y, m.z, r, dmg, { k: 'erupt', foe: 1, by: m }); sim.emit('erupt', { x: m.x, y: m.y, z: m.z }); };
/** The sand has come to an end: out it comes, in one leap. */
function surface(sim, m) { m.under = false; m.land = true; m.leap = LEAP.t; m.ashore = 0; m.target = null; m.tk = ''; m.atk = 0; m.cd = 1; m.speed = 0; m.out = true; level(sim, m); burst(sim, m, 5, m.def.dmg * 0.5); }

function thrash(sim, m, dt) {
  const d = m.def; m.up += dt; m.anim = 'idle'; if (m.cd < 0.7 && !m.mark) m.mark = inReach(sim, m); const T = m.mark; if (T) m.yaw = turnTo(m.yaw, Math.atan2(T.x - m.x, T.z - m.z), dt * 5);
  if (m.cd <= 0) { m.cd = d.cd; m.lash = 1; m.mark = null; if (T && !T.dead && !T.gone) slam(sim, m, T); }
  if (m.up > m.upFor) { m.under = true; m.up = 0; m.thinkT = 0; m.lift = -DEEP; m.spoor = m.mark = null; sim.emit('erupt', { x: m.x, y: m.y, z: m.z, down: 1 }); } return true;
}
/** The nearest man or work around its hole. */
function inReach(sim, m) {
  let T = null, bd = m.def.reach + 4; for (const s of sim.structs) if (s.def.box) { const r = Math.hypot(s.x - m.x, s.z - m.z) - Math.max(...s.def.box); if (r < bd) { bd = r; T = s; } }
  sim.sb.each(m.x, m.z, m.def.reach + 2, (s) => { const r = Math.hypot(s.x - m.x, s.z - m.z) - 2; if (r < bd) { bd = r; T = s; } }); return T;
}
/** It throws its head down on something. */
export function slam(sim, m, T) { m.lash = 1; sim.blast(T.x, m.y, T.z, 3.5, m.def.dmg * 0.55, { k: 'slam', foe: 1, by: m }); }

/** On firm ground. Here only what other creatures do not do: the leap ashore, and going down again where there is sand. */
function crawl(sim, m, dt) {
  m.ashore += dt; const s = Math.sin(m.yaw), c = Math.cos(m.yaw), on = (v) => { m.x += s * v * dt; m.z += c * v * dt; level(sim, m); };
  if (m.leap > 0) { m.leap -= dt; const p = clamp(1 - m.leap / LEAP.t); on(LEAP.v); m.anim = 'move'; m.speed = LEAP.v; m.lift = 4 * LEAP.h * p * (1 - p) - DEEP * (1 - p) ** 2; if (m.leap <= 0) { m.lift = 0; m.speed = 1; sim.blast(m.x + s * 3, m.y, m.z + c * 3, 5, m.def.dmg * 0.5, { k: 'slam', foe: 1, by: m }); } return true; }
  if (m.dive > 0) { m.dive -= dt; const p = clamp(1 - m.dive / DIVE); on(m.def.speed * 0.8); m.lift = -DEEP * p * p; if (m.dive <= 0) { m.land = false; m.under = true; m.thinkT = 0; m.target = null; } return true; }
  if (m.ashore > 6 && !(m.atk > 0) && sim.map.sandy(m.x - INTO, m.z)) { m.dive = DIVE; m.atk = 0; sim.emit('erupt', { x: m.x + s * JAWS, y: m.y, z: m.z + c * JAWS, down: 1 }); return true; }
  return false;
}

/** A point of its body, `s` metres behind the head: [x, z, height above the ground]. */
const Q = [0, 0, 0]; export function along(m, s) {
  const P = m.spoor; let i = P.length - 1; const d = m.run - s; while (i > 0 && P[i][3] > d) i--; const a = P[i], b = P[i + 1] || [m.x, m.z, m.lift, Math.max(a[3] + 0.01, m.run)], k = clamp((d - a[3]) / (b[3] - a[3] || 1)); Q[0] = lerp(a[0], b[0], k); Q[1] = lerp(a[1], b[1], k); Q[2] = lerp(a[2], b[2], k); return Q;
}
/** Goes along what lies above the ground of one that crawls, a step at a time from the jaws to the tail. `fn(x, z)` may return true to stop. */
export function body(m, fn) { const s = Math.sin(m.yaw), c = Math.cos(m.yaw); for (let d = -JAWS + 1; d < LONG - JAWS; d += 2) { if (d <= 0) { if (fn(m.x - s * d, m.z - c * d)) return true; continue; } const p = along(m, d); if (p[2] > -1.5 && fn(p[0], p[1])) return true; } return false; }
/** How far a point is from the nearest part of its body. */
export function off(m, x, z) { let b = 1e9; body(m, (a, c) => { b = Math.min(b, Math.hypot(a - x, c - z)); }); return b; }
