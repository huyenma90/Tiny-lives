// node tools/shot.mjs <page> <out.png> <js> [<out.png> <js>...]   Runs JS in a page of this repo and saves what it shows after each piece.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
export const serve = () => new Promise((r) => { const s = http.createServer((q, a) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); }); s.listen(0, () => r([s, s.address().port])); });
export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const [page, ...jobs] = process.argv.slice(2), [s, port] = await serve(), b = await launch(), [w, h] = (process.env.SIZE || '1600x900').split('x').map(Number), p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/.test(m.text()) && !/404/.test(m.text()) && console.log(m.type(), m.text().slice(0, 1500)));
  await p.goto(`http://localhost:${port}/${page}`); await p.waitForFunction('window.ready', null, { timeout: 30000 }); for (let i = 0; i < jobs.length; i += 2) { const r = await p.evaluate(jobs[i + 1]); if (r) console.log(JSON.stringify(r)); await (await p.$('canvas')).screenshot({ path: jobs[i] }); } await b.close(); s.close();
}
