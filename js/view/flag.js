// The colours over the yard of the command post. Red field, black and white bars that cross behind a white disc, and in the disc
// the Iron Cross, as the films and games do that show this army without the emblem of its party.
import * as THREE from 'three';
import { dress } from './shade.js';

const L = 4.9, H = 2.95, NX = 32, NY = 14, TALL = 11, HEAD = 0.35;
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** The Iron Cross round 0, 0: four arms that widen outwards on hollow sides. */
function cross(g, r, a = 0.13, b = 0.5) { g.beginPath(); for (let i = 0; i < 4; i++) { const c = Math.cos((i * Math.PI) / 2), s = Math.sin((i * Math.PI) / 2), P = (x, y) => [(x * c - y * s) * r, (x * s + y * c) * r]; g[i ? 'lineTo' : 'moveTo'](...P(-a, -a)); g.quadraticCurveTo(...P(-a * 1.15, -0.62), ...P(-b, -1)); g.lineTo(...P(b, -1)); g.quadraticCurveTo(...P(a * 1.15, -0.62), ...P(a, -a)); } g.closePath(); }

function cloth() {
  const W = 1024, D = Math.round((W * H) / L), c = document.createElement('canvas'); c.width = W; c.height = D; const g = c.getContext('2d'), cx = W * 0.44, cy = D / 2, R = (n) => Math.abs((Math.sin(n * 12.9898) * 43758.5453) % 1);
  g.fillStyle = '#8f1712'; g.fillRect(0, 0, W, D);
  for (const [w, col] of [[0.27, '#15130f'], [0.225, '#cfc8b4'], [0.155, '#15130f'], [0.035, '#cfc8b4']]) { const q = w * D; g.fillStyle = col; g.fillRect(0, cy - q / 2, W, q); g.fillRect(cx - q / 2, 0, q, D); }
  g.fillStyle = '#d6cfbb'; g.beginPath(); g.arc(cx, cy, D * 0.335, 0, 7); g.fill(); g.save(); g.translate(cx, cy); g.fillStyle = '#13110e'; cross(g, D * 0.262); g.fill(); g.strokeStyle = '#b9b3a2'; g.lineWidth = D * 0.011; cross(g, D * 0.228, 0.115, 0.485); g.stroke(); g.restore();
  // sun, rain and smoke: seams, stains and a frayed end
  g.fillStyle = 'rgba(20,14,10,.4)'; g.fillRect(0, 0, 9, D); g.fillRect(0, 3, W, 2); g.fillRect(0, D - 6, W, 2); for (let i = 0; i < 90; i++) { const x = R(i) * W, y = R(i + 200) * D, r = 14 + R(i + 400) * 90, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${R(i + 7) > 0.5 ? '30,22,14' : '150,130,100'},${0.05 + R(i + 9) * 0.1})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const d = g.getImageData(0, 0, W, D), p = d.data; for (let i = 0; i < p.length; i += 4) { const x = (i / 4) % W, y = (i / 4 / W) | 0, k = 0.93 + 0.07 * (((x >> 1) + (y >> 1)) & 1) + (R(x * 0.37 + y * 3.1) - 0.5) * 0.08; for (let n = 0; n < 3; n++) p[i + n] *= k; } g.putImageData(d, 0, 0);
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(W, 0); for (let y = 0; y <= D; y += 9) g.lineTo(W - 3 - R(y) * 13 - (R(Math.floor(y / 60) + 31) > 0.72 ? 34 * Math.abs(Math.sin(y * 0.052)) : 0), y); g.lineTo(W, D); g.fill(); g.beginPath(); g.ellipse(W * 0.79, D * 0.76, 13, 8, 0.4, 0, 7); g.ellipse(W * 0.87, D * 0.3, 7, 10, 0.2, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export class Flag {
  constructor({ x, y, z }) {
    this.at = new THREE.Vector3(x, y, z); this.group = new THREE.Group(); this.group.position.copy(this.at); this.t = 0; const std = (o, key) => dress(new THREE.MeshStandardMaterial(o), { key });
    const wood = std({ color: 0xb9b5a8, roughness: 0.55 }, 'pole'), stone = std({ color: 0x8b8880, roughness: 0.95 }, 'pole'), white = std({ color: 0x8f8c82, roughness: 0.95 }, 'pole'), add = (g, m, to) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    this.pole = new THREE.Group(); this.group.add(this.pole); add(new THREE.CylinderGeometry(0.05, 0.095, TALL, 10).translate(0, TALL / 2, 0), wood, this.pole); add(new THREE.SphereGeometry(0.11, 12, 8).translate(0, TALL + 0.07, 0), std({ color: 0xa08a4a, roughness: 0.35, metalness: 0.5 }, 'pole'), this.pole); add(new THREE.CylinderGeometry(0.012, 0.012, TALL - 1.5, 4).translate(0.09, TALL / 2 + 0.7, 0.05), stone, this.pole); add(new THREE.BoxGeometry(0.06, 0.24, 0.12).translate(0.1, 1.2, 0.05), stone, this.pole);
    const foot = new THREE.Group(); this.group.add(foot); add(new THREE.CylinderGeometry(0.42, 0.55, 0.5, 8).translate(0, 0.12, 0), stone, foot); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, s = 0.15 + 0.05 * Math.abs(Math.sin(i * 7.1)); add(new THREE.IcosahedronGeometry(s, 1).translate(Math.cos(a) * 1.25, 0.05, Math.sin(a) * 1.25), white, foot); } // whitewashed stones, set by somebody with too much time
    const g = (this.geo = new THREE.PlaneGeometry(1, 1, NX, NY)); g.attributes.position.setUsage(THREE.DynamicDrawUsage); this.cloth = add(g, std({ map: cloth(), roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.5 }, 'flag'), this.group); this.cloth.frustumCulled = false; this.update(0, 0.5);
  }
  /** `wind` 0..1, `wet` 0..1, `down` 0..1: how far the pole has come down with the command post. */
  update(dt, wind = 0.5, wet = 0, down = 0) {
    this.t += dt; const t = this.t, w = Math.min(1, Math.max(0, (0.5 + 0.55 * wind) * (1 - 0.3 * wet) + 0.13 * Math.sin(t * 0.41) + 0.08 * Math.sin(t * 1.07 + 1))) * (1 - 0.92 * smooth(down * 1.4)), lean = 1.41 * smooth(down) ** 1.6; this.pole.rotation.z = -lean;
    const ax = Math.sin(lean), ay = Math.cos(lean), P = this.geo.attributes.position, head = 0.28 + 0.12 * Math.sin(t * 0.23), dx = -Math.sin(head), dz = Math.cos(head), sag = 0.1 + 1.28 * (1 - w) ** 1.4, amp = 0.16 + 0.34 * w, ph = (this.ph = (this.ph || 0) + dt * (3.4 + 4.4 * w)), ds = (L / NX) * 0.965; let run = 0, drop = 0;
    for (let i = 0; i <= NX; i++) { const s = i / NX, th = -sag * (0.55 + 0.45 * s) - 0.05 * Math.sin(s * 7 - ph * 0.8) * s; if (i) { run += Math.cos(th) * ds; drop += Math.sin(th) * ds; }
      for (let j = 0; j <= NY; j++) { const v = (j / NY) * H, h = TALL - HEAD - v, hang = smooth(s * 3) * smooth(down * 2), back = -Math.sin(th) * v * 0.42 * smooth(s * 2.2), q = amp * smooth(s * 1.6) * (0.35 + 0.65 * s), wave = q * Math.sin(s * 8.2 - ph + v * 0.42) + q * 0.32 * Math.sin(s * 17 - ph * 1.63 + v * 1.1) + (1 - w) * 0.22 * smooth(s * 3) * Math.sin(v * 2.6 + s * 5), a = run - back, y = ay * h - hang * v * (1 - ay) + drop;
        P.setXYZ(j * (NX + 1) + i, ax * h + dx * a + dz * wave, Math.max(0.04 + 0.05 * Math.abs(Math.sin(i * 1.3 + j)), y), dz * a - dx * wave); } }
    P.needsUpdate = true; this.geo.computeVertexNormals();
  }
}
