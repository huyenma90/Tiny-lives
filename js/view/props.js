// Stiff things drawn in numbers: weapons on the ground, guns, vehicles, bunkers, houses, obstacles.
// An instance carries its place, the turn of its turret and barrel, how much of it is built and how burnt it is. One that runs on wheels and
// tracks is never half built and never glows; it carries how far each of its sides has rolled instead (tools/bake/moving.mjs says what rolls).
import * as THREE from 'three';
import { dress, U } from './shade.js';
import { HEIGHT } from './ground.js';
import { HUBBED } from './kit.js';

const PARS = /* glsl */`${HEIGHT}
uniform vec3 uLo, uSpan, uPivA, uPivB, uPivC; uniform float uClock; uniform float uTall, uSway, uGust, uSlump, uDrape;
attribute vec4 iA, iQ, iP, iS; attribute vec4 aMat;
#ifdef HUB
attribute vec3 aHub; // the point whose ground carries this piece, and how high its middle is, counted from -HUBBED. 0: the piece bends, every point has its own ground
#define HUBBED ${HUBBED}.
#else
#define aHub vec3(0.)
#endif
varying vec4 vMat; varying vec4 vI; varying vec3 vL;
#ifdef OWN
attribute vec2 aOwn; varying vec2 vOwn; // where on the sheet of stains made for this thing alone
#endif
#ifdef CRANK
attribute vec4 aRoll; uniform vec4 uWheel[CRANK]; uniform vec2 uAxle[CRANK]; // the handwheels of a gun and its magazines (tools/bake/served.mjs). Its glow is the first angle; a gun that is built carries the second one, and how far its magazines are drawn out, on top of its 1
vec3 qCrank(vec3 p, float w) {
  if (aRoll.x < .5) return p; float more = max(iP.w - 1., 0.); if (aRoll.x > 19.) { float m = floor(more / 8.) / 31.; if (w > .5 && m > .97) return uPivB; p.x += aRoll.y * m * .3 * w; return p; }
  int i = int(aRoll.x + .5) - 1; vec3 at = uWheel[i].xyz * w; float a = uAxle[i].y > .5 ? mod(more, 8.) : iS.w, c = cos(a), s = sin(a); p -= at;
  p = uAxle[i].x > .5 ? vec3(p.x * c + p.y * s, -p.x * s + p.y * c, p.z) : vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); return p + at;
}
#endif
#ifdef ROLL
attribute vec4 aRoll; uniform vec4 uWheel[ROLL]; uniform vec4 uBelt; varying float vRoll; // uBelt: where the painted strip begins, how long it is, metres to strip, length of a link
float ran() { return position.x * uSpan.x + uLo.x > 0. ? iP.w : iS.w; }
vec3 qRoll(vec3 p, float w) {
  if (aRoll.x < .5 || aRoll.x > 105.) return p; if (aRoll.x > 95.) { p.yz += aRoll.yz / 80. * uBelt.w * fract(ran() / uBelt.w) * w; return p; }
  vec4 W = uWheel[int(aRoll.x + .5) - 1]; float a = ran() * W.z, c = cos(a), s = sin(a); p.yz -= W.xy * w; p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); p.yz += W.xy * w; return p;
}
#endif
vec3 qTurn(vec3 v, vec4 q) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
// iA: x y z scale | iQ: rotation | iP: turret yaw, barrel pitch, recoil, share built | iS: shade, flash, burnt, glow
// a draped thing turns only about the upright, so the rest of its numbers carry the ground under it (see sim/lay.js)
vec4 qSet() { return uDrape > 0. ? vec4(0., iQ.y, 0., iQ.w) : iQ; }
float qRise(vec2 m) { return iP.x * m.x + iP.y * m.y + iP.z * m.x * m.x + iQ.x * m.x * m.y + iQ.z * m.y * m.y; }
// what hugs the ground (uDrape 2) reads the real height under every one of its points, bumps and craters included
float qLie(vec2 m) { return uDrape < 1.5 ? qRise(m) : hAt(iA.xz + qTurn(vec3(m.x, 0., m.y) * iA.w, vec4(0., iQ.y, 0., iQ.w)).xz) - iA.y; }
vec2 qSlant(vec2 m) { return vec2(iP.x + 2. * iP.z * m.x + iQ.x * m.y, iP.y + 2. * iQ.z * m.y + iQ.x * m.x); }
#ifdef HUB
// A piece that keeps its shape leans with the ground from one end of it to the other, so that on a slope every bag still touches the next one and the one under it.
// Where its own three directions come to lie: as long over the ground as on the plan, as thick as ever.
mat3 qLean(vec2 h) {
  const float e = .27; vec2 x = vec2(e, 0.), g = uDrape < 1.5 ? qSlant(h) : vec2(qLie(h + x) - qLie(h - x), qLie(h + x.yx) - qLie(h - x.yx)) / (2. * e);
  g *= min(1., 1.2 / max(length(g), .001)); return mat3(1., g.x, 0., normalize(vec3(-g.x, 1., -g.y)), 0., g.y, 1.); // at the edge of a hole it is not pulled long
}
vec3 qLaid(vec3 p) { vec3 c = vec3(aHub.x, aHub.z - HUBBED, aHub.y); return c + vec3(0., qLie(aHub.xy), 0.) + qLean(aHub.xy) * (p - c); }
vec3 qFace(vec3 n) { mat3 m = qLean(aHub.xy); return normalize(n.x * cross(m[1], m[2]) + n.y * cross(m[2], m[0]) + n.z * cross(m[0], m[1])); }
#else
#define qLaid(p) p
#define qFace(n) n
#endif
vec3 qPart(vec3 p, float w) {
  if (uDrape > 0.) return p;
#ifdef ROLL
  p = qRoll(p, w);
#endif
#ifdef CRANK
  p = qCrank(p, w);
#endif
  float part = aMat.w * 255.;
  if (uSlump > 0. && w > 0.) { float k = iP.z, r = length(p.xz), an = atan(p.x, p.z), f = (.5 * sin(an * 2. + iS.x * 40.) + .3 * sin(an * 5. + iS.x * 70.) + .3 * sin(an * 9. + iS.x * 23.)) * smoothstep(.3, 3., r) * k; p.xz *= 1. - .42 * k * smoothstep(0., 1., r) + .22 * f; if (p.y > uSlump) p.y = uSlump + (p.y - uSlump) * (1. - .55 * k) + .5 * f + .35 * k * sin(p.x * 2.1 + iS.x * 9.); return p; } // a canopy with the air going out of it
  bool cradle = part > 4.5; // what holds the barrel: it goes up and down with it but does not run back
  if (iP.z < -.5) { bool top = (part > .5 && part < 2.5) || cradle; if (top == (iP.z > -1.5)) return w > 0. ? uPivA : p; } // a car in two pieces: -1 leaves out what turns on top of it, -2 everything else
  if ((part > 1.5 && part < 2.5) || cradle) { float c = cos(-iP.y), s = sin(-iP.y); p -= uPivB * w; if (!cradle) p.z -= max(iP.z, 0.) * w; p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); p += uPivB * w; }
  if ((part > .5 && part < 2.5) || cradle) { float c = cos(iP.x), s = sin(iP.x); p -= uPivA * w; p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); p += uPivA * w; }
  if (part > 2.5 && !cradle) { float side = part < 3.5 ? 1. : -1., c = cos(abs(iP.z)), s = -sin(abs(iP.z)) * side; vec2 h = vec2(uPivC.x * side, uPivC.z) * w; p.xz -= h; p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c) + h; } // two doors, hung on either side
  return p;
}`;
const patch = (s, hub, own, roll = 0, crank = 0) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${hub ? '#define HUB\n' : ''}${own ? '#define OWN\n' : ''}${roll ? `#define ROLL ${roll}\n` : ''}${crank ? `#define CRANK ${crank}\n` : ''}${PARS}`)
  .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = qPart(normal, 0.); if (uDrape > 0. && aHub.z > 0.) objectNormal = qFace(objectNormal); else if (uDrape > 0.) { vec2 g = qSlant((position * uSpan + uLo).xz); objectNormal = normalize(vec3(objectNormal.x - g.x * objectNormal.y, objectNormal.y, objectNormal.z - g.y * objectNormal.y)); } objectNormal = qTurn(objectNormal, qSet());')
  .replace('#include <begin_vertex>', `vec3 lp = position * uSpan + uLo; vL = lp; vec3 at = qPart(lp, 1.); if (uDrape > 0. && aHub.z > 0.) at = qLaid(lp); else if (uDrape > 0.) at.y += qLie(lp.xz) - .3 * (1. - smoothstep(.0, .07, lp.y)); vec3 transformed = qTurn(at * iA.w, qSet()) + iA.xyz; if (uSway > 0.) { float sw = uSway * max(0., lp.y) * iA.w * (.6 + uGust); transformed.x += sin(uGust * 0. + uClock * 1.7 + iA.x * .3 + lp.z * .8) * sw - sw * .5; transformed.z += sin(uClock * 1.3 + iA.z * .3 + lp.x) * sw * .6; } ${own ? 'vOwn = aOwn; ' : ''}vMat = aMat; vI = iS; /* kept off 0 and 1: the smallest error on the way to a dot of the screen would turn the one into the other, and the thing would be speckled light and dark */ vI.x = clamp(iS.x, .02, .98) + 4. * floor(clamp(${roll ? '1.' : 'iP.w'}, 0., 1.) * 250.); ${roll ? 'vRoll = aRoll.x > 105. ? uBelt.y + mod(ran() * uBelt.z * aRoll.y, uBelt.y) : -1.; vI.w = 0.;' : crank ? 'vI.w = 0.;' : ''}`); };
/** A track that is only painted on moves as its picture slides along the belt. The strip repeats, so it is read round and round. */
const SLIDE = (s) => s.replace('#include <common>', '#include <common>\nvarying float vRoll; uniform vec4 uBelt;').replace('#include <map_fragment>', 'vec2 rolled = vMapUv; if (vRoll >= 0.) rolled.y = uBelt.x + mod(vMapUv.y - uBelt.x + vRoll, uBelt.y); diffuseColor *= textureGrad(map, rolled, dFdx(vMapUv), dFdy(vMapUv));');
const FRAG = '#include <common>\nvarying vec4 vMat; varying vec4 vI; varying vec3 vL; uniform float uTall, uThin; uniform vec3 uLo; float hsh(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }';
const THIN = 'if (uThin > 0. && distance(vW, cameraPosition) < uThin * (.72 + .28 * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))))) discard;';
const RAISE = 'float built = floor(vI.x / 4.) / 250.; if (built < 0.995 && (vL.y - uLo.y) > uTall * built + 0.12 * hsh(floor(vL.xz * 6.))) discard;';

let depthMat = null;
export class Prop {
  /** `m`: an unpacked bake, or { lods: [BufferGeometry...], bbox } made in code. */
  constructor(m, { map = null, normalMap = null, capacity = 64, shadow = true, pivots = null, params = {}, emissive = '', sway = 0, slump = 0, drape = 0, ground = null, own = null, veil = null } = {}) {
    this.meta = m; this.group = new THREE.Group(); this.lods = [];
    const raw = !!m.lods[0].isBufferGeometry, lo = raw ? [0, 0, 0] : m.bbox[0], sp = raw ? [1, 1, 1] : m.bbox[1].map((x, k) => x - m.bbox[0][k]), pv = pivots || m.pivots || [[0, 0, 0], [0, 0, 0]];
    const u = { uClock: U.uTime, uGust: U.uGust, uThin: U.uThin, uLo: { value: new THREE.Vector3(...lo) }, uSpan: { value: new THREE.Vector3(...sp) }, uPivA: { value: new THREE.Vector3(...pv[0]) }, uPivB: { value: new THREE.Vector3(...pv[1]) }, uPivC: { value: new THREE.Vector3(...(pv[2] || [0, 0, 0])) }, uTall: { value: (m.bbox[1][1] - m.bbox[0][1]) || 1 }, uSway: { value: sway }, uSlump: { value: slump }, uDrape: { value: drape }, uHeight: ground?.uHeight || { value: null }, uGrid: ground?.uGrid || { value: new THREE.Vector4(0, 0, 4, 4) } };
    const K = m.crank, crank = K ? K.length : 0, R = m.roll, turns = R ? R.wheels.length : 0; if (K) { u.uWheel = { value: K.map((c) => new THREE.Vector4(...c.at, 0)) }; u.uAxle = { value: K.map((c) => new THREE.Vector2(c.axis, c.by)) }; } if (R) { u.uWheel = { value: R.wheels.map((w) => new THREE.Vector4(...w, 0)) }; u.uBelt = { value: new THREE.Vector4(...(R.belt || [0, 1, 0]), R.link || 1) }; }
    if (raw) u.uTall.value = m.bbox[1][1]; if (own) u.uOwn = { value: own }; if (veil) u.uVeil = veil; /* how much of it can be seen through the mist, 1: all of it. See afar() in fleet.js */
    const mat = this.material = new THREE.MeshStandardMaterial({ map, normalMap, side: THREE.DoubleSide, roughness: 1, metalness: 1, ...params });
    dress(mat, { uniforms: u, key: `prop${emissive.length}${raw ? 'c' : ''}${own ? 'o' : ''}${params.alphaTest ? 'a' : ''}${turns ? `r${turns}` : ''}${crank ? `k${crank}` : ''}${veil ? 'v' : ''}`, vertex: (s) => patch(s, raw, own, turns, crank), fragment: (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', own ? `${FRAG}\nvarying vec2 vOwn; uniform sampler2D uOwn;` : veil ? `${FRAG}\nuniform float uVeil;` : FRAG).replace('#include <map_fragment>', `#include <map_fragment>\n ${params.alphaTest ? THIN : ''} ${RAISE} ${own ? 'diffuseColor.rgb *= 2. * texture2D(uOwn, vOwn).rgb;' : ''} diffuseColor.rgb *= mix(1., 0.75 + 0.5 * fract(vI.x), step(0.001, vMat.z)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.12 + 0.004, vI.z * (0.75 + 0.25 * hsh(floor(vL.xz * 3.))));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMat.x, vMat.x * 0.5, uWet);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
        .replace('#include <normal_fragment_maps>', params.alphaTest ? '#include <normal_fragment_maps>\n normal = normalize(mix(normal * (gl_FrontFacing ? 1. : 1.), normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), .75));' : '#include <normal_fragment_maps>')
        .replace('#include <opaque_fragment>', `${emissive} outgoingLight += vec3(1.0, 0.7, 0.42) * vI.y * (0.15 + diffuseColor.rgb); \n#include <opaque_fragment>`); if (veil) s.fragmentShader = s.fragmentShader.replace('gl_FragColor.rgb = fogged(gl_FragColor.rgb, vW);', 'gl_FragColor.rgb = fogged(gl_FragColor.rgb, vW); if (uVeil < 1.) gl_FragColor = vec4(uFogC * .7, uVeil * smoothstep(0., 10., vW.y)); /* a shape in the mist and no more: one tone, and the water line lost */'); if (turns) s.fragmentShader = SLIDE(s.fragmentShader);
    } });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
    depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); patch(s, raw, null, turns, crank); s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', ''); s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG).replace('#include <map_fragment>', `#include <map_fragment>\n${RAISE}`); }; depth.customProgramCacheKey = () => `pd${raw ? 'c' : ''}${params.alphaTest ? 'a' : ''}${turns ? `r${turns}` : ''}${crank ? `k${crank}` : ''}`; if (params.alphaTest) { depth.map = map; depth.alphaTest = params.alphaTest; }
    for (const l of m.lods) {
      const g = new THREE.InstancedBufferGeometry();
      if (raw) { g.setIndex(l.index); for (const k of ['position', 'normal', 'uv', 'aOwn', 'aMat', 'aHub', 'color']) if (l.attributes[k]) g.setAttribute(k, l.attributes[k]); if (l.attributes.color) mat.vertexColors = true; } else { g.setIndex(new THREE.BufferAttribute(l.idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(l.pos, 4, true)); g.setAttribute('normal', new THREE.BufferAttribute(l.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(l.uv, 2, true)); g.setAttribute('aMat', new THREE.BufferAttribute(l.mat, 4, true)); if (turns || crank) g.setAttribute('aRoll', new THREE.BufferAttribute(l.roll, 4)); }
      const data = new Float32Array(capacity * 16), ib = new THREE.InstancedInterleavedBuffer(data, 16, 1); ib.setUsage(THREE.DynamicDrawUsage); ['iA', 'iQ', 'iP', 'iS'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
      g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.visible = false; this.group.add(mesh); this.lods.push({ mesh, g, data, ib, n: 0, cap: capacity });
    }
  }
  begin() { for (const l of this.lods) l.n = 0; }
  push(lod, x, y, z, s, qx, qy, qz, qw, turret = 0, pitch = 0, recoil = 0, built = 1, shade = 0.5, flash = 0, burnt = 0, glow = 0) {
    const l = this.lods[Math.min(lod, this.lods.length - 1)]; if (l.n >= l.cap) return; const d = l.data, o = l.n++ * 16;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = s; d[o + 4] = qx; d[o + 5] = qy; d[o + 6] = qz; d[o + 7] = qw; d[o + 8] = turret; d[o + 9] = pitch; d[o + 10] = recoil; d[o + 11] = built; d[o + 12] = shade; d[o + 13] = flash; d[o + 14] = burnt; d[o + 15] = glow;
  }
  end() { for (const l of this.lods) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; if (l.n) { l.ib.clearUpdateRanges(); l.ib.addUpdateRange(0, l.n * 16); l.ib.needsUpdate = true; } } }
  /** For things that never move: [{x, y, z, yaw, s}...]. */
  set(list, lod = 0) { const q = new THREE.Quaternion(), e = new THREE.Euler(); this.begin(); for (const i of list) { if (i.q) q.copy(i.q); else q.setFromEuler(e.set(i.tx || 0, i.yaw || 0, i.tz || 0, 'YXZ')); this.push(lod, i.x, i.y, i.z, i.s || 1, q.x, q.y, q.z, q.w, i.turret || 0, i.pitch || 0, i.recoil || 0, i.built ?? 1, i.shade ?? 0.5, 0, i.burnt || 0, i.glow || 0); } this.end(); }
}
