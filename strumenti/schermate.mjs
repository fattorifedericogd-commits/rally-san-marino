/** Avvia la versione compilata in Chromium e cattura schermate da punti fissi della tappa. Uso: npm run build && npm run schermate -- [cartella] [vista] */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const dir = process.argv[2] ?? 'schermate', vista = Number(process.argv[3] ?? 1), punti = (process.argv[4] ?? '6,260,620,1150,1505,1900,2255,2700,3200,3780').split(',').map(Number); mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { port: 4179, strictPort: false } }), url = server.resolvedUrls.local[0];
const b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: Number(process.env.SCALA ?? 1) }), errori = [];
p.on('pageerror', (e) => errori.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') if (!m.text().includes('GPU stall')) errori.push(m.text()); });
await p.goto(`${url}?sviluppo&tappa=${process.env.TAPPA ?? "i-laghi"}`); const t0 = Date.now(); await p.waitForSelector('.via', { timeout: 90000 }); console.log('pronto in', ((Date.now() - t0) / 1000).toFixed(1), 's'); if (!process.argv[4]) await p.screenshot({ path: `${dir}/menu.png` });
await p.addStyleTag({ content: '.lil-gui { display: none !important } * { transition: none !important }' }); await p.evaluate(([v, l, a]) => { titano.grafica(l); titano.monta(a); titano.parti(); titano.ripresa.vista = v; titano.pilota(true); }, [vista, process.env.GRAFICA ?? 'alto', Number(process.env.AUTO ?? 3)]);
for (const s of punti) {
  const i = await p.evaluate((m) => { titano.salta(m); titano.avanza(3.7); return new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => f()))).then(() => { const r = titano.renderer.info.render; return { s: Math.round(titano.gara.s), kmh: Math.round(titano.auto.vAvanti * 3.6), chiamate: r.calls, triangoli: r.triangles }; }); }, s);
  await p.screenshot({ path: `${dir}/s${String(s).padStart(4, '0')}.png` }); console.log(JSON.stringify(i));
}
console.log(errori.length ? `ERRORI:\n${[...new Set(errori)].slice(0, 8).join('\n')}` : 'nessun errore in console'); await b.close(); await server.close?.(); process.exit(0);
