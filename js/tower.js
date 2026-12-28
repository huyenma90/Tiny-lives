// Draws the opposite tower, live, from the simulation. The world is 1600x900;
// the facade is painted once at 3x so it stays sharp through the binoculars.
import { Routine } from './motion.js';
import { intro, BOOTH, BREAK } from './intro.js';
import { FLOORS, UNITS, STAIR_X, UNIT_X, alive, line } from './sim.js';

export const W = 1600, H = 900;
const TX = 468, TW = 664, CELL = TW / 9, FH = 82, GROUND = 838;
const HI = 3;
const floorY = (f) => GROUND - f * FH; // the slab people stand on
const px = (x) => TX + x * CELL;
const hash = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const unitSpan = (u) => (u < 2 ? [u * 2, u * 2 + 2] : [u * 2 + 1, u * 2 + 3]);
const CLOTHES = ['#6b7f94', '#94685a', '#5e7a62', '#8a7f55', '#7a5a78', '#4f6a86', '#9a8c7c', '#a35c48', '#56605e', '#b09a6a'];

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function paintBackdrop() {
  const c = canvas(W, H), g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#070c16'); sky.addColorStop(0.55, '#14202c'); sky.addColorStop(0.85, '#3a2f2a'); sky.addColorStop(1, '#20191a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(210,225,240,${0.12 + hash(i) * 0.35})`; g.fillRect(hash(i + 40) * W, hash(i + 90) * 330, 1.3, 1.3); }
  // Three layers of city, each closer and darker.
  for (let layer = 0; layer < 3; layer++) {
    let x = -20, i = layer * 100;
    while (x < W) {
      const w = 45 + hash(i) * 85, h = 170 + hash(i + 1) * (320 - layer * 60);
      g.fillStyle = ['#18222d', '#111a23', '#0b1219'][layer];
      g.fillRect(x, 790 - h + layer * 18, w, h + 60);
      for (let wy = 790 - h + layer * 18 + 10; wy < 770; wy += 13) for (let wx = x + 6; wx < x + w - 8; wx += 11) {
        const r = hash(wx * 3.1 + wy * 7.7);
        if (r > 0.88) { g.fillStyle = r > 0.95 ? 'rgba(160,200,220,.32)' : 'rgba(235,185,110,.4)'; g.fillRect(wx, wy, 5, 6); }
      }
      x += w + hash(i + 2) * 14; i += 3;
    }
  }
  const fires = [[180, 640, 90], [1390, 600, 120], [1500, 690, 70]];
  for (const [x, y, r] of fires) {
    const gl = g.createRadialGradient(x, y, 4, x, y, r); gl.addColorStop(0, 'rgba(255,140,50,.5)'); gl.addColorStop(1, 'rgba(255,90,30,0)');
    g.fillStyle = gl; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const st = g.createLinearGradient(0, GROUND - 14, 0, H); st.addColorStop(0, '#1b2024'); st.addColorStop(1, '#0d1114');
  g.fillStyle = st; g.fillRect(0, GROUND, W, H - GROUND);
  g.fillStyle = 'rgba(230,220,180,.22)'; for (let x = 20; x < W; x += 92) g.fillRect(x, GROUND + 37, 46, 3);
  for (const x of [250, 1330]) { // street lamps
    g.fillStyle = '#0c1013'; g.fillRect(x - 2, GROUND - 130, 4, 136); g.fillRect(x - 2, GROUND - 130, 30, 3);
    const gl = g.createRadialGradient(x + 26, GROUND - 124, 2, x + 26, GROUND - 90, 120); gl.addColorStop(0, 'rgba(255,205,130,.6)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
    g.fillStyle = gl; g.fillRect(x - 110, GROUND - 210, 270, 240);
  }
  const car = (x, col) => {
    g.fillStyle = col; g.beginPath(); g.roundRect(x, GROUND + 4, 96, 20, 6); g.fill();
    g.beginPath(); g.moveTo(x + 16, GROUND + 6); g.lineTo(x + 30, GROUND - 9); g.lineTo(x + 66, GROUND - 9); g.lineTo(x + 80, GROUND + 6); g.fill();
    g.fillStyle = '#080a0c'; for (const w of [22, 74]) { g.beginPath(); g.arc(x + w, GROUND + 24, 8, 0, 7); g.fill(); }
  };
  car(300, '#2c3a42'); car(1190, '#4a2f2b'); car(1310, '#30343a');
  return c;
}

function paintFacade() {
  const M = 14, c = canvas((TW + M * 2) * HI, (H + 10) * HI), g = c.getContext('2d');
  g.scale(HI, HI); g.translate(M - TX, 0);
  const top = floorY(FLOORS - 1) - FH;
  const wall = g.createLinearGradient(TX, 0, TX + TW, 0);
  wall.addColorStop(0, '#59605e'); wall.addColorStop(0.5, '#6d716b'); wall.addColorStop(1, '#474e50');
  g.fillStyle = wall; g.fillRect(TX - 8, top - 20, TW + 16, GROUND - top + 20);
  // Weathering.
  for (let i = 0; i < 1500; i++) {
    g.fillStyle = hash(i) > 0.5 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,240,.03)';
    g.fillRect(TX + hash(i + 5) * TW, top + hash(i + 9) * (GROUND - top), 1 + hash(i + 2) * 5, 3 + hash(i + 3) * 30);
  }
  // Parapet, water tank, aerials.
  g.fillStyle = '#3c4344'; g.fillRect(TX - 13, top - 26, TW + 26, 12);
  g.fillStyle = '#2b3235'; g.fillRect(TX + 90, top - 62, 74, 37); g.fillRect(TX + 540, top - 52, 40, 27);
  g.strokeStyle = '#2b3235'; g.lineWidth = 2; g.beginPath(); g.moveTo(TX + 430, top - 26); g.lineTo(TX + 430, top - 68); g.moveTo(TX + 418, top - 58); g.lineTo(TX + 442, top - 58); g.moveTo(TX + 421, top - 50); g.lineTo(TX + 439, top - 50); g.stroke();
  for (let f = 0; f < FLOORS; f++) {
    const y = floorY(f);
    // Cut the openings.
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    for (let col = 0; col < 9; col++) {
      const x = TX + col * CELL;
      if (col === 4) g.fillRect(x + 7, y - FH + 5, CELL - 14, FH - 5);
      else if (col === 0 || col === 8) g.fillRect(x + 6, y - 66, CELL - 12, 66); // balcony doors
      else g.fillRect(x + 8, y - 63, CELL - 16, 50);
    }
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(20,26,28,.55)'; g.fillRect(TX - 8, y - 1, TW + 16, 4);
    g.fillStyle = 'rgba(255,255,240,.10)'; g.fillRect(TX - 8, y - 2.4, TW + 16, 1.4);
    for (let col = 0; col < 9; col++) {
      const x = TX + col * CELL;
      g.strokeStyle = '#2a3133'; g.lineWidth = 1.8;
      if (col === 4) {
        g.lineWidth = 1.2; g.strokeStyle = 'rgba(38,46,48,.9)';
        g.strokeRect(x + 7, y - FH + 5, CELL - 14, FH - 5);
        for (const dx of [CELL / 3, 2 * CELL / 3]) { g.beginPath(); g.moveTo(x + dx, y - FH + 5); g.lineTo(x + dx, y); g.stroke(); }
        continue;
      }
      const bal = col === 0 || col === 8;
      if (!bal) {
        g.strokeRect(x + 8, y - 63, CELL - 16, 50);
        g.beginPath(); g.moveTo(x + CELL / 2, y - 63); g.lineTo(x + CELL / 2, y - 13); g.stroke();
        g.fillStyle = 'rgba(235,235,220,.14)'; g.fillRect(x + 5, y - 13, CELL - 10, 3);
        if (hash(f * 17 + col * 5) > 0.62) { // air conditioner with a rust streak
          g.fillStyle = '#8b908b'; g.fillRect(x + 22, y - 10, 25, 9.5); g.strokeStyle = '#4c5352'; g.lineWidth = 0.8;
          g.beginPath(); g.arc(x + 40, y - 5.2, 3.4, 0, 7); g.stroke();
          g.fillStyle = 'rgba(120,70,35,.25)'; g.fillRect(x + 26, y, 3, 18);
        }
      } else {
        g.strokeRect(x + 6, y - 66, CELL - 12, 66);
        g.fillStyle = '#50585a'; g.fillRect(x - 6, y - 1, CELL + 12, 6);
        g.strokeStyle = 'rgba(22,28,30,.95)'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(x - 5, y - 25); g.lineTo(x + CELL + 5, y - 25);
        for (let bx = x - 4; bx <= x + CELL + 5; bx += 5.2) { g.moveTo(bx, y - 25); g.lineTo(bx, y); } g.stroke();
        if (hash(f * 7 + col) > 0.45) { g.fillStyle = '#3f5f3a'; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + 13 + hash(k + f) * 12, y - 12 - hash(k * 3 + f) * 13, 4, 2.2, hash(k) * 6, 0, 7); g.fill(); } g.fillStyle = '#7a4a33'; g.fillRect(x + 12, y - 9, 13, 9); }
        else if (hash(f * 3 + col) > 0.35) { // laundry
          g.strokeStyle = 'rgba(200,200,190,.5)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(x + 6, y - 58); g.lineTo(x + CELL - 6, y - 57); g.stroke();
          for (let k = 0; k < 3; k++) { g.fillStyle = CLOTHES[(f + k * 3) % 10]; g.globalAlpha = 0.75; g.fillRect(x + 12 + k * 17, y - 57, 12, 13 + hash(k + f) * 7); g.globalAlpha = 1; }
        }
      }
    }
  }
  g.fillStyle = '#1e2527'; g.fillRect(TX + 3.65 * CELL, GROUND - 74, CELL * 1.7, 5); // entrance canopy
  return { c, x: TX - M, w: TW + M * 2, h: H + 10 };
}

