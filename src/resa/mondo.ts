/** Settori del mondo caricati attorno all'auto, a piccoli passi per non bloccare i fotogrammi. */
import * as THREE from 'three';
import type { Dati } from '../nucleo/dati';
import { Dettagli, ostacoliRotonda, type Settore as Luoghi } from '../nucleo/dettagli';
import { casuale, limita, morbido } from '../nucleo/mate';
import type { Ostacoli } from '../nucleo/ostacoli';
import { Paesaggio, UsoSuolo, USO, type Albero } from '../nucleo/paesaggio';
import { nuovoPunto, type Nastro, type Opera, type Suolo } from '../nucleo/suolo';
import { arredo } from './arredo';
import { edifici, muri } from './case';
import { monumenti } from './monumenti';
import { Costruttore } from './costruttore';
import { matCase, matErba, matFoglie, matFoglieOmbra, matMuri, matStrada, matSuolo, preparaUso, retinato } from './materiali';
import { campo, matReti, Reti, stazione, tribuna } from './campi';
import { PALETTE } from './palette';
import { cartelli, matCartelli } from './cartelli';
import { marciapiedi, segnaletica } from './segnali';
import { insegne, modelloAuto, soste } from './soste';
import { ponti } from './ponti';
import { strade } from './strade';
import { SPECIE, type Forma } from '../nucleo/flora';
import { ciuffo, LONTANE, specie } from './vegetazione';

