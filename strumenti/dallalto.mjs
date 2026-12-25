/** Il gioco visto dall'alto, per il confronto con le ortofoto. Uso: npm run build && node strumenti/dallalto.mjs cartella tappa metri,metri [lato in m] ; stampa i centri in coordinate locali (est, nord). */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const [dir = 'schermate', tappa = 'i-laghi', punti = '600,2250,3700', lato = '220'] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
const server = await preview({ preview: { port: 4185, strictPort: false } }), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 700, height: 700 } });
await p.goto(`${server.resolvedUrls.local[0]}?sviluppo&tappa=${tappa}`); await p.waitForSelector('.via', { timeout: 90000 }); await p.addStyleTag({ content: '#gioco > :not(canvas), .lil-gui { display: none !important }' });
for (const m of punti.split(',').map(Number)) {
  const c = await p.evaluate(([m, lato]) => { const t = titano; t.grafica('medio'); t.parti(); t.salta(m); const q = t.percorso.punto(m); while (t.mondo.aggiorna(q.x, q.z, 50)); t.avanza(0.1); const cam = t.ripresa.camera, H = 900; t.scena.fog.near = 5000; t.scena.fog.far = 9000; cam.fov = (2 * Math.atan(lato / 2 / H) * 180) / Math.PI; cam.aspect = 1; cam.near = 100; cam.far = 3000; cam.up.set(0, 0, -1); cam.position.set(q.x, q.y + H, q.z); cam.lookAt(q.x, q.y, q.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); t.disegna(); t.renderer.setSize(700, 700, false); t.renderer.render(t.scena, cam); return [t.renderer.domElement.toDataURL('image/png'), q.x, -q.z]; }, [m, Number(lato)]);
  (await import('node:fs')).writeFileSync(`${dir}/alto-${tappa}-${m}.png`, Buffer.from(c[0].split(',')[1], 'base64')); console.log(m, c[1].toFixed(1), c[2].toFixed(1));
}
await b.close(); await server.close?.(); process.exit(0);
