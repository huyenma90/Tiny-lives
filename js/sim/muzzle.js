// Where a round leaves the weapon. Measured on the soldier's own model with the weapon in his hands (test/muzzle.test.mjs), so the flash is at the
// mouth of the barrel and not at the sight above it. What is drawn goes one step further and follows the hands themselves (js/view/muzzle.js).

/** Height, metres ahead and to the right of where he stands when he aims level; then the same on one knee. A pistol is never fired from the knee.
 *  flame: the flamethrower at the shoulder, low: at the hip. */
export const MUZZLE = {
  g43: [[1.507, 1.2, 0.119], [1.071, 1.13, 0.124]], kar98: [[1.506, 1.185, 0.113], [1.07, 1.115, 0.118]], mp40: [[1.563, 0.93, 0.127], [1.127, 0.86, 0.132]], mg42: [[1.486, 1.22, 0.103], [1.05, 1.15, 0.108]],
  m712: [[1.488, 0.658, 0.127]], flame: [[1.445, 0.95, 0.115], [1.014, 0.872, 0.12]], low: [[1.12, 0.95, 0.235]],
};
/** How high he bends when he aims up or down: standing, on one knee, with the flamethrower at the hip. */
const WAIST = 1.05, KNEE = 0.62, HIP = 1.01, UP = [0, 1, 0];

/** The mouth of weapon w in the hands of m. He bends at the waist, and the weapon goes with him. H: which way is up for him, if what he stands on leans. */
export function muzzle(m, w, kneel = false, H = UP) {
  const M = MUZZLE[w] || MUZZLE.g43, low = kneel && !!M[1], [h, on, side] = M[low ? 1 : 0], at = low ? KNEE : w === 'low' ? HIP : WAIST, s = Math.sin(m.pitch), c = Math.cos(m.pitch), y = h - at, f = on * c - y * s, fx = Math.sin(m.yaw), fz = Math.cos(m.yaw);
  return { x: m.x + H[0] * at + fx * f - fz * side, y: m.y + H[1] * at + y * c + on * s, z: m.z + H[2] * at + fz * f + fx * side };
}

/** The machine gun on its tripod: its receiver lies on the cradle this far back and this high, and there is where it is tipped. */
export const CRADLE = { back: 0.16, high: 1.07 }, MG = [0.012, 0.106, 0.88];
/** The same for a machine gun whose tripod stands at x, y, z. */
export function onTripod(x, y, z, yaw, pitch) { const s = Math.sin(pitch), c = Math.cos(pitch), fx = Math.sin(yaw), fz = Math.cos(yaw), f = MG[2] * c - MG[1] * s - CRADLE.back; return { x: x + fx * f + fz * MG[0], y: y + CRADLE.high + MG[1] * c + MG[2] * s, z: z + fz * f - fx * MG[0] }; }
/** The four barrels of the gun on the flak tower: how far to the side, how high and how far forward each of them ends, and where they are tipped; the gun turns about the middle of the tower. `n`: the round, they fire in turn. */
const QUAD = { x: 0.44, y: [1.046, 1.439], z: 1.79, tip: [1.24, 0.02] };
export function onQuad(x, y, z, yaw, pitch, n) { const [h, b] = QUAD.tip, s = Math.sin(pitch), c = Math.cos(pitch), fx = Math.sin(yaw), fz = Math.cos(yaw), side = n & 1 ? QUAD.x : -QUAD.x, up = QUAD.y[n & 2 ? 1 : 0] - h, on = QUAD.z + 0.12, f = b + on * c - up * s; return { x: x + fx * f + fz * side, y: y + h + up * c + on * s, z: z + fz * f - fx * side }; }
