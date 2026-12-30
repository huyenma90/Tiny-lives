// The dark patch where a body meets the ground. The moon's shadow falls away to one side; this is what ties the feet to the sand.
import * as THREE from 'three';
import { U, BANK } from './shade.js';

const CAP = 2600;
export class Contacts {
  constructor() {
    const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); this.d = new Float32Array(CAP * 12); this.ib = new THREE.InstancedInterleavedBuffer(this.d, 12, 1); this.ib.setUsage(THREE.DynamicDrawUsage); ['aA', 'aB', 'aC'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)));
    // aA: x y z turn | aB: half width, half length, darkness | aC: slope along x and z
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, uniforms: { uFogD: U.uFogD, uBank: U.uBank, uTime: U.uTime },
      vertexShader: 'attribute vec4 aA, aB, aC; uniform float uFogD, uTime; ' + BANK + ' varying vec2 vU; varying float vK; void main() { vU = position.xz; vec2 q = position.xz * aB.xy; float c = cos(aA.w), s = sin(aA.w); q = vec2(q.x * c + q.y * s, -q.x * s + q.y * c); vec3 p = aA.xyz + vec3(q.x, .025 + dot(q, aC.xy), q.y); vec4 mv = viewMatrix * vec4(p, 1.); float dist = length(mv.xyz); vK = aB.z * exp(-uFogD * dist - bankThick(p, dist)); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying vec2 vU; varying float vK; void main() { float r = dot(vU, vU); if (r > 1.) discard; float a = 1. - r; gl_FragColor = vec4(vec3(1. - vK * a * a), 1.); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.n = 0;
  }
  begin() { this.n = 0; }
  add(x, y, z, yaw, w, l, k, sx = 0, sz = 0) { if (this.n >= CAP || k < 0.03) return; const d = this.d, o = this.n++ * 12; d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = yaw; d[o + 4] = w; d[o + 5] = l; d[o + 6] = k; d[o + 8] = sx; d[o + 9] = sz; }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, this.n * 12); this.ib.needsUpdate = true; } }
}