// One articulated figure, feet at (x, y). Everything that makes a zombie read as
// one at a distance is posture: the lean, the dropped head, the uneven reach.
function figure(g, x, y, o) {
  const { t, seed, dir, act, z, bitten } = o;
  const kid = !z && seed % 11 === 0;
  let h = 45 * (kid ? 0.68 : 0.93 + hash(seed) * 0.12), wide = 1;
  if (z === 'brute') { h *= 1.24; wide = 1.75; }
  const skin = z ? '#7d8f7c' : ['#d6a887', '#c49470', '#b98a68'][seed % 3];
  const top = z ? ['#474c44', '#54453f', '#3c444b'][seed % 3] : CLOTHES[seed % 10];
  const leg = z ? '#2a2c2c' : ['#2f3742', '#4a4238', '#23282e'][seed % 3];
  const ph = t * (z ? (z === 'runner' ? 11 : 2.6) : act === 'run' ? 13 : 6) + seed;
  const moving = ['walk', 'run', 'shamble', 'climb'].includes(act);
  const stride = moving ? Math.sin(ph) * (z && z !== 'runner' ? 0.28 : act === 'run' || z === 'runner' ? 0.75 : 0.42) : 0;
  let lean = z ? (z === 'runner' ? 0.55 : 0.24 + Math.sin(t * 1.7 + seed) * 0.09) : act === 'run' ? 0.3 : act === 'build' ? 0.38 : 0.02;
  if (act === 'fight') lean = -0.12 + Math.sin(t * 9 + seed) * 0.1;
  if (z === 'screamer') lean = -0.2;
  const cower = act === 'cower';
  g.save(); g.translate(x, y); g.scale(dir * (h / 45), h / 45);
  g.lineCap = 'round'; g.lineJoin = 'round';
  const hip = cower ? -11 : -21.5 + (z ? 1.5 : 0) + (moving ? Math.abs(Math.cos(ph)) * 0.9 : 0);
  const sh = [Math.sin(lean) * 15, hip - Math.cos(lean) * 15];
  const head = [sh[0] + Math.sin(lean * (z ? 2.2 : 1)) * 6 + (z ? 1.6 : 0), sh[1] - (z && z !== 'screamer' ? 4.2 : 5.8)];
  const limb = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); };
  const drag = z && z !== 'runner' ? 0.45 : 1; // one leg follows late
  for (const s of [-stride * drag, stride]) {
    const kx = Math.sin(s) * 10 + (cower ? 6 : 1), fx = Math.sin(s) * 19;
    limb([[0, hip], [kx, hip / 2], [fx, moving ? -Math.max(0, Math.cos(ph) * Math.sign(s || 1)) * 2 : 0]], 4 * wide, leg);
  }
  // Arms behind and in front of the torso.
  const arm = (side) => {
    const sway = Math.sin(ph + side * 2) * 0.5;
    let a, b;
    if (z === 'screamer') { a = [sh[0] - 5 + side * 2, sh[1] + 9]; b = [sh[0] - 9 + side * 3, sh[1] + 16]; }
    else if (z) { const r = side ? 1 : 0.72, dy = act === 'attack' || act === 'bash' ? Math.sin(t * 7 + side * 3 + seed) * 5 : Math.sin(t * 2 + side + seed) * 1.8; a = [sh[0] + 6 * r, sh[1] + 5 + side * 2]; b = [sh[0] + 14 * r, sh[1] + 3 + dy + side * 3]; }
    else if (act === 'fight') { a = [sh[0] + 5, sh[1] + 1]; b = [sh[0] + 11 + Math.sin(t * 12 + side * 3) * 4, sh[1] - 4 + side * 6]; }
    else if (act === 'build') { a = [sh[0] + 6, sh[1] + 5]; b = [sh[0] + 12 + Math.sin(t * 5 + seed) * 2, sh[1] + 5]; }
    else if (act === 'talk' && side) { a = [sh[0] + 4, sh[1] + 6]; b = [sh[0] + 9, sh[1] + 1 + Math.sin(t * 4 + seed) * 3]; }
    else if (act === 'wave' && side) { a = [sh[0] + 4, sh[1] - 6]; b = [sh[0] + 5 + Math.sin(t * 7) * 5, sh[1] - 14]; }
    else if (act === 'phone' && side) { a = [sh[0] + 6, sh[1] + 5]; b = [head[0] + 3, head[1] + 1]; }
    else if (bitten && side) { a = [sh[0] + 5, sh[1] + 7]; b = [sh[0] + 1, sh[1] + 9]; } // holding the wound
    else { a = [sh[0] + sway * 3, sh[1] + 7]; b = [sh[0] + sway * 8 + 1, sh[1] + 13.5]; }
    limb([[sh[0], sh[1] + 1.5], a, b], 3 * (wide > 1 ? 1.5 : 1), top);
    g.fillStyle = skin; g.beginPath(); g.arc(b[0], b[1], 1.8, 0, 7); g.fill();
  };
  arm(0);
  limb([[0, hip], [sh[0], sh[1] + 2.5]], 7.4 * wide, top);
  if (!z && hash(seed + 3) > 0.6 && !kid) limb([[-1.5, hip + 1], [1.5, hip + 5]], 7, top); // long shirt or skirt
  arm(1);
  g.fillStyle = skin; g.beginPath(); g.ellipse(head[0], head[1], 3.4, 4.3, z ? 0.45 : 0.05, 0, 7); g.fill();
  g.fillStyle = z ? '#23241f' : ['#1a1512', '#2b1f17', '#77726c', '#14110f'][seed % 4];
  g.beginPath(); g.ellipse(head[0] - 0.9, head[1] - 1.6, 3.7, 3.6, 0.1, Math.PI * 0.85, Math.PI * 1.98); g.fill();
  if (hash(seed + 7) > 0.55) { g.beginPath(); g.ellipse(head[0] - 3, head[1] + 1.5, 1.9, 4.5, 0.15, 0, 7); g.fill(); }
  if (z) {
    g.fillStyle = 'rgba(110,18,14,.85)'; g.beginPath(); g.ellipse(head[0] + 2, head[1] + 2.6, 2, 1.6, 0, 0, 7); g.fill();
    g.fillRect(sh[0] - 1, sh[1] + 4, 4, 5);
    if (z === 'screamer') { g.fillStyle = '#240606'; g.beginPath(); g.ellipse(head[0] + 2, head[1], 1.7, 2.6, 0, 0, 7); g.fill(); }
  } else if (bitten) { g.fillStyle = 'rgba(165,22,18,.95)'; g.beginPath(); g.ellipse(sh[0] + 2.5, sh[1] + 8, 2.6, 2, 0, 0, 7); g.fill(); }
  g.restore();
}

