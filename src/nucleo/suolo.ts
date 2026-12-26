/**
 * Superficie del mondo: terreno naturale adattato alle strade.
 * È l'unica fonte di quota per fisica e grafica, quindi ciò che si vede è ciò che si guida.
 */
import { Spiazzi, type Fondo, type Grafo, type Spiazzo, type Terreno } from './dati';
import { limita, morbido } from './mate';
import { segnaletica, trasversale, type Percorso } from './tappa';

export type Superficie = Fondo | 'erba';
export interface Punto { h: number; superficie: Superficie; /** distanza dal bordo della banchina, negativa sulla strada */ bordo: number; /** distanza dal bordo della carreggiata */ carreggiata: number; /** come sopra, ma solo per la prova speciale o solo per le altre strade */ prova: number; laterale: number; /** distanza dal bordo delle strade vere e proprie, senza corsie di parcheggi e accessi */ vie: number }
export const nuovoPunto = (): Punto => ({ h: 0, superficie: 'erba', bordo: 0, carreggiata: 0, prova: 0, laterale: 0, vie: 0 });

const CELLA = 16, PORTATA = 36, SCARPATA_MAX = 28, CAMPI = 14;
const FONDI: Fondo[] = ['asfalto', 'pave', 'ghiaia', 'sterrato'];

export interface Nastro { x: Float64Array; z: Float64Array; semi: Float64Array; banchina: Float64Array; segni: Uint8Array; fondo: Fondo; priorita: 0 | 1; classe: string }

