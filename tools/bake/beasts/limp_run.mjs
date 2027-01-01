// node limp_run.mjs in.json out.json   in: pos, si, sw, bones [[name, parent]], M0 (per bone 16, row major), at, H, runs {name: opts}
import fs from 'node:fs'; import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { if (s === 'three') return { url: '${process.env.THREE_URL}', shortCircuit: true }; return n(s, c); }`));
const THREE = await import('three'), { limp } = await import('../limp.js'); const I = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), out = {};
const bones = I.bones.map(([name]) => ({ name, parent: null })); I.bones.forEach(([, p], i) => { bones[i].parent = p >= 0 ? bones[p] : null; }); const src = { pos: I.pos, si: I.si, sw: I.sw, bones }, M0 = I.M0.map((m) => new THREE.Matrix4().set(...m)), at = I.at.map((p) => new THREE.Vector3(...p));
for (const [k, o] of Object.entries(I.runs)) { const r = limp(src, M0, at, I.H, { ...o, trunks: o.trunks ? new RegExp(o.trunks, 'i') : undefined, keep: o.keep ? new RegExp(o.keep, 'i') : null, log: (s) => console.log(k, s) }); out[k] = { fps: r.fps, frames: r.frames.map((f) => f.map((m) => { const e = m.elements; return [e[0], e[4], e[8], e[12], e[1], e[5], e[9], e[13], e[2], e[6], e[10], e[14]]; })) }; }
fs.writeFileSync(process.argv[3], JSON.stringify(out));
