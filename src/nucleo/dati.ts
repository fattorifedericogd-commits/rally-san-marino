import { carica, type Riga } from './facciate';
/**
 * Lettura dei dati elaborati (formati descritti in CLAUDE.md).
 * Riferimento del gioco, come in Three.js: x = est, y = quota, z = -nord, in metri.
 */
export type Fondo = 'asfalto' | 'pave' | 'ghiaia' | 'sterrato';

export interface Arco {
  id: string; da: number; a: number; n: number; way: number; nome: number; classe: string;
  /** mediana in metri; il valore punto per punto è in `Grafo.larghezze` */ larghezza: number; larghezza_osm: 0 | 1; misurata: 0 | 1;
  /** strisce lette nelle ortofoto: mezzeria 0 assente, 1 tratteggiata, 2 continua, 3 continua in curva e tratteggiata in rettilineo */ mezzeria: 0 | 1 | 2 | 3; strisce: 0 | 1; banchina: number; fondo: Fondo; fondo_osm: 0 | 1;
  senso: -1 | 0 | 1; corsie: number; ponte: 0 | 1; galleria: 0 | 1; livello: number; /** tratto di rotatoria */ anello?: 0 | 1; /** 1 impalcato di un ponte, -1 galleria (strumenti/opere.py) */ opera?: 0 | 1 | -1; /** campioni iniziali e finali compresi nell'opera del tratto vicino */ capi?: [number, number];
}
interface GrafoJson { crs: string; origine: [number, number]; osm: string; licenza: string; nomi: string[]; nodi: [number, number, number][]; archi: Arco[] }

export class Grafo {
  readonly archi: Arco[]; readonly nomi: string[]; readonly perId = new Map<string, number>();
  /** Campioni di ogni arco: x, y, z alternati nel riferimento del gioco. */
  readonly punti: Float32Array[] = [];
  /** Larghezza della carreggiata in decimetri per ogni campione. */
  readonly larghezze: Uint8Array[] = [];
  readonly nodi: Float32Array;
  readonly adiacenti: number[][];
  constructor(g: GrafoJson, bin: Int16Array, larghezze: Uint8Array) {
    this.archi = g.archi; this.nomi = g.nomi;
    this.nodi = new Float32Array(g.nodi.length * 3);
    g.nodi.forEach((p, i) => { this.nodi[i * 3] = p[0] / 100; this.nodi[i * 3 + 1] = p[2] / 100; this.nodi[i * 3 + 2] = -p[1] / 100; });
    this.adiacenti = g.nodi.map(() => []);
    let k = 0, l = 0;
    g.archi.forEach((a, i) => {
      this.perId.set(a.id, i); this.adiacenti[a.da]!.push(i); this.adiacenti[a.a]!.push(i);
      const q = new Float32Array((a.n + 1) * 3); let [x, y, z] = g.nodi[a.da]!;
      q[0] = x / 100; q[1] = z / 100; q[2] = -y / 100;
      for (let j = 1; j <= a.n; j++) {
        x += bin[k++]!; y += bin[k++]!; z += bin[k++]!;
        q[j * 3] = x / 100; q[j * 3 + 1] = z / 100; q[j * 3 + 2] = -y / 100;
      }
      this.punti.push(q); this.larghezze.push(larghezze.subarray(l, (l += a.n + 1)));
    });
    if (k !== bin.length) throw new Error('grafo.bin non corrisponde a grafo.json'); if (l !== larghezze.length) throw new Error('larghezze.bin non corrisponde a grafo.json');
  }
  nomeStrada(i: number): string { const n = this.archi[i]!.nome; return n >= 0 ? this.nomi[n]! : ''; }
}

export interface Griglia { x0: number; y0: number; passo: number; colonne: number; righe: number }
export type Poligono = [string, ...number[][]];
export interface Territorio { terreno: Griglia; confine: number[]; suolo: Poligono[]; linee: [string, string, number[]][]; punti: [string, string, number, number][] }
export type Edificio = [altezzaDm: number, tipo: string, ...anelli: number[][]];
/** Colore del tetto misurato nelle ortofoto (0xrrggbb), assente dove non è leggibile. */
export const TETTI = new WeakMap<Edificio, number>();