export class TowerView {
  constructor(el) {
    this.el = el; this.g = el.getContext('2d');
    this.back = paintBackdrop(); this.front = paintFacade();
    this.pos = new Map();
    this.look = { x: 800, y: 520 };
    this.binoculars = false; this.routine = new Routine();
    this.zoom = 0; // 0 = naked eye, 1 = binoculars
    this.t = 0;
    this.lit = Array.from({ length: FLOORS }, (_, f) => Array.from({ length: UNITS }, (_, u) => ({ on: hash(f * 13 + u * 7 + 3) > 0.4, warm: hash(f * 5 + u * 11) > 0.35, a: 0 })));
    this.street = Array.from({ length: 7 }, (_, i) => ({ x: hash(i + 60) * W, seed: i * 7 + 3, dir: i % 2 ? 1 : -1 }));
    this.resize();
  }
  resize() {
    const r = this.el.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    this.vw = r.width || innerWidth; this.vh = r.height || innerHeight;
    this.el.width = Math.round(this.vw * d); this.el.height = Math.round(this.vh * d); this.d = d;
  }
  /** Scale that shows the whole tower, however narrow the screen. */
  baseScale() { return Math.min(this.vw / (TW + 60), this.vh / H); }
  /** Radius of each barrel and how far apart the two are; they overlap more on phones. */
  lens() { const r = Math.min(this.vh * 0.4, this.vw * 0.36); return { r, off: Math.min(0.62, (this.vw / 2 - r) / r) }; }
  scale() { const a = this.baseScale(), b = this.lens().r / 109; return a + (b - a) * this.zoom; }
  target() { // floor and column under the centre of the binoculars
    return { f: Math.floor((GROUND - this.look.y) / FH), x: (this.look.x - TX) / CELL };
  }
  move(dx, dy) {
    this.look.x = Math.max(TX - 120, Math.min(TX + TW + 120, this.look.x + dx));
    this.look.y = Math.max(90, Math.min(GROUND + 10, this.look.y + dy));
  }

