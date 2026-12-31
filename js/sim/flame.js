// The flamethrower: a few seconds of fire that reach a stone's throw and set a whole pack alight. What burns keeps burning.
import { clamp, angDiff } from './util.js';
import { coast } from './map.js';
import { speak } from './speak.js';
import { inBox } from './nav.js';

/** Metres it reaches, half the width of the cone in radians, seconds a creature goes on burning and what that costs it each second. */
export const FLAME = { reach: 17, wide: 0.19, last: 4, dps: 42 };
export const tank = (sim, d) => Math.round(d.mag * (1 + 0.5 * Math.max(0, sim.lvl('flamer') - 1)));

export function ignite(sim, m, s, by = null) { if (m.dead || m.under || (m.y < -0.35 && !m.air)) return; m.burn = Math.max(m.burn || 0, s * (sim.sky().rain ? 0.7 : 1)); if (by) m.burnBy = by; }
/** Fire is light: whoever stands near the jet, or near something that burns, can be seen and shot at. */
export function flameLight(sim, L) {
  for (const m of sim.alive) if (m.k === 'flamer' && m.shotT && sim.t - m.shotT < 1.1) { const x = Math.sin(m.yaw), z = Math.cos(m.yaw); L.pool(m.x, m.z, 11, 0.6); L.pool(m.x + x * 9, m.z + z * 9, 20, 0.95); L.pool(m.x + x * 20, m.z + z * 20, 14, 0.5); }
  let n = 0; for (const q of sim.monsters) if (q.burn > 0 && !q.dead && (q.id + sim.tick) % 3 && n++ < 24) L.pool(q.x, q.z, 9, 0.6);
}
/** One creature on fire. */
export function smoulder(sim, m, dt) { m.burn -= dt; if (m.y < -0.35 && !m.air) { m.burn = 0; return; } sim.hurt(m, FLAME.dps * (m.def.armour ? 0.6 : 1) * (1 + 0.3 * Math.max(0, sim.lvl('flamer') - 1)) * dt, { quiet: 1, by: m.burnBy }); }

