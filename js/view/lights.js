// The light map. Every lamp, beam, flash and fire is one additive splat seen from above.
import * as THREE from 'three';
import { U } from './shade.js';
import { X0, X1, Z0, Z1 } from '../sim/map.js';

const CAP = 900, SCALE = 1; // texels per metre
export class Lights {
  constructor() {
    const w = Math.round((X1 - X0) * SCALE), h = Math.round((Z1 - Z0) * SCALE);
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
    U.uDyn.value = this.rt.texture; U.uArea.value.set(X0, Z0, 1 / (X1 - X0), 1 / (Z1 - Z0));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.data = new Float32Array(CAP * 12); this.ib = new THREE.InstancedInterleavedBuffer(this.data, 12, 1); this.ib.setUsage(THREE.DynamicDrawUsage); ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)));
    this.g = g; this.n = 0;
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, uniforms: { uArea: U.uArea },
      vertexShader: 'attribute vec4 aA, aB, aC; uniform vec4 uArea; varying vec2 vP; varying vec4 vA, vB, vC; void main() { vA = aA; vB = aB; vC = aC; vP = aA.xy + position.xy * aA.z; vec2 uv = (vP - uArea.xy) * uArea.zw; gl_Position = vec4(uv * 2. - 1., 0., 1.); }',
      // aA: x z reach kind | aB: colour, softness | aC: direction x z, half-angle cosine-ish, length
      fragmentShader: 'varying vec2 vP; varying vec4 vA, vB, vC; void main() { vec2 d = vP - vA.xy; float r = length(d), k; if (vA.w < .5) { float q = clamp(1. - (r * r) / (vA.z * vA.z), 0., 1.); k = q * q * (1. / (1. + r * r * vB.w)); } else { float al = dot(d, vC.xy), si = abs(d.x * vC.y - d.y * vC.x), t = al / vC.w, wide = 0.9 + max(al, 0.) * vC.z; k = smoothstep(0., .06, t) * (1. - smoothstep(.72, 1., t)) * exp(-(si * si) / (wide * wide) * 1.8) * mix(0.35, 1., smoothstep(.1, .55, t)); } gl_FragColor = vec4(vB.rgb * k, k); }' });
    this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.scene.add(this.mesh); this.cam = new THREE.Camera();
  }
  begin() { this.n = 0; }
  _put(x, z, reach, kind, r, g, b, soft, dx, dz, wide, len) { if (this.n >= CAP) return; const o = this.n++ * 12, d = this.data; d[o] = x; d[o + 1] = z; d[o + 2] = reach; d[o + 3] = kind; d[o + 4] = r; d[o + 5] = g; d[o + 6] = b; d[o + 7] = soft; d[o + 8] = dx; d[o + 9] = dz; d[o + 10] = wide; d[o + 11] = len; }
  /** A round pool of light. */
  pool(x, z, reach, r, g, b, soft = 0.04) { this._put(x, z, reach, 0, r, g, b, soft, 0, 0, 0, 0); }
  /** A beam lying on the ground. `yaw` 0 points to +z like everything else. */
  beam(x, z, yaw, len, wide, r, g, b) { this._put(x, z, len + 2, 1, r, g, b, 0, Math.sin(yaw), Math.cos(yaw), wide, len); }
  render(renderer) { this.g.instanceCount = this.n; this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, this.n * 12); this.ib.needsUpdate = true; const old = renderer.getRenderTarget(), cc = new THREE.Color(); renderer.getClearColor(cc); const ca = renderer.getClearAlpha(); renderer.setRenderTarget(this.rt); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); renderer.render(this.scene, this.cam); renderer.setClearColor(cc, ca); renderer.setRenderTarget(old); }
}
