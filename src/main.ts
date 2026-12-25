import * as THREE from 'three';
import './ui/stile.css';
import { Ingressi } from './ingressi';
import { Auto, DT, type Comandi } from './nucleo/auto';
import { AIUTI, AUTO, COMANDI, FONDI } from './nucleo/configAuto';
import { caricaDati } from './nucleo/dati';
import { ARRIVO, Gara, PARTENZA } from './nucleo/gara';
import { Ostacoli } from './nucleo/ostacoli';
import { Pilota } from './nucleo/pilota';
import { Suolo } from './nucleo/suolo';
import { Percorso, impronta, passiTappa } from './nucleo/tappa';
import { AutoMesh } from './resa/autoMesh';
import { Ripresa, VISTE } from './resa/camera';
import { Effetti } from './resa/effetti';
import { Mondo } from './resa/mondo';
import { PALETTE } from './resa/palette';
import { Interfaccia, tempo } from './ui/interfaccia';

const radice = document.getElementById('gioco')!, ui = new Interfaccia(radice), parametri = new URLSearchParams(location.search), sviluppo = import.meta.env.DEV || parametri.has('sviluppo');

function scena(): { r: THREE.WebGLRenderer; s: THREE.Scene; sole: THREE.DirectionalLight; cielo: THREE.Mesh } {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.shadowMap.enabled = true; r.info.autoReset = false; radice.prepend(r.domElement);
  const s = new THREE.Scene(); s.fog = new THREE.Fog(PALETTE.nebbia, PALETTE.nebbiaDa, PALETTE.nebbiaA); s.background = new THREE.Color(PALETTE.nebbia);
  const sole = new THREE.DirectionalLight(PALETTE.sole, 5.2); sole.castShadow = true; sole.shadow.mapSize.set(2048, 2048); const c = sole.shadow.camera; c.left = c.bottom = -65; c.right = c.top = 65; c.near = 1; c.far = 420; sole.shadow.normalBias = 0.12; sole.shadow.bias = -0.0004; s.add(sole, sole.target, new THREE.HemisphereLight(PALETTE.cieloAmb, PALETTE.terraAmb, 2.7));
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(12000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(PALETTE.nebbia) }, b: { value: new THREE.Color(PALETTE.zenit) }, c: { value: new THREE.Color(PALETTE.cielo) } }, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c; varying vec3 d; void main(){ float h=clamp(d.y,0.,1.); vec3 k=mix(a,c,smoothstep(0.,.12,h)); gl_FragColor=vec4(mix(k,b,smoothstep(.08,.6,h)),1.); \n#include <colorspace_fragment>\n }' })); cielo.renderOrder = -1; cielo.frustumCulled = false; s.add(cielo);
  return { r, s, sole, cielo };
}
/** Portale di partenza o arrivo, posizionato dal percorso. */
function portale(p: Percorso, suolo: Suolo, s: number, colore: number): THREE.Group {
  const g = new THREE.Group(), q = p.punto(s), w = p.semi[p.indice(s)]! + 1.1, dir = p.direzione(s), m = new THREE.MeshLambertMaterial({ color: colore }), b = new THREE.MeshLambertMaterial({ color: 0xfff3e0 });
  const lati = [-1, 1].map((l) => suolo.quota(q.x + Math.cos(dir) * w * l, q.z - Math.sin(dir) * w * l) - q.y); [-1, 1].forEach((l, i) => { const h = 4.6 - lati[i]!, o = new THREE.Mesh(new THREE.BoxGeometry(0.4, h, 0.4), m); o.position.set(w * l, lati[i]! + h / 2, 0); g.add(o); });
  const t = new THREE.Mesh(new THREE.BoxGeometry(w * 2 + 0.4, 0.9, 0.42), m), f = new THREE.Mesh(new THREE.BoxGeometry(w * 1.5, 0.3, 0.46), b); t.position.y = f.position.y = 4.6; g.add(t, f); g.position.set(q.x, q.y, q.z); g.rotation.y = dir; g.traverse((o) => { o.castShadow = true; }); return g;
}

