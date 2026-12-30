// Draws hundreds of animated bodies with a handful of draw calls. Every clip is stored as rows of bone matrices in a
// texture; an instance only carries where it stands and which rows it is between.
import * as THREE from 'three';
import { dress } from './shade.js';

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
attribute vec4 iA, iB, iC, iD; attribute vec4 aMat;
#ifndef RIGID
attribute vec4 aSI, aSW;
#endif
varying vec4 vMat; varying vec4 vI; varying vec2 vUv2;
vec4 qR0, qR1, qR2;
void addBone(float row, float bone, float w) { if (w < 0.004) return; int x = int(bone + 0.5) * 3, y = int(row + 0.5); qR0 += texelFetch(uBones, ivec2(x, y), 0) * w; qR1 += texelFetch(uBones, ivec2(x + 1, y), 0) * w; qR2 += texelFetch(uBones, ivec2(x + 2, y), 0) * w; }
void addRow(float row, float w) {
  #ifdef RIGID
    addBone(row, uRigid, w);
  #else
    addBone(row, aSI.x, aSW.x * w); addBone(row, aSI.y, aSW.y * w); addBone(row, aSI.z, aSW.z * w); addBone(row, aSI.w, aSW.w * w);
  #endif
}
// iA: x y z yaw | iB: row, next row, between, previous clip's row | iC: weight of previous, scale, shade, flash | iD: pitch, pitch pivot, tilt x, tilt z. A standing body only bends its legs to the slope; with a pivot of 99 all of it lies along the ground
vec3 qPlace(vec3 p, float w) {
  float a = iD.x * smoothstep(iD.y - 0.18, iD.y + 0.14, p.y), c = cos(a), s = sin(a); vec3 q = p; if (w > .5) q.y -= iD.y;
  q = vec3(q.x, q.y * c - q.z * s, q.y * s + q.z * c); if (w > .5) q.y += iD.y;
  q *= mix(1., iC.y, w); float cy = cos(iA.w), sy = sin(iA.w); q = vec3(q.x * cy + q.z * sy, q.y, -q.x * sy + q.z * cy);
  if (w > .5) { q.y += (q.x * iD.z + q.z * iD.w) * (iD.y > 50. ? 1. : 1. - smoothstep(uLeg * .1, uLeg, p.y)); q += iA.xyz; } return q;
}`;

function patchVertex(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('#include <beginnormal_vertex>', `
      qR0 = qR1 = qR2 = vec4(0.); float mixPrev = iC.x; addRow(iB.x, (1. - iB.z) * (1. - mixPrev)); addRow(iB.y, iB.z * (1. - mixPrev)); addRow(iB.w, mixPrev);
      vec3 raw = position * uSpan + uLo; vec4 p4 = vec4(raw, 1.); vec3 posed = vec3(dot(qR0, p4), dot(qR1, p4), dot(qR2, p4));
      float aP = iD.x * smoothstep(iD.y - 0.18, iD.y + 0.14, posed.y); vec3 objectNormal = normalize(vec3(dot(qR0.xyz, normal), dot(qR1.xyz, normal), dot(qR2.xyz, normal)));
      objectNormal = vec3(objectNormal.x, objectNormal.y * cos(aP) - objectNormal.z * sin(aP), objectNormal.y * sin(aP) + objectNormal.z * cos(aP));
      objectNormal = vec3(objectNormal.x * cos(iA.w) + objectNormal.z * sin(iA.w), objectNormal.y, -objectNormal.x * sin(iA.w) + objectNormal.z * cos(iA.w));`)
    .replace('#include <begin_vertex>', `vec3 transformed = qPlace(posed, 1.); vMat = aMat; vI = vec4(iC.z, max(0., iC.w), 0., 0.);
      #ifndef RIGID
      if (iC.w < -.5 && dot(vec4(equal(ivec4(aSI + .5), ivec4(int(uHead)))), aSW) > .1) vI.z = 1.;
      #endif
