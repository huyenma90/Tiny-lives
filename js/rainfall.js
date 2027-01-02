// What the rain falls on where the picture is, and how close the lens is to it. Only numbers: js/audio.js turns them into sound.
import { clamp } from './sim/util.js';

/** Rain sounds different on each of these (assets/sound/rain-*.mp3). Beside them there is the rain of the whole sky, which is heard everywhere. */
export const GROUNDS = ['sea', 'sand', 'soil'];
/** Metres from the lens to the ground: up to CLOSE the drops are as loud as they get, from FAR on no single one is heard. */
export const CLOSE = 8, FAR = 80;
export const nearness = (d) => { const k = clamp(1 - (d - CLOSE) / (FAR - CLOSE)); return k * k; };
/** The water reaches as far as it is drawn, so a crater that has filled up counts as well. Above the shingle bank everything is grass and earth. */
export const groundAt = (map, x, z, tide = 0) => (map.height(x, z) < tide ? 'sea' : map.sandy(x, z) ? 'sand' : 'soil');

const RING = [[0, 0], [0, 0]]; for (const [n, r] of [[6, 0.5], [8, 1]]) for (let i = 0; i < n; i++) RING.push([Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r]);
/**
 * `cam` is the lens, `at` what it looks at, or the man whose eyes it is. Returns `near`, from 0 to 1, and how much of the ground there is sea, sand and soil (together 1).
 * The drops come from a circle as wide as the picture, a little nearer to the lens than its middle, so along the edge of the water both are heard.
 */
export function rainfall(map, cam, at, tide = 0) {
  const d = Math.hypot(cam.x - at.x, cam.y - Math.max(tide, map.height(at.x, at.z)), cam.z - at.z), r = clamp(d * 0.35, 3.5, 25), x = at.x + (cam.x - at.x) * 0.15, z = at.z + (cam.z - at.z) * 0.15, out = { near: nearness(d), sea: 0, sand: 0, soil: 0 };
  for (const [a, b] of RING) out[groundAt(map, x + a * r, z + b * r, tide)] += 1 / RING.length; return out;
}
