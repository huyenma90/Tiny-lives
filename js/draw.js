// A find is drawn before the player's eyes: first the pencil goes along its outlines, then charcoal and wash are laid on, the darkest places
// first, until the photograph stands there. A sheet of paper is laid down with a broad brush, and the writing comes after it.
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (t) => t * t * (3 - 2 * t);
export const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
/** The same drawing every time: a small generator of its own. */
const dice = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** Lines as a pencil would leave them: the picture divided by its own blurred negative. Only blending is used, no pixel is read. */
function pencil(img, w, h) {
  const g = make(w, h), c = g.getContext('2d'), s = make(w / 5, h / 5), q = s.getContext('2d'), s2 = make(w / 9, h / 9), q2 = s2.getContext('2d'); c.drawImage(img, 0, 0, w, h);
  q.imageSmoothingQuality = q2.imageSmoothingQuality = 'high'; q.drawImage(img, 0, 0, s.width, s.height); q2.drawImage(s, 0, 0, s2.width, s2.height); q2.globalCompositeOperation = 'difference'; q2.fillStyle = '#fff'; q2.fillRect(0, 0, s2.width, s2.height);
  c.globalCompositeOperation = 'color-dodge'; c.imageSmoothingQuality = 'high'; c.drawImage(s2, 0, 0, w, h);
  const o = make(w, h), k = o.getContext('2d'); k.drawImage(g, 0, 0); k.globalCompositeOperation = 'multiply'; k.drawImage(g, 0, 0); k.drawImage(o, 0, 0); return o;
}
/** Where the outlines run and where it is dark, on a small copy. */
function survey(img, w, h) {
  const W = 132, H = Math.max(20, Math.round((W * h) / w)), c = make(W, H).getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, W, H); const d = c.getImageData(0, 0, W, H).data, L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
  const M = new Float32Array(W * H), A = new Float32Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, gx = L[i - W + 1] + 2 * L[i + 1] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - 1] - L[i + W - 1], gy = L[i + W - 1] + 2 * L[i + W] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - W] - L[i - W + 1]; M[i] = Math.hypot(gx, gy); A[i] = Math.atan2(gx, -gy); }
  return { W, H, L, M, A };
}
/** Strokes that follow the outlines, the strongest first, put in the order in which a hand would get to them. */
function outlines({ W, H, M, A }, R, most = 230) {
  const used = new Uint8Array(W * H), at = [...M.keys()].filter((i) => M[i] > 0.16).sort((a, b) => M[b] - M[a]), L = [];
  for (const i0 of at) {
    if (used[i0]) continue; const run = (dir) => { const P = []; let x = i0 % W, y = Math.floor(i0 / W), a = A[i0] + (dir < 0 ? Math.PI : 0); for (let n = 0; n < 34; n++) { x += Math.cos(a); y += Math.sin(a); const i = Math.round(y) * W + Math.round(x); if (x < 1 || y < 1 || x > W - 2 || y > H - 2 || M[i] < 0.09 || used[i] > 1) break; let b = A[i]; while (b - a > Math.PI / 2) b -= Math.PI; while (b - a < -Math.PI / 2) b += Math.PI; a += (b - a) * 0.6; P.push([x, y]); } return P; };
    const P = [...run(-1).reverse(), [i0 % W, Math.floor(i0 / W)], ...run(1)]; if (P.length < 5) continue; for (const [x, y] of P) for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const i = (Math.round(y) + v) * W + Math.round(x) + u; if (i >= 0 && i < used.length) used[i] = Math.max(used[i], u || v ? 1 : 2); }
    L.push(P); if (L.length >= most) break;
  }
  const out = []; let p = [W * 0.2, H * 0.15]; while (L.length) { let k = 0, best = 1e9; for (let i = 0; i < L.length; i++) { const q = L[i], a = Math.hypot(q[0][0] - p[0], q[0][1] - p[1]), b = Math.hypot(q.at(-1)[0] - p[0], q.at(-1)[1] - p[1]), d = Math.min(a, b) - q.length * 0.25; if (d < best) { best = d; k = b < a ? -i - 1 : i; } } const [q] = L.splice(k < 0 ? -k - 1 : k, 1); if (k < 0) q.reverse(); out.push(q.map(([x, y]) => [(x + 0.5) / W + (R() - 0.5) * 0.002, (y + 0.5) / H + (R() - 0.5) * 0.002])); p = L.length ? q.at(-1) : p; }
  return out;
}
/** Broad strokes that cover the whole sheet, the dark places first. */
function washes(s, w, h, R, size) {
  const L = [], nx = Math.max(3, Math.round(w / size / (s ? 0.92 : 1.05))), ny = Math.max(3, Math.round(h / size / (s ? 0.5 : 0.62))); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = (i + 0.5 + (R() - 0.5) * 0.4) / nx, y = (j + 0.5 + (R() - 0.5) * 0.4) / ny; let lum = 0.5; if (s) lum = s.L[Math.min(s.H - 1, Math.floor(y * s.H)) * s.W + Math.min(s.W - 1, Math.floor(x * s.W))]; L.push({ x, y, k: s ? lum * 0.9 + Math.sin(x * 5 + y * 3) * 0.12 + R() * 0.3 : y + R() * 0.16 }); }
  return L.sort((a, b) => a.k - b.k).map(({ x, y }, n) => { let a = -0.55; if (s) { const i = Math.min(s.H - 2, Math.max(1, Math.round(y * s.H))) * s.W + Math.min(s.W - 2, Math.max(1, Math.round(x * s.W))); let m = 0, u = 0, v = 0; for (let q = -4; q <= 4; q++) for (let r = -4; r <= 4; r++) { const k = i + q * s.W + r; if (s.M[k] > 0.08) { u += Math.cos(s.A[k] * 2) * s.M[k]; v += Math.sin(s.A[k] * 2) * s.M[k]; m += s.M[k]; } } if (m > 1.2) a = Math.atan2(v, u) / 2; } a = (s ? a : -0.06) + (R() - 0.5) * (s ? 0.4 : 0.14); const l = size * (s ? 1.35 + R() * 0.6 : 2 + R()), bow = (R() - 0.5) * size * 0.5, c = Math.cos(a), q = Math.sin(a), d = n % 2 ? -1 : 1, P = []; for (let i = 0; i <= 20; i++) { const t = (i / 20 - 0.5) * d, u = t * l, v = bow * (0.25 - t * t) * 4; P.push([x * w + u * c - v * q, y * h + u * q + v * c]); } return P; });
}

