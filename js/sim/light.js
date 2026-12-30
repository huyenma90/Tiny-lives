// How bright it is anywhere, for the men who have to see what they shoot at. A coarse grid, refreshed a few times a second.
import { X0, X1, Z0, Z1 } from './map.js';
const S = 4, NX = Math.ceil((X1 - X0) / S), NZ = Math.ceil((Z1 - Z0) / S);
export class LightGrid {
  constructor() { this.a = new Float32Array(NX * NZ); this.ambient = 0.16; }
  clear() { this.a.fill(0); }
  pool(x, z, r, k = 1) { const i0 = Math.max(0, Math.floor((x - r - X0) / S)), i1 = Math.min(NX - 1, Math.floor((x + r - X0) / S)), j0 = Math.max(0, Math.floor((z - r - Z0) / S)), j1 = Math.min(NZ - 1, Math.floor((z + r - Z0) / S)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + 0.5) * S - x, dz = Z0 + (j + 0.5) * S - z, q = 1 - (dx * dx + dz * dz) / (r * r); if (q > 0) this.a[j * NX + i] += q * k; } }
  beam(x, z, yaw, len, wide, k) { const dx = Math.sin(yaw), dz = Math.cos(yaw); for (let t = 5; t < len; t += S * 0.8) this.pool(x + dx * t, z + dz * t, Math.max(4.5, 2 + t * wide * 1.5), k * 0.55 * Math.min(1, t / 14) * (t > len * 0.75 ? (len - t) / (len * 0.25) : 1)); }
  at(x, z) { const i = Math.floor((x - X0) / S), j = Math.floor((z - Z0) / S); return this.ambient + (i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : Math.min(1.2, this.a[j * NX + i])); }
}
