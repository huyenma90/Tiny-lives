// node tools/bake/post.mjs <folder> : writes the shape of the command post for tools/bake/post.py, which paints its sheets of stains.
import { register } from 'node:module'; import { writeFileSync, mkdirSync } from 'node:fs';
const T = new URL('../../vendor/three/three.module.js', import.meta.url).href; register('data:text/javascript,' + encodeURIComponent(`export const resolve = (s, c, next) => (s === 'three' ? { url: ${JSON.stringify(T)}, shortCircuit: true } : next(s, c));`));
const { cast, SHEET, FITTINGS } = await import('../../js/view/post.js'), { Kit } = await import('../../js/view/kit.js'), to = process.argv[2]; mkdirSync(to, { recursive: true });
const put = (n, a) => writeFileSync(`${to}/${n}.bin`, Buffer.from(a.buffer, a.byteOffset, a.byteLength)), meta = { sheet: SHEET, density: {} };
for (const k of ['hq', 'hq2', 'hqr']) {
  const c = cast(k); meta.density[k] = c.density; for (const g of ['wall', 'top']) { const G = c.geometry(g); put(`${k}-${g}-p`, new Float32Array(G.attributes.position.array)); put(`${k}-${g}-n`, new Float32Array(G.attributes.normal.array)); put(`${k}-${g}-w`, new Float32Array(G.attributes.aOwn.array)); put(`${k}-${g}-i`, new Uint32Array(G.index.array)); }
  // what stands on it: it throws shade, and whatever of it is rusty leaves a trail on the wall under it
  class Notes extends Kit { constructor() { super(); this.rust = []; } add(g, cell, o = {}) { const a = this.p.length; super.add(g, cell, o); if (o.rusty || (Array.isArray(o.col) && o.col[0] === 0.78)) { const s = [0, 0, 0]; let lo = 1e9; for (let i = a; i < this.p.length; i += 3) { for (let m = 0; m < 3; m++) s[m] += this.p[i + m]; lo = Math.min(lo, this.p[i + 1]); } const n = (this.p.length - a) / 3; this.rust.push(s[0] / n, lo, s[2] / n); } return this; } }
  const f = new Notes(); FITTINGS[k](f); put(`${k}-fit-p`, new Float32Array(f.p)); put(`${k}-fit-i`, new Uint32Array(f.i)); put(`${k}-rust`, new Float32Array(f.rust));
}
writeFileSync(`${to}/meta.json`, JSON.stringify(meta)); console.log(meta);
