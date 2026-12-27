/**
 * Superficie del mondo: terreno naturale adattato alle strade.
 * È l'unica fonte di quota per fisica e grafica, quindi ciò che si vede è ciò che si guida.
 */
import { Spiazzi, type Fondo, type Grafo, type Spiazzo, type Terreno } from './dati';
import { limita, morbido } from './mate';
import { mezzerie, segnaletica, strati, trasversale, type Percorso } from './tappa';

export type Superficie = Fondo | 'erba';
export interface Punto { h: number; superficie: Superficie; /** distanza dal bordo della banchina, negativa sulla strada */ bordo: number; /** distanza dal bordo della carreggiata */ carreggiata: number; /** come sopra, ma solo per la prova speciale o solo per le altre strade */ prova: number; laterale: number; /** distanza dal bordo delle strade vere e proprie, senza corsie di parcheggi e accessi */ vie: number; /** qui vicino due strade stanno a quote diverse: in mezzo c'è un muro */ salto: boolean }
export const nuovoPunto = (): Punto => ({ salto: false, h: 0, superficie: 'erba', bordo: 0, carreggiata: 0, prova: 0, laterale: 0, vie: 0 });

const CELLA = 16, PORTATA = 36, SCARPATA_MAX = 28, CAMPI = 14, BOCCA = 50;
const FONDI: Fondo[] = ['asfalto', 'pave', 'ghiaia', 'sterrato'];

/** `strato` di ogni segmento: 0 sul terreno, 1 su un impalcato, -1 in galleria. */
export interface Nastro { x: Float64Array; y: Float64Array; z: Float64Array; semi: Float64Array; banchina: Float64Array; segni: Uint8Array; fondo: Fondo; priorita: 0 | 1; classe: string; strato: Int8Array }
/** Ponte o galleria: asse, semilarghezza utile (carreggiata e banchine), pendenza trasversale. */
export interface Opera { tipo: 'ponte' | 'galleria'; x: Float64Array; y: Float64Array; z: Float64Array; semi: Float64Array; banchina: number; traverso: Float64Array; fondo: Fondo; prova: boolean; vie: boolean; /** altezza libera in galleria, spessore dell'impalcato sui ponti */ misura: number; /** il capo dà sull'aperto (falso se l'opera continua nel tratto seguente) */ apre: [boolean, boolean] }
const RANGO: Record<string, number> = { motorway: 6, trunk: 6, primary: 5, secondary: 4, tertiary: 3, primary_link: 2.8, secondary_link: 2.6, tertiary_link: 2.4, unclassified: 2, residential: 1.8, living_street: 1, pedestrian: 0.8, service: 0.6, track: 0 };