/** One puff, ten a second. Holds back while one of ours stands in the way. */
export function spray(sim, m, a, T, r) {
  const R = sim.R; for (const o of near(sim, m, r + 1.5)) if (o !== m && !o.dead) { m.fireT = 0.35; return; }
  if (r > 3 && walled(sim, m, T, r)) { m.fireT = 0.4; m.target = null; return; } // not through a wall
  const d = a.d, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), up = 1 + 0.3 * Math.max(0, sim.lvl('flamer') - 1); m.shotT = sim.t; a.mag--; m.puff = (m.puff || 0) + 1; m.fireT = m.puff % 16 ? 1 / d.rate : 0.45 + R() * 0.3; if (m.puff % 16 === 1) speak(sim, m, 'flame', 0.6); sim.stats.shots++;
  sim.mb.each(m.x + fx * 9, m.z + fz * 9, 13, (q) => { if (q.dead || q.under) return; const dx = q.x - m.x, dz = q.z - m.z, e = Math.hypot(dx, dz) - q.r; if (e > d.range || q.air > 5) return; if (Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) > FLAME.wide + q.r / Math.max(1, e)) return; sim.hurt(q, d.dmg * up * (q.def.armour ? 0.6 : 1) * (1 - 0.4 * (e / d.range)), { quiet: 1, by: m }); ignite(sim, q, FLAME.last, m); });
  const l = Math.min(d.range, r + 2.5), x = m.x + fx * l, z = m.z + fz * l; if (m.puff % 6 === 0 && sim.map.height(x, z) > 0.05) patch(sim, x + R.range(-1, 1), z + R.range(-1, 1), 5); const c = Math.cos(m.pitch), n = Math.sin(m.pitch), o = 0.86 * c - 0.11 * n; /* he bends at the waist, and the nozzle goes with him */ sim.emit('flame', { x: m.x + fx * o - fz * 0.23, y: m.y + 1.01 + 0.11 * c + 0.86 * n, z: m.z + fz * o + fx * 0.23, yaw: m.yaw, len: l, ty: T.y + (T.air || 0) + 0.5, id: m.id });
}
/** The jet of the man the player has become: it goes where he points it, up and down too, and burns whatever is in it, our own men as well. */
export function jet(sim, m, d, { x, y, z, yaw, rise, len }) {
  const R = sim.R, fx = Math.sin(yaw), fz = Math.cos(yaw), up = 1 + 0.3 * Math.max(0, sim.lvl('flamer') - 1), ty = y + rise * len; m.puff = (m.puff || 0) + 1;
  sim.mb.each(x + fx * 9, z + fz * 9, 13, (q) => { if (q.dead || q.under) return; const dx = q.x - x, dz = q.z - z, e = Math.max(0, Math.hypot(dx, dz) - q.r); if (e > len + 0.6 || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > FLAME.wide * 0.8 + q.r / Math.max(0.8, e)) return; const at = y + rise * e, lo = q.y + (q.air || 0), w = 0.5 + e * 0.07; if (at < lo - w || at > lo + q.def.h + w) return; const fresh = !(q.burn > 0); sim.hurt(q, d.dmg * up * (q.def.armour ? 0.6 : 1) * (1 - 0.4 * (e / d.range)), { quiet: 1, by: m }); ignite(sim, q, FLAME.last, m); if (fresh && !q.dead) sim.emit('herohit', {}); });
  sim.sb.each(x + fx * 8, z + fz * 8, 11, (o) => { if (o === m || o.dead || o.inside || o.fall > 0) return; const dx = o.x - x, dz = o.z - z, e = Math.hypot(dx, dz); if (e > len || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) > 0.07 + 0.35 / Math.max(0.6, e)) return; const at = y + rise * e; if (at < o.y - 0.4 || at > o.y + 2.3 || sim.wallAt(x, y, z, o.x, o.y + 1.1, o.z) < 1) return; sim.hitMan(o, 6, { x: m.x, z: m.z, open: 1 }); });
  const gx = x + fx * len, gz = z + fz * len, g = sim.map.height(gx, gz); if (m.puff % 5 === 0 && g > 0.05 && ty < g + 1.6) patch(sim, gx + R.range(-0.8, 0.8), gz + R.range(-0.8, 0.8), 5); sim.emit('flame', { x, y, z, yaw, len, ty, id: m.id });
}
/** Burning ground: hurts what walks over it, lights the place, goes out by itself. */
export function patch(sim, x, z, t) { if (x > coast(z) + 60 && sim.map.height(x, z) < 0.05) return; let n = 0; for (const f of sim.fires) if (f.hot) n++; if (n > 36) { const i = sim.fires.findIndex((f) => f.hot); sim.fires.splice(i, 1); } sim.fires.push({ x, z, t: t * (sim.sky().rain ? 0.6 : 1), hot: 1 }); }
export function singe(sim) { for (const f of sim.fires) if (f.hot) sim.mb.each(f.x, f.z, 1.7, (m) => { if (Math.hypot(m.x - f.x, m.z - f.z) < 1.7 && !(m.air > 1.5)) ignite(sim, m, 1.6); }); }
/** The tank on a fallen man's back goes up now and then, and takes what stands over him with it. */
export function burst(sim, m) { sim.sb.each(m.x, m.z, 4.5, (o) => { const d = Math.hypot(o.x - m.x, o.z - m.z); if (o !== m && !o.dead && d < 4.5) sim.hitMan(o, 80 * (1 - 0.6 * d / 4.5), { x: m.x, z: m.z, blast: 1 }); }); sim.emit('fireball', { x: m.x, y: m.y + 0.8, z: m.z }); patch(sim, m.x, m.z, 6); sim.mb.each(m.x, m.z, 5, (q) => { if (Math.hypot(q.x - m.x, q.z - m.z) < 5) { sim.hurt(q, 180, { x: m.x, z: m.z, by: m }); ignite(sim, q, FLAME.last, m); } }); }

/** A house or a rise in the ground between him and what he wants to burn. */
function walled(sim, m, T, r) { if (!sim.sees(m.x, m.y + 1.2, m.z, T.x, T.y + (T.air || 0) + T.def.h * 0.6, T.z, 3)) return true; const n = Math.ceil(r / 1.2); for (const b of sim.map.blocks) if (b.h > 1.4 && Math.hypot(b.x - m.x, b.z - m.z) < r + b.hw + b.hd) for (let i = 1; i < n; i++) if (inBox(b, m.x + (T.x - m.x) * i / n, m.z + (T.z - m.z) * i / n, 0)) return true; return false; }
/** Our own men inside the cone. */
function near(sim, m, r) { const L = []; sim.sb.each(m.x + Math.sin(m.yaw) * r * 0.5, m.z + Math.cos(m.yaw) * r * 0.5, r * 0.6 + 1, (o) => { if (o.inside) return; const dx = o.x - m.x, dz = o.z - m.z, e = Math.hypot(dx, dz); if (e > 0.4 && e < r && Math.abs(angDiff(m.yaw, Math.atan2(dx, dz))) < clamp(0.16 + 0.5 / e, 0, 1)) L.push(o); }); return L; }