  place(id, x, f, dt, speed) {
    let p = this.pos.get(id);
    if (!p) { p = { x, f, dir: 1, seen: 0 }; this.pos.set(id, p); }
    const vx = (x - p.x) * Math.min(1, dt * 3 * speed);
    if (Math.abs(x - p.x) > 0.04) p.dir = Math.sign(x - p.x);
    p.moving = Math.abs(x - p.x) > 0.06 || Math.abs(f - p.f) > 0.03;
    p.x += vx;
    p.f += Math.max(-dt * 0.9 * speed, Math.min(dt * 0.9 * speed, f - p.f));
    if (Math.abs(f - p.f) > 0.05) p.x += (STAIR_X - p.x) * Math.min(1, dt * 6 * speed); // always via the stairs
    p.seen = this.t;
    return p;
  }

  draw(tower, dt, { power = true, speed = 1, now = 1320, friend = true, calling = false, story = null } = {}) {
    this.t += dt;
    const { g, d, t } = this;
    this.zoom += ((this.binoculars ? 1 : 0) - this.zoom) * Math.min(1, dt * 9);
    const s = this.scale(), k = this.zoom;
    const cx = 800 + (this.look.x - 800) * k, rest = H - Math.max(this.vh / s, H) / 2 + Math.max(0, this.vh / s - H) * 0.3, cy = rest + (this.look.y - rest) * k; // on tall screens the extra space is mostly sky
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#05080a'; g.fillRect(0, 0, this.el.width, this.el.height);
    g.save();
    if (k > 0.5) {
      const { r: lr, off } = this.lens(), r = lr * d, mx = this.el.width / 2, my = this.el.height / 2;
      g.beginPath(); g.arc(mx - r * off, my, r, 0, 7); g.arc(mx + r * off, my, r, 0, 7); g.clip();
    }
    this.friend = null; this.shown = { s, cx, cy };
    g.setTransform(d * s, 0, 0, d * s, d * (this.vw / 2 - cx * s), d * (this.vh / 2 - cy * s));
    g.fillStyle = '#070c16'; g.fillRect(-W, -2000, W * 3, 2002); // sky and street beyond the painting
    g.fillStyle = '#0d1114'; g.fillRect(-W, H - 2, W * 3, 1500);
    g.drawImage(this.back, 0, 0); // the far city stays soft, as it would in a lens
    for (const x of [0, W * 2]) { g.save(); g.translate(x, 0); g.scale(-1, 1); g.drawImage(this.back, 0, 0); g.restore(); }
    if (!power) { g.fillStyle = 'rgba(6,9,14,.72)'; g.fillRect(-W, -2000, W * 3, 5000); } // the whole city is out
    if (story === null) this.drawStreet(g, tower, dt * speed, t);
    this.drawInside(g, tower, dt, t, { power, speed, friend, calling, now });
    g.drawImage(this.front.c, this.front.x, 0, this.front.w, this.front.h);
    if (!power) { g.fillStyle = 'rgba(5,8,13,.55)'; g.fillRect(TX - 20, -100, TW + 40, H + 100); }
    if (story !== null) this.stage(g, story, t);
    this.drawLight(g, tower, t, now);
    g.restore();
    if (k > 0.5) this.drawLens(g, k);
  }