export class Suolo {
  /** Segmenti: ax, ay, az, bx, by, bz, semiA, semiB, banchina, traversoA, traversoB, fondo, priorità, strada vera e propria. */
  private seg: Float32Array; private ns = 0;
  private readonly base = new Map<number, number[]>(); private readonly vicini = new Map<number, Int32Array>();
  /** Aree pavimentate fuori dalle strade (da UsoSuolo): si guidano come asfalto. */
  pavimento: ((x: number, z: number) => boolean) | null = null;
  readonly nastri: Nastro[] = [];
  private d = new Float64Array(256);
  constructor(private readonly terreno: Terreno, grafo: Grafo, percorso: Percorso | null) {
    const usati = new Set(percorso?.passi.map((p) => p.arco)); let tot = percorso?.n ?? 0; grafo.archi.forEach((a) => (tot += a.n));
    this.seg = new Float32Array(tot * CAMPI);
    grafo.archi.forEach((a, i) => {
      if (usati.has(i)) return;
      const p = grafo.punti[i]!, m = p.length / 3, x = new Float64Array(m), y = new Float64Array(m), z = new Float64Array(m), t = new Float64Array(m);
      for (let j = 0; j < m; j++) { x[j] = p[j * 3]!; y[j] = p[j * 3 + 1]!; z[j] = p[j * 3 + 2]!; }
      for (let j = 1; j < m - 1; j++) {
        const ax = x[j]! - x[j - 1]!, az = z[j]! - z[j - 1]!, bx = x[j + 1]! - x[j]!, bz = z[j + 1]! - z[j]!;
        const k = Math.atan2(-(ax * bz - az * bx), ax * bx + az * bz) / Math.max(Math.hypot(ax, az), 0.5); t[j] = trasversale(k) * limita(Math.min(j, m - 1 - j) / 4, 0, 1); // piatta agli incroci
      }
      this.aggiungi({ x, z, semi: Float64Array.from(grafo.larghezze[i]!, (v) => v / 20), segni: new Uint8Array(m).fill(segnaletica(a)), banchina: new Float64Array(m).fill(a.banchina), fondo: a.fondo, priorita: 0, classe: a.classe }, y, t);
    });
    if (percorso) {
      const t = percorso.traverso; let i = 0;
      while (i < percorso.n) {  // un nastro per ogni tratto continuo con lo stesso fondo, senza rifare quelli ripetuti
        if (!percorso.nuovo[i]) { i++; continue; }
        let j = i; while (j + 1 < percorso.n && percorso.nuovo[j + 1] && percorso.fondo[j + 1] === percorso.fondo[i]) j++;
        const f = Math.min(percorso.n, j + 2), c = (a: Float64Array): Float64Array => a.slice(i, f);
        this.aggiungi({ x: c(percorso.x), z: c(percorso.z), semi: c(percorso.semi), segni: percorso.segni.slice(i, f), banchina: c(percorso.banchina), fondo: percorso.fondo[i]!, priorita: 1, classe: 'prova' }, c(percorso.y), c(t)); i = j + 1;
      }
    }
  }
  /** indice del nastro di ogni segmento */ private readonly di: number[] = [];
  private aggiungi(n: Nastro, y: Float64Array, t: Float64Array): void {
    this.nastri.push(n);
    for (let j = 0; j + 1 < n.x.length; j++) {
      this.di.push(this.nastri.length - 1); const s = this.ns++, o = s * CAMPI, q = this.seg; if (o + CAMPI > q.length) { const g = new Float32Array(q.length * 1.3 + CAMPI); g.set(q); this.seg = g; }
      this.seg.set([n.x[j]!, y[j]!, n.z[j]!, n.x[j + 1]!, y[j + 1]!, n.z[j + 1]!, n.semi[j]!, n.semi[j + 1]!, n.banchina[j]!, t[j]!, t[j + 1]!, FONDI.indexOf(n.fondo), n.priorita, n.classe === 'service' ? 0 : 1], o);
      const k = this.chiave(Math.floor((n.x[j]! + n.x[j + 1]!) / 2 / CELLA), Math.floor((n.z[j]! + n.z[j + 1]!) / 2 / CELLA)), l = this.base.get(k); if (l) l.push(s); else this.base.set(k, [s]);
    }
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
  /** Superficie del gioco. Le spianate muovono piazzali e corsie interne dei parcheggi, mai le strade. */
  punto(x: number, z: number, out: Punto): Punto {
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
    out.h = naturale; out.superficie = 'erba'; out.bordo = PORTATA; out.carreggiata = PORTATA; out.prova = PORTATA; out.laterale = PORTATA; out.vie = PORTATA; const pav = this.pavimento?.(x, z) ?? false; if (pav) out.superficie = 'asfalto'; if (!n) return out;
    if (this.d.length < n * 3) this.d = new Float64Array(n * 6);
    const D = this.d; let minimo = PORTATA, vie = PORTATA, prova = PORTATA, strada = PORTATA, sp = PORTATA, sl = PORTATA, fondo = -1, pf = -1;
    for (let i = 0; i < n; i++) {
      const o = c[i]! * CAMPI, ax = q[o]!, az = q[o + 2]!, ux = q[o + 3]! - ax, uz = q[o + 5]! - az, l = Math.sqrt(ux * ux + uz * uz) || 1e-6, dx = x - ax, dz = z - az;
      const lungo = (dx * ux + dz * uz) / l, lato = (ux * dz - uz * dx) / l, t = lungo <= 0 ? 0 : lungo >= l ? 1 : lungo / l, oltre = lungo < 0 ? -lungo : lungo > l ? lungo - l : 0, abs = Math.abs(lato);
      const semi = q[o + 6]! + (q[o + 7]! - q[o + 6]!) * t, tot = semi + q[o + 8]!, fuori = abs > tot ? abs - tot : 0;
      D[i * 3] = Math.sqrt(fuori * fuori + oltre * oltre);
      D[i * 3 + 1] = q[o + 1]! + (q[o + 4]! - q[o + 1]!) * t + (q[o + 9]! + (q[o + 10]! - q[o + 9]!) * t) * limita(lato, -tot, tot); 
      const centro = Math.sqrt(lato * lato + oltre * oltre), vic = 1 + (centro * centro) / 1.44; D[i * 3 + 2] = l / (vic * vic); // tra due rami di una svolta conta di più l'asse più vicino
      const e = centro - tot, w = centro - semi, pr = q[o + 12]!;
      if (e < minimo) minimo = e; if (e < vie && q[o + 13]) vie = e;
      if (pr && e < prova) prova = e;
      if (w < strada) strada = w; if (pr) { if (w < sp) sp = w; } else if (w < sl) sl = w;
      if (w < 0 && (pr > pf)) { pf = pr; fondo = q[o + 11]!; }
    }
    // La prova speciale comanda: dove passa, le strade laterali si adeguano alla sua quota.
    const altre = prova < PORTATA ? morbido(prova / 4) + 1e-6 : 1; let W = 0, H = 0;
    for (let i = 0; i < n; i++) { const d = D[i * 3]!, a = d * d + 0.6, w = (D[i * 3 + 2]! / (a * a)) * (q[c[i]! * CAMPI + 12] ? 1 : altre); W += w; H += w * D[i * 3 + 1]!; }
    const zs = H / W, salto = naturale - zs, larg = limita(3 + 2.2 * Math.abs(salto), 5, SCARPATA_MAX);
    out.h = zs + (minimo > 0 && this.piani.size && this.spianato(x, z) ? 0 : salto * morbido(minimo / larg)); out.vie = vie; out.bordo = minimo; out.carreggiata = strada; out.prova = sp; out.laterale = sl; if (fondo >= 0) out.superficie = FONDI[fondo]!;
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
  quota(x: number, z: number): number { return this.punto(x, z, this.tmp).h; }
}
