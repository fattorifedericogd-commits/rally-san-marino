/**
 * Lettura dei dati elaborati (formati descritti in CLAUDE.md).
 * Riferimento del gioco, come in Three.js: x = est, y = quota, z = -nord, in metri.
 */
export type Fondo = 'asfalto' | 'pave' | 'ghiaia' | 'sterrato';

export interface Arco {
  id: string; da: number; a: number; n: number; way: number; nome: number; classe: string;
  larghezza: number; larghezza_osm: 0 | 1; banchina: number; fondo: Fondo; fondo_osm: 0 | 1;
  senso: -1 | 0 | 1; corsie: number; ponte: 0 | 1; galleria: 0 | 1; livello: number;
}
interface GrafoJson { crs: string; origine: [number, number]; osm: string; licenza: string; nomi: string[]; nodi: [number, number, number][]; archi: Arco[] }

export class Grafo {
  readonly archi: Arco[]; readonly nomi: string[]; readonly perId = new Map<string, number>();
  /** Campioni di ogni arco: x, y, z alternati nel riferimento del gioco. */
  readonly punti: Float32Array[] = [];
  readonly nodi: Float32Array;
  readonly adiacenti: number[][];
  constructor(g: GrafoJson, bin: Int16Array) {
    this.archi = g.archi; this.nomi = g.nomi;
    this.nodi = new Float32Array(g.nodi.length * 3);
    g.nodi.forEach((p, i) => { this.nodi[i * 3] = p[0] / 100; this.nodi[i * 3 + 1] = p[2] / 100; this.nodi[i * 3 + 2] = -p[1] / 100; });
    this.adiacenti = g.nodi.map(() => []);
    let k = 0;
    g.archi.forEach((a, i) => {
      this.perId.set(a.id, i); this.adiacenti[a.da]!.push(i); this.adiacenti[a.a]!.push(i);
      const q = new Float32Array((a.n + 1) * 3); let [x, y, z] = g.nodi[a.da]!;
      q[0] = x / 100; q[1] = z / 100; q[2] = -y / 100;
      for (let j = 1; j <= a.n; j++) {
        x += bin[k++]!; y += bin[k++]!; z += bin[k++]!;
        q[j * 3] = x / 100; q[j * 3 + 1] = z / 100; q[j * 3 + 2] = -y / 100;
      }
      this.punti.push(q);
    });
    if (k !== bin.length) throw new Error('grafo.bin non corrisponde a grafo.json');
  }
  nomeStrada(i: number): string { const n = this.archi[i]!.nome; return n >= 0 ? this.nomi[n]! : ''; }
}

export interface Griglia { x0: number; y0: number; passo: number; colonne: number; righe: number }
export type Poligono = [string, ...number[][]];
export interface Territorio { terreno: Griglia; confine: number[]; suolo: Poligono[]; linee: [string, string, number[]][]; punti: [string, string, number, number][] }
export type Edificio = [altezzaDm: number, tipo: string, ...anelli: number[][]];

/** Terreno naturale: griglia TINITALY a 10 m, interpolazione bicubica di Catmull-Rom (niente spigoli tra le celle). */
export class Terreno {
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

export interface Dati { grafo: Grafo; terreno: Terreno; territorio: Territorio; edifici: Edificio[]; tappe: import('./tappa').Tappa[] }
export type Lettore = (nome: string) => Promise<ArrayBuffer>;

export async function caricaDati(leggi: Lettore): Promise<Dati> {
  const json = async <T>(n: string): Promise<T> => JSON.parse(new TextDecoder().decode(await leggi(n))) as T;
  const [g, b, t, q, e, p] = await Promise.all([json<GrafoJson>('grafo.json'), leggi('grafo.bin'), json<Territorio>('territorio.json'), leggi('terreno.bin'), json<Edificio[]>('edifici.json'), json<import('./tappa').Tappa[]>('prove.json')]);
  return { grafo: new Grafo(g, new Int16Array(b)), terreno: new Terreno(t.terreno, new Uint16Array(q)), territorio: t, edifici: e, tappe: p };
}
