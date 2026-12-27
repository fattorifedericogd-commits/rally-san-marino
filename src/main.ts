import * as THREE from 'three';
import './ui/stile.css';
import { Ingressi } from './ingressi';
import { allestisci, ostacoliAllestimento, type Allestimento } from './nucleo/allestimento';
import { Auto, DT, type Comandi } from './nucleo/auto';
import { AIUTI, AUTO, COMANDI, FONDI, SENSIBILITA, type Livello } from './nucleo/configAuto';
import { caricaDati } from './nucleo/dati';
import { Gara, Libero, PARTENZA } from './nucleo/gara';
import { annuncio } from './nucleo/indicatore';
import { Ostacoli } from './nucleo/ostacoli';
import { Pilota } from './nucleo/pilota';
import { Suolo } from './nucleo/suolo';
import { Percorso, impronta, passiTappa } from './nucleo/tappa';
import { opzioni, salva, type Grafica } from './preferenze';
import { ResaAllestimento } from './resa/allestimento';
import { AutoMesh } from './resa/autoMesh';
import { Ripresa, VISTE } from './resa/camera';
import { Effetti } from './resa/effetti';
import { sfondo } from './resa/lontano';
import { comuni } from './resa/materiali';
import { Mondo, type Qualita } from './resa/mondo';
import { PALETTE } from './resa/palette';
import { aggiorna, VERSIONE } from './versione';
import { Ombre } from './resa/ombre';
import { Interfaccia, tempo, type Prova, type Scelta } from './ui/interfaccia';

const radice = document.getElementById('gioco')!, ui = new Interfaccia(radice), parametri = new URLSearchParams(location.search), sviluppo = import.meta.env.DEV || parametri.has('sviluppo');
const GRAFICA: Record<Livello, Qualita & { pixel: number; ombra: number }> = {
  basso: { raggio: 3, erba: 0, fogliame: -1, pixel: 1, ombra: 1024 }, medio: { raggio: 4, erba: 0.36, fogliame: 0, pixel: 1.25, ombra: 2048 }, alto: { raggio: 5, erba: 0.8, fogliame: 1, pixel: 2, ombra: 3072 },
};

const LIBERO = 'giro-libero', VUOTO = (): Allestimento => ({ portali: [], balle: [], frecce: [], bandiere: [], paletti: [], pubblico: [], fettucce: [], curve: [] });
function scena(): { r: THREE.WebGLRenderer; s: THREE.Scene; sole: THREE.DirectionalLight; cielo: THREE.Mesh } {
  const r = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.info.autoReset = false; radice.prepend(r.domElement);
  const s = new THREE.Scene(); s.fog = new THREE.Fog(PALETTE.nebbia, PALETTE.nebbiaDa, PALETTE.nebbiaA); s.background = new THREE.Color(PALETTE.nebbia);
  const sole = new THREE.DirectionalLight(PALETTE.sole, PALETTE.forzaSole); sole.castShadow = true; sole.shadow.normalBias = 0.12; sole.shadow.bias = -0.0004; s.add(sole, sole.target, new THREE.HemisphereLight(PALETTE.cieloAmb, PALETTE.terraAmb, PALETTE.forzaAmb));
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(12000, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(PALETTE.nebbia) }, b: { value: new THREE.Color(PALETTE.zenit) }, c: { value: new THREE.Color(PALETTE.cielo) } }, vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b,c; varying vec3 d; void main(){ float h=clamp(d.y,0.,1.); vec3 k=mix(a,c,smoothstep(0.,.1,h)); gl_FragColor=vec4(mix(k,b,smoothstep(.04,.5,h)),1.); \n#include <colorspace_fragment>\n }' })); cielo.renderOrder = -1; cielo.frustumCulled = false; s.add(cielo);
  return { r, s, sole, cielo };
}

