// Land, sea and sky.
import * as THREE from 'three';
import { U, dress, BANK } from './shade.js';
import { layers } from './assets.js';
import { X0, X1, Z0, Z1, W, D } from '../sim/map.js';
import { survey, mesh, CELL, OX, OZ, NX, NZ } from './outland.js';

export const HEIGHT = /* glsl */`
uniform sampler2D uHeight; uniform vec4 uGrid;
float hAt(vec2 p) { vec2 q = clamp(p - uGrid.xy, vec2(0.), uGrid.zw - 1.001), f = fract(q); ivec2 i = ivec2(q); ivec2 e = ivec2(1, 0);
  return mix(mix(texelFetch(uHeight, i, 0).r, texelFetch(uHeight, i + e.xy, 0).r, f.x), mix(texelFetch(uHeight, i + e.yx, 0).r, texelFetch(uHeight, i + e.xx, 0).r, f.x), f.y); }
float hSoft(vec2 p) { return texture2D(uHeight, (p - uGrid.xy + .5) / uGrid.zw).r; }`;
const NOISE = /* glsl */`
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;

/** How sand, grass, shingle, earth and roads look, by world position. */
const paint = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          uniform sampler2D uHeight, uCover, uScar; uniform vec4 uGrid; uniform highp sampler2DArray uAlb, uNor; uniform vec4 uHas; uniform float uRoad, uTide, uShine; ${NOISE}
          float hs(vec2 p) { return texture2D(uHeight, (p - uGrid.xy + .5) / uGrid.zw).r; } vec3 gN; float gR; vec3 gA; float gWet;`)
        .replace('#include <map_fragment>', `{
          vec2 p = vW.xz; float e = 0.8; vec3 base = normalize(vec3(hs(p - vec2(e, 0.)) - hs(p + vec2(e, 0.)), 2. * e, hs(p - vec2(0., e)) - hs(p + vec2(0., e)))); vec4 L = texture2D(uCover, (p - uGrid.xy + .5) / uGrid.zw), sc = texture2D(uScar, (p - uGrid.xy) / (uGrid.zw - 1.));
          float n1 = fb(p * .07), n2 = vn(p * 1.3), steep = smoothstep(.80, .60, base.y); vec2 a = p * .31, b = mat2(.8, -.6, .6, .8) * p * .083;
          float g = smoothstep(.3, .7, L.r + (n2 - .5) * .35), sh = smoothstep(.25, .6, L.g + (n2 - .5) * .3), m = smoothstep(.25, .75, L.b + (n2 - .5) * .4 + sc.r * .5), rd = smoothstep(.12, .45, L.a > .5 ? (L.a - .5) * 2. : L.a * 2.), cob = step(.5, L.a) * rd; 
          // Only what shows is read, for the pictures are the dearest part of the land: uHas says what kinds of ground a tile holds at all. (Graphics cards
          // that cannot skip a picture for a single pixel can still skip it for a whole tile. What is read at the edge of a branch below has no weight yet.)
          float v3 = 1. - rd, v2 = v3 * (1. - m), v1 = v2 * (1. - sh), v0 = v1 * (1. - g);
          #define ALB(q, i) texture(uAlb, vec3(q, i)).rgb
          #define NOR(q, i) (texture(uNor, vec3(q, i)).xyz * 2. - 1.)
          #define LAY(i) (ALB(a, i) * .6 + ALB(b, i) * .4)
          vec3 col = vec3(0.), nn = vec3(0., 0., 1.); float ro = .93, below = vW.y - uTide; gWet = smoothstep(1.25, .12, below + (n1 - .5) * .5) * step(-200., p.x);
          if (uHas.x > .5) if (v0 > .004) { col = LAY(0.) * (.86 + .3 * n1); nn = NOR(p * .27, 0.) * vec3(vec2(mix(.35, 1., smoothstep(3., 1.6, vW.y)) * (.5 + .8 * n1)), 1.); }
          if (uHas.y > .5) if (g * v1 > .004) { vec3 gc = LAY(1.) * mix(vec3(.62, .7, .5), vec3(1.05, .98, .66), smoothstep(.35, .65, n1)); col = mix(col, gc, g); nn = mix(nn, NOR(a * 1.3, 1.), g); }
          if (uHas.z > .5) if (sh * v2 > .004) { col = mix(col, LAY(2.), sh); nn = mix(nn, NOR(a * 1.6, 2.) * vec3(1.6, 1.6, 1.), sh); }
          if (uHas.w > .5) if (m * v3 > .004) { col = mix(col, LAY(3.) * 1.05, m); nn = mix(nn, NOR(a, 3.), m); }
          if (uRoad > .5) if (rd > .004) { if (cob > .01) { col = mix(col, ALB(p * .52, 5.) * vec3(.62, .58, .52), rd); nn = mix(nn, NOR(p * .52, 5.), rd); } else { col = mix(col, LAY(4.), rd); nn = mix(nn, NOR(a, 4.), rd); } }
          if (steep > .01) { vec2 q = abs(base.x) > abs(base.z) ? vW.zy : vW.xy; q += n1 * .6; vec3 rock = texture(uAlb, vec3(q * .2, 3.)).rgb * vec3(1.35, 1.25, 1.05) * (.7 + .5 * smoothstep(.2, .8, vn(vec2(q.x * .12, q.y * 1.6)))); rock = mix(rock, vec3(.36, .33, .27), .35 * smoothstep(.45, .7, vn(vec2(q.x * .05 + 9., q.y * .9)))); col = mix(col, rock, steep * max(step(vW.x, -38.), step(156., abs(vW.z)))); }
          col *= mix(1., .82 + .36 * fb(p * .5), .7); // breaks up the tiles
          col = mix(col, col * .2 + .006, min(1., sc.r * .92)); float spill = sc.g + sc.b; if (spill > .02) { // what they bleed: spatters with an edge, dark and nearly black, and a clearer red where it was one of ours
            float far = smoothstep(.06, .3, length(fwidth(p))), q = vn(p * 2.3) * .5 + vn(p * 7.7 + 3.) * .32 + vn(p * 23.) * .18, st = mix(smoothstep(.015, .07, spill * 1.3 - q * .62), min(1., spill * 1.1), far), rim = smoothstep(.2, .02, spill * 1.3 - q * .62) * (1. - far); vec3 ink = mix(vec3(.05, .006, .005), vec3(.095, .006, .004), sc.b / spill); col = mix(col, ink * (1.25 - .5 * rim) + col * .06, st * .9); ro = mix(ro, .5, st * .8); }
          float wet = max(gWet, uWet * .65); col *= mix(1., .5, wet); ro = mix(ro, uShine, gWet); ro = mix(ro, .42, uWet * (.45 + .5 * smoothstep(.45, .7, n1)));
          nn = normalize(mix(nn, vec3(0., 0., 1.), gWet * .75)); gN = normalize(base + vec3(nn.x, 0., nn.y) * .62); gR = ro; diffuseColor.rgb = col; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gR;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(mat3(viewMatrix) * gN); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;').replace('#include <normal_fragment_maps>', ''); };
/** The same land further out: its heights and cover lie on a coarse grid, hedges and crops divide it into fields, and every steep slope is bare rock. */
const paintFar = (s) => { paint(s); s.fragmentShader = s.fragmentShader.replaceAll('(p - uGrid.xy + .5)', `((p - uGrid.xy) / ${CELL.toFixed(1)} + .5)`).replace('float e = 0.8;', `float e = ${CELL.toFixed(1)};`).replace('steep * max(step(vW.x, -38.), step(156., abs(vW.z)))', 'steep')
  // what is never near needs neither a second picture against the repeating nor the relief of every kind of ground
  .replace('(ALB(a, i) * .6 + ALB(b, i) * .4)', 'ALB(b, i)').replace(/nn = mix\(nn, NOR\(a[^;]*;/g, '').replace('NOR(p * .27, 0.)', 'vec3(0., 0., 1.)').replace('col = mix(col, gc, g);', `{ // fields: 92 by 66 m, turned a little; growth() in outland.js plants its hedges on the same lines
          vec2 q = vec2(p.x + 420., p.y); q = vec2(q.x * .9492 + q.y * .3146, -q.x * .3146 + q.y * .9492) / vec2(92., 66.); vec2 id = floor(q), f = abs(fract(q) - .5) * vec2(92., 66.); float crop = h21(id + 3.7), line = max(smoothstep(43.2, 45.4, f.x), smoothstep(30.2, 32.4, f.y)), flat_ = smoothstep(.9, .97, base.y) * smoothstep(-150., -330., p.x - .0 * p.y + max(0., abs(p.y) - 210.) * -4.); gc *= mix(vec3(1.), mix(vec3(.72, .78, .6), vec3(1.42, 1.2, .8), crop) * (.9 + .2 * step(.5, fract(q.x * 14.)) * step(.55, crop)), flat_); gc *= 1. - .55 * line * flat_; }
          col = mix(col, gc, g);`); };

/** The lines across the land on which its picture has points, west to east: fine where people fight, coarser inland and under the sea. */
const LINES = []; for (let x = X0; x < X1;) { LINES.push(x); x += x < -110 ? 2 : x < 95 ? 1 : 3; } LINES.push(X1);
const LEFT = new Uint16Array(W); for (let i = 0, k = 0; i < W; i++) { while (k < LINES.length - 2 && LINES[k + 1] <= X0 + i) k++; LEFT[i] = k; }
/** How high the land is drawn at a place. `map.height` is finer than the picture inland, by up to a hand's breadth on the edge of a crater: enough to see light under a board that lies there. */
export function seen(map, x, z) { const i = LEFT[Math.max(0, Math.min(W - 1, Math.floor(x - X0)))], a = LINES[i], w = LINES[i + 1] - a, b = Math.floor(z), f = Math.max(0, Math.min(1, (x - a) / w)), g = z - b, h = (p, q) => map.height(p, q); if (f + g < 1) { const o = h(a, b); return o + f * (h(a + w, b) - o) + g * (h(a, b + 1) - o); } const o = h(a + w, b + 1); return o + (1 - f) * (h(a, b + 1) - o) + (1 - g) * (h(a + w, b) - o); }

export class Ground {
  async init(map) {
    this.map = map; this.group = new THREE.Group();
    const [albedo, normal] = await Promise.all([layers('ground/albedo.webp'), layers('ground/normal.webp', { srgb: false })]);
    const h = this.height = new THREE.DataTexture(map.H, W, D, THREE.RedFormat, THREE.FloatType); h.minFilter = h.magFilter = THREE.LinearFilter; h.needsUpdate = true;
    const cover = this.cover = new THREE.DataTexture(map.L, W, D, THREE.RGBAFormat); cover.minFilter = cover.magFilter = THREE.LinearFilter; cover.needsUpdate = true;
    const scar = this.scar = new Scars((x, z, r) => this.burn(x, z, r), () => { for (const q of this.tiles || []) q.burnt = false; this.touched = true; });
    const u = this.u = { uHeight: { value: h }, uGrid: { value: new THREE.Vector4(X0, Z0, W, D) }, uCover: { value: cover }, uAlb: { value: albedo }, uNor: { value: normal }, uScar: { value: scar.rt.texture }, uTide: { value: 0 }, uShine: { value: 0.24 } };
    // one material for every mixture of grounds that a tile can hold; they share their shader
    this.kinds = new Map(); this.kind = (has) => { let mat = this.kinds.get(has); if (mat) return mat; mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); this.kinds.set(has, mat);
    dress(mat, { key: 'ground', uniforms: { ...u, uHas: { value: new THREE.Vector4(has & 1, has & 2, has & 4, has & 8) }, uRoad: { value: has & 16 } }, vertex: (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEIGHT}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, hAt(position.xz) + position.y, position.z);'); },
      fragment: paint }); return mat; };
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEIGHT}`).replace('#include <begin_vertex>', 'vec3 transformed = vec3(position.x, hAt(position.xz) + position.y, position.z);'); };
    const xs = LINES; this.tiles = []; const step = 42, cols = [0]; xs.forEach((x, i) => { if (x - xs[cols.at(-1)] >= step && xs.at(-1) - x > step * 0.6) cols.push(i); }); cols.push(xs.length - 1);
    for (let z = Z0; z < Z1; z += step) for (let i = 1; i < cols.length; i++) { const z1 = Math.min(Z1, z + step), part = xs.slice(cols[i - 1], cols[i] + 1), q = { x0: part[0], x1: part.at(-1), z0: z, z1, burnt: false }; q.m = this._strip(part, z, z1, 1, this.kind(31), depth); this.tiles.push(q); this.group.add(q.m); } this._sort();
    // Beyond the board: the same land continuing, coarse and dark.
    const o = survey(), tex = (d, f, t) => { const x = new THREE.DataTexture(d, NX, NZ, f, t); x.minFilter = x.magFilter = THREE.LinearFilter; x.needsUpdate = true; return x; }, none = new THREE.DataTexture(new Uint8Array(4), 1, 1); none.needsUpdate = true;
    const far = { ...u, uHeight: { value: tex(o.H, THREE.RedFormat, THREE.FloatType) }, uCover: { value: tex(o.L, THREE.RGBAFormat, THREE.UnsignedByteType) }, uGrid: { value: new THREE.Vector4(OX, OZ, NX, NZ) }, uScar: { value: none }, uHas: { value: new THREE.Vector4(1, 1, 1, 1) }, uRoad: { value: 1 } }; u.uFar = far.uHeight; u.uFarGrid = far.uGrid; this.group.add(this._out(far));
    this.sea = this._sea(u); this.group.add(this.sea); this.sky = this._sky(); this.group.add(this.sky); this.touched = false; return this;
  }
  _strip(xs, z0, z1, dz, mat, depth) {
    const nz = Math.round((z1 - z0) / dz) + 1, nx = xs.length, P = new Float32Array(nx * nz * 3), I = new Uint32Array((nx - 1) * (nz - 1) * 6); let k = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = (j * nx + i) * 3; P[o] = xs[i]; P[o + 1] = 0; P[o + 2] = z0 + j * dz; }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I[k++] = a; I[k++] = a + nx; I[k++] = a + 1; I[k++] = a + 1; I[k++] = a + nx; I[k++] = a + nx + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3((xs[0] + xs[nx - 1]) / 2, 8, (z0 + z1) / 2), Math.hypot((xs[nx - 1] - xs[0]) / 2, (z1 - z0) / 2, 30));
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.customDepthMaterial = depth; m.renderOrder = 1.4; /* after what stands on it: the ground is dear to draw, and much of it is covered */ return m;
  }
  _out(far) {
    const { P, I } = mesh(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }); dress(m, { key: 'outland', uniforms: far, fragment: paintFar }); const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.renderOrder = 1.5; return q;
  }
  _sea(u) {
    const xs = []; for (let x = 10; x < X1; x += 2) xs.push(x); for (let x = X1; x < 2600; x = X1 + (x - X1 + 4) * 1.35) xs.push(x); const zs = []; for (let z = -2200; z < Z0;) { zs.push(z); z += Math.max(8, (Z0 - z) * 0.3); } for (let z = Z0; z <= Z1; z += 3) zs.push(z); for (let z = Z1 + 8; z < 2200;) { zs.push(z); z += Math.max(8, (z - Z1) * 0.35); }
    const P = [], I = []; for (const z of zs) for (const x of xs) P.push(x, 0, z); const n = xs.length; for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; I.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    this.seaU = { ...U, ...u, uMoonD: { value: new THREE.Vector3(0.6, 0.35, -0.3).normalize() }, uMoonC: { value: new THREE.Color(0x9db7d8) }, uRough: { value: 0.35 }, uDawnC: { value: new THREE.Color(0) } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.seaU, vertexShader: `uniform float uTime, uTide; varying vec3 vW; varying float vC;
        void main() { vec3 p = position; float d = smoothstep(90., 150., p.x), t = uTime; float w = sin(p.x * .11 + t * .9 + sin(p.z * .03) * 2.) * .34 + sin(p.x * .23 - p.z * .09 + t * 1.3) * .16 + sin(p.z * .17 + p.x * .05 + t * .8) * .12; vC = w; p.y = uTide + w * d + .05 * sin(p.x * .4 + t) * (1. - d); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform sampler2D uDyn, uHeight, uFar; uniform vec4 uArea, uGrid, uFarGrid; uniform vec3 uFogC, uMoonD, uMoonC, uSkyC, uDawnC; uniform float uFogD, uTime, uRough, uTide; uniform vec2 uFogH; varying vec3 vW; varying float vC; ${NOISE} ${BANK}
        vec3 dynAt(vec2 p) { vec2 q = (p - uArea.xy) * uArea.zw; return texture2D(uDyn, q).rgb * step(0., q.x) * step(q.x, 1.) * step(0., q.y) * step(q.y, 1.); }
        vec3 fogged(vec3 col, vec3 p) { vec3 v = p - cameraPosition; float d = length(v), a = max(.02, abs(v.y)), low = exp(-max(0., min(p.y, cameraPosition.y)) / uFogH.x), th = uFogD * d + uFogH.y * d * low * min(1., uFogH.x / a); vec2 o = max(vec2(-640. - p.x, abs(p.z) - 470.), 0.); th += (o.x + o.y) * .005 * step(p.x, 900.) * smoothstep(420., 100., p.x); vec3 lit = dynAt(p.xz); return mix(mix(col, uFogC + lit * .16, clamp(1. - exp(-th), 0., 1.)), (uFogC * 1.5 + uSkyC * .5) * mix(1.12, bankTint(p.xz), exp(-d * .007)) + lit * .15, 1. - exp(-bankThick(p, d))); }
        void main() { vec2 p = vW.xz; float inside = step(p.x, uGrid.x + uGrid.z - 2.) * step(abs(p.y), uGrid.w * .5 - 1.); float bed = inside > .5 ? texture2D(uHeight, (p - uGrid.xy + .5) / uGrid.zw).r : p.x < uGrid.x + uGrid.z - 2. && abs(p.y) < 900. ? texture2D(uFar, ((p - uFarGrid.xy) / ${CELL.toFixed(1)} + .5) / uFarGrid.zw).r : -7. , dist = length(vW - cameraPosition);
          float t = uTime, dep = vW.y - bed; // sheets of water run up the sand and slide back
          float run = .16 * sin(t * .55 + sin(p.y * .05) * 2. + p.y * .02) + .10 * sin(t * .83 + p.y * .11); dep += run * smoothstep(1.2, .0, abs(dep)); if (dep < 0.) discard;
          vec2 q = p * .32; float e = .12; vec2 s1 = vec2(t * .22, t * .07), s2 = vec2(-t * .13, t * .19); 
          float fine = smoothstep(110., 30., dist);
          #define WV(o) (vn((q + o) * 1. + s1) * .55 + vn((q + o) * 2.3 + s2) * .3 + vn((q + o) * 5.1 - s1 * 1.7) * .15 + (fine > 0. ? fine * (vn((q + o) * 11.3 + s2 * 2.3) * .085 + vn((q + o) * 23.7 - s1 * 3.1) * .05) : 0.))
          float w0 = WV(vec2(0.)), wx = WV(vec2(e, 0.)), wz = WV(vec2(0., e)); float amp = mix(.9, .25, smoothstep(60., 420., dist)) * (1. - .3 * fine) * mix(.35, 1., smoothstep(0., 2.5, dep)); vec3 n = normalize(vec3((w0 - wx) / e * amp * .5, 1., (w0 - wz) / e * amp * .5));
          vec3 v = normalize(cameraPosition - vW); float fr = .025 + .975 * pow(1. - max(0., dot(n, v)), 5.); vec3 r = reflect(-v, n); float up = clamp(r.y, 0., 1.);
          vec3 sky = mix(uSkyC * 1.5 + uDawnC, uSkyC * .55, pow(up, .5)); vec3 deep = vec3(.004, .012, .016) + vec3(.02, .035, .035) * exp(-dep * .8); vec3 dl = dynAt(p);
          vec3 h = normalize(v + uMoonD); float sp = pow(max(0., dot(n, h)), mix(420., 90., uRough)) * 7. + pow(max(0., dot(n, h)), 40.) * .22; vec3 col = mix(deep * (1. + dl * 5.) + dl * vec3(.05, .07, .065), sky + dl * .22, fr) + uMoonC * sp * .55;
          float swell = dep * 2.2 - t * .5 + sin(p.y * .06) * 1.6 + fb(p * .06) * 3., band = pow(.5 + .5 * sin(swell), 7.) * smoothstep(3.4, .4, dep), edge = smoothstep(.22, .02, dep), lace = smoothstep(.42, .7, fb(p * .9 + vec2(t * .05, 0.)) + .28 * edge); float foam = clamp((band * .75 + edge * .9) * lace + smoothstep(.5, .72, vC) * .25 * lace * smoothstep(100., 150., p.x), 0., 1.);
          col = mix(col, (uSkyC * 2.6 + uMoonC * .30 + uDawnC + dl * .85) * .75, foam * .8); float al = mix(smoothstep(0., .5, dep) * .75, 1., smoothstep(.3, 2.6, dep)); al = max(al, foam * .8); al = max(al, 1. - exp(-bankThick(vW, dist))); gl_FragColor = vec4(fogged(col, vW), al); }` });
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = 2; return q;
  }
  _sky() {
    this.skyU = { ...U, uMoonD: this.seaU.uMoonD, uMoonC: this.seaU.uMoonC, uCloud: { value: 0.5 }, uDawn: { value: 0 }, uFlash: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: this.skyU, vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 100., 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uMoonD, uMoonC, uSkyC, uFogC; uniform float uCloud, uTime, uDawn, uFlash; uniform vec4 uBank; ${NOISE}
        void main() { vec3 d = normalize(vD); float h = max(0., d.y); vec3 c = mix(uFogC * 1.25, uSkyC * .5, smoothstep(0., .28, h)); c = mix(c, uSkyC * .28, smoothstep(.25, .9, h));
          float east = max(0., d.x); c += uDawn * (vec3(1.0, .36, .09) * pow(east, 3.) * exp(-h * 8.) * .75 + vec3(.13, .15, .22) * (.25 + .5 * east) * exp(-h * 1.8));
          vec2 sp = d.xz / (h + .18); float cl = fb(sp * 1.5 + vec2(uTime * .006, 0.)); cl = smoothstep(.72 - uCloud * .5, 1.02 - uCloud * .35, cl); float md = max(0., dot(d, uMoonD));
          vec3 g = floor(d * 260.); float st = step(.9972, fract(sin(dot(g, vec3(12.9, 78.2, 37.7))) * 43758.5)) * smoothstep(.42, .08, length(fract(d * 260.) - .5)) * 1.7; c += st * (.35 + .65 * fract(g.x * .37)) * vec3(.8, .9, 1.) * .5 * (1. - cl) * smoothstep(.04, .3, h) * (1. - uDawn);
          float disc = smoothstep(.99955, .99972, md); c += disc * uMoonC * 5. * (1. - cl * .85) * (.8 + .3 * vn(d.zy * 90.)); c += uMoonC * (pow(md, 260.) * .8 + pow(md, 24.) * .12) * (1. - cl * .5);
          vec3 cc = uSkyC * .55 + uMoonC * pow(md, 10.) * .35 + uDawn * vec3(.5, .22, .12) * pow(east, 2.) + uFlash * vec3(.7, .8, 1.); c = mix(c, cc, cl * .8 * smoothstep(.0, .12, h)); c = mix(c, (uFogC * 1.5 + uSkyC * .5) * 1.12, uBank.y * smoothstep(-.35, .25, d.x) * exp(-h * h * 260. - h * 6. * (.6 + .8 * vn(vec2(d.z * 9. + uTime * .01, h * 30.))))); gl_FragColor = vec4(c, 1.); }` });
    const q = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); q.frustumCulled = false; q.renderOrder = 1.6; /* behind everything solid, so that only what is left of it is drawn */ return q;
  }
  /** Finds out what kinds of ground each tile holds: sand, grass, shingle, earth, road. The limits are those of the shader, with its noise at its strongest. */
  _sort() {
    const L = this.map.L; for (const q of this.tiles) { let has = q.burnt ? 8 : 0; const i0 = Math.max(0, q.x0 - X0 - 1), i1 = Math.min(W - 1, q.x1 - X0 + 1), j0 = Math.max(0, q.z0 - Z0 - 1), j1 = Math.min(D - 1, q.z1 - Z0 + 1);
      for (let j = j0; j <= j1 && has !== 31; j++) for (let k = (j * W + i0) * 4, e = (j * W + i1) * 4; k <= e; k += 4) { const g = L[k]; if (g < 222) has |= 1; if (g > 30) has |= 2; if (L[k + 1] > 24) has |= 4; if (L[k + 2] > 11) has |= 8; if (L[k + 3] > 13) has |= 16; }
      if (q.has !== has) { q.has = has; q.m.material = this.kind(has); } }
  }
  /** Scorched earth is bare earth. */
  burn(x, z, r) { for (const q of this.tiles) if (!q.burnt && x + r > q.x0 && x - r < q.x1 && z + r > q.z0 && z - r < q.z1) { q.burnt = this.touched = true; } }
  /** Call after craters change the height grid. */
  changed() { this.touched = true; }
  flush(renderer) { if (this.touched) { this._sort(); this.height.needsUpdate = this.cover.needsUpdate = true; this.touched = false; } this.scar.flush(renderer); }
}

/** Marks that stay: scorched earth and spilt blood, painted into a texture that is never cleared during a night. */
class Scars {
  /** `burnt`: told where the earth is scorched; `healed`: told when everything is wiped away. */
  constructor(burnt = () => {}, healed = () => {}) { this.burnt = burnt; this.healed = healed;
    this.rt = new THREE.WebGLRenderTarget(1440, 1260, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); this.queue = []; this.first = true; const N = 256; this.N = N;
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.data = new Float32Array(N * 8); this.ib = new THREE.InstancedInterleavedBuffer(this.data, 8, 1); g.setAttribute('aA', new THREE.InterleavedBufferAttribute(this.ib, 4, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(this.ib, 4, 4));
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uArea: U.uArea }, vertexShader: 'attribute vec4 aA, aB; uniform vec4 uArea; varying vec2 vP; varying vec4 vB; varying float vS; void main() { vP = position.xy; vB = aB; vS = aA.w; vec2 w = aA.xy + position.xy * aA.z; gl_Position = vec4((w - uArea.xy) * uArea.zw * 2. - 1., 0., 1.); }',
      fragmentShader: `varying vec2 vP; varying vec4 vB; varying float vS; ${NOISE} void main() { float a = atan(vP.y, vP.x), r = length(vP), w = .62 + .38 * vn(vec2(a * 2.2 + vS * 17., vS * 31.)) ; float k = smoothstep(w, w * .25, r) * (.6 + .4 * vn(vP * 6. + vS * 9.)); gl_FragColor = vec4(vB.rgb * k, 0.); }` });
    this.scene = new THREE.Scene(); const q = new THREE.Mesh(g, m); q.frustumCulled = false; this.scene.add(q); this.cam = new THREE.Camera();
  }
  scorch(x, z, r, k = 0.6) { this.burnt(x, z, r); this.queue.push([x, z, r, Math.random(), k, 0]); }
  blood(x, z, r, k = 0.35, ours = false) { this.queue.push([x, z, r, Math.random(), 0, ours ? 0 : k, ours ? k : 0]); }
  clear() { this.healed(); this.first = true; this.queue.length = 0; }
  flush(renderer) {
    if (!this.first && !this.queue.length) return; const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.setRenderTarget(this.rt); renderer.autoClear = false;
    if (this.first) { const c = new THREE.Color(); renderer.getClearColor(c); const a = renderer.getClearAlpha(); renderer.setClearColor(0, 0); renderer.clear(true, false, false); renderer.setClearColor(c, a); this.first = false; }
    const n = Math.min(this.N, this.queue.length); for (let i = 0; i < n; i++) { const q = this.queue[i], o = i * 8; this.data.set([q[0], q[1], q[2], q[3], q[4], q[5], q[6] || 0, 0], o); } this.queue.splice(0, n); if (n) { this.g.instanceCount = n; this.ib.needsUpdate = true; renderer.render(this.scene, this.cam); } renderer.autoClear = ac; renderer.setRenderTarget(old);
  }
}
