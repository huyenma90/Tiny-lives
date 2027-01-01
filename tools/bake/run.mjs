// node tools/bake/run.mjs [ids...]   Bakes assets/models from the GLB sources in $SRC (default /home/user/work).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || '/opt/node-tools/node_modules/playwright');
const here = path.dirname(new URL(import.meta.url).pathname), repo = path.resolve(here, '../..'), work = process.env.SRC || '/home/user/work', out = path.join(repo, 'assets/models');
fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, a) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); const f = p.startsWith('/work/') ? path.join(work, p.slice(6)) : path.join(repo, p); if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
await new Promise((r) => srv.listen(0, r)); const port = srv.address().port;
const b = await chromium.launch(), list = process.argv.slice(2), files = fs.readdirSync(path.join(work, 'glb'));
const open = async () => { const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() === 'log' && console.log('  ', m.text())); await p.addInitScript((f) => { window.FILES = f; }, files); await p.goto(`http://localhost:${port}/tools/bake/bake.html`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); return p; };
const first = await open(), ids = list.length ? (await first.evaluate(() => window.names)).filter((n) => list.some((l) => new RegExp(`^${l}$`).test(n))) : await first.evaluate(() => window.names);
const queue = [...ids]; await Promise.all([first, ...(await Promise.all([...Array(Math.min(3, ids.length - 1))].map(open)))].map(async (p) => {
  for (let id; (id = queue.shift());) try { const r = await p.evaluate((i) => window.bake(i), id); let kb = 0; for (const [n, s] of Object.entries(r.files)) { const d = Buffer.from(s, 'base64'); kb += d.length / 1024; fs.writeFileSync(path.join(out, n), d); } console.log(id, `${kb.toFixed(0)}KB`, JSON.stringify(r.info)); } catch (e) { console.log(id, 'FAILED', String(e.message).slice(0, 400)); }
}));
await b.close(); srv.close();
const { execFileSync } = await import('node:child_process'); execFileSync(process.execPath, [path.join(here, 'plant.mjs'), ...ids], { stdio: 'inherit' }); // feet on the ground
if (!ids.length || ids.includes('soldier')) execFileSync(process.execPath, [path.join(here, 'straps.mjs')], { stdio: 'inherit' }); // his straps on his tunic
