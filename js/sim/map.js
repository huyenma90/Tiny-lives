// The battlefield: a stretch of the Calvados coast modelled on Omaha. The sea is east (+x), the command post west.
// Across the slope: tidal flat with obstacles, shingle bank and sea wall, grass flat, a 20 m bluff cut by two draws,
// then the plateau with hedgerows, village and headquarters.
import { rng, fbm, noise, clamp, lerp, smooth, distLine, TAU } from './util.js';

/** How much deeper the land behind the bluff is than in the first campaigns; saved games from then are moved along (Sim._load). */
export const DEEP = 45, REAR = -125;
export const X0 = -300 - DEEP, X1 = 240, Z0 = -210, Z1 = 210, W = X1 - X0 + 1, D = Z1 - Z0 + 1; // metres, one height sample per metre
export const HQ = { x: -172 - DEEP, z: 0, r: 11 };
/** The grass airstrip behind the command post, and the three plots beside it where a hangar fits. */
/** The two light anti-aircraft towers beside the command post: one on each side, the northern one across the road. */
/** The flagpole in the middle of the yard. */
export const FLAG = [HQ.x + 17, -1.5];
export const FLAKS = [[HQ.x + 3, -22.6], [HQ.x + 3, 22.6]];
export const STRIP = { x: -220 - DEEP, hw: 8.5, len: 184, slots: [-40, 0, 40].map((z) => ({ x: -246 - DEEP, z })) };
/** The empty houses: where they stand and which way they look. */
export const VILLAS = [[-166, -31, 1.5], [-145, -9, 1.6], [-172, 29, 1.68]];
export const DRAWS = [{ z: -78, w: 15, name: 'D-1 Vierville' }, { z: 82, w: 16, name: 'E-3 Colleville' }];
export const LAYERS = ['sand', 'grass', 'shingle', 'mud', 'road', 'cobble'];

/** Where the shingle bank runs, as x for a given z: a shallow crescent. */
export const coast = (z) => 18 * Math.min(1.6, (z / 200) ** 2) + 2.5 * Math.sin(z * 0.043) - 4;
const drawAt = (x, z) => { let k = 0; for (const d of DRAWS) k = Math.max(k, Math.exp(-(((z - d.z - 9 * Math.sin((x + 40) * 0.035)) / d.w) ** 2) * 1.2)); return k; };
/** The headlands at both ends, where the bluff comes down to the beach as a cliff. */
const cliffAt = (z) => Math.max(smooth(-158, -182, z), smooth(168, 190, z));

export const ROADS = [
  { w: 3.2, k: 'cobble', line: [[-250, 0], [-217, 16], [-195, 17], [-168, 11], [-144, 8], [-128, 3], [-122, -30], [-118, -66], [-100, -80], [-70, -87], [-40, -84], [-16, -76]] },
  { w: 3.0, k: 'road', line: [[-168, 11], [-146, 26], [-126, 42], [-116, 70], [-98, 86], [-66, 75], [-40, 74], [-16, 80]] },
  { w: 2.6, k: 'road', line: [[-16, -150], [-15, -110], [-16, -76], [-19, -40], [-20, 0], [-18, 40], [-16, 80], [-10, 120], [-6, 150]] },
  { w: 2.6, k: 'road', line: [[-122, -30], [-156, -50], [-196, -64], [-222, -96], [-232, -134]] },
  { w: 2.4, k: 'road', line: [[-126, 42], [-162, 54], [-200, 68], [-224, 100], [-236, 142]] },
];