`);
}
function patchDepth(s) {
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`)
    .replace('#include <begin_vertex>', `qR0 = qR1 = qR2 = vec4(0.); addRow(iB.x, 1.); vec4 p4 = vec4(position * uSpan + uLo, 1.); vec3 transformed = qPlace(vec3(dot(qR0, p4), dot(qR1, p4), dot(qR2, p4)), 1.); vMat = aMat; vI = vec4(0.);`);
}

/** `rigidTo`: draw a stiff model (a weapon) carried by that bone of another crowd's bone texture. */
export class Crowd {
  constructor(meta, { map, normalMap = null, bones = null, rigidTo = -1, capacity = 256, shadow = true, params = {}, emissive = null }) {
    this.meta = meta; this.group = new THREE.Group(); this.lods = [];
    const rigid = rigidTo >= 0, uniforms = { uBones: { value: bones || boneTexture(meta) }, uLo: { value: new THREE.Vector3(...meta.bbox[0]) }, uSpan: { value: new THREE.Vector3(...meta.bbox[1]).sub(new THREE.Vector3(...meta.bbox[0])) }, uRigid: { value: rigidTo }, uHead: { value: meta.head ?? -9 }, uLeg: { value: (meta.height || 1.8) * 0.5 } };
    this.bones = uniforms.uBones.value;
    const mat = new THREE.MeshStandardMaterial({ map, normalMap, side: rigid ? THREE.DoubleSide : THREE.FrontSide, ...params }); if (rigid) mat.defines = { ...mat.defines, RIGID: '' };
    dress(mat, { uniforms, key: `crowd${rigid ? 'r' : ''}${emissive ? 'e' : ''}`, vertex: patchVertex, fragment: (s) => {
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMat; varying vec4 vI;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n if (vI.z > .001) discard; diffuseColor.rgb *= mix(vec3(1.), vec3(0.74 + 0.5 * fract(vI.x * 7.13), 0.76 + 0.46 * fract(vI.x * 7.13 + 0.06 * fract(vI.x * 3.7)), 0.72 + 0.5 * fract(vI.x * 7.13 + 0.1 * fract(vI.x * 5.1))), vMat.z);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMat.x, vMat.x * 0.55, uWet);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
        .replace('#include <opaque_fragment>', `${emissive || ''} outgoingLight += vec3(1.0, 0.72, 0.5) * vI.y * diffuseColor.rgb; outgoingLight += (min(uSkyC * 1.1, vec3(.06, .085, .12)) + min(dynAt(vW.xz), vec3(1.)) * .12) * pow(max(0., 1. - abs(dot(normal, normalize(vViewPosition)))), 2.5) * ${rigid ? '.25' : '.8'}; \n#include <opaque_fragment>`);
    } });
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); if (rigid) depth.defines = { ...depth.defines, RIGID: '' };
    depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); patchDepth(s); }; depth.customProgramCacheKey = () => `cd${rigid ? 'r' : ''}`;
    this.material = mat;
    for (const l of meta.lods) {
      const g = new THREE.InstancedBufferGeometry(); g.setIndex(new THREE.BufferAttribute(l.idx, 1));
      const put = (n, a, size, norm) => g.setAttribute(n, new THREE.BufferAttribute(a, size, norm));
      put('position', l.pos, 4, true); put('normal', l.nor, 4, true); put('uv', l.uv, 2, true); put('aMat', l.mat4 ||= Uint8Array.from(l.mat), 4, true); if (!rigid) { put('aSI', l.si, 4, false); put('aSW', l.sw, 4, true); }
      const data = new Float32Array(capacity * 16), ib = new THREE.InstancedInterleavedBuffer(data, 16, 1); ib.setUsage(THREE.DynamicDrawUsage);
      ['iA', 'iB', 'iC', 'iD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
      g.instanceCount = 0; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
      const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.visible = false;
      this.group.add(mesh); this.lods.push({ mesh, g, data, ib, n: 0, cap: capacity });
    }
  }
  begin() { for (const l of this.lods) l.n = 0; }
  /** Sixteen numbers, in the order the shader lists them. */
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
