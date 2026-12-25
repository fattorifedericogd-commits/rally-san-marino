/** Misura i blocchi del ciclo di gioco: tempo dei settori a 30 m/s e risorse nuove richieste al cambio di camera. Uso: npm run build && node strumenti/scatti.mjs [basso|medio|alto] */
import { createRequire } from 'node:module';
import { preview } from 'vite';
const require = createRequire(import.meta.url); let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/node22/lib/node_modules/')('playwright'); }
const server = await preview({ preview: { port: 4181, strictPort: false } }), b = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 180 } });
await p.goto(`${server.resolvedUrls.local[0]}?sviluppo`); await p.waitForSelector('.via', { timeout: 90000 });
console.log(JSON.stringify(await p.evaluate((l) => {
  const t = titano, r = t.renderer, g = r.getContext(); t.grafica(l); t.monta(3); t.parti(); t.salta(300); const cam = t.ripresa, tempi = []; let byte = 0, max = 0; const orig = g.bufferData.bind(g); g.bufferData = (a, d, ...x) => { byte += d?.byteLength ?? 0; return orig(a, d, ...x); };
  const disegna = () => { byte = 0; r.render(t.scena, cam.camera); return byte; }; disegna(); disegna(); const prog = r.info.programs.length, cambio = [];
  const inquadra = (s, dt) => { const q = t.percorso.punto(s), v = { x: q.x, y: q.y, z: q.z }; t.auto.p[0] = q.x; t.auto.p[1] = q.y; t.auto.p[2] = q.z; const V = cam.camera.position.clone().set(q.x, q.y, q.z); cam.aggiorna(dt, V, t.percorso.direzione(s), 30, null); return v; };
  let vuoto = 0, n = 0; for (let s = 300; s < 1500; s += 0.5) { const q = inquadra(s, 1 / 60), t0 = performance.now(), m = t.mondo.aggiorna(q.x, q.z, 2.5); tempi.push(performance.now() - t0); n++; if (m) vuoto++; if (n % 12 === 0) max = Math.max(max, disegna()); if (n % 240 === 0) { disegna(); disegna(); cam.vista = (cam.vista + 1) % 4; let somma = 0; for (let k = 0; k < 6; k++) { inquadra(s, 0.3); somma += disegna(); } cambio.push(+(somma / 1048576).toFixed(2)); } }
  tempi.sort((a, b) => a - b); const c = (f) => +tempi[Math.floor(tempi.length * f)].toFixed(2); return { livello: l, settori_ms: { mediana: c(0.5), p99: c(0.99), massimo: c(0.9999) }, fotogrammi_con_lavoro: +(vuoto / n).toFixed(2), MB_nuovi_max_per_disegno: +(max / 1048576).toFixed(2), MB_nuovi_al_cambio_camera: cambio, programmi: [prog, r.info.programs.length] };
}, process.argv[2] ?? 'medio'), null, 1)); await b.close(); await server.close?.(); process.exit(0);