export function baseHeight(x, z) {
  const c = coast(z), u = x - c, k = cliffAt(z), flatK = 1 - k; let y;
  if (u >= 0) { y = 3.1 - 0.0295 * u - 0.00006 * u * u; y += 0.24 * Math.sin(u * 0.115 + Math.sin(z * 0.02) * 1.5 + noise(z * 0.03, 3) * 2) * smooth(14, 40, u) * (1 - smooth(105, 150, u)); y += (fbm(x * 0.05, z * 0.05, 3) - 0.5) * 0.3; } else {
    y = 3.1 + 1.5 * smooth(0, -6, u); y += 0.9 * smooth(-8, -34, u) + (fbm(x * 0.09, z * 0.09, 3) - 0.5) * 1.5 * smooth(-8, -16, u) * smooth(-44, -34, u);
    const wob = (fbm(z * 0.045, 8, 3) - 0.5) * 26, a = lerp(-38, 2, k), b = lerp(-88, -9, k), t = clamp((u + wob * flatK - a) / (b - a)), top = lerp(24, 26, k);
    const s = lerp(t * t * (3 - 2 * t), Math.pow(t, 0.7), k), gully = (fbm(z * 0.13, x * 0.03, 3) - 0.5) * 5 * Math.sin(Math.PI * t) * flatK;
    const bluff = 5.4 + (top - 5.4) * s + gully * (t > 0 && t < 1 ? 1 : 0), plate = (fbm(x * 0.016, z * 0.016, 4) - 0.5) * 5 * smooth(-90, -125, u);
    y = lerp(y, bluff, smooth(0, 0.03, t)) + plate;
    const d = drawAt(x, z) * smooth(-24, -40, u) * (1 - smooth(-150, -118, -u * -1)); void d;
    const cut = drawAt(x, z) * flatK, ramp = 5.2 + (y - 5.2) * smooth(-30, -138, u) * smooth(-20, -60, u); if (cut > 0.01) y = lerp(y, Math.min(y, ramp), clamp(cut * 1.35));
  }
  return y;
}