export class Suolo {
  /** Segmenti: ax, ay, az, bx, by, bz, semiA, semiB, banchina, traversoA, traversoB, fondo, priorità, strada vera e propria. */
  private seg: Float32Array; private ns = 0;
  /** Incroci: nodi in cui il segmento è sulla strada che prosegue dritta, e nodi in cui è su una laterale che le cede il passo. */
  private readonly domina: (number[] | undefined)[] = []; private readonly cede: (number[] | undefined)[] = [];
  private readonly base = new Map<number, number[]>(); private readonly vicini = new Map<number, Int32Array>();
  readonly opere: Opera[] = []; private readonly inOpera = new Map<number, [Opera, number][]>();
  /** Aree pavimentate fuori dalle strade (da UsoSuolo): si guidano come asfalto. */
  pavimento: ((x: number, z: number) => boolean) | null = null;
  readonly nastri: Nastro[] = [];
  private d = new Float64Array(256); private readonly nn = new Int32Array(64); private readonly nm = new Float64Array(64);
  constructor(private readonly terreno: Terreno, grafo: Grafo, percorso: Percorso | null) {
    const usati = new Set(percorso?.passi.map((p) => p.arco)); let tot = percorso?.n ?? 0; grafo.archi.forEach((a) => (tot += a.n));
    this.seg = new Float32Array(tot * CAMPI); const A = grafo.archi, Y: Float64Array[] = [], T: Float64Array[] = [];
    const { cedeA, coppia } = precedenze(grafo, usati);
    A.forEach((_, i) => {
      const p = grafo.punti[i]!, m = p.length / 3, y = new Float64Array(m), k = new Float64Array(m); for (let j = 0; j < m; j++) y[j] = p[j * 3 + 1]!; Y.push(y);
      for (let j = 1; j < m - 1; j++) {
        const ax = p[j * 3]! - p[j * 3 - 3]!, az = p[j * 3 + 2]! - p[j * 3 - 1]!, bx = p[j * 3 + 3]! - p[j * 3]!, bz = p[j * 3 + 5]! - p[j * 3 + 2]!;
        k[j] = trasversale(Math.atan2(-(ax * bz - az * bx), ax * bx + az * bz) / Math.max(Math.hypot(ax, az), 0.5));
      }
      k[0] = k[1]!; k[m - 1] = k[m - 2]!; const t = new Float64Array(m), piatto = [cedeA[i * 2]! >= 0 || grafo.adiacenti[A[i]!.da]!.length < 2, cedeA[i * 2 + 1]! >= 0 || grafo.adiacenti[A[i]!.a]!.length < 2];
      for (let j = 0; j < m; j++) { let u = 0, w = 0; for (let q = -4; q <= 4; q++) { const e = Math.exp((-q * q) / 8); u += k[limita(j + q, 0, m - 1)]! * e; w += e; } t[j] = (u / w) * (piatto[0] ? limita(j / 4, 0, 1) : 1) * (piatto[1] ? limita((m - 1 - j) / 4, 0, 1) : 1); } T.push(t);
    });
    // Tratto della strada che prosegue dritta attorno all'incrocio, fino a BOCCA metri: indici dei segmenti di ogni arco.
    const nodiDi = new Map<number, Set<number>[]>(), marca = (i: number, j: number, n: number): void => { let l = nodiDi.get(i); if (!l) nodiDi.set(i, (l = [])); (l[j] ??= new Set()).add(n); }, assi = new Map<number, number[]>();
    for (const [n, c] of coppia) {
      const dati: number[] = []; assi.set(n, dati); // segmenti: ax, ay, az, bx, by, bz, semi + banchina, traversoA, traversoB
      for (const [i0, e0] of c) { let i = i0, e = e0, s = 0, giri = 0; while (s < BOCCA && giri++ < 12) {
        const p = grafo.punti[i]!, m = p.length / 3, l = grafo.larghezze[i]!, b = A[i]!.banchina; for (let k = 0; k + 1 < m && s < BOCCA; k++) { const j = e ? m - 2 - k : k; marca(i, j, n); dati.push(p[j * 3]!, Y[i]![j]!, p[j * 3 + 2]!, p[j * 3 + 3]!, Y[i]![j + 1]!, p[j * 3 + 5]!, l[j]! / 20 + b, T[i]![j]!, T[i]![j + 1]!); s += Math.hypot(p[j * 3 + 3]! - p[j * 3]!, p[j * 3 + 5]! - p[j * 3 + 2]!); }
        if (s >= BOCCA) break; const f = e ? A[i]!.da : A[i]!.a, o = coppia.get(f)?.find(([a, b2]) => !(a === i && b2 === 1 - e)) ?? null, tiene = coppia.get(f)?.some(([a, b2]) => a === i && b2 === 1 - e); if (o && tiene) [i, e] = o; else { const v = grafo.adiacenti[f]!; if (v.length !== 2) break; const k = v[0] === i ? v[1]! : v[0]!; if (k === i) break; e = A[k]!.da === f ? 0 : 1; i = k; }
      } }
    }
    if (percorso) { // dove passa la prova comanda la prova
      const passati = new Set<number>(); for (const { arco } of percorso.passi) { passati.add(A[arco]!.da); passati.add(A[arco]!.a); } for (const n of passati) assi.set(n, []);
      for (let i = 0; i + 1 < percorso.n; i++) for (const n of passati) { if (Math.hypot(percorso.x[i]! - grafo.nodi[n * 3]!, percorso.z[i]! - grafo.nodi[n * 3 + 2]!) > BOCCA) continue; marca(-1, i, n); assi.get(n)!.push(percorso.x[i]!, percorso.y[i]!, percorso.z[i]!, percorso.x[i + 1]!, percorso.y[i + 1]!, percorso.z[i + 1]!, percorso.semi[i]! + percorso.banchina[i]!, percorso.traverso[i]!, percorso.traverso[i + 1]!); }
    }
    // Le laterali arrivano alla quota del ciglio della strada principale, non a quella del suo asse: così non sollevano la corsia.
    const cedono = new Map<number, Set<number>[]>();
    A.forEach((a, i) => { if (usati.has(i)) return; const p = grafo.punti[i]!, m = p.length / 3, y = Y[i]!, l0 = grafo.larghezze[i]!, L = Array<number>(m).fill(0); for (let j = 1; j < m; j++) L[j] = L[j - 1]! + Math.hypot(p[j * 3]! - p[j * 3 - 3]!, p[j * 3 + 2]! - p[j * 3 - 1]!);
      for (const e of [0, 1]) { const n = cedeA[i * 2 + e]!; if (n < 0) continue; const asse = assi.get(n); if (!asse?.length) continue; let l = cedono.get(i); if (!l) cedono.set(i, (l = [])); let esce = -1, d = 0;
        for (let k = 0; k < m; k++) { const j = e ? m - 1 - k : k, s = e ? L[m - 1]! - L[j]! : L[j]!; if (s > BOCCA) break; (l[Math.min(j, m - 2)] ??= new Set()).add(n); if (esce >= 0) continue; const j0 = Math.max(0, j - 1), j1 = Math.min(m - 1, j + 1), dx = p[j1 * 3]! - p[j0 * 3]!, dz = p[j1 * 3 + 2]! - p[j0 * 3 + 2]!, [h, f, cos] = suAsse(asse, p[j * 3]!, p[j * 3 + 2]!, dx, dz); if (f <= 0.3 + (l0[j]! / 20 + a.banchina) * cos) { if (Math.abs(h - y[j]!) < 5) y[j] = h; } else { esce = s; d = limita(h - y[j]!, -4, 4); } }
        if (esce < 0) continue; const F = Math.min(limita(Math.abs(d) / 0.05, 8, 60), (L[m - 1]! - esce) * 0.85); if (F < 1) continue; for (let k = 0; k < m; k++) { const j = e ? m - 1 - k : k, s = (e ? L[m - 1]! - L[j]! : L[j]!) - esce; if (s >= 0 && s < F) y[j] = y[j]! + d * (1 - morbido(s / F)); } } });
    A.forEach((a, i) => {
      if (usati.has(i)) return; const p = grafo.punti[i]!, m = p.length / 3, x = new Float64Array(m), z = new Float64Array(m); for (let j = 0; j < m; j++) { x[j] = p[j * 3]!; z[j] = p[j * 3 + 2]!; }
      this.aggiungi({ x, y: Y[i]!, z, semi: Float64Array.from(grafo.larghezze[i]!, (v) => v / 20), segni: new Uint8Array(m).fill(segnaletica(a)), banchina: new Float64Array(m).fill(a.banchina), fondo: a.fondo, priorita: 0, classe: a.classe, strato: strati(a) }, T[i]!, nodiDi.get(i), cedono.get(i));
this.opereDi(this.nastri[this.nastri.length - 1]!, T[i]!, [a.da, a.a].map((n) => grafo.adiacenti[n]!.some((k) => k !== i && strati(A[k]!)[A[k]!.da === n ? 0 : A[k]!.n])) as [boolean, boolean]);
    });
    if (percorso) {
      const t = percorso.traverso, di = nodiDi.get(-1), strato = percorso.strato; let i = 0;
      while (i < percorso.n) {  // un nastro per ogni tratto continuo con lo stesso fondo, senza rifare quelli ripetuti
        if (!percorso.nuovo[i]) { i++; continue; }
        let j = i; while (j + 1 < percorso.n && percorso.nuovo[j + 1] && percorso.fondo[j + 1] === percorso.fondo[i]) j++;
        const f = Math.min(percorso.n, j + 2), c = (a: Float64Array): Float64Array => a.slice(i, f), st = strato.slice(i, f);
        this.aggiungi({ x: c(percorso.x), y: c(percorso.y), z: c(percorso.z), semi: c(percorso.semi), segni: percorso.segni.slice(i, f), banchina: c(percorso.banchina), fondo: percorso.fondo[i]!, priorita: 1, classe: 'prova', strato: st }, c(t), di?.slice(i, f), undefined);
        this.opereDi(this.nastri[this.nastri.length - 1]!, c(t), [false, false]);
        i = j + 1;
      }
    }
    for (const o of this.opere) this.misura(o);
  }
  /** indice del nastro di ogni segmento */ private readonly di: number[] = [];
  private aggiungi(n: Nastro, t: Float64Array, dom: Set<number>[] | undefined, ced: Set<number>[] | undefined): void {
    mezzerie(n.x, n.z, n.segni);
    this.nastri.push(n); const y = n.y;
    for (let j = 0; j + 1 < n.x.length; j++) {
      if (n.strato[j] && n.strato[j + 1]) continue; // ponti e gallerie stanno su un altro livello
      this.di.push(this.nastri.length - 1); const s = this.ns++, o = s * CAMPI, q = this.seg; if (o + CAMPI > q.length) { const g = new Float32Array(q.length * 1.3 + CAMPI); g.set(q); this.seg = g; }
      if (dom?.[j]) this.domina[s] = [...dom[j]!]; if (ced?.[j]) this.cede[s] = [...ced[j]!];
      this.seg.set([n.x[j]!, y[j]!, n.z[j]!, n.x[j + 1]!, y[j + 1]!, n.z[j + 1]!, n.semi[j]!, n.semi[j + 1]!, n.banchina[j]!, t[j]!, t[j + 1]!, FONDI.indexOf(n.fondo), n.priorita, n.classe === 'service' ? 0 : 1], o);
      const k = this.chiave(Math.floor((n.x[j]! + n.x[j + 1]!) / 2 / CELLA), Math.floor((n.z[j]! + n.z[j + 1]!) / 2 / CELLA)), l = this.base.get(k); if (l) l.push(s); else this.base.set(k, [s]);
    }
  }
  /** Un'opera per ogni tratto continuo su un livello diverso dal suolo; `segue` dice se prosegue oltre i capi del nastro. */
  private opereDi(n: Nastro, t: Float64Array, segue: [boolean, boolean]): void { const s = n.strato, u = s.length - 1; for (let a = 0; a <= u; a++) if (s[a]) { let b = a; while (b < u && s[b + 1] === s[a]) b++; if (b > a) this.opera(n, t, a, b, [a > 0 || !segue[0], b < u || !segue[1]]); a = b; } }
  private opera(n: Nastro, t: Float64Array, a: number, b: number, apre: [boolean, boolean]): void {
    const c = (v: Float64Array): Float64Array => v.slice(a, b + 1), o: Opera = { tipo: n.strato[a]! > 0 ? 'ponte' : 'galleria', x: c(n.x), y: c(n.y), z: c(n.z), semi: c(n.semi), banchina: n.banchina[a]!, traverso: c(t), fondo: n.fondo, prova: !!n.priorita, vie: n.classe !== 'service', misura: n.strato[a]! > 0 ? 0.9 : 4.8, apre }; this.opere.push(o);
    for (let j = 0; j + 1 < o.x.length; j++) { const R = o.semi[j]! + o.banchina + 3, x0 = Math.min(o.x[j]!, o.x[j + 1]!) - R, x1 = Math.max(o.x[j]!, o.x[j + 1]!) + R, z0 = Math.min(o.z[j]!, o.z[j + 1]!) - R, z1 = Math.max(o.z[j]!, o.z[j + 1]!) + R; for (let u = Math.floor(x0 / CELLA); u <= Math.floor(x1 / CELLA); u++) for (let v = Math.floor(z0 / CELLA); v <= Math.floor(z1 / CELLA); v++) { const k = this.chiave(u, v), l = this.inOpera.get(k); if (l) l.push([o, j]); else this.inOpera.set(k, [[o, j]]); } }
  }
  /** Altezza della galleria o spessore del ponte, da quello che c'è sopra o sotto. */
  private misura(o: Opera): void {
    const p = nuovoPunto(); let m = Infinity; for (let j = 0; j < o.x.length; j++) { this.grezzo(o.x[j]!, o.z[j]!, p); const d = Math.abs(p.h - o.y[j]!); if (p.carreggiata < 0.5 && d > 3) m = Math.min(m, d); }
    if (m < 99) o.misura = o.tipo === 'ponte' ? limita(m - 4.7, 0.35, 0.9) : limita(m - 0.8, 2.6, 4.8);
  }
  private readonly q0 = { h: 0, w: 0, oltre: 0 };
  /** Posizione rispetto a un segmento dell'opera: quota del piano, distanza dal ciglio, quanto si è oltre i capi aperti (negativo all'interno). */
  private suOpera(o: Opera, j: number, x: number, z: number): { h: number; w: number; oltre: number } | null {
    const ax = o.x[j]!, az = o.z[j]!, ux = o.x[j + 1]! - ax, uz = o.z[j + 1]! - az, l = Math.hypot(ux, uz) || 1e-6, lungo = ((x - ax) * ux + (z - az) * uz) / l, lato = (ux * (z - az) - uz * (x - ax)) / l, n = o.x.length - 2, r = this.q0;
    if (lungo < (j ? -0.6 : -1.5) || lungo > l + (j < n ? 0.6 : 1.5)) return null; const t = limita(lungo / l, 0, 1), semi = o.semi[j]! + (o.semi[j + 1]! - o.semi[j]!) * t, tot = semi + o.banchina;
    r.h = o.y[j]! + (o.y[j + 1]! - o.y[j]!) * (lungo / l) + (o.traverso[j]! + (o.traverso[j + 1]! - o.traverso[j]!) * t) * limita(lato, -tot, tot); r.w = Math.abs(lato) - semi; r.oltre = Math.max(j || !o.apre[0] ? -99 : -lungo, j < n || !o.apre[1] ? -99 : lungo - l); return r;
  }
  /** Soffitto sopra (x, z, y): galleria o intradosso di un ponte. Infinito all'aperto. */
  soffitto(x: number, z: number, y: number): number {
    let m = Infinity; for (const [o, j] of this.inOpera.get(this.chiave(Math.floor(x / CELLA), Math.floor(z / CELLA))) ?? []) { const r = this.suOpera(o, j, x, z); if (!r || r.w > o.banchina + 0.5) continue; const h = o.tipo === 'ponte' ? r.h - o.misura : y > r.h - 2 ? r.h + o.misura : Infinity; if (h > y) m = Math.min(m, h); } return m;
  }
  private chiave(c: number, r: number): number { return (c + 4096) * 8192 + r + 4096; }
  private candidati(x: number, z: number): Int32Array {
    const c = Math.floor(x / CELLA), r = Math.floor(z / CELLA), k = this.chiave(c, r); let v = this.vicini.get(k); if (v) return v;
    const o: number[] = [], R = Math.ceil((PORTATA + 6) / CELLA), cx = (c + 0.5) * CELLA, cz = (r + 0.5) * CELLA, lim = PORTATA + CELLA * 0.71 + 3;
    for (let i = c - R; i <= c + R; i++) for (let j = r - R; j <= r + R; j++) for (const s of this.base.get(this.chiave(i, j)) ?? []) { const q = s * CAMPI; if (Math.hypot(this.seg[q]! - cx, this.seg[q + 2]! - cz) < lim) o.push(s); }
    if (this.vicini.size > 60000) this.vicini.clear();
    v = Int32Array.from(o); this.vicini.set(k, v); return v;
  }
  /** true se nel raggio di ~40 m c'è una strada: lì serve un reticolo fitto. */
  vicinoAStrada(x: number, z: number): boolean { return this.candidati(x, z).length > 0; }