/** Terreno naturale: griglia TINITALY a 10 m, interpolazione bicubica di Catmull-Rom (niente spigoli tra le celle). */
export class Terreno {
  spiazzi: Spiazzi | null = null;
  constructor(private readonly g: Griglia, private readonly q: Uint16Array) {
    if (q.length !== g.colonne * g.righe) throw new Error('terreno.bin non corrisponde a territorio.json');
  }
  get limiti(): { x0: number; x1: number; z0: number; z1: number } {
    const g = this.g; return { x0: g.x0, x1: g.x0 + (g.colonne - 1) * g.passo, z0: -(g.y0 + (g.righe - 1) * g.passo), z1: -g.y0 };
  }
  private cella(c: number, r: number): number {
    const g = this.g; c = c < 0 ? 0 : c >= g.colonne ? g.colonne - 1 : c; r = r < 0 ? 0 : r >= g.righe ? g.righe - 1 : r;
    return this.q[r * g.colonne + c]! / 10;
  }
  quota(x: number, z: number): number {
    const u = (x - this.g.x0) / this.g.passo, v = (-z - this.g.y0) / this.g.passo, c = Math.floor(u), r = Math.floor(v), s = u - c, t = v - r;
    const cr = (a: number, b: number, d: number, e: number, w: number): number => b + 0.5 * w * (d - a + w * (2 * a - 5 * b + 4 * d - e + w * (3 * (b - d) + e - a)));
    const riga = (k: number): number => cr(this.cella(c - 1, k), this.cella(c, k), this.cella(c + 1, k), this.cella(c + 2, k), s);
    return cr(riga(r - 1), riga(r), riga(r + 1), riga(r + 2), t);
  }
}

export interface Spiazzo { c: number; r: number; /** centimetri / 4 */ scarti: Int16Array; /** 1 dove il suolo è piazzale: tra quattro nodi così vale solo la quota spianata */ piano: Uint8Array }
/**
 * Spianate dei parcheggi (strumenti/spiazzi.mjs): scarto in unità di 4 cm rispetto alla superficie grezza, sui nodi di un reticolo da 2 m come quello del terreno disegnato.
 * File: blocchi con colonna e riga (int16), poi 17 × 17 scarti int8 (uno zero è seguito dal numero di zeri, -128 dallo scarto per esteso in int16), poi lunghezze alternate non piano/piano in uint8 (255 = continua con lo stesso).
 */
export class Spiazzi {
  static readonly PASSO = 2; static readonly N = 16; private readonly m = new Map<number, Spiazzo>();
  constructor(b: ArrayBuffer) {
    const q = new Uint8Array(b), L = (Spiazzi.N + 1) ** 2, corto = (i: number): number => ((q[i]! | (q[i + 1]! << 8)) << 16) >> 16;
    for (let i = 0; i < q.length; ) {
      const c = corto(i), r = corto(i + 2), scarti = new Int16Array(L), piano = new Uint8Array(L); i += 4; let k = 0, v = 0;
      while (k < L) { const u = q[i++]!; if (u === 128) { scarti[k++] = corto(i); i += 2; } else if (u) scarti[k++] = (u << 24) >> 24; else k += q[i++]!; } if (k !== L) throw new Error('spiazzi.bin non valido');
      for (k = 0; k < L; ) { const n = q[i++]!; if (v) piano.fill(1, k, k + n); k += n; if (n !== 255) v ^= 1; } if (k !== L || i > q.length) throw new Error('spiazzi.bin non valido'); this.m.set(Spiazzi.chiave(c, r), { c, r, scarti, piano });
    }
  }
  static chiave(c: number, r: number): number { return (c + 4096) * 8192 + r + 4096; }
  /** Blocco che contiene il punto. */
  nel(x: number, z: number): Spiazzo | undefined { const L = Spiazzi.N * Spiazzi.PASSO; return this.m.get(Spiazzi.chiave(Math.floor(x / L), Math.floor(z / L))); }
}

