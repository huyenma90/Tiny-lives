// node tools/bake/shapes.mjs   Measures our works, guns and vehicles as they are drawn and writes js/sim/shapes.js: which little cubes of space each one
// fills. The rules ask it what a round strikes (js/sim/solid.js), so what stops a round is exactly what the player sees. Run it again after changing a model.
import fs from 'node:fs'; import { serve, launch } from '../shot.mjs';
/** What is measured, how finely (metres), and what it is made of. A vehicle put together from two models: the one that gives the hull and the one that gives the turret. */
const WHAT = {
  halftrack: [0.08, 'steel'], panzer: [0.08, 'steel'], wirbel: [0.08, 'steel', ['panzer', '@wirbel']], tiger: [0.08, 'steel'], pak40: [0.06, 'steel'], flak88: [0.08, 'steel'], flak38: [0.07, 'steel'], mortar: [0.05, 'steel'], searchlight: [0.07, 'steel'], hedgehog: [0.05, 'steel'], lamp: [0.05, 'steel'],
  bags: [0.05, 'bags'], '@nest': [0.06, 'bags'], '@pit': [0.06, 'bags'], '@gunpit': [0.07, 'bags'], '@bagline': [0.05, 'bags'], '@foxhole': [0.05, 'bags'], '@trench': [0.06, 'bags'],
  teeth: [0.08, 'stone'], '@flaktower': [0.08, 'stone'], tower: [0.08, 'wood'], '@dump': [0.07, 'wood'], '@aid': [0.08, 'cloth'], '@workshop': [0.08, 'wood'], '@hangar': [0.16, 'steel'],
  '@wall': [0.08, 'stone'], '@stake': [0.06, 'wood'], '@ramp': [0.07, 'wood'], '@gate': [0.06, 'steel'], '@barrel': [0.05, 'steel'], crate: [0.05, 'wood'],
  '@nebel': [0.05, 'steel'], '@nebelpit': [0.06, 'bags'],
};
const [s, port] = await serve(), b = await launch(), p = await b.newPage({ viewport: { width: 320, height: 200 } }); p.on('pageerror', (e) => console.log('ERR', e.message));
await p.addInitScript(() => localStorage.setItem('tiny-lives-settings', JSON.stringify({ quality: 'mid', lang: 'en', volume: 0 })));
await p.goto(`http://localhost:${port}/index.html`); await p.waitForFunction('window.ready', null, { timeout: 90000 });
const out = await p.evaluate(async (WHAT) => {
  game.loop = () => {}; game.newGame(); game.film?.stop?.(); await game.battle.load?.(game.sim); const B = game.battle, R = {}, miss = [];
  for (const [n, [cell, , of = [n]]] of Object.entries(WHAT)) for (const [at, name] of of.entries()) {
    if (!B.props[name]) await B._prop(name); const P = B.props[name]; if (!P) { miss.push(name); continue; }
    const g = P.lods[0].g, pos = g.attributes.position, mat = g.attributes.aMat, ix = g.index, lo = P.material && P.meta.lods[0].isBufferGeometry ? [0, 0, 0] : P.meta.bbox[0], sp = P.meta.lods[0].isBufferGeometry ? [1, 1, 1] : P.meta.bbox[1].map((x, k) => x - P.meta.bbox[0][k]), piv = P.meta.pivots?.[0] || [0, 0, 0];
    const sets = [new Set(), new Set()], V = (i) => [pos.getX(i) * sp[0] + lo[0], pos.getY(i) * sp[1] + lo[1], pos.getZ(i) * sp[2] + lo[2]];
    for (let t = 0; t < ix.count; t += 3) {
      const I = [ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)], [a, c, d] = I.map(V), part = Math.round((mat ? mat.getW(I[0]) : 0) * 255), turn = part === 1 || part === 2 || part === 5 ? 1 : 0, S = sets[turn];
      const len = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1], u[2] - v[2]), N = Math.max(1, Math.ceil(Math.max(len(a, c), len(c, d), len(a, d)) / (cell / 3)));
      for (let i = 0; i <= N; i++) for (let j = 0; j <= N - i; j++) { const u = i / N, v = j / N, w = 1 - u - v, q = [0, 1, 2].map((k) => a[k] * w + c[k] * u + d[k] * v - (turn && k !== 1 ? piv[k] : 0)); if (q[1] > 0.03) S.add(`${Math.floor(q[0] / cell)},${Math.floor(q[1] / cell)},${Math.floor(q[2] / cell)}`); }
    }
    const parts = sets.map((S) => [...S].map((x) => x.split(',').map(Number))); if (at) Object.assign(R[n], { piv: [piv[0], piv[2]], parts: [R[n].parts[0], parts[1]] }); else R[n] = { piv: [piv[0], piv[2]], parts };
  }
  return { R, miss };
}, WHAT);
await b.close(); s.close(); if (out.miss.length) console.log('not found:', out.miss.join(' '));
/** Runs of empty and full cubes in turn, each length in one byte or more, as text. */
const pack = (L) => { const mn = [0, 1, 2].map((k) => L.reduce((m, c) => Math.min(m, c[k]), 1e9)), mx = [0, 1, 2].map((k) => L.reduce((m, c) => Math.max(m, c[k]), -1e9)), n = mn.map((m, k) => mx[k] - m + 1), g = new Uint8Array(n[0] * n[1] * n[2]); for (const c of L) g[((c[1] - mn[1]) * n[2] + c[2] - mn[2]) * n[0] + c[0] - mn[0]] = 1; const o = []; let run = 0, on = 0; const put = (v) => { while (v > 127) { o.push((v & 127) | 128); v >>= 7; } o.push(v); }; for (const c of g) { if (c === on) run++; else { put(run); run = 1; on = c; } } put(run); return [mn, n, Buffer.from(o).toString('base64')]; };
let txt = '// Written by tools/bake/shapes.mjs: which cubes of space each work, gun and vehicle fills, as it is drawn. Not to be changed by hand.\n// cell: the side of a cube in metres, of: what it is made of, body: [lowest cube, how many, runs of empty and full], turn: the same for what goes round with the gun, about `piv`.\nexport const SHAPES = {\n';
for (const [n, r] of Object.entries(out.R)) { const [body, turn] = r.parts.map((L) => (L.length ? pack(L) : null)); txt += `  ${/^\w+$/.test(n) ? n : `'${n}'`}: { cell: ${WHAT[n][0]}, of: '${WHAT[n][1]}', body: ${JSON.stringify(body)}${turn ? `, piv: ${JSON.stringify(r.piv.map((v) => +v.toFixed(3)))}, turn: ${JSON.stringify(turn)}` : ''} },\n`; console.log(n, body?.[1].join('x'), turn?.[1].join('x') || '', ((body?.[2].length || 0) + (turn?.[2].length || 0)) >> 10, 'KB'); }
fs.writeFileSync(new URL('../../js/sim/shapes.js', import.meta.url), `${txt}};\n`); console.log('js/sim/shapes.js', txt.length >> 10, 'KB');
