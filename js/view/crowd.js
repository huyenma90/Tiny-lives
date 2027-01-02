// Draws hundreds of animated bodies with a handful of draw calls. Every clip is stored as rows of bone matrices in a
// texture; an instance only carries where it stands and which rows it is between.
import * as THREE from 'three';
import { dress } from './shade.js';
import { PARTS } from './parts.js';
import { N as LINE } from './worm.js';
import { N as ARM, STEP } from './kraken.js';
import { profile } from '../sim/wall.js';
import { Z0 } from '../sim/map.js';

/** Bodies that are threaded on a line: how many points it has, how far apart they are in the model, and how high above the ground its middle was made. */
const LINES = { worm: { n: LINE, step: 1, axis: 1.6 }, krakenarm: { n: ARM, step: STEP, axis: 0, free: true } };

/** Those who are too big to climb the sea wall: whatever of their legs comes over it is lifted on top of it. */
const TALL = new Set(['leviathan', 'matron', 'hermit', 'mound']), SILL = { value: null };
/** Tells them where it stands. */
export function wallOf(map) { const d = profile(map); SILL.value?.dispose(); SILL.value = new THREE.DataTexture(d, d.length / 4, 1, THREE.RGBAFormat, THREE.FloatType); SILL.value.needsUpdate = true; }

const TYPES = { Uint16Array, Int8Array, Uint8Array, Uint32Array };
export function unpack(buf) {
  const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n;
  const view = ([at, len, type]) => new TYPES[type](buf, base + at, len);
  meta.lods = meta.lods.map((l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, Array.isArray(v) ? view(v) : v])));
  if (meta.anim) meta.anim = view(meta.anim);
  return meta;
}

