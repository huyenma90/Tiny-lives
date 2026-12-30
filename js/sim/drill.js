// The drill of a mortar team: where the tube stands, where its two men kneel, and what the loader's hands do between two
// shots. The rules, the pictures and the model baker all read it from here, so that hands, bomb and shot belong together.
const curve = (keys, t) => { for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, x] = keys[i - 1], [b, y] = keys[i]; let k = Math.min(1, Math.max(0, (t - a) / (b - a || 1))); k = k * k * (3 - 2 * k); return x + (y - x) * k; } return keys.at(-1)[1]; };
/** Seen from the tube: x to its left, z the way it shoots. The bomb goes in along UP, from above. */
export const MOUTH = [0, 1.1, 0.47], UP = [0, 0.763, 0.647], GUNNER = [-0.38, -0.12], LOADER = [0.54, 0.28], LEAN = Math.atan2(UP[2], UP[1]);
/** The open box of bombs, in the loader's own space: at his right hand. */
export const BOX = [-0.42, 0.2];
/** Seconds from the moment the bomb is lowered until it leaves again, and for lifting it above the mouth. */
export const DROP = 0.62, LIFT = 0.65;
/** The loader's round of work, u from 0 (the shot) to 1 (the next shot): he comes up, takes a bomb out of the box, has it ready
 * before his chest at READY, holds it over the mouth from OVER to GO, lets it slide in and ducks away. */
export const READY = 0.42, OVER = 0.62, GO = 0.8, REACH = 0.16;
const mouth = [MOUTH[2] - LOADER[1], MOUTH[1], LOADER[0]], s = Math.sin(LEAN), c = Math.cos(LEAN), over = (d) => [mouth[0] + s * d, mouth[1] + c * d, mouth[2]];
const A = over(0.23), B = over(0.03), C = over(-0.8), key = (k) => [[0.26, [-0.38, 0.25, 0.22][k]], [0.32, [-0.34, 0.42, 0.26][k]], [READY, [0.0, 0.84, 0.4][k]], [0.54, [0.2, 1.24, 0.48][k]], [OVER, A[k]], [GO, A[k]], [0.88, B[k]], [0.95, C[k]]];
/** The bomb in the loader's own space (x to his left, z the way he faces) and how far it leans towards his left. */
export const bombAt = (u) => ({ p: [0, 1, 2].map((k) => curve(key(k), u)), lean: curve([[0.26, 0], [READY, 0.12], [0.56, LEAN * 0.8], [OVER, LEAN]], u), shown: u > 0.25 && u < 0.945 });
/** Where the tube stands: the gunner's place is fixed, and the tube is where his hands are when it looks straight ahead. */
export const tubeAt = (post) => { const S = post.s, g = S?.def.gunAt, y = S ? S.yaw : post.yaw, a = Math.sin(y), b = Math.cos(y), lx = g ? g[0] : -GUNNER[0], lz = g ? g[2] : -GUNNER[1], o = S || post; return [o.x + lx * b + lz * a, o.z - lx * a + lz * b]; };
export const about = ([x, z], yaw, [lx, lz]) => [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
/** What the loader is doing: from the gunner's clocks. */
export const loaderAt = (m) => { const f = m.from || 0; if (m.dropT > 0) return GO + (1 - GO) * (1 - m.dropT / DROP); const a = m.fireT > 0 ? 1 - m.fireT / (m.loadT || 1) : 1; return a < 1 ? f + (READY - f) * Math.max(0, a) : READY + (OVER - READY) * (m.lift || 0); };
