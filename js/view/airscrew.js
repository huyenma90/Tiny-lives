// The airscrews of the aeroplanes: three blades when the engine is off, and a see-through disc in which the blades only just show when it runs.
import * as THREE from 'three';

/** Where the hubs sit on each aeroplane [x, y, z], the radius of the blades in metres and how many there are. */
export const SCREWS = {
  b17: { hubs: [[-6.4, 2.43, 7.95], [-2.99, 2.24, 8.55], [2.99, 2.24, 8.52], [6.4, 2.43, 7.9]], r: 1.77, n: 3, core: 0.6 }, // its cowlings are empty: `core` is the size of the engine to put in
  c47: { hubs: [[-2.76, 1.23, 7.62], [2.76, 1.24, 7.6]], r: 1.77, n: 3 },
  ju52: { hubs: [[-3.78, 2.33, 7.24], [0, 2.99, 9.2], [3.78, 2.33, 7.24]], r: 1.45, n: 2 },
  stuka: { hubs: [[0, 2.39, 5.12]], r: 1.66, n: 3 },
};
/** What a turning disc is made of. The number of blades comes in as the glow of the instance. */
export const WHIRL = { shadow: false, params: { transparent: true, depthWrite: false }, emissive: 'float rr = length(vL.xy), bl = cos(atan(vL.y, vL.x) * vI.w * .5); bl *= bl; diffuseColor.a = smoothstep(1., .95, rr) * (.07 + .5 * pow(bl, 9.) * (1.15 - .75 * rr)); outgoingLight = mix(outgoingLight, outgoingLight * 2. + vec3(.05, .04, .0), smoothstep(.9, .94, rr));' };
const v = new THREE.Vector3(), q2 = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
/** Puts the airscrews on an aeroplane of `kind` that stands at x, y, z turned by `q`. */
export function screws(props, kind, x, y, z, q, time, on = true, name = on ? '@whirl' : '@airscrew') {
  const S = SCREWS[kind], P = props[name]; if (!P) return;
  S.hubs.forEach((h, i) => { v.set(...h).applyQuaternion(q); q2.setFromAxisAngle(Z, on ? time * (9.3 + i * 0.7) + x * 0.37 + i : 0.4).premultiply(q); P.push(0, x + v.x, y + v.y, z + v.z, S.r, q2.x, q2.y, q2.z, q2.w, 0, 0, 0, 1, 0.5, 0, 0, S.n); if (S.core) { v.set(h[0], h[1], h[2] - 0.32).applyQuaternion(q); props['raid:radial']?.push(0, x + v.x, y + v.y, z + v.z, S.core, q.x, q.y, q.z, q.w); } });
}