export function boneTexture(meta) {
  const w = meta.bones * 3, h = meta.anim.length / (w * 4), t = new THREE.DataTexture(meta.anim, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}

const PARS = /* glsl */`
uniform sampler2D uBones; uniform vec3 uLo, uSpan; uniform float uRigid, uHead, uLeg;
#ifdef PARTS
uniform vec4 uJoint[PARTS]; uniform float uUp[PARTS];
#endif
#ifdef BEND
uniform vec4 uWaist; float qWaist = 0.;
#endif
#ifdef THREAD
uniform sampler2D uLine; float qAt = 0.;
#endif
attribute vec4 iA, iB, iC, iD; attribute vec4 aMat;
#ifndef RIGID
attribute vec4 aSI, aSW;
#endif
varying vec4 vMat; varying vec4 vI; varying vec3 vRaw;
vec4 qR0, qR1, qR2;
/** A flash of -1: he has no head. -1.2: nothing is seen of him but his arms, -1.4: nothing at all. His shadow stays whole.
 *  -2 and below: he wears no helmet. It shrinks to a point inside his head. The helmet has a quarter of the texture to itself. */
vec3 qCap(vec3 p) {
  #if defined(BEND) && !defined(RIGID)
    if (iC.w < -1.5 && uHead > 0. && uv.x < .5 && uv.y > .5) return vec3(0., uLo.y + uSpan.y * .92, 0.);
  #endif
  return p;
}
/** What the player sees through a man's own eyes (hands.js): uLens enlarges it, uAway is where its shadow is looked up, out of reach of his own. */
#ifdef OWN
uniform float uLens; uniform vec3 uAway;
#endif
#ifndef RIGID
/** How much of this corner belongs to an arm of the soldier, from below the shoulder (6.5) or the middle of the upper arm (7.5) to the tips of the fingers: the bones of ARM in pose.js. */
float qArms(float from) { vec4 b = aSI; return dot(step(from, b) * step(b, vec4(47.5)) * (1. - step(26.5, b) * step(b, vec4(from + 21.))), aSW); }
#endif
void addBone(float row, float bone, float w) { if (w < 0.004) return; int x = int(bone + 0.5) * 3, y = int(row + 0.5); qR0 += texelFetch(uBones, ivec2(x, y), 0) * w; qR1 += texelFetch(uBones, ivec2(x + 1, y), 0) * w; qR2 += texelFetch(uBones, ivec2(x + 2, y), 0) * w; }
void addRow(float row, float w) {
  #ifdef RIGID
    addBone(row, uRigid, w);
  #else
    addBone(row, aSI.x, aSW.x * w); addBone(row, aSI.y, aSW.y * w); addBone(row, aSI.z, aSW.z * w); addBone(row, aSI.w, aSW.w * w);
  #endif
}
// iA: x y z yaw | iB: row, next row, between, previous clip's row | iC: weight of previous, scale, shade, flash | iD: pitch, pitch pivot, tilt x, tilt z. A standing body only bends its legs to the slope; with a pivot of 99 all of it lies along the ground
// A pivot of 120: he is on board of something that leans, and leans over with it from head to foot. Otherwise he can do all he can do standing.
#define LEANS (iD.y > 110. && iD.y < 149.)
#define BENDS (iD.y < 50. || LEANS)
vec3 qLean(vec3 p) { vec3 n = normalize(vec3(-iD.z, 1., -iD.w)), k = vec3(n.z, 0., -n.x); return p * n.y + cross(k, p) + k * dot(k, p) / (1. + n.y); }
// A pivot of 150 and more: the body is in the air. iD.x, z, w is a turn (axis times angle): of the whole of it about its hips (150), or of piece n alone (200 + n) about the middle given in iB.yzw.
vec3 qSpin(vec3 p) { vec3 r = vec3(iD.x, iD.z, iD.w); float a = length(r); if (a < 1e-4) return p; r /= a; return mix(r * dot(r, p), p, cos(a)) + cross(r, p) * sin(a); }
vec3 qJoint(vec4 j) { vec4 p = vec4(j.yzw, 1.); int x = int(j.x + .5) * 3, y = int(iB.x + .5); return vec3(dot(texelFetch(uBones, ivec2(x, y), 0), p), dot(texelFetch(uBones, ivec2(x + 1, y), 0), p), dot(texelFetch(uBones, ivec2(x + 2, y), 0), p)); }
#ifdef BEND
/** How high the waist is in one row. A soldier bends there when he aims up or down, and whatever he carries goes along whole. */
float qBelt(float row) { return dot(texelFetch(uBones, ivec2(int(uWaist.x + .5) * 3 + 1, int(row + .5)), 0), vec4(uWaist.yzw, 1.)) + .053; }
#endif
/** The height above which a body bends back from a hit. 98: a beast on all fours, it bends above its legs. */
float qPivot() {
  #ifdef BEND
    if (BENDS) return qWaist;
  #endif
  return iD.y > 97. && iD.y < 98.5 ? uLeg : iD.y;
}
/** How far this corner turns with the body. A soldier's own corners say so themselves (aMat.w): by height alone a rifle would be bent flat. */
float qTurn(vec3 p, float pv) {
  #ifdef BEND
    if (BENDS) return iD.x * aMat.w;
  #endif
  return iD.x * smoothstep(pv - 0.18, pv + 0.14, p.y);
}
#ifdef THREAD
/** Which way the back of a freely turning arm looks at one point of its line: the fourth number there holds a direction, packed (kraken.js). */
vec3 qBack(float w) { vec2 o = vec2(floor(w / 2048.), mod(w, 2048.)) / 1023.5 - 1.; vec3 v = vec3(o.x, 1. - abs(o.x) - abs(o.y), o.y); if (v.y < 0.) v.xz = (1. - abs(v.zx)) * vec2(v.x < 0. ? -1. : 1., v.z < 0. ? -1. : 1.); return normalize(v); }
/** A body threaded on a line (worm.js, kraken.js): iD.x is its row in uLine, iD.z how strongly it works its rings, iD.w how far it has crawled. */
vec3 qThread(vec3 p, float w) {
  float s = float(THREAD - 1) * .5 - qAt / THREAD_STEP, f = clamp(s, 0., float(THREAD - 1) - .001), u = fract(f); int i = int(f), y = int(iD.x + .5), e = THREAD - 1;
  vec4 a = texelFetch(uLine, ivec2(max(i - 1, 0), y), 0), b = texelFetch(uLine, ivec2(i, y), 0), c = texelFetch(uLine, ivec2(min(i + 1, e), y), 0), d = texelFetch(uLine, ivec2(min(i + 2, e), y), 0);
  vec3 at = mix(b.xyz, c.xyz, u), on = normalize(mix(normalize(a.xyz - c.xyz), normalize(b.xyz - d.xyz), u));
  #ifdef THREAD_FREE
    vec3 side = normalize(cross(mix(qBack(b.w), qBack(c.w), u), on));
  #else
    vec3 side = normalize(mix(vec3(cos(b.w), 0., -sin(b.w)), vec3(cos(c.w), 0., -sin(c.w)), u));
  #endif
  side = normalize(side - on * dot(side, on)); vec3 top = cross(on, side);
  if (w < .5) return side * p.x + top * p.y + on * p.z;
  float ring = sin(s * 1.15 - iD.w * 1.6) * iD.z; return at + (side * p.x + top * (p.y - THREAD_AXIS)) * (1. + ring) + on * (f - s + ring * 1.4) * THREAD_STEP;
}
#endif
#ifdef SILL
uniform sampler2D uSill;
/** How far the sea wall lifts what is here. Most at the ground, nothing at the height of a knee, so that a leg bends and does not break. */
float qSill(vec3 p) {
  float u = clamp(p.z - SILL, 0., float(textureSize(uSill, 0).x) - 1.001); int i = int(u); vec4 s = mix(texelFetch(uSill, ivec2(i, 0), 0), texelFetch(uSill, ivec2(i + 1, 0), 0), fract(u));
  float h = p.y - s.y + 1.22; return 1.3 * s.w * (1. - smoothstep(.55, 1.5, abs((p.x - s.x) * s.z))) * clamp(1. - h / 3.2, 0., 1.) * smoothstep(-1.4, -.3, h);
}
#endif
vec3 qPlace(vec3 p, float w) {
  #ifdef THREAD
    return qThread(p, w);
  #endif
  #ifdef PARTS
    if (iD.y > 149.) { bool piece = iD.y > 199.; vec3 c = piece ? iB.yzw : qJoint(uJoint[0]); if (w > .5) p -= c; if (!piece) p = vec3(p.x * cos(iA.w) + p.z * sin(iA.w), p.y, -p.x * sin(iA.w) + p.z * cos(iA.w)); p = qSpin(p);
      if (w > .5) { if (!piece) p += vec3(c.x * cos(iA.w) + c.z * sin(iA.w), c.y, -c.x * sin(iA.w) + c.z * cos(iA.w)); p = p * iC.y + iA.xyz; } return p; }
  #endif
  float pv = qPivot(), a = qTurn(p, pv), c = cos(a), s = sin(a); vec3 q = p; if (w > .5) q.y -= pv;
  q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c); if (w > .5) q.y += pv;
  q *= mix(1., iC.y, w); float cy = cos(iA.w), sy = sin(iA.w); q = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
  if (LEANS) { q = qLean(q); if (w > .5) q += iA.xyz; return q; }
  if (w > .5) { q.y += (q.x * iD.z + q.z * iD.w) * (iD.y > 50. ? 1. : 1. - smoothstep(uLeg * .1, uLeg, p.y)); q += iA.xyz;
    #ifdef SILL
      q.y += qSill(q);
    #endif
  } return q;
}
#ifdef PARTS
/** Leaves one piece of the body. All the rest of it shrinks into the joint it hung by, and so closes the wound. Returns 1 where it did. */
float qPiece(inout vec3 p) {
  if (iD.y < 199.) return 0.; int n = int(iD.y - 199.5), m = int(aMat.w * 255. + .5); if (n == m) return 0.; int j = n; // up or sideways: by its own joint
  if (int(uUp[m] + .5) == n && m > 0) j = m; else { int u = int(uUp[m] + .5); if (u > 0 && int(uUp[u] + .5) == n) j = u; } p = qJoint(uJoint[j]); return 1.;
}
#endif`;

function patchVertex(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('#include <beginnormal_vertex>', `
      qR0 = qR1 = qR2 = vec4(0.); float mixPrev = iC.x; if (iD.y > 199.) addRow(iB.x, 1.); else { addRow(iB.x, (1. - iB.z) * (1. - mixPrev)); addRow(iB.y, iB.z * (1. - mixPrev)); addRow(iB.w, mixPrev); }
      vec3 raw = qCap(position * uSpan + uLo); vec4 p4 = vec4(raw, 1.); vec3 posed = vec3(dot(qR0, p4), dot(qR1, p4), dot(qR2, p4));
      float torn = 0.;
      #ifdef THREAD
        qAt = posed.z;
      #endif
      #ifdef PARTS
        torn = qPiece(posed);
      #endif
      
      #ifdef BEND
        if (iD.x != 0. && BENDS) qWaist = (qBelt(iB.x) * (1. - iB.z) + qBelt(iB.y) * iB.z) * (1. - mixPrev) + (mixPrev > 0. ? qBelt(iB.w) * mixPrev : 0.);
      #endif
      float aP = qTurn(posed, qPivot()); vec3 objectNormal = normalize(vec3(dot(qR0.xyz, normal), dot(qR1.xyz, normal), dot(qR2.xyz, normal)));
      #ifdef PARTS
        if (iD.y > 149.) objectNormal = qPlace(objectNormal, 0.); else {
      #else
        {
      #endif
      objectNormal = vec3(objectNormal.x, objectNormal.y * cos(aP) - objectNormal.z * sin(aP), objectNormal.y * sin(aP) + objectNormal.z * cos(aP));
      objectNormal = vec3(objectNormal.x * cos(iA.w) + objectNormal.z * sin(iA.w), objectNormal.y, -objectNormal.x * sin(iA.w) + objectNormal.z * cos(iA.w)); if (LEANS) objectNormal = qLean(objectNormal); }`)
    .replace('#include <begin_vertex>', `vec3 transformed = qPlace(posed, 1.); vMat = aMat; vI = vec4(iC.z + .002, iC.w < -1.5 ? -2. - iC.w : max(0., iC.w), 0., torn); vRaw = position.xyz * uSpan * 2.2 / max(uSpan.x, max(uSpan.y, uSpan.z)); /* models are made in different units */
      #ifndef RIGID
        #ifdef OWN
          if (uHead > 0. && qArms(6.5) < .5) vI.z = 1.;
        #else
          if (iC.w < -1.1 && iC.w > -1.3) { if (uHead > 0. && qArms(7.5) < .5) vI.z = 1.; } else if (iC.w < -.5 && iC.w > -1.1 && dot(vec4(equal(ivec4(aSI + .5), ivec4(int(uHead)))), aSW) > .1) vI.z = 1.;
        #endif
      #endif
`)
    .replace('#include <project_vertex>', `#include <project_vertex>
      #ifdef OWN
        gl_Position.xy *= uLens; gl_Position.z = (gl_Position.z + gl_Position.w) * .08 - gl_Position.w; // before everything else, so that no wall cuts into it
      #else
        if (iC.w < -1.3 && iC.w > -1.5) gl_Position = vec4(0., 0., -2., 1.);
      #endif`)
    .replace('#include <shadowmap_vertex>', `
      #if defined(OWN) && defined(USE_SHADOWMAP)
        worldPosition.xyz += uAway;
      #endif
      #include <shadowmap_vertex>`);
}
function patchDepth(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('#include <begin_vertex>', `qR0 = qR1 = qR2 = vec4(0.); addRow(iB.x, 1.); vec4 p4 = vec4(qCap(position * uSpan + uLo), 1.); vec3 posed = vec3(dot(qR0, p4), dot(qR1, p4), dot(qR2, p4));
      #ifdef PARTS
        qPiece(posed);
      #endif
      #ifdef BEND
        if (iD.x != 0. && BENDS) qWaist = qBelt(iB.x);
      #endif
      #ifdef THREAD
        qAt = posed.z;
      #endif
      vec3 transformed = qPlace(posed, 1.); vMat = aMat; vI = vec4(0.);`);
}

/** Writes into the free fourth byte of each corner which piece of the body it belongs to. */
function pieces(mat, l, P) { if (P) for (let i = 0; i < l.count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) if (l.sw[i * 4 + k] > w) { w = l.sw[i * 4 + k]; b = l.si[i * 4 + k]; } mat[i * 4 + 3] = parseInt(P.of[b], 36); } return mat; }

