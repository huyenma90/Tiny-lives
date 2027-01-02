// Where a round leaves the weapon. Measured on the soldier's own model with the weapon in his hands (test/muzzle.test.mjs), so the flash is at the
// mouth of the barrel and not at the sight above it. What is drawn goes one step further and follows the hands themselves (js/view/muzzle.js).

/** Height, metres ahead and to the right of where he stands when he aims level; then the same on one knee. A pistol is never fired from the knee.
 *  flame: the flamethrower at the shoulder, low: at the hip. */
export const MUZZLE = {
  g43: [[1.507, 1.2, 0.119], [1.071, 1.13, 0.124]], kar98: [[1.506, 1.185, 0.113], [1.07, 1.115, 0.118]], mp40: [[1.563, 0.93, 0.127], [1.127, 0.86, 0.132]], mg42: [[1.486, 1.22, 0.103], [1.05, 1.15, 0.108]],
  schreck: [[1.57, 1.143, 0.16], [1.135, 1.073, 0.165]], m712: [[1.488, 0.658, 0.127]], flame: [[1.445, 0.95, 0.115], [1.014, 0.872, 0.12]], low: [[1.12, 0.95, 0.235]],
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
/** The turret of the Wirbelwind, in the frame of its hull: where it turns, where its guns are tipped, how far to the side and above and below that they lie, and how far before it they end. */
export const WIRBEL = { ring: [0, 1.74, -0.55], tip: [0, 2.43, -0.5], gun: 0.34, up: 0.165, mouth: 1.5 };
/** The mouth of its barrel number n in the frame of the hull, with the turret turned and the guns tipped; they fire in turn. */
export function onWirbel(turret, pitch, n) { const { ring, tip, gun, up, mouth } = WIRBEL, s = Math.sin(pitch), c = Math.cos(pitch), side = n & 1 ? gun : -gun, h = n & 2 ? up : -up, f = tip[2] - ring[2] + (mouth + 0.08) * c - h * s, a = Math.sin(turret), b = Math.cos(turret); return [a * f + b * side, tip[1] + h * c + (mouth + 0.08) * s, ring[2] + b * f - a * side]; }
/** The Nebelwerfer: where it turns and where its tubes are tipped, how far the axis of each lies from the middle, and half the length of a tube. */
export const NEBEL = { turn: [0, 0.6, 0], tip: [0, 0.92, 0], ring: 0.215, half: 0.68 };
/** The axis of tube i beside the middle one: [x, y]. They are fired one after the other, never two neighbours at once, or the gun would topple. */
export const tubeOf = (i) => { const a = ([0, 3, 1, 4, 2, 5][i % 6] * Math.PI) / 3 + Math.PI / 6; return [Math.sin(a) * NEBEL.ring, Math.cos(a) * NEBEL.ring]; };
/** The mouth of its tube number n, for one that stands at x, y, z. */
export function tubeAt(x, y, z, yaw, pitch, n) { const [side, up] = tubeOf(n), s = Math.sin(pitch), c = Math.cos(pitch), fx = Math.sin(yaw), fz = Math.cos(yaw), f = NEBEL.half * c - up * s; return { x: x + fx * f + fz * side, y: y + NEBEL.tip[1] + up * c + NEBEL.half * s, z: z + fz * f - fx * side }; }