export function buildMap(seed = 1944) {
  const R = rng(seed), H = new Float32Array(W * D), shore = new Float32Array(D), L = new Uint8Array(W * D * 4), hard = new Uint8Array(W * D), base = new Float32Array(W * D); // base: the ground as it was before anything exploded
  const at = (i, j) => j * W + i;
  const hqLevel = baseHeight(HQ.x, HQ.z);
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const x = X0 + i, z = Z0 + j; let y = baseHeight(x, z);
    y = lerp(y, hqLevel, 1 - smooth(20, 46, Math.hypot(x - HQ.x, (z - HQ.z) * 0.9))); y = lerp(y, hqLevel, 1 - smooth(2, 26, Math.hypot(Math.max(0, x - STRIP.x - 11, STRIP.x - 38 - x), Math.max(0, Math.abs(z) - STRIP.len / 2 - 6))));
    H[at(i, j)] = y;
  }
  const map = {
    H, L, hard, base, W, D, seed, statics: [], lamps: [], trenches: [], posts: [], walls: [], blocks: [], pits: [], version: 0, strip: { ...STRIP, y: hqLevel },
    height(x, z) { const a = clamp(x - X0, 0, W - 1.001), b = clamp(z - Z0, 0, D - 1.001), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * W + i; return (H[k] * (1 - f) + H[k + 1] * f) * (1 - g) + (H[k + W] * (1 - f) + H[k + W + 1] * f) * g; },
    slope(x, z) { return Math.hypot(this.height(x + 1, z) - this.height(x - 1, z), this.height(x, z + 1) - this.height(x, z - 1)) / 2; },
    /** Is there deep sand here? From the sea up to the foot of the shingle bank; above that it is stones, turf and earth. */
    sandy: (x, z) => x > shore[clamp(Math.round(z - Z0), 0, D - 1)],
    inside: (x, z) => x > X0 + 2 && x < X1 - 2 && z > Z0 + 2 && z < Z1 - 2,
    surface(x, z) { if (this.height(x, z) < 0) return 'water'; const i = clamp(Math.round(x - X0), 0, W - 1), j = clamp(Math.round(z - Z0), 0, D - 1), k = (j * W + i) * 4; if (hard[j * W + i]) return 'stone'; const [g, s, r] = [L[k], L[k + 1], L[k + 2]]; return r > 120 ? 'dirt' : g > 120 ? 'dirt' : s > 120 ? 'stone' : 'sand'; },
    /** A dug hole: flat bottom, steep sides, `depth` under the ground that was there. */
    dig(x, z, yaw, hw, hd, depth) {
      const e = Math.hypot(hw, hd) + 1.5, i0 = Math.max(0, Math.floor(x - e - X0)), i1 = Math.min(W - 1, Math.ceil(x + e - X0)), j0 = Math.max(0, Math.floor(z - e - Z0)), j1 = Math.min(D - 1, Math.ceil(z + e - Z0)), c = Math.cos(yaw), s = Math.sin(yaw);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at(i, j); if (hard[k]) continue; const dx = X0 + i - x, dz = Z0 + j - z, out = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - hw), Math.max(0, Math.abs(dx * s + dz * c) - hd)); const f = 1 - smooth(0.05, 0.95, out); if (!f) continue; H[k] -= depth * f; base[k] -= depth * f; L[k * 4] *= 1 - f; L[k * 4 + 2] = Math.max(L[k * 4 + 2], 235 * f); }
      this.pits.push({ x, z, yaw, hw: hw + 1.1, hd: hd + 1.1 }); this.version++;
    },
    /** A levelled floor at height `y`, or a bed that leans `lean` = [across, along] in the work's own frame, its edges running out into the slope over `run` metres. Ground under the boxes in `keep` is left alone. */
    level(x, z, yaw, hw, hd, y, run, keep = [], lean = null) {
      const e = Math.hypot(hw, hd) + run + 1, i0 = Math.max(0, Math.floor(x - e - X0)), i1 = Math.min(W - 1, Math.ceil(x + e - X0)), j0 = Math.max(0, Math.floor(z - e - Z0)), j1 = Math.min(D - 1, Math.ceil(z + e - Z0)), away = (b, px, pz) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = px - b.x, dz = pz - b.z; return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - b.hw), Math.max(0, Math.abs(dx * s + dz * c) - b.hd)); }, me = { x, z, yaw, hw, hd }, near = keep.filter((b) => Math.hypot(b.x - x, b.z - z) < e + Math.hypot(b.hw, b.hd) + 2);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at(i, j); if (hard[k]) continue; const px = X0 + i, pz = Z0 + j; let f = 1 - smooth(0.7, 0.7 + run, away(me, px, pz)); for (const b of near) f *= smooth(0.35, 1.1, away(b, px, pz)); if (!f) continue; const c = Math.cos(yaw), s = Math.sin(yaw), to = lean ? y + lean[0] * ((px - x) * c - (pz - z) * s) + lean[1] * ((px - x) * s + (pz - z) * c) : y, move = (to - H[k]) * f; H[k] += move; base[k] += (to - base[k]) * f; if (L[k * 4] > 60) { const d = clamp(Math.abs(move) * 1.3) * 0.8; L[k * 4] *= 1 - 0.6 * d; L[k * 4 + 2] = Math.max(L[k * 4 + 2], 240 * d); } }
      this.version++;
    },
    /** A track or a hull presses broken ground flat, a little at a time. Ground that nothing has broken stays as it is. Returns whether anything moved. */
    press(x, z, yaw, hw, hd, y, across, along) {
      const e = Math.hypot(hw, hd), i0 = Math.max(0, Math.ceil(x - e - X0)), i1 = Math.min(W - 1, Math.floor(x + e - X0)), j0 = Math.max(0, Math.ceil(z - e - Z0)), j1 = Math.min(D - 1, Math.floor(z + e - Z0)), c = Math.cos(yaw), s = Math.sin(yaw); let moved = false;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at(i, j); if (hard[k] || Math.abs(H[k] - base[k]) < 0.06) continue; const dx = X0 + i - x, dz = Z0 + j - z, a = dx * c - dz * s, b = dx * s + dz * c; if (Math.abs(a) > hw || Math.abs(b) > hd) continue; const d = y + across * a + along * b - H[k]; if (Math.abs(d) < 0.03) continue; H[k] += d * 0.35; moved = true; } if (moved) this.version++; return moved;
    },
    /** Loose ground does not stand steeper than this: what is too steep slides down to its neighbours. */
    slump(i0, j0, i1, j1, turns = 3) {
      const rest = 0.62, a0 = Math.max(1, i0), a1 = Math.min(W - 2, i1), b0 = Math.max(1, j0), b1 = Math.min(D - 2, j1), o = (k) => H[k] - base[k]; for (let t = 0; t < turns; t++) for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) { const k = at(i, j); if (hard[k]) continue; for (const n of [k + 1, k + W]) { if (hard[n]) continue; const d = H[k] - H[n], own = Math.abs(base[k] - base[n]), over = Math.abs(d) - Math.max(rest, own); if (over > 0 && Math.abs(o(k)) + Math.abs(o(n)) > 0.01) { const m = Math.sign(d) * over * 0.4; H[k] -= m; H[n] += m; } } }
    },
    /** A shell hole: a bowl with a low rim. It replaces what older shells left there, so a beach shelled all night is rough but not a mountain range. Returns the touched area in samples. */
    crater(x, z, r, depth) {
      const e = r * 1.7, i0 = Math.max(0, Math.floor(x - e - X0)), i1 = Math.min(W - 1, Math.ceil(x + e - X0)), j0 = Math.max(0, Math.floor(z - e - Z0)), j1 = Math.min(D - 1, Math.ceil(z + e - Z0));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = at(i, j); if (hard[k]) continue; const d = Math.hypot(X0 + i - x, Z0 + j - z) / r; if (d > 1.7) continue; const was = H[k] - base[k], shape = depth * (d < 1 ? 1.22 * d * d - 1 : 0.22); H[k] = base[k] + lerp(was, shape, 1 - smooth(0.9, 1.7, d)); }
      this.slump(i0, j0, i1, j1); this.version++; return [i0, j0, i1, j1];
    },
  };

  // --- roads: levelled across, and painted ---------------------------------------------------------------
  const roadW = new Float32Array(W * D), roadK = new Uint8Array(W * D);
  for (const r of ROADS) {
    const fine = []; for (let i = 1; i < r.line.length; i++) { const [ax, az] = r.line[i - 1], [bx, bz] = r.line[i], n = Math.ceil(Math.hypot(bx - ax, bz - az)); for (let k = 0; k < n; k++) fine.push([lerp(ax, bx, k / n), lerp(az, bz, k / n)]); }
    const lev = fine.map(([x, z]) => map.height(x, z)); for (let p = 0; p < 8; p++) for (let i = 1; i < lev.length - 1; i++) lev[i] = (lev[i - 1] + lev[i] * 2 + lev[i + 1]) / 4;
    const e = Math.ceil(r.w + 5), best = new Map();
    fine.forEach(([x, z], n) => { for (let j = Math.round(z - Z0) - e; j <= Math.round(z - Z0) + e; j++) for (let i = Math.round(x - X0) - e; i <= Math.round(x - X0) + e; i++) { if (i < 0 || j < 0 || i >= W || j >= D) continue; const d = Math.hypot(X0 + i - x, Z0 + j - z), k = at(i, j), b = best.get(k); if (!b || d < b[0]) best.set(k, [d, lev[n]]); } });
    for (const [k, [d, y]] of best) { H[k] = lerp(H[k], y, 1 - smooth(r.w * 0.6, r.w + 4.5, d)); const w = 1 - smooth(r.w * 0.7, r.w * 1.05, d + (noise((k % W) * 0.4, Math.floor(k / W) * 0.4) - 0.5) * 1.6); if (w > roadW[k]) { roadW[k] = w; roadK[k] = r.k === 'cobble' ? 1 : 0; } }
  }
  map.roadDist = (x, z) => Math.min(...ROADS.map((r) => distLine(r.line, x, z) - r.w));

  // --- ground cover: L = grass, shingle, mud, road; what is left over is sand -----------------------------
  for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
    const k = at(i, j), x = X0 + i, z = Z0 + j, u = x - coast(z), n = fbm(x * 0.11, z * 0.11, 4), y = H[k], sl = map.slope(x, z);
    let g = smooth(-9, -17, u + (n - 0.5) * 16), sh = smooth(1.5, -1.5, u + (n - 0.5) * 3) * smooth(-10, -6.5, u) + 0.35 * smooth(0.62, 0.75, n) * smooth(12, 2, u) * smooth(-2, 1, u), m = 0;
    m = smooth(0.7, 1.15, sl) * (u < -4 ? 1 : 0) + smooth(0.6, 0.72, n) * g * 0.6 + (1 - smooth(16, 40, Math.hypot(x - HQ.x, z - HQ.z) + (n - 0.5) * 22)) * 0.75; m = clamp(m); if (y < 0.4) g = 0;
    const ax = Math.abs(x - STRIP.x), az = Math.abs(z), onS = (1 - smooth(STRIP.hw - 2.2, STRIP.hw + 0.8, ax + (n - 0.5) * 3)) * (1 - smooth(STRIP.len / 2 - 5, STRIP.len / 2 + 1, az + (n - 0.5) * 6)); let pad = 0; for (const q of STRIP.slots) pad = Math.max(pad, 1 - smooth(-1.5, 1.5, Math.max(Math.abs(z - q.z) - 8.4, Math.max(q.x - 8 - x, x - (STRIP.x - 6))) + (n - 0.5) * 3)); // worn earth where wheels go
    const wear = 0.5 + 0.5 * smooth(0.35, 0.6, fbm(x * 0.35, z * 0.05, 3)), r = Math.max(roadW[k], onS * wear, pad * 0.8); m *= 1 - r; sh *= 1 - r; L[k * 4] = g * 255; L[k * 4 + 1] = clamp(sh) * 255; L[k * 4 + 2] = m * 255; L[k * 4 + 3] = r > 0.02 ? (roadK[k] ? 128 + r * 127 : r * 127) : 0;
  }

  // Where the sand ends, seen from the sea: the first two metres in a row that are painted as something else.
  for (let j = 0; j < D; j++) { const firm = (i) => { const k = at(i, j) * 4; return Math.max(L[k], L[k + 1], L[k + 2]) > 120 || (L[k + 3] & 127) > 60; }; let i = Math.round(coast(Z0 + j) + 30 - X0); while (i > 1 && !(firm(i) && firm(i - 1))) i--; shore[j] = X0 + i; }

  // --- what stands on it ----------------------------------------------------------------------------------
  const put = (k, x, z, yaw = 0, o = {}) => { const s = { k, x, z, y: map.height(x, z) + (o.dy || 0), yaw, s: o.s || 1, ...o }; map.statics.push(s); return s; };
  const block = (x, z, hw, hd, yaw = 0, h = 6, o) => map.blocks.push({ x, z, hw, hd, yaw, h, ...o });
  const level = (x, z, r, soft = 3) => { const y = map.height(x, z); for (let j = Math.max(0, Math.floor(z - r - soft - Z0)); j <= Math.min(D - 1, z + r + soft - Z0); j++) for (let i = Math.max(0, Math.floor(x - r - soft - X0)); i <= Math.min(W - 1, x + r + soft - X0); i++) { const d = Math.hypot(X0 + i - x, Z0 + j - z); H[at(i, j)] = lerp(H[at(i, j)], y, 1 - smooth(r, r + soft, d)); } return y; };
  const lamp = (x, z, o = {}) => { map.lamps.push({ x, z, y: map.height(x, z) + 4.7, r: 15, power: 1, ...o }); if (!o.bare) put('lamp', x, z, o.yaw || 0); };

  // Village along the road to Vierville, farms towards Colleville, the church of Saint-Laurent behind.
  const homes = [[-181, -38, 1.2], [-106, -52, -1.9], [-150, -76, 2.6], [-98, -104, 0.3], [-197, -118, 1.5], [-104, 36, 2.2], [-158, 84, -0.6], [-96, 112, 1.1], [-205, 100, 0.4]];
  homes.forEach(([x, z, yaw], i) => { const barn = i % 3 === 1; level(x, z, 9, 4); put(barn ? 'barn' : 'house', x, z, yaw, { s: barn ? 0.95 : 0.9 }); if (barn) block(x, z, 4.1, 7.6, yaw, 6, { site: 1 }); else { const c = Math.cos(yaw), s = Math.sin(yaw), q = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; const [ax, az] = q(4.6, 0.8), [bx, bz] = q(-2.6, -4.6); block(ax, az, 2.6, 6.8, yaw, 7, { site: 1 }); block(bx, bz, 4.6, 2.8, yaw, 7, { site: 1 }); } });
  level(-198, -88, 17, 6); put('church', -198, -88, 0.25, { s: 0.8 }); block(-198, -88, 17, 6.5, 0.25, 14);
  { const c = [-198, -88]; for (let i = 0; i < 26; i++) { const x = c[0] - 16 + (i % 9) * 3.4 + R.range(-0.4, 0.4), z = c[1] + 15 + Math.floor(i / 9) * 3.2; put('grave', x, z, R.range(-0.1, 0.1), { s: R.range(0.8, 1.1), tz: R.range(-0.08, 0.08) }); } }
  // Three tall houses in front of the command post stand empty. They are works, not scenery: men fight from their windows (Sim._opening).
  map.villas = VILLAS; for (const [x, z] of VILLAS) level(x, z, 6.4, 4);
  // Two seaside villas on the promenade, burnt out before the story starts.
  // They have stone floors, which no shell digs up: a hole there would leave the fallen walls and rafters hanging over it.
  const pave = (x, z, hw, hd, yaw = 0) => { const c = Math.cos(yaw), n = Math.sin(yaw); for (let j = Math.floor(z - hw - hd - Z0); j <= z + hw + hd - Z0; j++) for (let i = Math.floor(x - hw - hd - X0); i <= x + hw + hd - X0; i++) { const a = X0 + i - x, b = Z0 + j - z; if (Math.abs(a * c - b * n) < hw + 1 && Math.abs(a * n + b * c) < hd + 1) hard[at(i, j)] = 1; } };
  put('ruin', -31, -28, 1.5708, { s: 1 }); block(-31, -28, 5.4, 4.4, 0, 4); pave(-31, -28, 5.4, 4.4); put('ruin', -30, 32, 1.7, { s: 1.05 }); block(-30, 32, 5.7, 4.7, 0.13, 4); pave(-30, 32, 5.7, 4.7, 0.13);

  // Headquarters and what surrounds it.
  lamp(HQ.x + 15, 12, { yaw: 2.6 }); lamp(HQ.x + 15, -12, { yaw: 0.5 }); lamp(HQ.x - 14, 14, { yaw: 2 }); lamp(HQ.x - 14, -15, { yaw: 1 });
  lamp(-186, 21, { yaw: 3.1 }); lamp(-163, 15.5, { yaw: 3.0, r: 14 }); lamp(-145, 3.5, { yaw: 0.3, r: 14 }); lamp(-131.5, -5, { yaw: 1.2, r: 14 }); lamp(-127, -24, { yaw: 1.6, r: 14 }); lamp(-123, -48, { yaw: 1.6, r: 13, power: 0.85 }); lamp(-113.5, -70, { yaw: 1.2, r: 13, power: 0.8 }); lamp(-134, 38, { yaw: 2.2, r: 14 }); lamp(-113, 62, { yaw: 1.9, r: 13, power: 0.85 }); lamp(-95, 80.5, { yaw: 2.8, r: 12, power: 0.7 }); lamp(-88, -80, { yaw: 0.2, r: 12, power: 0.65 }); lamp(-176, -53, { yaw: 0.4, r: 13, power: 0.8 }); lamp(-62, -92, { yaw: 0, r: 10, power: 0.45, flicker: 1 });
  for (const [x, z] of [[-235, 22], [-240, -20]]) { put('tent', x, z, R.range(-0.2, 0.2)); block(x, z, 2.6, 3.6, 0, 3); }
  put('opel', -195, 26, 1.9); block(-195, 26, 1.2, 3, 1.9, 3); put('opel', -202, 28.5, 1.8); block(-202, 28.5, 1.2, 3, 1.8, 3); put('opel', -131, -36, 0.1); block(-131, -36, 1.2, 3, 0.1, 3);
  block(FLAG[0], FLAG[1], 0.45, 0.45, 0, 0.4);
  for (let i = 0; i < 14; i++) { const a = R.range(0, TAU), r = R.range(14, 20); const x = HQ.x + Math.cos(a) * r, z = Math.sin(a) * r; if (map.roadDist(x, z) > 0.5) { const yaw = R.range(0, TAU); if (![...FLAKS, FLAG].some((f) => Math.hypot(f[0] - x, f[1] - z) < 5)) put(i % 3 ? 'crate' : 'barrel', x, z, yaw); } }
  // Sandbag arcs and wire close around the command post.
  map.bagRing = []; for (let i = 0; i < 9; i++) { const a = -1.15 + i * 0.29, r = 25; if (Math.abs(a - 0.62) < 0.2 || Math.abs(a + 0.35) < 0.1) continue; map.bagRing.push([HQ.x + Math.cos(a) * r, Math.sin(a) * r * 1.05, Math.PI / 2 - a]); }

  // The shore: obstacles in thin rows, more of them low on the beach, as they were laid for landing craft.
  const row = (k, u, z0, z1, step, o = {}) => { for (let z = z0; z < z1; z += step * R.range(0.8, 1.25)) { if (R() < (o.skip || 0)) continue; const x = coast(z) + u + R.range(-3, 3); put(k, x, z + R.range(-1.5, 1.5), o.yaw != null ? o.yaw + R.range(-0.12, 0.12) : R.range(0, TAU), { s: R.range(0.92, 1.1), dy: o.dy ?? -0.12, tx: R.range(-0.06, 0.06), tz: R.range(-0.06, 0.06) }); } };
  row('stake', 88, -150, 155, 9, { yaw: Math.PI / 2, skip: 0.25 }); row('ramp', 72, -145, 150, 21, { yaw: Math.PI / 2, skip: 0.3 }); row('gate', 98, -130, 140, 34, { yaw: Math.PI / 2, skip: 0.2 });
  map.hogs = []; for (const [u, step] of [[52, 13], [40, 17]]) for (let z = -150; z < 155; z += step * R.range(0.75, 1.3)) if (R() > 0.35) map.hogs.push([coast(z) + u + R.range(-2.5, 2.5), z, R.range(0, TAU)]);
  for (const [t, u, z] of [['mines', -3.6, -40], ['mines', -3.8, 28], ['mines', -4.2, 112], ['mines', -3.5, -118]]) put('sign', coast(z) + u, z, Math.PI / 2 + R.range(-0.2, 0.2), { t });
  put('sign', -112, -58, 1.9, { t: 'vierville' }); put('sign', -121, 60, 1.3, { t: 'colleville' }); put('sign', -150, 13, 1.4, { t: 'laurent' }); put('sign', -23.5, -69, 1.5, { t: 'vierville2' });

  // Sea wall: masonry with gaps at the draws and in a few broken places.
  // The pieces overlap a little. Every other one is a hair larger, or two tops at one height would show through each other; turned round, it does not look like its neighbour.
  for (let z = -158; z < 164; z += 4) { const g = DRAWS.some((d) => Math.abs(z - d.z - 4) < 9) || noise(z * 0.07, 5) > 0.74; if (g) continue; const x = coast(z + 2) - 7.2, yaw = Math.atan2(coast(z + 4) - coast(z), 4); map.walls.push({ x, z: z + 2, yaw }); const odd = ((z + 158) / 4) % 2; put('wall', x, z + 2, yaw + odd * Math.PI, { dy: -0.5, s: 1 + odd * 0.006 }); }

  // Trenches on the bluff edge: shallow cuts with a parapet; soldiers use them as ready cover.
  for (const [x, z, a, len] of [[-86, -36, 0, 22], [-82, 14, 0.12, 24], [-84, 46, -0.1, 16], [-88, -118, 0.1, 18], [-80, 118, -0.12, 18]]) {
    const dx = Math.sin(a), dz = Math.cos(a), pts = []; for (let t = -len / 2; t <= len / 2; t += 2) { const zig = 1.1 * Math.sin(t * 0.6); pts.push([x + dx * t + dz * zig, z + dz * t - dx * zig]); }
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const X = X0 + i, Z = Z0 + j; if (Math.abs(X - x) > 6 || Math.abs(Z - z) > len / 2 + 5) continue; const d = distLine(pts, X, Z), k = at(i, j); if (d < 3.2) { H[k] += d < 0.95 ? -1.05 : d < 2.4 ? 0.32 * (1 - smooth(1.2, 2.4, d)) : 0; const q = 1 - smooth(1.4, 3, d); L[k * 4 + 2] = Math.max(L[k * 4 + 2], q * 255); } }
    map.trenches.push(pts); pts.forEach(([px, pz], n) => { if (n % 1 === 0) map.posts.push({ x: px, z: pz, cover: 0.62, high: 1, stand: true }); });
  }
  for (const w of map.walls) if (R() < 0.7) map.posts.push({ x: w.x - 0.9, z: w.z, cover: 0.45, high: 0, stand: true }); // the wall is 1.2 m high: he stands up to fire over it

  // Hedgerows of the bocage, orchard trees, lone oaks. Kept off the roads and out of the draws.
  const field = (x, z) => (Math.abs(x - STRIP.x) < 15 && Math.abs(z) < 200) || (x > STRIP.x - 44 && x < STRIP.x + 14 && Math.abs(z) < STRIP.len / 2 + 8);
  const free = (x, z, m = 1.5) => !field(x, z) && map.roadDist(x, z) > m && !map.blocks.some((b) => Math.hypot(b.x - x, b.z - z) < Math.max(b.hw, b.hd) + m) && Math.hypot(x - HQ.x, z - HQ.z) > 30 && !VILLAS.some((v) => Math.hypot(v[0] - x, v[1] - z) < 8 + m);
  map.hedges = []; for (const [ax, az, bx, bz] of [[-317, -150, -313, -96], [-130, -128, -96, -132], [-126, -154, -126, -104], [-317, 118, -313, 60], [-238, 46, -235, 88], [-104, 128, -178, 122], [-178, 122, -182, 172], [-104, 16, -96, -16], [-96, 60, -92, 40], [-251, -90, -249, -150], [-150, -146, -240, -156], [-120, 150, -90, 156], [-172, -98, -150, -124], [-190, 40, -172, 42]]) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2.2); for (let i = 0; i <= n; i++) { const x = lerp(ax, bx, i / n) + R.range(-0.5, 0.5), z = lerp(az, bz, i / n) + R.range(-0.5, 0.5); if (!free(x, z, 2)) continue; map.hedges.push({ x, z, r: R.range(1.3, 1.9), h: R.range(1.8, 3) }); if (R() < 0.13) put('oak', x, z, R.range(0, TAU), { s: R.range(0.6, 1.0) }); } }
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { const x = -146 + i * 8 + R.range(-1, 1), z = 132 + j * 9 + R.range(-1, 1); if (free(x, z)) put('oak', x, z, R.range(0, TAU), { s: R.range(0.38, 0.5) }); }
  for (let i = 0; i < 74; i++) { const x = R.range(-277, -96), z = R.range(-198, 198); if (free(x, z, 4) && drawAt(x, z) < 0.3) put('oak', x, z, R.range(0, TAU), { s: R.range(0.55, 1.05) }); }
  { const R2 = rng(4401); for (let i = 0; i < 34; i++) { const x = R2.range(-341, -279), z = R2.range(-204, 204), yaw = R2.range(0, TAU), s = R2.range(0.6, 1.1); if (free(x, z, 4)) put('oak', x, z, yaw, { s }); }
    // the airstrip: lanterns along both edges, a windsock, fuel and crates by the plots
    for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { let z = (i / 8 - 0.5) * (STRIP.len - 8); if (e < 0 && STRIP.slots.some((q) => Math.abs(q.z - z) < 3)) z -= 9; /* not in front of a hangar, where the plane comes out */ put('lantern', STRIP.x + e * (STRIP.hw + 1.6), z, 0); lamp(STRIP.x + e * (STRIP.hw + 1.6), z, { bare: 1, r: 5.5, power: 0.6 }); }
    put('windsock', STRIP.x + 14, -58, 2.2); for (const q of STRIP.slots) for (let i = 0; i < 5; i++) put(i % 2 ? 'barrel' : 'crate', q.x + R2.range(4, 8), q.z + 13 + R2.range(-2.5, 2.5), R2.range(0, TAU)); }
  // Flat spots behind the crest where a mortar team can set up in the open: a pair of places each.
  for (let i = 0; i < 11; i++) { const z = -140 + i * 27 + R.range(-4, 4), x = -103 + R.range(-6, 6); if (map.blocks.some((b) => Math.hypot(b.x - x, b.z - z) < Math.max(b.hw, b.hd) + 3) || map.roadDist(x, z) < 1) continue; map.posts.push({ x, z, cover: 0.2, high: 0, role: 0, pair: i + 1 }, { x: x + 0.4, z: z - 0.92, cover: 0.2, high: 0, role: 1, pair: i + 1 }); }
  for (const s of map.statics) s.y = map.height(s.x, s.z) + (s.dy || 0);
  for (const l of map.lamps) l.y = map.height(l.x, l.z) + (l.bare ? 0.6 : 4.7);
  // The houses were only marked out so far, so that trees and hedges keep their places: they stand turned to the road, and as works of their own (js/sim/village.js).
  map.statics = map.statics.filter((s) => s.k !== 'house' && s.k !== 'barn'); map.blocks = map.blocks.filter((b) => !b.site);
  base.set(H); const whole = H.slice(), paint = L.slice(); map.heal = () => { H.set(whole); base.set(whole); L.set(paint); map.pits.length = 0; for (const l of map.lamps) { l.out = false; } map.version++; };
  return map;
}