/** The same byte, for a soldier: how far it goes along when he aims up or down. */
function lean(mat, l, B, rigidTo) { for (let i = 0; i < l.count; i++) { let t = 0, a = 0; if (rigidTo >= 0) { a = B.of[rigidTo]; t = 1; } else for (let k = 0; k < 4; k++) { t += l.sw[i * 4 + k]; a += l.sw[i * 4 + k] * B.of[l.si[i * 4 + k]]; } mat[i * 4 + 3] = Math.round(a / (t || 1) * 255); } return mat; }

/** `own`: what the player sees of himself through the man's eyes, with its two uniforms (hands.js). `bend`: how a soldier bends at the waist, from his own file; also for what he carries. `rigidTo`: draw a stiff model (a weapon) carried by that bone of another crowd's bone texture. */
export class Crowd {
  constructor(meta, { map, normalMap = null, bones = null, rigidTo = -1, bend = meta.bend || null, capacity = 256, shadow = true, params = {}, emissive = null, own = null }) {
    this.meta = meta; this.group = new THREE.Group(); this.lods = [];
    const rigid = rigidTo >= 0, uniforms = { uBones: { value: bones || boneTexture(meta) }, uLo: { value: new THREE.Vector3(...meta.bbox[0]) }, uSpan: { value: new THREE.Vector3(...meta.bbox[1]).sub(new THREE.Vector3(...meta.bbox[0])) }, uRigid: { value: rigidTo }, uHead: { value: meta.head ?? -9 }, uLeg: { value: (meta.height || 1.8) * 0.5 } };
    this.bones = uniforms.uBones.value; const P = this.parts = !rigid && PARTS[meta.name] || null; if (P) { uniforms.uJoint = { value: P.joints.map((j) => new THREE.Vector4(...j)) }; uniforms.uUp = { value: P.up }; } const line = (!rigid && LINES[meta.name]) || null; if (line) { this.line = new THREE.DataTexture(new Float32Array(line.n * capacity * 4), line.n, capacity, THREE.RGBAFormat, THREE.FloatType); this.line.needsUpdate = true; uniforms.uLine = { value: this.line }; } const tall = !rigid && TALL.has(meta.name); if (tall) uniforms.uSill = SILL; if (bend) uniforms.uWaist = { value: new THREE.Vector4(...bend.waist) }; if (own) Object.assign(uniforms, own); const defs = { ...(own && { OWN: '' }), ...(rigid && { RIGID: '' }), ...(bend && { BEND: '' }), ...(P && { PARTS: P.up.length }), ...(tall && { SILL: Z0.toFixed(1) }), ...(line && { THREAD: line.n, THREAD_STEP: line.step.toFixed(4), THREAD_AXIS: line.axis.toFixed(2), ...(line.free && { THREAD_FREE: '' }) }) };
    const mat = new THREE.MeshStandardMaterial({ map, normalMap, side: rigid ? THREE.DoubleSide : THREE.FrontSide, ...params }); mat.defines = { ...mat.defines, ...defs };
    dress(mat, { uniforms, key: `crowd${own ? 'o' : ''}${rigid ? 'r' : ''}${bend ? 'b' : ''}${emissive ? `e${emissive.length}` : ''}${P ? 'p' + P.up.length : ''}${line ? `l${line.n}` : ''}${tall ? 'w' : ''}`, vertex: patchVertex, fragment: (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat; varying vec4 vI; varying vec3 vRaw; float whs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float wnz(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(whs(i), whs(i + vec2(1., 0.)), f.x), mix(whs(i + vec2(0., 1.)), whs(i + vec2(1.)), f.x), f.y); }')
        .replace('#include <map_fragment>', '#include <map_fragment>\n if (vI.z > .001) discard; float qS = fract(vI.x), qW = floor(vI.x) / 7., qB = 0.; if (qW > .05) { vec3 wr = vRaw + qS * 11.; float wn = (wnz(wr.xy * vec2(6., 3.)) + wnz(wr.zy * vec2(6., 3.) + 5.)) * .3 + (wnz(wr.xy * vec2(21., 8.)) + wnz(wr.zy * vec2(21., 8.) + 3.)) * .13 + wnz(wr.xy * 60. + wr.z * 40.) * .14; qB = smoothstep(.665 - .19 * qW, .79 - .19 * qW, wn) * .92; /* it has run down from where it was hit */ } diffuseColor.rgb *= mix(vec3(1.), vec3(0.74 + 0.5 * fract(qS * 7.13), 0.76 + 0.46 * fract(qS * 7.13) + 0.04 * fract(qS * 3.7), 0.72 + 0.5 * fract(qS * 7.13) + 0.06 * fract(qS * 5.1)), vMat.z); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.055, .006, .007), smoothstep(.02, .3, vI.w)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.18, .008, .006), qB);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(vMat.x, vMat.x * 0.55, uWet), .35, max(qB * .8, smoothstep(.02, .3, vI.w)));').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
        .replace('#include <opaque_fragment>', `${emissive || ''} outgoingLight += vec3(1.0, 0.72, 0.5) * vI.y * diffuseColor.rgb; outgoingLight += (min(uSkyC * 1.1, vec3(.06, .085, .12)) + min(dynAt(vW.xz), vec3(1.)) * .12) * pow(max(0., 1. - abs(dot(normal, normalize(vViewPosition)))), 2.5) * ${rigid ? '.25' : '.8'}; \n#include <opaque_fragment>`);
    } });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depth.defines = { ...depth.defines, ...defs };
    depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); patchDepth(s); }; depth.customProgramCacheKey = () => `cd${rigid ? 'r' : ''}${bend ? 'b' : ''}${P ? 'p' + P.up.length : ''}${line ? `l${line.n}` : ''}${tall ? 'w' : ''}`;
    this.material = mat;
    for (const l of meta.lods) {
      const g = new THREE.InstancedBufferGeometry(); g.setIndex(new THREE.BufferAttribute(l.idx, 1));
      const put = (n, a, size, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, size, norm));
      put('position', l.pos, 4, true); put('normal', l.nor, 4, true); put('uv', l.uv, 2, true); if (l.col) put('color', l.col, 3, false); put('aMat', l.mat4 ||= bend ? lean(Uint8Array.from(l.mat), l, bend, rigidTo) : pieces(Uint8Array.from(l.mat), l, P), 4, true); if (!rigid) { put('aSI', l.si, 4, false); put('aSW', l.sw, 4, true); }
      const data = new Float32Array(capacity * 16), ib = new THREE.InstancedInterleavedBuffer(data, 16, 1); ib.setUsage(THREE.DynamicDrawUsage);
      ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
      g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.visible = false;
      this.group.add(mesh); this.lods.push({ mesh, g, data, ib, n: 0, cap: capacity });
    }
  }
  begin() { for (const l of this.lods) l.n = 0; }
  /** Sixteen numbers, in the order the shader lists them. shade: 0 to 1, and in front of the point how bloody it is, 0 to 7. */
  push(lod, x, y, z, yaw, row, next, between, prev, mixPrev, scale, shade, flash, pitch = 0, pivot = 1, tiltX = 0, tiltZ = 0) {
    const l = this.lods[Math.min(lod, this.lods.length - 1)]; if (l.n >= l.cap) return; const d = l.data, o = l.n++ * 16;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = yaw; d[o + 4] = row; d[o + 5] = next; d[o + 6] = between; d[o + 7] = prev; d[o + 8] = mixPrev; d[o + 9] = scale; d[o + 10] = shade; d[o + 11] = flash; d[o + 12] = pitch; d[o + 13] = pivot; d[o + 14] = tiltX; d[o + 15] = tiltZ;
  }
  end() { for (const l of this.lods) { l.g.instanceCount = l.n; l.mesh.visible = l.n > 0; if (l.n) { l.ib.clearUpdateRanges(); l.ib.addUpdateRange(0, l.n * 16); l.ib.needsUpdate = true; } } }
}

/** Which rows a clip is between at time t (seconds). Returns [row, next, between, finished]. */
export function rowsAt(clip, t, out) {
  let f = t * clip.fps; const n = clip.frames;
  if (clip.loop) { f %= n; if (f < 0) f += n; const i = Math.floor(f); out[0] = clip.start + i; out[1] = clip.start + ((i + 1) % n); out[2] = f - i; out[3] = 0; } else { const i = Math.min(n - 1, Math.floor(f)); out[0] = clip.start + i; out[1] = clip.start + Math.min(n - 1, i + 1); out[2] = i >= n - 1 ? 0 : f - i; out[3] = f >= n - 1 ? 1 : 0; }
  return out;
}
