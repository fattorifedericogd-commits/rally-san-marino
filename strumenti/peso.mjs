/** Quanto lavoro chiede ogni fotogramma alla scheda grafica: triangoli e chiamate, con e senza ombre. Uso: npm run build && node strumenti/peso.mjs [tappa] [metri,metri] */
import { createRequire } from 'node:module';
import { preview } from 'vite';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const server = await preview({ preview: { port: 4183, strictPort: false } }), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(`${server.resolvedUrls.local[0]}?sviluppo&tappa=${process.argv[2] ?? 'i-laghi'}`); await p.waitForSelector('.via', { timeout: 90000 });
const r = await p.evaluate((punti) => {
  const t = titano, r = t.renderer, o = []; t.parti(); for (const l of ['basso', 'medio', 'alto']) { t.grafica(l); for (const m of punti) { t.salta(m); const q = t.percorso.punto(m); while (t.mondo.aggiorna(q.x, q.z, 50)); t.avanza(0.5);
    const c = t.ripresa.camera, conta = () => { r.info.reset(); r.render(t.scena, c); return { ...r.info.render }; }; conta(); const senza = conta(), a = t.scena.children.at(-1); r.info.reset(); t.ombre.centro.x = Infinity; t.ombre.aggiorna(a.position, a, 0); const con = { ...r.info.render }; // ombre complete: si ripagano ogni 8 m circa
    const per = {}; t.scena.traverseVisible((x) => { if (!x.isMesh) return; let a = x, dove = ''; while (a.parent && a.parent !== t.scena) a = a.parent; dove = 'gruppo ' + t.scena.children.indexOf(a); const g = x.geometry, n = ((g.index?.count ?? g.getAttribute('position').count) / 3) * (x.isInstancedMesh ? x.count : 1), k = x.userData.sp ?? dove; per[k || 'altro'] = Math.round((per[k || 'altro'] ?? 0) + n); });
    o.push({ l, m, scena_k: Math.round(senza.triangles / 1e3), ombre_k: Math.round(con.triangles / 1e3), chiamate: senza.calls, chiamate_ombre: con.calls, caricati_k: Object.fromEntries(Object.entries(per).map(([k, v]) => [k, Math.round(v / 1e3)])) }); } } return o; }, (process.argv[3] ?? '300,1505,2700').split(',').map(Number));
for (const x of r) console.log(JSON.stringify(x)); await b.close(); await server.close?.(); process.exit(0);