  /** Remember where the friend is on screen, for the marker drawn over the picture. */
  mark(at, act) {
    const { s, cx, cy } = this.shown;
    this.friend = { x: this.vw / 2 + (px(at.x) - cx) * s, y: this.vh / 2 + (floorY(at.f) - 56 - cy) * s, f: Math.round(at.f), stairs: Math.abs(at.f - Math.round(at.f)) > 0.05, moving: at.moving, v: act === 'run' ? 2.5 : 1, act };
  }

  /** The guard's last stand, in front of the entrance. */
  stage(g, s, t) {
    const at = (x) => 800 + x * 25.6, y = GROUND + 6, w = BOOTH.w * 25.6, h = BOOTH.h * 25.6, x0 = at(BOOTH.x) - w / 2;
    g.fillStyle = '#5f7f86'; g.fillRect(x0, y - h, w, h); g.fillStyle = s > BREAK && hash(Math.floor(t * 9)) > 0.6 ? '#4a4030' : '#ffe2a6'; g.fillRect(x0 + 5, y - h + 8, w - 10, h * 0.5);
    g.fillStyle = '#1d3f6b'; g.fillRect(x0 + 6, y - h - 11, w - 12, 11); g.fillStyle = '#fff'; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.fillText('BẢO VỆ', x0 + w / 2, y - h - 2.5);
    for (const a of intro(s).sort((p, q) => p.z - q.z)) {
      const dir = Math.sin(a.yaw) < 0 ? -1 : 1, act = a.moving ? (a.zombie ? 'shamble' : 'walk') : a.act === 'feed' ? 'cower' : a.act;
      g.save(); g.translate(at(a.x), y + a.z * 3); g.rotate(-(a.fall ?? 0) * 1.5 * dir); figure(g, 0, 0, { t, seed: a.guard ? 5 : a.seed, dir, act, z: a.zombie ? 'walker' : undefined });
      if (a.guard) { g.fillStyle = '#16233a'; g.fillRect(-5, -43, 10, 4); } g.restore();
    }
  }