  private readonly piani = new Map<number, [number, number, number][]>();
  /** Isola di una rotonda o spartitraffico: dentro il cerchio il suolo resta alla quota delle strade attorno, senza collinette del rilievo. */
  spiana(x: number, z: number, r: number): void { this.quote.clear(); for (let c = Math.floor((x - r) / 32); c <= Math.floor((x + r) / 32); c++) for (let k = Math.floor((z - r) / 32); k <= Math.floor((z + r) / 32); k++) { const q = this.chiave(c, k), l = this.piani.get(q); if (l) l.push([x, z, r]); else this.piani.set(q, [[x, z, r]]); } }
  private spianato(x: number, z: number): boolean { const l = this.piani.get(this.chiave(Math.floor(x / 32), Math.floor(z / 32))); if (l) for (const [a, b, r] of l) if ((x - a) * (x - a) + (z - b) * (z - b) < r * r) return true; return false; }
  private readonly quote = new Map<Spiazzo, Float32Array>(); private readonly nodo: Punto = nuovoPunto();
  /** Superficie del gioco vista da quota `y`: senza `y` la più alta (sopra i ponti e sopra le gallerie), altrimenti quella su cui si sta. */
  punto(x: number, z: number, out: Punto, y = Infinity): Punto {
    const l = this.inOpera.get(this.chiave(Math.floor(x / CELLA), Math.floor(z / CELLA))); if (!l) return this.terra(x, z, out);
    let m = Infinity, scelta: Opera | null = null, h = 0; for (const [o, j] of l) { const r = this.suOpera(o, j, x, z); if (!r || r.w >= m || r.w > o.banchina + (o.tipo === 'ponte' ? 0.55 : 0.6)) continue; if (o.tipo === 'ponte' ? y < r.h - 1.3 : y > r.h + o.misura - 0.4) continue; m = r.w; scelta = o; h = r.h; }
    if (!scelta) return this.terra(x, z, out); out.h = h; out.superficie = scelta.fondo; out.carreggiata = m; out.bordo = m - scelta.banchina; out.vie = scelta.vie ? out.bordo : PORTATA; out.prova = scelta.prova ? m : PORTATA; out.laterale = scelta.prova ? PORTATA : m; return out;
  }
  /** Sotto questo punto passa una galleria. */
  scavato(x: number, z: number): boolean { return (this.inOpera.get(this.chiave(Math.floor(x / CELLA), Math.floor(z / CELLA))) ?? []).some(([o, j]) => { if (o.tipo === 'ponte') return false; const r = this.suOpera(o, j, x, z); return !!r && r.w < o.banchina + 2.2; }); }
  /** Il punto sta davanti all'apertura di una galleria: lì il terreno disegnato si interrompe e lo copre il portale. */
  bocca(x: number, z: number): boolean {
    for (const [o, j] of this.inOpera.get(this.chiave(Math.floor(x / CELLA), Math.floor(z / CELLA))) ?? []) { if (o.tipo === 'ponte') continue; const n = o.x.length - 2, q = (k: number, s: number): boolean => { const ax = o.x[k]!, az = o.z[k]!, ux = o.x[k + s]! - ax, uz = o.z[k + s]! - az, l = Math.hypot(ux, uz) || 1, u = ((x - ax) * ux + (z - az) * uz) / l, v = Math.abs(ux * (z - az) - uz * (x - ax)) / l; return u > -0.4 && u < 2.1 && v < o.semi[k]! + o.banchina + 2.2; }; if ((j === 0 && o.apre[0] && q(0, 1)) || (j === n && o.apre[1] && q(n + 1, -1))) return true; }
    return false;
  }
  /** Terreno e strade al suolo: sotto i ponti, sopra le gallerie. Lontano da altre strade il terrapieno copre anche i muri della galleria. */
  terra(x: number, z: number, out: Punto): Punto {
    this.spianata(x, z, out); const l = this.inOpera.get(this.chiave(Math.floor(x / CELLA), Math.floor(z / CELLA))); if (!l) return out;
    for (const [o, j] of l) { const r = this.suOpera(o, j, x, z); if (!r || r.w > o.banchina + (o.tipo === 'galleria' && out.carreggiata > 2 ? 2.8 : 0.6)) continue; if (o.tipo === 'ponte') { if (r.oltre < -0.4) out.h = Math.min(out.h, r.h - o.misura - 0.15); } else if (r.oltre < -0.4) out.h = Math.max(out.h, r.h + o.misura + 0.5); }
    return out;
  }
  private spianata(x: number, z: number, out: Punto): Punto {
    this.grezzo(x, z, out); const e = this.terreno.spiazzi?.nel(x, z); if (!e || out.vie <= 0) return out;
    const N = Spiazzi.N, P = Spiazzi.PASSO, u = x / P - e.c * N, v = z / P - e.r * N, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), s = u - i, t = v - j, o = j * (N + 1) + i, f = o + N + 1, w = morbido(out.vie / 0.8), q = e.scarti, k = e.piano;
    const bil = (a: number, b: number, c: number, d: number): number => (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t;
    if (k[o] && k[o + 1] && k[f] && k[f + 1]) {
      let h = this.quote.get(e); if (!h) this.quote.set(e, (h = new Float32Array(q.length).fill(NaN)));
      for (const n of [o, o + 1, f, f + 1]) if (Number.isNaN(h[n]!)) h[n] = this.grezzo((e.c * N + (n % (N + 1))) * P, (e.r * N + Math.floor(n / (N + 1))) * P, this.nodo).h + q[n]! * 0.04;
      out.h += (bil(h[o]!, h[o + 1]!, h[f]!, h[f + 1]!) - out.h) * w;
    } else out.h += bil(q[o]!, q[o + 1]!, q[f]!, q[f + 1]!) * 0.04 * w;
    return out;
  }
  private grezzo(x: number, z: number, out: Punto): Punto {
    const naturale = this.terreno.quota(x, z), c = this.candidati(x, z), q = this.seg, n = c.length;
    out.h = naturale; out.superficie = 'erba'; out.bordo = PORTATA; out.carreggiata = PORTATA; out.prova = PORTATA; out.laterale = PORTATA; out.vie = PORTATA; out.salto = false; const pav = this.pavimento?.(x, z) ?? false; if (pav) out.superficie = 'asfalto'; if (!n) return out;
    if (this.d.length < n * 3) this.d = new Float64Array(n * 6);
    const D = this.d, NN = this.nn, NM = this.nm; let nk = 0; let basso = Infinity, alto = -Infinity, minimo = PORTATA, vie = PORTATA, prova = PORTATA, strada = PORTATA, sp = PORTATA, sl = PORTATA, fondo = -1, pf = -1;
    for (let i = 0; i < n; i++) {
      const o = c[i]! * CAMPI, ax = q[o]!, az = q[o + 2]!, ux = q[o + 3]! - ax, uz = q[o + 5]! - az, l = Math.sqrt(ux * ux + uz * uz) || 1e-6, dx = x - ax, dz = z - az;
      const lungo = (dx * ux + dz * uz) / l, lato = (ux * dz - uz * dx) / l, t = lungo <= 0 ? 0 : lungo >= l ? 1 : lungo / l, oltre = lungo < 0 ? -lungo : lungo > l ? lungo - l : 0, abs = Math.abs(lato);
      const semi = q[o + 6]! + (q[o + 7]! - q[o + 6]!) * t, tot = semi + q[o + 8]!, fuori = abs > tot ? abs - tot : 0;
      D[i * 3] = Math.sqrt(fuori * fuori + oltre * oltre);
      D[i * 3 + 1] = q[o + 1]! + (q[o + 4]! - q[o + 1]!) * t + (q[o + 9]! + (q[o + 10]! - q[o + 9]!) * t) * limita(lato, -tot, tot); 
      const centro = Math.sqrt(lato * lato + oltre * oltre), vic = 1 + (centro * centro) / 1.44; D[i * 3 + 2] = l / (vic * vic); // tra due rami di una svolta conta di più l'asse più vicino
      const e = centro - tot, w = centro - semi, pr = q[o + 12]!, dom = this.domina[c[i]!]; if (dom) for (const v of dom) { let k = 0; while (k < nk && NN[k] !== v) k++; if (k === nk) { if (nk > 60) break; NN[nk] = v; NM[nk++] = e; } else if (e < NM[k]!) NM[k] = e; }
      if (D[i * 3]! < 3.2) { const h = D[i * 3 + 1]!; if (h < basso) basso = h; if (h > alto) alto = h; }
      if (e < minimo) minimo = e; if (e < vie && q[o + 13]) vie = e;
      if (pr && e < prova) prova = e;
      if (w < strada) strada = w; if (pr) { if (w < sp) sp = w; } else if (w < sl) sl = w;
      if (w < 0 && (pr > pf)) { pf = pr; fondo = q[o + 11]!; }
    }
    // Ogni punto prende la quota della strada su cui sta: due strade affiancate non si inclinano a vicenda.
    // All'incrocio comanda la strada che prosegue dritta (o la prova), le laterali si adeguano fuori dal suo ciglio.
    const altre = prova < PORTATA ? morbido(prova / 0.6) + 1e-6 : 1; let W = 0, H = 0;
    for (let i = 0; i < n; i++) {
      const s = c[i]!, d = D[i * 3]!, a = d * d + 0.6; let w = D[i * 3 + 2]! / (a * a); if (!q[s * CAMPI + 12]) w *= altre;
      const ced = this.cede[s]; if (ced) for (const v of ced) for (let k = 0; k < nk; k++) if (NN[k] === v) { w *= morbido(NM[k]! / 2) + 1e-6; break; }
      W += w; H += w * D[i * 3 + 1]!;
    }
    const zs = H / W, salto = naturale - zs, larg = limita(3 + 2.2 * Math.abs(salto), 5, SCARPATA_MAX);
    out.h = zs + (minimo > 0 && this.piani.size && this.spianato(x, z) ? 0 : salto * morbido(minimo / larg)); out.vie = vie; out.salto = alto - basso > 0.9; out.bordo = minimo; out.carreggiata = strada; out.prova = sp; out.laterale = sl; if (fondo >= 0) out.superficie = FONDI[fondo]!;
    return out;
  }
  /** Distanza dalla carreggiata più vicina che non appartiene al nastro `n`: serve a interrompere le strisce agli incroci. */
  altra(x: number, z: number, n: number): number {
    const c = this.candidati(x, z), q = this.seg; let m = PORTATA;
    for (let i = 0; i < c.length; i++) { if (this.di[c[i]!] === n) continue; const o = c[i]! * CAMPI, ax = q[o]!, az = q[o + 2]!, ux = q[o + 3]! - ax, uz = q[o + 5]! - az, t = limita(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1e-6), 0, 1), d = Math.hypot(x - ax - ux * t, z - az - uz * t) - q[o + 6]! - (q[o + 7]! - q[o + 6]!) * t; if (d < m) m = d; }
    return m;
  }
  private readonly tmp: Punto = nuovoPunto();
  /** Punto più vicino a (x, z) ad almeno `min` metri dalle banchine. */
  fuori(x: number, z: number, min: number): [number, number] {
    const p = this.tmp; for (let k = 0; k < 4; k++) { const b = this.punto(x, z, p).bordo; if (b >= min - 0.05) break; const gx = this.punto(x + 0.3, z, p).bordo - this.punto(x - 0.3, z, p).bordo, gz = this.punto(x, z + 0.3, p).bordo - this.punto(x, z - 0.3, p).bordo, l = Math.hypot(gx, gz) || 1; x += (gx / l) * (min - b); z += (gz / l) * (min - b); }
    return [x, z];
  }
  quota(x: number, z: number, y = Infinity): number { return this.punto(x, z, this.tmp, y).h; }
}

