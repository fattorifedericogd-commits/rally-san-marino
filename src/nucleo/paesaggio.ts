/** Uso del suolo, alberi ed edifici: dati per grafica e collisioni, generati in modo ripetibile. */
import type { Dati, Edificio } from './dati';
import { casuale } from './mate';
import type { Ostacoli } from './ostacoli';
import type { Punto, Suolo } from './suolo';

export const USO = { prato: 0, coltivo: 1, vigna: 2, bosco: 3, arbusti: 4, abitato: 5, acqua: 6, uliveto: 7, roccia: 8 } as const;
const TIPI: Record<string, number> = {
  'landuse=farmland': 1, 'landuse=vineyard': 2, 'natural=wood': 3, 'landuse=forest': 3, 'natural=scrub': 4, 'natural=heath': 4, 'landuse=residential': 5, 'landuse=industrial': 5, 'landuse=commercial': 5, 'landuse=retail': 5, 'landuse=farmyard': 5,
  'natural=water': 6, 'landuse=reservoir': 6, 'landuse=orchard': 7, 'natural=bare_rock': 8, 'natural=scree': 8, 'natural=cliff': 8,
};
/** Mappa dell'uso del suolo a celle di 8 m, dai poligoni OSM. */
export class UsoSuolo {
  private readonly m: Uint8Array; private readonly w: number; private readonly h: number; static readonly CELLA = 8;
  constructor(d: Dati, private readonly l = d.terreno.limiti) {
    const C = UsoSuolo.CELLA; this.w = Math.ceil((l.x1 - l.x0) / C); this.h = Math.ceil((l.z1 - l.z0) / C); this.m = new Uint8Array(this.w * this.h);
    const ordine = [5, 1, 2, 7, 0, 4, 3, 8, 6], pol = d.territorio.suolo.filter((p) => p[0] in TIPI).sort((a, b) => ordine.indexOf(TIPI[a[0]]!) - ordine.indexOf(TIPI[b[0]]!));
    for (const [tipo, ...anelli] of pol) { // riempimento per righe con regola pari-dispari: gli anelli interni restano vuoti
      let a = Infinity, b = -Infinity; for (let i = 1; i < anelli[0]!.length; i += 2) { const z = -anelli[0]![i]! / 10; a = Math.min(a, z); b = Math.max(b, z); }
      for (let r = Math.max(0, Math.floor((a - l.z0) / C)); r <= Math.min(this.h - 1, Math.floor((b - l.z0) / C)); r++) {
        const z = l.z0 + (r + 0.5) * C, xs: number[] = [];
        for (const g of anelli) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) { const z1 = -g[i + 1]! / 10, z2 = -g[j + 1]! / 10; if (z1 > z !== z2 > z) xs.push(g[i]! / 10 + ((z - z1) / (z2 - z1)) * (g[j]! / 10 - g[i]! / 10)); }
        xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let c = Math.max(0, Math.round((xs[i]! - l.x0) / C)); c < Math.min(this.w, Math.round((xs[i + 1]! - l.x0) / C)); c++) this.m[r * this.w + c] = TIPI[tipo]!;
      }
    }
  }
  in(x: number, z: number): number { const c = Math.floor((x - this.l.x0) / 8), r = Math.floor((z - this.l.z0) / 8); return c < 0 || r < 0 || c >= this.w || r >= this.h ? 0 : this.m[r * this.w + c]!; }
}