  drawStreet(g, tower, dt, t) {
    for (const z of this.street) {
      if (tower.lure > 0) z.x += Math.sign(1240 - z.x) * dt * 26;
      else z.x += z.dir * dt * 7;
      if (z.x < 60 || z.x > W - 60) z.dir *= -1;
      const dir = tower.lure > 0 ? Math.sign(1240 - z.x) || 1 : z.dir;
      figure(g, z.x, GROUND + 12 + (z.seed % 4) * 9, { t, seed: z.seed, dir, act: 'shamble', z: 'walker' });
    }
  }

  drawInside(g, tower, dt, t, o) {
    const people = tower.people.filter(alive), hold = line(tower);
    const dead = Array.from({ length: FLOORS }, () => Array(UNITS).fill(0));
    const folk = Array.from({ length: FLOORS }, () => Array(UNITS).fill(0));
    const unitOf = (x) => (x < 2 ? 0 : x < 4 ? 1 : x < 5 ? -1 : x < 7 ? 2 : 3);
    for (const z of tower.zombies) { const u = unitOf(z.x); if (u >= 0) dead[z.f][u]++; }
    for (const p of people) { const u = unitOf(p.x); if (u >= 0) folk[p.f][u]++; }
    for (let f = 0; f < FLOORS; f++) {
      const y = floorY(f);
      for (let u = 0; u < UNITS; u++) {
        const L = this.lit[f][u], [a, b] = unitSpan(u), x0 = px(a), w = px(b) - x0;
        const duy = o.friend && f === 7 && u === 1;
        let want = L.on && !(dead[f][u] && !folk[f][u]) ? 1 : 0;
        if (duy) want = 1;
        if (!o.power) want = 0; // no power, no lamps anywhere
        if (dead[f][u] && folk[f][u]) want *= hash(Math.floor(t * 9) + f * 4 + u) > 0.45 ? 1 : 0.25; // struggle knocks the lamp about
        L.a += (want - L.a) * Math.min(1, dt * 7);
        g.fillStyle = '#141c21'; g.fillRect(x0, y - FH, w, FH);
        g.globalAlpha = L.a; g.fillStyle = duy ? '#e5b45c' : L.warm ? '#bd8f55' : '#8fa6a4'; g.fillRect(x0, y - FH, w, FH);
        const gl = g.createLinearGradient(0, y - FH, 0, y); gl.addColorStop(0, 'rgba(255,240,205,.42)'); gl.addColorStop(1, 'rgba(30,20,15,.35)');
        g.fillStyle = gl; g.fillRect(x0, y - FH, w, FH); g.globalAlpha = 1;
        this.furniture(g, f, u, x0, y, w);
        if (dead[f][u] || tower.doors[f][u] <= 0) { // smears on the wall of a lost flat
          g.fillStyle = 'rgba(105,16,13,.6)';
          for (let i = 0; i < 3; i++) {
            const bx = x0 + 18 + hash(i + f * 9 + u) * (w - 36), by = y - 50 + hash(i + u) * 18, r = 2.5 + hash(i * 5 + f) * 3.5;
            for (let j = 0; j < 7; j++) { const an = hash(i * 7 + j + f) * 6.3, d2 = r * (0.4 + hash(j * 3 + i) * 2.1); g.beginPath(); g.arc(bx + Math.cos(an) * d2, by + Math.sin(an) * d2 * 0.7, r * (0.75 - j * 0.09), 0, 7); g.fill(); }
            g.beginPath(); g.moveTo(bx - 1.2, by); g.lineTo(bx + 1.2, by); g.lineTo(bx + 0.3, by + 9 + hash(i + 2) * 16); g.fill();
          }
        }
      }
      const sx = px(4); // stairwell
      g.fillStyle = o.power ? '#4a5a58' : '#1c2628'; g.fillRect(sx, y - FH, CELL, FH);
      g.fillStyle = 'rgba(12,18,20,.75)'; g.beginPath();
      for (let i = 0; i < 8; i++) { const h = (i + 1) * FH / 8, xx = f % 2 ? sx + CELL - 7 - (i + 1) * (CELL - 14) / 8 : sx + 7 + i * (CELL - 14) / 8; g.rect(xx, y - h, (CELL - 14) / 8, 5); } g.fill();
      if (tower.barrier[f] > 0) this.barricade(g, sx, y, tower.barrier[f], f);
    }
    const speed = Math.max(0.0001, o.speed);
    for (const p of people) {
      const at = this.place(p.id, p.x, p.f, dt, speed);
      let act = p.act === 'look' ? 'idle' : p.act, does = null;
      if (p.work) { does = act; act = { fetch: 'build', care: 'build', build: 'build', go: 'walk', cower: 'cower', fight: 'fight', run: 'run', window: 'idle', nervous: 'idle', think: 'idle', idle: 'idle' }[act] ?? 'talk'; if (p.key === 'duy' && o.calling) does = act = 'phone'; }
      else if (p.key === 'duy' && ['idle', 'talk'].includes(act) && !at.moving) {
        does = this.routine.next(dt * o.speed, { watched: this.binoculars, calling: o.calling, danger: tower.zombies.some((z) => z.f === p.f), sick: p.state === 'bitten', company: people.some((q) => q !== p && q.f === p.f && q.u === p.u) });
        act = { phone: 'phone', text: 'phone', wave: 'wave', chat: 'talk' }[does] ?? 'idle';
      }
      if (at.moving && !['run', 'fight'].includes(act)) act = p.act === 'run' ? 'run' : 'walk';
      else if (!at.moving && act === 'walk') act = 'idle';
      if (p.key === 'duy') this.mark(at, does ?? act);
      if (p.team && p.key !== 'duy' && this.zoom > 0.3) { g.fillStyle = '#f2b04a'; g.beginPath(); g.arc(px(at.x), floorY(at.f) - 46, 2.2, 0, 7); g.fill(); }
      figure(g, px(at.x), floorY(at.f) - 1, { t, seed: p.look, dir: at.dir, act, bitten: p.state === 'bitten' });
    }
    for (const z of tower.zombies) {
      const at = this.place(z.id, z.x, z.f, dt, speed);
      if (z.from === 'duy') this.mark(at, 'zombie');
      figure(g, px(at.x), floorY(at.f) - 1, { t, seed: z.look, dir: at.dir, act: at.moving ? 'shamble' : z.act, z: z.type });
      if (z.type === 'screamer') for (let i = 0; i < 2; i++) { // the scream, as rings
        const r = ((t * 0.6 + i / 2 + hash(z.id)) % 1) * 30; g.strokeStyle = `rgba(230,225,200,${0.4 * (1 - r / 30)})`; g.lineWidth = 1; g.beginPath(); g.arc(px(at.x) + at.dir * 3, floorY(at.f) - 40, r, 0, 7); g.stroke();
      }
    }
    for (const [id, p] of this.pos) if (p.seen < t - 1) this.pos.delete(id);
    this.hold = hold;
  }