async function avvia(): Promise<void> {
  if (matchMedia('(hover: none) and (pointer: coarse)').matches && !parametri.has('forza')) { ui.caricamento('questo gioco è pensato per il computer, con tastiera o gamepad.'); return; }
  ui.caricamento('carico le strade di san marino…');
  const dati = await caricaDati(async (n) => { const r = await fetch(`${import.meta.env.BASE_URL}dati/${n}`); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.arrayBuffer(); });
  const tappa = dati.tappe.find((t) => t.id === (parametri.get('tappa') ?? 'i-laghi')) ?? dati.tappe[0]!, percorso = new Percorso(dati.grafo, passiTappa(dati.grafo, tappa)), suolo = new Suolo(dati.terreno, dati.grafo, percorso), ostacoli = new Ostacoli();
  const { r, s, sole, cielo } = scena(), mondo = new Mondo(dati, suolo, ostacoli), ripresa = new Ripresa(suolo), effetti = new Effetti(), auto = new Auto(AUTO[0]!, suolo, ostacoli), gara = new Gara(percorso, auto);
  s.add(mondo.radice, effetti.radice, portale(percorso, suolo, PARTENZA + 4, 0x3f7f78), portale(percorso, suolo, percorso.lunghezza - ARRIVO, 0xc2402c));
  let mesh = new AutoMesh(auto), stato: 'menu' | 'gara' | 'pausa' | 'fine' = 'menu', scelta = 3, mostra = false, pilota: Pilota | null = null, guida: Comandi = { gas: 0, freno: 0, sterzo: 0, mano: 0 }; s.add(mesh.radice);
  const chiave = (i: number): string => `titano:${impronta(tappa)}:${AUTO[i]!.id}`, record = (i: number): number | null => { try { const v = localStorage.getItem(chiave(i)); return v ? Number(v) : null; } catch { return null; } };
  const monta = (i: number): void => { scelta = i; auto.cfg = AUTO[i]!; Object.assign(auto, { ...new Auto(AUTO[i]!, suolo, ostacoli), automatico: auto.automatico }); s.remove(mesh.radice); mesh = new AutoMesh(auto); s.add(mesh.radice); };
  const azzera = (): void => { gara.ricomincia(); effetti.azzera(); ripresa.azzera(); ui.centro(''); };
  const menu = (): void => { stato = 'menu'; ui.gara(false); azzera(); ui.avvio(tappa.nome, percorso.lunghezza / 1000, AUTO, scelta, record, (i) => { monta(i); parti(); }); };
  const parti = (): void => { azzera(); stato = 'gara'; ui.nascondi(); ui.gara(true); (document.activeElement as HTMLElement | null)?.blur(); };
  const ingressi = new Ingressi((a) => {
    if (a === 'misure') { mostra = !mostra; if (!mostra) ui.misure(null); }
    if (a === 'vista') { ripresa.vista = (ripresa.vista + 1) % VISTE.length; if (stato === 'gara') ui.messaggio(VISTE[ripresa.vista]!.nome); }
    if (stato === 'gara') {
      if (a === 'rientra' && gara.stato === 'corsa') { gara.rientra(); ripresa.azzera(); ui.messaggio('in strada, +5 secondi'); } if (a === 'ricomincia') azzera(); if (a === 'cambio') { auto.automatico = !auto.automatico; ui.messaggio(auto.automatico ? 'cambio automatico' : 'cambio manuale'); }
      if (a === 'pausa') { stato = 'pausa'; ui.finestra('pausa', [], [['riprendi', () => { stato = 'gara'; ui.nascondi(); (document.activeElement as HTMLElement | null)?.blur(); }], ['ricomincia', parti], ['menu', menu]]); }
    } else if (a === 'pausa' && stato === 'pausa') { stato = 'gara'; ui.nascondi(); }
  });
  const ridimensiona = (): void => { r.setSize(innerWidth, innerHeight, false); ripresa.camera.aspect = innerWidth / innerHeight; }; addEventListener('resize', ridimensiona); ridimensiona();
  const q0 = percorso.punto(PARTENZA); while (mondo.aggiorna(q0.x, q0.z, 60)) await new Promise((f) => setTimeout(f));
  if (sviluppo) { const { pannello } = await import('./ui/pannello'); pannello({ AUTO, FONDI, AIUTI, COMANDI, VISTE, scelta: () => scelta }); Object.assign(window, { titano: { gara, auto, percorso, suolo, ripresa, mondo, renderer: r, pilota: (si: boolean, foga?: number) => { pilota = si ? new Pilota(percorso, auto, foga) : null; }, monta, parti, salta: (m: number) => { const p = percorso.punto(m); gara.stato = 'corsa'; gara.s = m; if (pilota) pilota.s = m; auto.colloca(p.x, p.z, percorso.direzione(m)); while (mondo.aggiorna(p.x, p.z, 1000)); ripresa.azzera(); }, avanza: (sec: number) => { for (let i = 0; i < sec * 120; i++) { guida = pilota ? pilota.guida(auto) : guida; gara.passo(guida); if (i % 2) fotogramma(DT * 2, 1, false); } ui.aggiorna(gara.totale, auto.vAvanti * 3.6, auto.marcia, gara.avanzamento); ui.centro(''); fermo = 2; } } }); }
  const pos = new THREE.Vector3(), dirSole = new THREE.Vector3(-0.72, 0.42, 0.52).normalize(); let accumulo = 0, prima = performance.now(), msFisica = 0, msFoto = 16, finito = false, conta = 0, fermo = 0;
  function fotogramma(dt: number, t: number, disegna = true): void {
    mesh.aggiorna(t, guida.freno > 0.1 && auto.marcia > 0); pos.copy(mesh.radice.position);
    const q = gara.s + 9 + Math.max(auto.vAvanti, 0) * 0.75, av = q < percorso.lunghezza ? percorso.punto(q) : null; ripresa.aggiorna(dt, pos, auto.direzione, auto.velocita, Math.abs(gara.lato) < 25 ? av : null);
    effetti.aggiorna(auto, stato === 'gara' ? dt : 0, r.domElement.height, ripresa.camera.fov); ripresa.aggiornaVelo(pos, r.domElement.width, r.domElement.height); cielo.position.copy(ripresa.camera.position);
    const e = 130 / 2048, bx = Math.round(pos.x / e) * e, bz = Math.round(pos.z / e) * e; sole.target.position.set(bx, pos.y, bz); sole.position.copy(sole.target.position).addScaledVector(dirSole, 200);
    if (disegna) { r.info.reset(); r.render(s, ripresa.camera); }
  }
  const ciclo = (ora: number): void => {
    requestAnimationFrame(ciclo); const reale = (ora - prima) / 1000, dt = Math.min(reale, 0.1); prima = ora; msFoto += (reale * 1000 - msFoto) * 0.05;
    if (fermo) { if (fermo-- === 2) fotogramma(0, 1); else fermo = 1; return; } // cattura: un solo disegno, poi immagine ferma
    if (stato === 'gara' || stato === 'fine') {
      const letti = ingressi.leggi(dt), t0 = performance.now(); let n = 0; accumulo += dt; while (accumulo >= DT) { guida = pilota ? pilota.guida(auto) : letti; gara.passo(guida); accumulo -= DT; n++; } if (n) msFisica += ((performance.now() - t0) / n - msFisica) * 0.05;
      ui.aggiorna(gara.totale, auto.vAvanti * 3.6, auto.marcia, gara.avanzamento); ui.centro(gara.stato === 'conto' ? String(Math.ceil(gara.conto)) : gara.stato === 'corsa' && gara.tempo < 0.8 ? 'via' : '');
      if (gara.stato === 'arrivo' && !finito && stato === 'gara') {
        finito = true; const vecchio = record(scelta), nuovo = !pilota && (vecchio === null || gara.totale < vecchio); if (nuovo) try { localStorage.setItem(chiave(scelta), String(gara.totale)); } catch { /* memoria non disponibile */ }
        setTimeout(() => { if (gara.stato !== 'arrivo') return; stato = 'fine'; ui.gara(false); ui.finestra(tempo(gara.totale), [nuovo ? 'nuovo miglior tempo' : vecchio !== null ? `miglior tempo ${tempo(vecchio)}` : '', gara.rientri ? `${gara.rientri} rientri in strada, +${gara.penalita} secondi` : 'nessuna penalità'].filter(Boolean), [['riprova', parti], ['menu', menu]]); }, 1200);
      }
      if (gara.stato !== 'arrivo') finito = false;
    } else ingressi.leggi(dt);
    mondo.aggiorna(auto.p[0], auto.p[2], 3); fotogramma(dt, accumulo / DT);
    if (mostra && ++conta % 12 === 0) { const i = r.info.render; ui.misure(`${(1000 / msFoto).toFixed(0)} fotogrammi/s\n${msFoto.toFixed(1)} ms a fotogramma\n${i.calls} chiamate di disegno\n${(i.triangles / 1000).toFixed(0)} mila triangoli\nfisica ${msFisica.toFixed(3)} ms a passo\n${r.domElement.width} × ${r.domElement.height}`); }
  };
  menu(); requestAnimationFrame(ciclo);
}
avvia().catch((e: unknown) => { console.error(e); ui.caricamento('non riesco a caricare il gioco. ricarica la pagina; se non basta, usa un browser aggiornato con webgl 2.'); });