export interface Albero { x: number; y: number; z: number; alto: number; specie: 'latifoglia' | 'cipresso' | 'cespuglio' | 'vite' | 'ulivo'; tinta: number; giro: number }
export function alberi(x0: number, z0: number, lato: number, uso: UsoSuolo, suolo: Suolo): Albero[] {
  const rnd = casuale(Math.imul(Math.round(x0), 73856093) ^ Math.imul(Math.round(z0), 19349663)), o: Albero[] = [], p: Punto = { h: 0, superficie: 'erba', bordo: 0, carreggiata: 0 };
  const metti = (x: number, z: number, specie: Albero['specie'], alto: number, spazio: number): void => { if (x < x0 || z < z0 || x >= x0 + lato || z >= z0 + lato) return; suolo.punto(x, z, p); if (p.bordo > spazio) o.push({ x, y: p.h, z, alto, specie, tinta: rnd(), giro: rnd() * 6.28 }); };
  const passo = 8; for (let x = x0; x < x0 + lato; x += passo) for (let z = z0; z < z0 + lato; z += passo) {
    const u = uso.in(x + 4, z + 4), a = rnd(), jx = x + rnd() * passo, jz = z + rnd() * passo, h = rnd();
    if (u === USO.bosco) { if (a < 0.8) metti(jx, jz, 'latifoglia', 5.5 + h * 5, 3); }
    else if (u === USO.arbusti) { if (a < 0.45) metti(jx, jz, 'cespuglio', 1.4 + h * 1.6, 1); else if (a < 0.55) metti(jx, jz, 'latifoglia', 4 + h * 3, 2.2); }
    else if (u === USO.uliveto) metti(x + 4, z + 4, 'ulivo', 3 + h * 1.4, 2);
    else if (u === USO.abitato) { if (a < 0.05) metti(jx, jz, 'cipresso', 7 + h * 5, 2); else if (a < 0.1) metti(jx, jz, 'latifoglia', 4 + h * 4, 2.2); }
    else if (u === USO.prato) { if (a < 0.03) metti(jx, jz, 'latifoglia', 5 + h * 5, 2.4); else if (a < 0.05) metti(jx, jz, 'cespuglio', 1.2 + h, 1); }
    else if (u === USO.coltivo && a < 0.004) metti(jx, jz, 'latifoglia', 7 + h * 3, 4);
  }
  for (let x = Math.ceil(x0 / 3) * 3; x < x0 + lato; x += 3) for (let z = z0; z < z0 + lato; z += 2.2) if (uso.in(x, z) === USO.vigna) metti(x, z, 'vite', 1.6, 1.5);
  return o;
}

export interface Casa { base: number; alto: number; tipo: string; stimata: boolean; /** x, z alternati, senza ripetere il primo */ pianta: number[] }
/** Edificio pronto: quota di base, altezza (stimata se OSM non la riporta), pianta fuori dalla sede stradale. */
export function casa(e: Edificio, suolo: Suolo): Casa {
  const [dm, tipo, est] = e as [number, string, number[]], pianta: number[] = [], p: Punto = { h: 0, superficie: 'erba', bordo: 0, carreggiata: 0 }; let basso = Infinity, alto = -Infinity, area = 0;
  const aggiungi = (x: number, z: number): void => {
    for (let k = 0; k < 4; k++) { const b = suolo.punto(x, z, p).bordo; if (b > 0.35) break; const gx = suolo.punto(x + 0.3, z, p).bordo - suolo.punto(x - 0.3, z, p).bordo, gz = suolo.punto(x, z + 0.3, p).bordo - suolo.punto(x, z - 0.3, p).bordo, l = Math.hypot(gx, gz) || 1; x += (gx / l) * (0.4 - b); z += (gz / l) * (0.4 - b); }
    const h = suolo.quota(x, z); basso = Math.min(basso, h); alto = Math.max(alto, h); pianta.push(x, z);
  };
  for (let i = 0; i < est.length - 2; i += 2) {
    const x = est[i]! / 10, z = -est[i + 1]! / 10, dx = est[i + 2]! / 10 - x, dz = -est[i + 3]! / 10 - z, n = Math.ceil(Math.hypot(dx, dz) / 1.5); aggiungi(x, z);
    for (let k = 1; k < n; k++) if (suolo.punto(x + (dx * k) / n, z + (dz * k) / n, p).bordo < 0.3) aggiungi(x + (dx * k) / n, z + (dz * k) / n); // muro che sporge sulla strada: si spezza e arretra
  }
  for (let i = 0, j = pianta.length - 2; i < pianta.length; j = i, i += 2) area += pianta[j]! * pianta[i + 1]! - pianta[i]! * pianta[j + 1]!;
  if (area < 0) { const q: number[] = []; for (let i = pianta.length - 2; i >= 0; i -= 2) q.push(pianta[i]!, pianta[i + 1]!); pianta.splice(0, pianta.length, ...q); }
  const a = Math.abs(area) / 2, stima = a < 35 ? 2.8 : a < 90 ? 5 : a > 900 ? 8 : 6.4;
  return { base: basso - 0.6, alto: Math.max(alto - basso, 0) + 0.6 + (dm ? dm / 10 : stima), tipo, stimata: !dm, pianta };
}
export function ostacoliCasa(c: Casa, o: Ostacoli): void {
  const p = c.pianta; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) o.aggiungi({ tipo: 'parete', ax: p[j]!, az: p[j + 1]!, bx: p[i]!, bz: p[i + 1]!, y0: c.base, y1: c.base + c.alto });
}
export function ostacoliAlberi(a: Albero[], o: Ostacoli): void { // cespugli e viti cedono
  for (const t of a) if (t.specie !== 'cespuglio' && t.specie !== 'vite') o.aggiungi({ tipo: 'tronco', x: t.x, z: t.z, r: t.specie === 'cipresso' ? 0.3 : 0.12 + t.alto * 0.022, y0: t.y, y1: t.y + t.alto });
}