/** Alberi rilevati dalla mappa delle chiome (formato in strumenti/vegetazione.py), raggruppati in settori quadrati. */
export class Alberi {
  private readonly da: Uint32Array; private readonly ordine: Uint32Array; private readonly q: DataView; private readonly sp: Uint8Array; readonly n: number; private readonly c0: number; private readonly r0: number; private readonly nc: number;
  constructor(b: ArrayBuffer, sp: ArrayBuffer, private readonly g: Griglia, L: number) {
    this.q = new DataView(b); const n = this.n = b.byteLength / 5; if (!Number.isInteger(n)) throw new Error('alberi.bin non valido'); this.sp = new Uint8Array(sp); if (this.sp.length !== Math.ceil(n / 2)) throw new Error('specie.bin non corrisponde ad alberi.bin');
    this.c0 = Math.floor(g.x0 / L); this.nc = Math.ceil(((g.colonne - 1) * g.passo) / L) + 2; this.r0 = Math.floor(-(g.y0 + (g.righe - 1) * g.passo) / L); const nr = Math.ceil(((g.righe - 1) * g.passo) / L) + 2;
    const k = new Uint32Array(n), da = this.da = new Uint32Array(this.nc * nr + 1); for (let i = 0; i < n; i++) { k[i] = (Math.floor(this.z(i) / L) - this.r0) * this.nc + Math.floor(this.x(i) / L) - this.c0; da[k[i]! + 1]!++; }
    for (let i = 1; i < da.length; i++) da[i]! += da[i - 1]!; const pos = da.slice(); this.ordine = new Uint32Array(n); for (let i = 0; i < n; i++) this.ordine[pos[k[i]!]!++] = i;
  }
  private x(i: number): number { return this.q.getUint16(i * 5, true) / 4 + this.g.x0; }
  private z(i: number): number { return -(this.q.getUint16(i * 5 + 2, true) / 4 + this.g.y0); }
  /** Chiama f(x, z, altezza, chioma, specie) per ogni albero del settore (c, r): chioma 0 normale, 1 stretta, 2 cespuglio; specie = indice in CODICI (flora.ts). */
  nel(c: number, r: number, f: (x: number, z: number, alto: number, chioma: number, specie: number) => void): void { const k = (r - this.r0) * this.nc + c - this.c0; if (c < this.c0 || c >= this.c0 + this.nc || k < 0 || k + 1 >= this.da.length) return; for (let j = this.da[k]!; j < this.da[k + 1]!; j++) { const i = this.ordine[j]!, t = this.q.getUint8(i * 5 + 4); f(this.x(i), this.z(i), t & 63, t >> 6, (this.sp[i >> 1]! >> ((i & 1) * 4)) & 15); } }
}

export interface Dati { dettagli: import('./dettagli').FileDettagli; /** aree pavimentate: lunghezze alternate vuoto/pieno sulle celle di UsoSuolo */ piazzali: Uint16Array; grafo: Grafo; alberi: Alberi; terreno: Terreno; territorio: Territorio; edifici: Edificio[]; tappe: import('./tappa').Tappa[] }
export type Lettore = (nome: string) => Promise<ArrayBuffer>;

export async function caricaDati(leggi: Lettore): Promise<Dati> {
  const json = async <T>(n: string): Promise<T> => JSON.parse(new TextDecoder().decode(await leggi(n))) as T;
  const [g, b, l, t, q, e, p, v, te, pi, dt, fa, sp, fl] = await Promise.all([json<GrafoJson>('grafo.json'), leggi('grafo.bin'), leggi('larghezze.bin'), json<Territorio>('territorio.json'), leggi('terreno.bin'), json<Edificio[]>('edifici.json'), json<import('./tappa').Tappa[]>('prove.json'), leggi('alberi.bin'), leggi('tetti.bin'), leggi('piazzali.bin'), json<import('./dettagli').FileDettagli>('dettagli.json'), json<Riga[]>('facciate.json'), leggi('spiazzi.bin'), leggi('specie.bin')]);
  const c = new Uint8Array(te); if (c.length !== e.length * 3) throw new Error('tetti.bin non corrisponde a edifici.json');
  e.forEach((x, i) => { const k = (c[i * 3]! << 16) | (c[i * 3 + 1]! << 8) | c[i * 3 + 2]!; if (k) TETTI.set(x, k); }); carica(fa, e);
  const terreno = new Terreno(t.terreno, new Uint16Array(q)); terreno.spiazzi = new Spiazzi(sp);
  return { dettagli: dt, piazzali: new Uint16Array(pi), alberi: new Alberi(v, fl, t.terreno, 96), grafo: new Grafo(g, new Int16Array(b), new Uint8Array(l)), terreno, territorio: t, edifici: e, tappe: p };
}
