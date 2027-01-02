// Downloads models and textures, once each, and reports progress.
import * as THREE from 'three';
import { unpack } from './crowd.js';

/** How sharp surfaces stay that are seen at a slant. */
export const sharp = { aniso: 4 };
const ROOT = new URL('../../assets/', import.meta.url).href, loader = new THREE.TextureLoader(), store = new Map();
const once = (k, f) => { if (!store.has(k)) store.set(k, f().catch((e) => { store.delete(k); throw e; })); return store.get(k); };
export const texture = (path, { srgb = true, repeat = false, flip = false } = {}) => once(path, async () => { const t = await loader.loadAsync(ROOT + path); t.flipY = flip; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = sharp.aniso; return t; });
const NORMALS = new Set(['bloater', 'brute', 'coat', 'drowned', 'eel', 'hermit', 'husk', 'jelly', 'kraken', 'krakenarm', 'leviathan', 'mantis', 'mound', 'ripper', 'soldier', 'stalker', 'urchin', 'worm', 'ringstand', 'tobruk', 'teeth', 'bunker', 'house', 'barn', 'tower', 'weber']);
export const model = (id) => once(`m:${id}`, async () => {
  const [buf, map, normalMap] = await Promise.all([fetch(`${ROOT}models/${id}.bin`).then((r) => { if (!r.ok) throw new Error(`${id}: ${r.status}`); return r.arrayBuffer(); }), texture(`models/${id}.webp`), NORMALS.has(id) ? texture(`models/${id}-n.webp`, { srgb: false }) : null]);
  return { meta: unpack(buf), map, normalMap };
});
/** A strip of square tiles as a texture array. */
export const layers = (path, { srgb = true } = {}) => once(`l:${path}`, async () => {
  const img = await createImageBitmap(await (await fetch(ROOT + path)).blob()), n = img.height / img.width, s = img.width, c = new OffscreenCanvas(s, img.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, s, img.height).data.buffer), s, s, n); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = sharp.aniso; t.needsUpdate = true; return t;
});
/** Loads a list of [kind, name] pairs with a progress callback (0..1). */
export async function loadAll(list, onStep = () => {}) { let n = 0; onStep(0); await Promise.all(list.map(async (f) => { await f(); onStep(++n / list.length); })); }