/** Quota della strada principale nel punto, distanza dal suo ciglio, coseno tra le due direzioni. */
function suAsse(q: number[], x: number, z: number, dx: number, dz: number): [number, number, number] {
  let m = Infinity, h = 0, f = 0, c = 0; const D = Math.hypot(dx, dz) || 1; for (let o = 0; o < q.length; o += 9) { const ax = q[o]!, az = q[o + 2]!, ux = q[o + 3]! - ax, uz = q[o + 5]! - az, l = Math.hypot(ux, uz) || 1e-6, t = limita(((x - ax) * ux + (z - az) * uz) / (l * l), 0, 1), d = Math.hypot(x - ax - ux * t, z - az - uz * t); if (d >= m) continue; m = d; const lato = limita((ux * (z - az) - uz * (x - ax)) / l, -q[o + 6]!, q[o + 6]!); h = q[o + 1]! + (q[o + 4]! - q[o + 1]!) * t + (q[o + 7]! + (q[o + 8]! - q[o + 7]!) * t) * lato; f = d - q[o + 6]!; c = Math.abs(ux * dx + uz * dz) / l / D; }
  return [h, f, c];
}
/** In ogni incrocio la coppia di rami che forma la strada principale: importanza, allineamento, stesso nome; le rotatorie comandano su chi entra. `cedeA[arco * 2 + capo]` è il nodo a cui quel capo cede, -1 se nessuno. */
function precedenze(g: Grafo, usati: ReadonlySet<number>): { cedeA: Int32Array; coppia: Map<number, [number, 0 | 1][]> } {
  const A = g.archi, cedeA = new Int32Array(A.length * 2).fill(-1), coppia = new Map<number, [number, 0 | 1][]>();
  g.adiacenti.forEach((v, n) => {
    const capi: [number, 0 | 1, number, number][] = []; for (const i of new Set(v)) for (const e of [0, 1] as const) { if ((e ? A[i]!.a : A[i]!.da) !== n) continue; const p = g.punti[i]!, m = p.length / 3, k = Math.min(3, m - 1), a = e ? m - 1 : 0, b = e ? m - 1 - k : k, dx = p[b * 3]! - p[a * 3]!, dz = p[b * 3 + 2]! - p[a * 3 + 2]!, l = Math.hypot(dx, dz) || 1; capi.push([i, e, dx / l, dz / l]); }
    const prova = capi.some(([i]) => usati.has(i)); if (capi.length < 3 && !prova) return; let m = -Infinity, scelta: [number, number] | null = null;
    if (!prova) { for (let a = 0; a < capi.length; a++) for (let b = 0; b < a; b++) { const p = capi[a]!, q = capi[b]!, i = A[p[0]]!, k = A[q[0]]!, s = Math.min(RANGO[i.classe] ?? 1, RANGO[k.classe] ?? 1) - 1.5 * (p[2] * q[2] + p[3] * q[3]) + (i.nome >= 0 && i.nome === k.nome ? 0.7 : 0) + (i.anello && k.anello ? 12 : 0); if (s > m) { m = s; scelta = [a, b]; } } if (!scelta) return; coppia.set(n, scelta.map((k) => [capi[k]![0], capi[k]![1]])); }
    capi.forEach(([i, e], k) => { if (!usati.has(i) && !scelta?.includes(k)) cedeA[i * 2 + e] = n; });
  });
  return { cedeA, coppia };
}
