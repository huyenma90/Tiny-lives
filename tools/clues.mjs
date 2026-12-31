// node tools/clues.mjs [names...]   Takes the photographs of tools/clues.html and writes assets/clues/*.webp
import fs from 'node:fs'; import { serve, launch } from './shot.mjs';
const [s, port] = await serve(), b = await launch(), want = process.argv.slice(2), p = await b.newPage(); fs.mkdirSync('assets/clues', { recursive: true });
p.on('pageerror', (e) => console.log('ERR', e.message, (e.stack || '').slice(0, 400))); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver|404/.test(m.text()) && console.log(m.type(), m.text().slice(0, 600)));
await p.goto(`http://localhost:${port}/tools/clues.html`); await p.waitForFunction('window.ready', null, { timeout: 60000 }); const names = (await p.evaluate('names')).filter((n) => !want.length || want.includes(n));
for (const n of names) { const u = await p.evaluate((k) => window.make(k), n), f = Buffer.from(u.split(',')[1], 'base64'); fs.writeFileSync(`assets/clues/${n}.webp`, f); console.log(n, Math.round(f.length / 1024), 'KB'); } await b.close(); s.close();