/** Draws onto one canvas over `secs` seconds. finish() puts the rest there at once. */
export class Drawing {
  /** img: the photograph, or null for a bare sheet; paper(ctx, w, h) paints what the sheet looks like when it is done. */
  constructor(canvas, { img = null, paper = null, secs = 6.5, wait = 0, seed = 7, done = null }) {
    const w = canvas.width, h = canvas.height, R = dice(seed * 7919 + 13); Object.assign(this, { c: canvas.getContext('2d'), w, h, R, img, secs, wait, done, t: -wait, over: false, raf: 0, n: 0, m: 0 }); this.full = make(w, h); const f = this.full.getContext('2d'); if (img) f.drawImage(img, 0, 0, w, h); else paper(f, w, h);
    const size = Math.max(w, h) * (img ? 0.085 : 0.13); let S = null; if (img) { S = survey(img, w, h); this.lines = outlines(S, R); this.graphite = this.c.createPattern(pencil(img, w, h), 'no-repeat'); } else this.lines = []; this.wash = washes(S, w, h, R, size); { const more = washes(S, w, h, R, size), n = Math.round(more.length * (img ? 0.35 : 0.1)); this.wash = [...this.wash.slice(0, n), ...this.wash.slice(n).flatMap((q, i) => [q, more[i]]), ...more.slice(-n)]; } this.size = size; this.colour = this.c.createPattern(this.full, 'no-repeat'); this.hatch = img ? this._hatch(S) : [];
    /* a brush is a row of bristles, each with its own load of paint */ const B = img ? 22 : 30; this.bristles = Array.from({ length: B }, (_, i) => { const o = i / (B - 1) - 0.5, e = 1 - Math.abs(o) * 1.3; return { o: o * (1 + (R() - 0.5) * 0.14), a: (0.2 + R() * 0.5) * (0.5 + e * 0.6), w: (0.035 + R() * 0.055) * (18 / B), from: R() * 0.2 + (1 - e) * 0.16, to: 1 - R() * 0.3 - (1 - e) * 0.2 }; });
  }
  /** Short slanting lines where it is dark, the way a pencil puts in shade. */
  _hatch(S) { const L = [], R = this.R; for (let i = 0; i < 620; i++) { const x = R(), y = R(), l = S.L[Math.min(S.H - 1, Math.floor(y * S.H)) * S.W + Math.min(S.W - 1, Math.floor(x * S.W))]; if (l < 0.5 && R() > l * 1.5) L.push([x, y, 0.02 + R() * 0.035, 0.1 + (0.5 - l) * 0.34]); } return L.sort((a, b) => Math.floor(a[0] * 5) - Math.floor(b[0] * 5) || a[1] - b[1]); }
  start() { if (calm()) return this.finish(); let last = 0; const go = (now) => { if (this.over) return; this.raf = requestAnimationFrame(go); if (now - last < 24) return; this.step(last ? Math.min(0.1, (now - last) / 1000) : 0.016); last = now; }; this.raf = requestAnimationFrame(go); return this; }
  stop() { this.over = true; cancelAnimationFrame(this.raf); }
  step(dt) {
    this.t += dt; if (this.t < 0 || this.over) return; const { c, w, h, secs } = this, t = this.t / secs; if (!this.began) { this.began = true; c.canvas.classList.add('begun'); if (this.img) { c.fillStyle = '#c9c9c4'; c.fillRect(0, 0, w, h); } }
    if (this.img) {
      const a = ease(clamp(t / 0.5)) * this.lines.length, b = clamp((t - 0.2) / 0.36) * this.hatch.length; c.lineCap = c.lineJoin = 'round'; c.globalCompositeOperation = 'multiply'; c.strokeStyle = this.graphite; while (this.n < a) this._line(this.lines[this.n++]);
      c.strokeStyle = '#2b2b2a'; c.lineWidth = w * 0.0016; this.k ??= 0; while (this.k < b) { const [x, y, l, f] = this.hatch[this.k++]; c.globalAlpha = f; c.beginPath(); c.moveTo((x - l * 0.5) * w, y * h + l * w * 0.6); c.lineTo((x + l * 0.5) * w, y * h - l * w * 0.6); c.stroke(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    const from = this.img ? 0.4 : 0, z = clamp((t - from) / (0.94 - from)) * this.wash.length; c.strokeStyle = this.colour; c.lineCap = 'butt'; while (this.m < z) { const k = Math.min(1, z - this.m); this._brush(this.wash[Math.floor(this.m)], this.m % 1, this.m % 1 + Math.min(k, 1 - (this.m % 1))); this.m = k < 1 ? this.m + k : Math.floor(this.m) + 1; }
    if (t > 0.86) { c.globalAlpha = clamp(dt * 5 * ((t - 0.86) / 0.14)); c.drawImage(this.full, 0, 0); c.globalAlpha = 1; } if (t >= 1) this.finish();
  }
  _line(P) { const { c, w, h, R } = this; for (const f of [0.026, 0.011]) { c.lineWidth = w * f; c.globalAlpha = f > 0.02 ? 0.32 : 0.6; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.stroke(); } c.strokeStyle = 'rgba(38,38,37,.5)'; c.lineWidth = w * (0.0012 + R() * 0.0012); c.globalAlpha = 0.75; c.beginPath(); P.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h))); c.stroke(); c.globalAlpha = 1; c.strokeStyle = this.graphite; }
  /** Part of a brush stroke, from a to b of its length. */
  _brush(P, a, b) {
    const { c, size } = this, n = P.length - 1, i0 = Math.floor(a * n), i1 = Math.min(n, Math.ceil(b * n + 0.001)); if (i1 <= i0) return; const N = P.map((p, i) => { const q = P[Math.min(n, i + 1)], o = P[Math.max(0, i - 1)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
    for (const s of this.bristles) { const u0 = Math.max(i0, Math.floor(s.from * n)), u1 = Math.min(i1, Math.ceil(s.to * n)); if (u1 <= u0) continue; c.globalAlpha = s.a; c.lineWidth = size * s.w; c.beginPath(); for (let i = u0; i <= u1; i++) { const x = P[i][0] + N[i][0] * s.o * size * 0.92, y = P[i][1] + N[i][1] * s.o * size * 0.92; if (i > u0) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } c.globalAlpha = 1;
  }
  finish() { if (this.over) return this; this.stop(); this.c.canvas.classList.add('begun'); this.c.globalAlpha = 1; this.c.globalCompositeOperation = 'source-over'; this.c.clearRect(0, 0, this.w, this.h); this.c.drawImage(this.full, 0, 0); this.done?.(); return this; }
}