/** Oltre questa distanza i ciuffi d'erba sono più piccoli di un punto dello schermo. */
export const PRATO = 78;
const LATO = 96, PEZZO = 24, ATTORNO = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]] as const;
export interface Qualita { raggio: number; erba: number; fogliame: number }
interface Settore { gruppo: THREE.Group; erba: THREE.InstancedMesh[] | null; pronto: boolean; alberi: Albero[]; /** da lontano: poche forme */ lontane: THREE.InstancedMesh[]; /** da vicino: una per forma, solo attorno all'auto */ vicine: THREE.InstancedMesh[] | null }
export class Mondo {
  readonly radice = new THREE.Group(); readonly uso: UsoSuolo; private readonly paesaggio: Paesaggio; private readonly settori = new Map<string, Settore>(); private readonly collisi = new Set<string>(); private readonly pezzi = new Map<string, [Nastro, number][]>();
  private readonly geo = [specie(0), specie(1), specie(2)] as const; private readonly filo = ciuffo(); private readonly auto = [true, false].map((v) => [0, 1, 2, 3].map((t) => modelloAuto(t, v))); private readonly dettagli: Dettagli; private coda: [number, number][] = []; private centro = ''; private corrente: { g: Generator<void, void>; k: string } | null = null; private nuovi: THREE.Object3D[] = [];
  private readonly ombraFoglie = matFoglieOmbra(); private readonly mat = { arredo: retinato(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })), segnali: retinato(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -180 })), reti: matReti(), cartelli: retinato(matCartelli()), campi: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -90 }), soste: retinato(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })), terreno: matSuolo({}), margini: matSuolo({ polygonOffset: true, polygonOffsetFactor: -0.5, polygonOffsetUnits: -15 }, false, {}, true), laterali: matStrada(1), prova: matStrada(2), foglie: matFoglie(), case: matCase(), muri: matMuri(), erba: matErba() };
  readonly foro = { value: new THREE.Vector3(0, 0, 0) }; private readonly p = nuovoPunto(); private readonly c = new THREE.Color(); qualita: Qualita = { raggio: 5, erba: 0.6, fogliame: 1 };
  constructor(private readonly dati: Dati, private readonly suolo: Suolo, private readonly ostacoli: Ostacoli) {
    this.uso = new UsoSuolo(dati); suolo.pavimento = this.uso.pavimento; preparaUso(this.uso); this.paesaggio = new Paesaggio(dati, this.uso, suolo, LATO); this.dettagli = new Dettagli(dati, suolo, LATO);
    for (const o of suolo.opere) { const j = o.x.length >> 1, k = `${Math.floor(o.x[j]! / LATO)},${Math.floor(o.z[j]! / LATO)}`, l = this.opere.get(k); if (l) l.push(o); else this.opere.set(k, [o]); }
    for (const n of suolo.nastri) for (let i = 0; i < n.x.length - 1; i += PEZZO) { const j = Math.min(i + PEZZO / 2, n.x.length - 1), k = `${Math.floor(n.x[j]! / LATO)},${Math.floor(n.z[j]! / LATO)}`, l = this.pezzi.get(k); if (l) l.push([n, i]); else this.pezzi.set(k, [[n, i]]); }
  }
  private readonly opere = new Map<string, Opera[]>();
  cambiaQualita(q: Qualita): void { this.qualita = q; this.centro = ''; }
  private *terreno(x0: number, z0: number): Generator<void, THREE.Mesh> {
    let vicino = false; for (let i = 0; i <= 3 && !vicino; i++) for (let j = 0; j <= 3; j++) if (this.suolo.vicinoAStrada(x0 + (i * LATO) / 3.01, z0 + (j * LATO) / 3.01)) { vicino = true; break; }
    for (let i = 0; i < 3 && !vicino; i++) for (let j = 0; j < 3; j++) if (this.dati.terreno.spiazzi?.nel(x0 + 16 + i * 32, z0 + 16 + j * 32)) { vicino = true; break; } // le spianate chiedono il reticolo da 2 m
    const n = vicino ? 48 : 16, d = LATO / n, m = n + 3, h = new Float32Array(m * m), giu = new Float32Array(m * m), bo = new Float32Array(m * m), via = new Uint8Array(m * m), p = this.p;
    for (let r = 0; r < m; r++) { for (let c = 0; c < m; c++) { const o = r * m + c; const px = x0 + (c - 1) * d, pz = z0 + (r - 1) * d; this.suolo.terra(px, pz, p); h[o] = p.h; via[o] = vicino && this.suolo.bocca(px, pz) ? 1 : 0; if (vicino && p.salto && p.bordo < 2.6) { const e = p.bordo, k = p.carreggiata; for (const [u, w] of ATTORNO) h[o] = Math.min(h[o]!, this.suolo.terra(px + u, pz + w, p).h); p.bordo = e; p.carreggiata = k; } giu[o] = Math.max(0.45 * morbido((2.3 - p.bordo) / 1.1), vicino && this.dettagli.occupato(x0 + (c - 1) * d, z0 + (r - 1) * d) ? 0.4 : 0); bo[o] = p.carreggiata; } if (r % 6 === 5) yield; }
    const q = n + 1, tot = q * q + q * 4, v = new Float32Array(tot * 3), nn = new Float32Array(tot * 3), k = new Float32Array(tot), ix: number[] = [], t = new THREE.Vector3();
    for (let r = 0; r < q; r++) for (let c = 0; c < q; c++) {
      const b = r * q + c, i = b * 3, a = (r + 1) * m + c + 1; v[i] = x0 + c * d; v[i + 1] = h[a]! - giu[a]!; v[i + 2] = z0 + r * d; t.set(h[a - 1]! - h[a + 1]!, 2 * d, h[a - m]! - h[a + m]!).normalize().toArray(nn, i); k[b] = bo[a]!;
      if (r < n && c < n && !(via[a] || via[a + 1] || via[a + m] || via[a + m + 1])) { if ((r + c) & 1) ix.push(b, b + q, b + 1, b + 1, b + q, b + q + 1); else ix.push(b, b + q, b + q + 1, b, b + q + 1, b + 1); }
    }
    let s = q * q; for (const [f, inv] of [[(i: number): number => i, false], [(i: number): number => n * q + i, true], [(i: number): number => i * q, true], [(i: number): number => i * q + n, false]] as [(i: number) => number, boolean][]) { // gonne ai bordi contro le fessure
      for (let i = 0; i < q; i++) { const a = f(i), o = s + i; v[o * 3] = v[a * 3]!; v[o * 3 + 1] = v[a * 3 + 1]! - (vicino && this.suolo.scavato(v[a * 3]!, v[a * 3 + 2]!) ? 0.3 : 5); v[o * 3 + 2] = v[a * 3 + 2]!; k[o] = k[a]!; for (let j = 0; j < 3; j++) nn[o * 3 + j] = nn[a * 3 + j]!; if (i < n) { const b = f(i + 1); if (inv) ix.push(a, o, b, b, o, o + 1); else ix.push(a, b, o, b, o + 1, o); } } s += q;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('bordo', new THREE.BufferAttribute(k, 1)); g.setIndex(ix); const w = new THREE.Mesh(g, this.mat.terreno); w.receiveShadow = true; return w;
  }
  /** `da`: le viti e le forme riunite che si vedono da lontano, oppure tutte le altre una per una. */
  private *piante(l: Albero[], da: 'lontano' | 'vicino'): Generator<void, THREE.InstancedMesh[]> {
    const o: THREE.InstancedMesh[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), t = new THREE.Vector3(), gruppi = new Map<Forma, Albero[]>(), geo = this.geo[da === 'lontano' ? 2 : 1];
    for (const a of l) { const f = SPECIE[a.specie].forma; if (da === 'vicino' && f === 'vite') continue; const g = (da === 'lontano' && LONTANE[f]?.[0]) || f, e = gruppi.get(g); if (e) e.push(a); else gruppi.set(g, [a]); }
    for (const [g, e] of gruppi) {
      const w = new THREE.InstancedMesh(geo[g], this.mat.foglie, e.length); w.userData['forma'] = g; w.customDepthMaterial = this.ombraFoglie; let i = 0;
      for (const a of e) { const f = (a.tinta * 7919) % 1, sp = SPECIE[a.specie], forma: Forma = sp.forma, tinte: readonly number[] = sp.tinte, k = a.alto * sp.largo * (g === forma ? 1 : LONTANE[forma]![1]) * (0.9 + ((a.tinta * 331) % 1) * 0.22) * (a.stretta && forma !== 'cipresso' && forma !== 'cespuglio' ? 0.55 : 1); w.setMatrixAt(i, m.compose(t.set(a.x, a.y - 0.1, a.z), q.setFromAxisAngle(su, a.giro), s.set(k, a.alto * (0.88 + f * 0.24), forma === 'vite' ? k : k * (0.92 + ((a.tinta * 97) % 1) * 0.16)))); this.c.set(forma === 'vite' ? PALETTE.viti[(Math.round(this.uso.angolo(a.x, a.z) * 80) + (f > 0.8 ? 1 : 0)) % 4]! : tinte[Math.floor(a.tinta * 0.999 * tinte.length)]!); this.c.offsetHSL((f - 0.5) * 0.02, 0, (f - 0.5) * 0.05); w.setColorAt(i++, this.c); if (i % 400 === 399) yield; }
      w.castShadow = true; w.receiveShadow = true; w.computeBoundingSphere(); w.matrixAutoUpdate = false; o.push(w); yield;
    }
    return o;
  }
  /** Ciuffi vicino alla strada, dove la camera li vede. */
  private *erba(c: number, r: number): Generator<void, THREE.InstancedMesh[] | null> {
    const max = Math.round(11000 * this.qualita.erba), prove = max * 5, rnd = casuale(Math.imul(c, 9176) ^ Math.imul(r, 31337)), m = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), t = new THREE.Vector3(), l: number[][] = [[], [], [], []], p = this.p; let n = 0;
    for (let i = 0; i < prove && n < max; i++) { if (i % 250 === 249) yield; const x = (c + rnd()) * LATO, z = (r + rnd()) * LATO, u = this.uso.in(x, z), a = rnd(), h = rnd(), g = rnd() * 6.28; if (u === USO.acqua || u === USO.roccia || u === USO.piazzale || (u === USO.coltivo && a > 0.25) || this.dettagli.occupato(x, z) || this.dettagli.campi.nel(x, z, 0.4)) continue; this.suolo.punto(x, z, p); if (p.carreggiata < 0.7 || p.carreggiata > 20 || a < (p.carreggiata - 6) / 14) continue; const k = (0.3 + h * h * 0.5) * limita(0.55 + p.carreggiata * 0.2, 0.5, 1); m.compose(t.set(x, p.h - 0.09, z), q.setFromAxisAngle(su, g), s.set(k * 1.6, k, k * 1.6)).toArray(l[(x > (c + 0.5) * LATO ? 1 : 0) + (z > (r + 0.5) * LATO ? 2 : 0)]!, (l[(x > (c + 0.5) * LATO ? 1 : 0) + (z > (r + 0.5) * LATO ? 2 : 0)]!.length)); n++; }
    if (!n) return null; const o: THREE.InstancedMesh[] = []; for (const e of l) if (e.length) { const w = new THREE.InstancedMesh(this.filo, this.mat.erba, e.length / 16); (w.instanceMatrix.array as Float32Array).set(e); w.receiveShadow = true; w.computeBoundingSphere(); w.matrixAutoUpdate = false; o.push(w); } return o;
  }
  private *crea(c: number, r: number): Generator<void, void> {
    const k = `${c},${r}`, x0 = c * LATO, z0 = r * LATO, l = this.dati.terreno.limiti; if (this.settori.has(k)) return; const g = new THREE.Group(), s: Settore = { gruppo: g, erba: null, pronto: false, alberi: [], lontane: [], vicine: null };
    if (!(x0 + LATO < l.x0 || x0 > l.x1 || z0 + LATO < l.z0 || z0 > l.z1)) {
      const parti: THREE.Object3D[] = [yield* this.terreno(x0, z0)]; yield; const st = this.pezzi.get(k); if (st) parti.push(...(yield* strade(st, PEZZO, this.suolo, this.mat))); yield;
      const cont = yield* this.paesaggio.contenuto(c, r); yield; s.alberi = cont.alberi; s.lontane = yield* this.piante(cont.alberi, 'lontano'); parti.push(...s.lontane); yield; const e = edifici(cont.case, this.mat.case), m = muri(cont.muri, this.mat.muri); if (e) parti.push(e); if (m) parti.push(m);
      if (cont.case.some((q) => q.modello || q.campo)) { const a = new Costruttore(); monumenti(cont.case, a, this.suolo); for (const q of cont.case) if (q.campo) tribuna(q, q.campo, this.suolo, a, q.pianta.length === 8 && !!q.campo.f.pista); if (!a.vuoto) { const w = new THREE.Mesh(a.geometria(), this.mat.arredo); w.castShadow = w.receiveShadow = true; parti.push(w); } }
      const op = this.opere.get(k); if (op) { const a = new Costruttore(); for (const o of op) { yield; ponti(o, this.suolo, a, this.collisi.has(k) ? null : this.ostacoli); } if (!a.vuoto) { const w = new THREE.Mesh(a.geometria(), this.mat.arredo); w.castShadow = w.receiveShadow = true; parti.push(w); } }
      yield; const d = yield* this.dettagli.settore(c, r); if (d) { yield; parti.push(...(yield* this.luoghi(d))); }
      if (!this.collisi.has(k)) { this.collisi.add(k); Paesaggio.ostacoli(cont, this.ostacoli); if (d) { this.dettagli.ostacoli(d, this.ostacoli); for (const q of d.rotonde) ostacoliRotonda(q, this.suolo, this.ostacoli); } } g.add(...parti); g.traverse((o) => { o.matrixAutoUpdate = false; if (o !== g) { o.frustumCulled = false; this.nuovi.push(o); } });
    }
    s.pronto = true; this.settori.set(k, s); this.radice.add(g);
  }
  /** Segnaletica, arredo, insegne e auto in sosta di un settore. */
  private *luoghi(d: Luoghi): Generator<void, THREE.Object3D[]> {
    const o: THREE.Object3D[] = [], a = new Costruttore(), metti = (q: Costruttore, m: THREE.Material, ombra: boolean): void => { if (q.vuoto) return; const w = new THREE.Mesh(q.geometria(), m); w.castShadow = ombra; w.receiveShadow = true; o.push(w); };
    const t = segnaletica(d, this.suolo); yield; marciapiedi(d, a); yield; yield* arredo(d, this.suolo, a, t); const v = cartelli(d.pali, a, this.mat.cartelli); if (v) o.push(v); if (d.campi.length || d.distributori.length) { const f = new Costruttore(), r = new Reti(); for (const c of d.campi) { yield; campo(c, this.suolo, this.dettagli.campi, { fondi: f, righe: t, o: a, reti: r }); } for (const q of d.distributori) stazione(q, this.suolo, a); metti(f, this.mat.campi, false); const w = r.oggetto(this.mat.reti); if (w) o.push(w); yield; } metti(t, this.mat.segnali, false); metti(a, this.mat.arredo, true); yield; o.push(...soste(d.auto, this.auto[1]!, this.mat.soste)); const i = insegne(d.insegne); if (i) o.push(i); return o;
  }
  private distanza(k: string): number { const [a, b] = k.split(',').map(Number) as [number, number], [c, r] = this.centro.split(',').map(Number) as [number, number]; return Math.max(Math.abs(a - c), Math.abs(b - r)); }
  /** Fino a quale distanza, in settori, gli alberi hanno la propria forma. */
  private get dettagliate(): number { return 1 + Math.min(1, this.qualita.fogliame); }
  private dettaglio(k: string): void {
    const s = this.settori.get(k); if (!s) return; const d = this.distanza(k), f = this.qualita.fogliame, liv = f > 0 && d < 2 ? 0 : 1;
    if (s.vicine && d > this.dettagliate + 1) { for (const o of s.vicine) { s.gruppo.remove(o); o.dispose(); } s.vicine = null; }
    const propria = !!s.vicine && d <= this.dettagliate; if (s.vicine) for (const o of s.vicine) { o.visible = propria; o.geometry = this.geo[liv][o.userData['forma'] as Forma]; }
    // i filari sono migliaia di piante basse e uguali: un gradino di dettaglio in meno appena ci si allontana
    const filari = f > 0 ? Math.min(d, 2) : d < 1 && f === 0 ? 1 : 2; for (const o of s.lontane) if (o.userData['forma'] === 'vite') o.geometry = this.geo[filari as 0 | 1 | 2].vite; else o.visible = !propria;
    for (const o of s.gruppo.children) if (o instanceof THREE.InstancedMesh && o.userData['sosta'] !== undefined) o.geometry = this.auto[d < 1 ? 0 : 1]![o.userData['sosta'] as number]!;
    if (s.erba && (d > 2 || !this.qualita.erba)) { for (const e of s.erba) { s.gruppo.remove(e); e.dispose(); } s.erba = null; } if (d < 2) this.versione++;
  }
  private togli(k: string): void { const s = this.settori.get(k)!; this.radice.remove(s.gruppo); s.gruppo.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Mesh) { (o.geometry as THREE.BufferGeometry).dispose(); if (o.userData['insegna']) { const m = o.material as THREE.MeshLambertMaterial; m.map?.dispose(); m.dispose(); } } }); this.settori.delete(k); }
  /** Lavori attorno all'auto, a settori già pronti: prima gli alberi con la propria forma, poi l'erba. */
  private *vicinanze(): Generator<void, void> {
    const l = [...this.settori].map(([k, s]) => [this.distanza(k), k, s] as const).filter(([d]) => d <= this.dettagliate).sort((a, b) => a[0] - b[0]);
    for (const [, k, s] of l) if (!s.vicine && s.alberi.length) { const v = yield* this.piante(s.alberi, 'vicino'); if (this.settori.get(k) !== s) { for (const o of v) o.dispose(); continue; } for (const o of v) { o.frustumCulled = false; this.nuovi.push(o); } s.vicine = v; if (v.length) s.gruppo.add(...v); this.dettaglio(k); yield; }
    if (this.qualita.erba) for (const [d, k, s] of l) if (!s.erba && d <= 1 && this.pezzi.has(k)) { const [c, r] = k.split(',').map(Number) as [number, number], e = yield* this.erba(c, r); if (e && this.settori.get(k) === s) { s.erba = e; s.gruppo.add(...e); } }
  }
  /** Cambia quando attorno all'auto compare qualcosa che fa ombra. */
  versione = 0;
  /** Il settore sotto l'auto non è ancora pronto. */
  mancano(x: number, z: number): boolean { return !this.settori.has(`${Math.floor(x / LATO)},${Math.floor(z / LATO)}`); }
  private lavoro: Generator<void, void> | null = null;
  /** Aggiorna i settori attorno all'auto spendendo al massimo `budget` millisecondi. Restituisce quanti ne mancano. */
  aggiorna(x: number, z: number, budget: number): number {
    for (const o of this.nuovi) o.frustumCulled = true; this.nuovi.length = 0; // disegnati una volta, quindi già nella memoria della scheda grafica
    const c = Math.floor(x / LATO), r = Math.floor(z / LATO), k = `${c},${r}`, R = this.qualita.raggio;
    if (k !== this.centro) {
      this.centro = k; this.coda = []; for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (!this.settori.has(`${c + i},${r + j}`)) this.coda.push([c + i, r + j]); this.coda.sort((a, b) => Math.hypot(b[0] - c, b[1] - r) - Math.hypot(a[0] - c, a[1] - r));
      for (const q of [...this.settori.keys()]) if (this.distanza(q) > R + 1) this.togli(q); else this.dettaglio(q); this.lavoro = null;
    }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const e = this.settori.get(`${c + i},${r + j}`)?.erba; if (e) for (const w of e) { const b = w.boundingSphere!; w.visible = Math.hypot(b.center.x - x, b.center.z - z) < PRATO + b.radius; } }
    const t = performance.now(); do {
      if (this.corrente) { if (this.corrente.g.next().done) { this.dettaglio(this.corrente.k); this.corrente = null; if (budget < 50) break; } } // un settore finito per fotogramma: il caricamento in memoria grafica resta breve
      else if (this.coda.length) { const [a, b] = this.coda.pop()!; if (!this.settori.has(`${a},${b}`)) this.corrente = { g: this.crea(a, b), k: `${a},${b}` }; }
      else { this.lavoro ??= this.vicinanze(); if (this.lavoro.next().done) { this.lavoro = null; break; } }
    } while (performance.now() - t < budget);
    let pieno = R; for (const [a, b] of [...this.coda, ...(this.corrente ? [this.corrente.k.split(',').map(Number) as [number, number]] : [])]) pieno = Math.min(pieno, Math.max(Math.abs(a - c), Math.abs(b - r)) - 1);
    this.foro.value.set((c + 0.5) * LATO, (r + 0.5) * LATO, limita((pieno + 0.5) * LATO, 0, 1e4)); return this.coda.length + (this.corrente ? 1 : 0) + (this.lavoro ? 1 : 0);
  }
}