  furniture(g, f, u, x, y, w) {
    const s = f * 31 + u * 17; g.fillStyle = 'rgba(28,24,22,.6)';
    if (hash(s) > 0.4) { g.fillRect(x + w * 0.1, y - 17, w * 0.3, 17); g.fillRect(x + w * 0.1, y - 28, 6, 28); } // sofa
    if (hash(s + 1) > 0.35) { g.fillRect(x + w * 0.72, y - 54, w * 0.17, 54); } // wardrobe
    if (hash(s + 2) > 0.5) { g.fillRect(x + w * 0.48, y - 22, w * 0.18, 3); g.fillRect(x + w * 0.5, y - 22, 2, 22); g.fillRect(x + w * 0.63, y - 22, 2, 22); }
    g.fillStyle = 'rgba(70,45,35,.5)'; if (hash(s + 3) > 0.4) g.fillRect(x + w * (0.3 + hash(s + 4) * 0.3), y - 58, 17, 12); // picture
    g.fillStyle = f % 2 ? 'rgba(120,96,82,.55)' : 'rgba(88,104,104,.55)'; // curtains
    if (hash(s + 5) > 0.45) { const c = u < 2 ? x + w - 24 : x + 8; g.fillRect(c, y - 66, 13, 54); g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 3; i++) g.fillRect(c + 2 + i * 4, y - 66, 1.4, 54); }
  }

  barricade(g, x, y, hp, f) {
    const n = Math.ceil(hp / 11), col = ['#7b5a3c', '#5d4a3a', '#8a7a62', '#59646a', '#6d3f33'];
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 3), w = 17 + hash(i + f * 5) * 7, h = 9 + hash(i * 3 + f) * 4;
      g.save(); g.translate(x + 15 + (i % 3) * 19 + (row % 2) * 4, y - 5 - row * 10.5); g.rotate((hash(i * 7 + f) - 0.5) * 0.5);
      g.fillStyle = col[(i + f) % 5]; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 0.8; g.strokeRect(-w / 2, -h / 2, w, h);
      g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.stroke(); g.restore();
    }
  }

  drawLight(g, tower, t, now) {
    if (tower.lure > 0) {
      const a = 0.75 + Math.sin(t * 17) * 0.12, gl = g.createRadialGradient(1240, GROUND - 6, 3, 1240, GROUND - 40, 430);
      gl.addColorStop(0, `rgba(255,90,60,${a})`); gl.addColorStop(0.2, `rgba(255,50,40,${a * 0.35})`); gl.addColorStop(1, 'rgba(255,40,30,0)');
      g.fillStyle = gl; g.fillRect(780, 380, 820, 520);
    }
    const dawn = Math.max(0, Math.min(1, (now - 28 * 60) / 120)); // first light
    if (dawn > 0) {
      const gl = g.createLinearGradient(0, H, 0, 0); gl.addColorStop(0, `rgba(255,170,120,${dawn * 0.3})`); gl.addColorStop(1, `rgba(90,130,175,${dawn * 0.26})`);
      g.globalCompositeOperation = 'screen'; g.fillStyle = gl; g.fillRect(-W, -2000, W * 3, 5000); g.globalCompositeOperation = 'source-over';
    }
  }

  drawLens(g, k) {
    const { d } = this, { r: lr, off } = this.lens(), r = lr * d, mx = this.el.width / 2, my = this.el.height / 2;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.save(); g.beginPath(); g.arc(mx - r * off, my, r, 0, 7); g.arc(mx + r * off, my, r, 0, 7); g.clip();
    const v = g.createRadialGradient(mx, my, r * 0.75, mx, my, r * 1.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.85)');
    g.fillStyle = v; g.fillRect(0, 0, this.el.width, this.el.height); g.restore();
    g.strokeStyle = 'rgba(230,240,230,.4)'; g.lineWidth = d;
    g.beginPath(); g.moveTo(mx - 14 * d, my); g.lineTo(mx - 5 * d, my); g.moveTo(mx + 5 * d, my); g.lineTo(mx + 14 * d, my); g.moveTo(mx, my - 14 * d); g.lineTo(mx, my - 5 * d); g.moveTo(mx, my + 5 * d); g.lineTo(mx, my + 14 * d); g.stroke();
  }
}