async function avvia(): Promise<void> {
  if (matchMedia('(hover: none) and (pointer: coarse)').matches && !parametri.has('forza')) { ui.caricamento('questo gioco è pensato per il computer, con tastiera o gamepad.'); return; }
  ui.caricamento('carico le strade di san marino…'); if (!import.meta.env.DEV && (await aggiorna())) return;
  const dati = await caricaDati(async (n) => { const r = await fetch(`${import.meta.env.BASE_URL}dati/${n}?v=${VERSIONE}`); if (!r.ok) throw new Error(`${n}: ${r.status}`); return r.arrayBuffer(); });
  const richiesta = parametri.get('tappa') ?? 'i-laghi', aperto = richiesta === LIBERO, tappa = dati.tappe.find((t) => t.id === richiesta) ?? dati.tappe[0]!, percorso = new Percorso(dati.grafo, passiTappa(dati.grafo, tappa)), suolo = new Suolo(dati.terreno, dati.grafo, aperto ? null : percorso), ostacoli = new Ostacoli();
  const { r, s, sole, cielo } = scena(), mondo = new Mondo(dati, suolo, ostacoli), ripresa = new Ripresa(suolo), effetti = new Effetti(), auto = new Auto(AUTO[0]!, suolo, ostacoli), luoghi = dati.dettagli.luoghi, libero = aperto ? new Libero(dati.grafo, auto, luoghi.find((l) => l[0] === parametri.get('luogo')) ?? luoghi[0]!) : null, gara: Gara | Libero = libero ?? new Gara(percorso, auto);
  const disposto = aperto ? VUOTO() : allestisci(percorso, suolo, dati.grafo), paglia = ostacoliAllestimento(disposto, percorso, ostacoli), allestimento = new ResaAllestimento(disposto, percorso, suolo, tappa.nome, paglia); s.add(mondo.radice, effetti.radice, allestimento.radice, sfondo(dati, percorso, mondo.foro, mondo.uso));
  let mesh = new AutoMesh(auto), stato: 'menu' | 'gara' | 'pausa' | 'fine' = 'menu', scelta = 3, mostra = false, pilota: Pilota | null = null, guida: Comandi = { gas: 0, freno: 0, sterzo: 0, mano: 0 }; s.add(mesh.radice);

  const dirSole = new THREE.Vector3(-0.72, 0.42, 0.52).normalize(), ombre = new Ombre(r, sole, dirSole, [mondo.radice, allestimento.radice]);

  /*
   * Fluidità. Ogni cambio di risoluzione ricrea le memorie della scheda grafica e si sente come uno scatto: in gara si scende soltanto,
   * in un colpo solo e di rado, e la misura trovata vale anche per la volta dopo. Si risale solo nel menu, e mai sopra ciò che in gara non ha retto.
   * Il livello, che ricostruisce il paesaggio, cambia da solo solo in modalità automatica e solo fuori gara.
   */
  const SCALA = 'titano:fluidita', noto = ((): { livello?: Livello; scala?: number } => { try { const q = JSON.parse(localStorage.getItem(SCALA) ?? '{}'); return q.versione === VERSIONE ? q : {}; } catch { return {}; } })();
  let livello: Livello = opzioni.dettaglio === 'automatico' ? (noto.livello ?? 'medio') : opzioni.dettaglio, scala = noto.livello === livello ? (noto.scala ?? 1) : 1, tetto = scala, lento = 0, veloce = 0, alLimite = 0, fluido = 0, attesa = 0, daAbbassare = false, provato = noto.livello !== undefined;
  const ricorda = (): void => { try { localStorage.setItem(SCALA, JSON.stringify({ versione: VERSIONE, livello, scala: tetto })); } catch { /* memoria non disponibile */ } };
  const ridimensiona = (): void => { r.setPixelRatio(Math.min(devicePixelRatio, GRAFICA[livello].pixel) * scala); r.setSize(innerWidth, innerHeight, false); ripresa.camera.aspect = innerWidth / innerHeight; };
  const grafica = (l: Livello, s0 = 1): void => { livello = l; const g = GRAFICA[l]; mondo.cambiaQualita(g); ombre.risoluzione(g.ombra); scala = tetto = s0; lento = veloce = alLimite = fluido = 0; daAbbassare = false; ridimensiona(); };
  const abbassa = (): void => { if (daAbbassare && livello !== 'basso') { provato = true; grafica(livello === 'alto' ? 'medio' : 'basso'); ricorda(); } daAbbassare = false; };
  const adatta = (dt: number, inGara: boolean): void => {
    if (dt > 0.25 || document.hidden) return; const ms = msFoto, minimo = inGara ? 0.55 : 0.8; attesa -= dt; if (ms > 20.5) { lento += dt; veloce = 0; } else if (ms < 17.6) { veloce += dt; lento = 0; } else lento = veloce = 0;
    if (lento > 1.5 && attesa <= 0 && scala > minimo + 0.01) { scala = Math.max(minimo, scala * Math.min(0.9, Math.max(0.65, Math.sqrt(16 / ms)))); lento = 0; fluido = 0; attesa = 4; if (inGara) { tetto = scala; ricorda(); } ridimensiona(); }
    else if (!inGara && veloce > 6 && scala < tetto) { scala = Math.min(tetto, scala + 0.1); veloce = 0; ridimensiona(); }
    alLimite = scala < minimo + 0.02 && ms > 22 ? alLimite + dt : 0; if (alLimite > 2 && opzioni.dettaglio === 'automatico') { daAbbassare = true; if (!inGara) abbassa(); }
    fluido = !inGara && scala === 1 && ms < 10 ? fluido + dt : 0; if (fluido > 4 && !provato && opzioni.dettaglio === 'automatico' && livello === 'medio') { provato = true; grafica('alto'); } // solo con schermi oltre 60 Hz si vede che avanza potenza
  };
  addEventListener('resize', ridimensiona); grafica(livello, scala);

  const chiave = (i: number): string => `titano:${impronta(tappa)}:${AUTO[i]!.id}`, record = (i: number): number | null => { try { const v = localStorage.getItem(chiave(i)); return v ? Number(v) : null; } catch { return null; } };
  const sensibilita = (): void => { auto.ampiezza = SENSIBILITA[opzioni.guida].ampiezza; };
  const monta = (i: number): void => { scelta = i; auto.cfg = AUTO[i]!; Object.assign(auto, { ...new Auto(AUTO[i]!, suolo, ostacoli), automatico: auto.automatico }); sensibilita(); s.remove(mesh.radice); mesh.libera(); mesh = new AutoMesh(auto); s.add(mesh.radice); };
  const azzera = (): void => { gara.ricomincia(); for (const q of paglia) q.via = false; effetti.azzera(); ripresa.azzera(); ui.centro(''); ui.curva(null); };
  const scelte = (): Scelta[] => [
    { nome: 'sensibilità dello sterzo', valori: ['basso', 'medio', 'alto'], attuale: opzioni.guida, cambia: (v) => { opzioni.guida = v as Livello; salva(); sensibilita(); } },
    { nome: 'dettaglio grafico', valori: ['automatico', 'basso', 'medio', 'alto'], attuale: opzioni.dettaglio, cambia: (v) => { opzioni.dettaglio = v as Grafica; salva(); if (v !== 'automatico') grafica(v as Livello); else provato = false; } },
    { nome: 'indicazione delle curve', valori: ['sì', 'no'], attuale: opzioni.curve, cambia: (v) => { opzioni.curve = v as 'sì' | 'no'; salva(); } },
  ];
  const menu = (): void => { stato = 'menu'; ui.gara(false); monta(scelta); azzera(); ui.avvio(prove(), libero ? { nomi: luoghi.map((l) => l[0]), attuale: libero.luogo[0], cambia: vai } : null, AUTO, scelta, libero ? null : record, (i) => { monta(i); gara.ricomincia(); }, parti, scelte()); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stato === 'menu' && !import.meta.env.DEV) void aggiorna(); }); // scheda lasciata aperta da ieri
  const apri = (id: string): void => { const q = new URLSearchParams(location.search); q.set('tappa', id); q.delete('luogo'); location.search = q.toString(); };
  const prove = (): Prova[] => [...dati.tappe.map((t) => ({ nome: t.nome.toLowerCase(), km: new Percorso(dati.grafo, passiTappa(dati.grafo, t)).lunghezza / 1000, attuale: !aperto && t === tappa, apri: () => apri(t.id) })), { nome: 'giro libero', km: 0, attuale: aperto, apri: () => apri(LIBERO) }];
  /** Nuovo luogo di partenza: l'auto si sposta, il paesaggio attorno si costruisce mentre il menu resta aperto. */
  const vai = (nome: string): void => { if (!libero) return; libero.luogo = luoghi.find((l) => l[0] === nome)!; azzera(); };
  const parti = (): void => { abbassa(); azzera(); stato = 'gara'; ui.nascondi(); ui.gara(true); (document.activeElement as HTMLElement | null)?.blur(); };
  const riprendi = (): void => { stato = 'gara'; ui.nascondi(); (document.activeElement as HTMLElement | null)?.blur(); };
  const ingressi = new Ingressi((a) => {
    if (a === 'misure') { mostra = !mostra; if (!mostra) ui.misure(null); }
    if (a === 'vista' && stato !== 'menu') { ripresa.vista = (ripresa.vista + 1) % VISTE.length; if (stato === 'gara') ui.messaggio(VISTE[ripresa.vista]!.nome); }
    if (stato === 'gara') {
      if (a === 'rientra' && gara.stato === 'corsa') { gara.rientra(); ripresa.azzera(); ui.messaggio(libero ? 'in strada' : 'in strada, +5 secondi'); } if (a === 'ricomincia') azzera(); if (a === 'cambio') { auto.automatico = !auto.automatico; ui.messaggio(auto.automatico ? 'cambio automatico' : 'cambio manuale'); }
      if (a === 'pausa') { stato = 'pausa'; ui.finestra('pausa', [], [['riprendi', riprendi], ['ricomincia', parti], ['menu', menu]], scelte()); }
    } else if (a === 'pausa' && stato === 'pausa') riprendi();
  });
  const q0 = libero ? { x: auto.p[0], z: auto.p[2] } : percorso.punto(PARTENZA); while (mondo.aggiorna(q0.x, q0.z, 60)) await new Promise((f) => setTimeout(f));
  const pos = new THREE.Vector3(), davanti = new THREE.Vector3(); let accumulo = 0, prima = performance.now(), msFisica = 0, msFoto = 16, finito = false, conta = 0, fermo = 0, bloccata = 0;
  const hud = (): void => { if (libero) ui.strada(libero.strada); ui.aggiorna(gara.totale, auto.vAvanti * 3.6, auto.marcia, gara.avanzamento); ui.curva(!libero && opzioni.curve === 'sì' && gara.stato !== 'arrivo' && Math.abs(gara.lato) < 25 ? annuncio(disposto.curve, gara.s, auto.velocita) : null); };
  const fotogramma = (dt: number, t: number, disegna = true): void => {
    mesh.aggiorna(t, guida.freno > 0.1 && auto.marcia > 0); pos.copy(mesh.radice.position); comuni.uAuto.value.copy(pos); if (stato !== 'pausa') comuni.uTempo.value = (comuni.uTempo.value + dt) % 3600;
    const q = gara.s + 9 + Math.max(auto.vAvanti, 0) * 0.75, av = !libero && q < percorso.lunghezza ? percorso.punto(q) : null; if (stato === 'menu') ripresa.presenta(pos, auto.direzione, comuni.uTempo.value); else ripresa.aggiorna(dt, pos, auto.direzione, auto.velocita, Math.abs(gara.lato) < 25 ? av : null);
    effetti.aggiorna(auto, stato === 'gara' ? dt : 0, r.domElement.height, ripresa.camera.fov); ripresa.aggiornaVelo(pos, r.domElement.width, r.domElement.height); cielo.position.copy(ripresa.camera.position); allestimento.aggiorna(gara.s, stato === 'pausa' ? 0 : dt);
    if (disegna) { r.info.reset(); ombre.aggiorna(davanti.set(pos.x - Math.sin(auto.direzione) * 10, pos.y, pos.z - Math.cos(auto.direzione) * 10), mesh.radice, mondo.versione + allestimento.versione); r.render(s, ripresa.camera); }
  };
  if (sviluppo) { const { pannello } = await import('./ui/pannello'); pannello({ AUTO, FONDI, AIUTI, COMANDI, VISTE, scelta: () => scelta }); Object.assign(window, { titano: { gara, auto, percorso, suolo, ripresa, mondo, scena: s, disposto, ombre, renderer: r, pilota: (si: boolean, foga?: number) => { pilota = si ? new Pilota(percorso, auto, foga) : null; }, monta, parti, grafica: (l: Livello) => { opzioni.dettaglio = l; grafica(l); }, disegna: () => { fermo = 2; }, salta: (m: number) => { const p = percorso.punto(m); if (gara instanceof Gara) gara.stato = 'corsa'; (gara as Gara).s = m; if (pilota) pilota.s = m; auto.colloca(p.x, p.z, percorso.direzione(m)); while (mondo.aggiorna(p.x, p.z, 1000)); ripresa.azzera(); }, avanza: (sec: number) => { for (let i = 0; i < sec * 120; i++) { guida = pilota ? pilota.guida(auto) : guida; gara.passo(guida); if (i % 2) fotogramma(DT * 2, 1, false); if (i % 60 === 59) mondo.aggiorna(auto.p[0], auto.p[2], 1000); } while (mondo.aggiorna(auto.p[0], auto.p[2], 1000)); hud(); ui.centro(''); fermo = 2; } } }); }
  const ciclo = (ora: number): void => {
    requestAnimationFrame(ciclo); const reale = (ora - prima) / 1000, dt = Math.min(reale, 0.1); prima = ora; msFoto += (Math.min(reale, 0.25) * 1000 - msFoto) * 0.05;
    if (fermo) { if (fermo-- === 2) fotogramma(0, 1); else fermo = 1; return; } // cattura: un solo disegno, poi immagine ferma
    if (stato === 'gara' || stato === 'fine') {
      const letti = ingressi.leggi(dt), t0 = performance.now(); let n = 0; accumulo += dt; while (accumulo >= DT) { guida = pilota ? pilota.guida(auto) : letti; gara.passo(guida); accumulo -= DT; n++; } if (n) msFisica += ((performance.now() - t0) / n - msFisica) * 0.05;
      hud(); ui.centro(gara.stato === 'conto' ? String(Math.ceil(gara.conto)) : !libero && gara.stato === 'corsa' && gara.tempo < 0.8 ? 'via' : '');
      if (libero && mondo.mancano(auto.p[0], auto.p[2])) while (mondo.mancano(auto.p[0], auto.p[2])) mondo.aggiorna(auto.p[0], auto.p[2], 40); // mai su un settore ancora vuoto
      bloccata = gara.stato === 'corsa' && gara.tempo > 4 && auto.velocita < 1.5 && Math.abs(gara.lato) > 4.5 ? bloccata + dt : 0; if (bloccata > 2) { bloccata = -4; ui.messaggio('premi r per tornare in strada', 3000); }
      if (gara.stato === 'arrivo' && !finito && stato === 'gara') {
        finito = true; const vecchio = record(scelta), nuovo = !pilota && (vecchio === null || gara.totale < vecchio); if (nuovo) try { localStorage.setItem(chiave(scelta), String(gara.totale)); } catch { /* memoria non disponibile */ }
        setTimeout(() => { if (gara.stato !== 'arrivo') return; stato = 'fine'; ui.gara(false); ui.finestra(tempo(gara.totale), [nuovo ? 'nuovo miglior tempo' : vecchio !== null ? `miglior tempo ${tempo(vecchio)}` : '', gara.rientri ? `${gara.rientri} rientri in strada, +${gara.penalita} secondi` : 'nessuna penalità'].filter(Boolean), [['riprova', parti], ['menu', menu]]); }, 1200);
      }
      if (gara.stato !== 'arrivo') finito = false;
    } else ingressi.leggi(dt);
    mondo.aggiorna(auto.p[0], auto.p[2], 2.5); if (stato === 'gara' || stato === 'menu') adatta(reale, stato === 'gara'); fotogramma(dt, accumulo / DT);
    if (mostra && ++conta % 12 === 0) { const i = r.info.render; ui.misure(`${(1000 / msFoto).toFixed(0)} fotogrammi/s\n${msFoto.toFixed(1)} ms a fotogramma\n${i.calls} chiamate di disegno\n${(i.triangles / 1000).toFixed(0)} mila triangoli\nfisica ${msFisica.toFixed(3)} ms a passo\n${r.domElement.width} × ${r.domElement.height}, grafica ${livello}`); }
  };
  menu(); fotogramma(0, 1, false); r.compile(s, ripresa.camera);
  { // tutto passa una volta dalla scheda grafica prima di giocare: girando la camera non resta nulla da caricare
    const l: THREE.Object3D[] = []; s.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; l.push(o); } }); for (const o of allestimento.radice.children) o.visible = true; r.render(s, ripresa.camera); for (const o of l) o.frustumCulled = true; allestimento.aggiorna(gara.s);
  }
  requestAnimationFrame(ciclo);
}
avvia().catch((e: unknown) => { console.error(e); ui.caricamento('non riesco a caricare il gioco. ricarica la pagina; se non basta, usa un browser aggiornato con webgl 2.'); });
