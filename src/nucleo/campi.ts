/** Campi sportivi e distributori: posizione, righe e colori da strumenti/campi.py e strumenti/dettagli.py; qui la geometria comune a grafica, urti e spianate. */
import type { Suolo } from './suolo';
import { nuovoPunto } from './suolo';
import type { Ostacoli } from './ostacoli';

/** Decimetri, x est e y nord, gradi da est in senso antiorario. `righe` e `fondo`: lunghezza e larghezza di linee e superficie. */
export interface FileCampo { tipo: '11' | '5' | 'tennis' | 'basket' | 'baseball' | 'liscio'; x: number; y: number; dir: number; righe: [number, number]; fondo: [number, number]; scarto: [number, number]; colori: [string, string]; porte: 0 | 5 | 11; fari: number; cerchio?: number; area?: number; erba?: 1; pista?: 1; forma?: number[]; casa?: [number, number, number] }
/** `pianta` della pensilina, o null se non ce n'è una; `via`: primo vertice dell'edificio che la pensilina sostituisce; `totem`: x, y, direzione, colore. */
export interface FileDistributore { nome: string; x: number; y: number; dir: number; pianta: number[] | null; via: [number, number] | null; colori: [string, string, string]; totem: [number, number, number, string] }

/** Nel gioco: metri, u lungo l'asse (`ax`, `az`), v verso destra. */
export class Campo {
  readonly x: number; readonly z: number; readonly ax: number; readonly az: number; readonly l: number; readonly w: number; readonly L: number; readonly W: number; readonly su: number; readonly sv: number; readonly forma: number[] | null; readonly raggio: number;
  constructor(readonly f: FileCampo) {
    const a = (f.dir * Math.PI) / 180; this.x = f.x / 10; this.z = -f.y / 10; this.ax = Math.cos(a); this.az = -Math.sin(a); this.l = f.righe[0] / 10; this.w = f.righe[1] / 10; this.L = f.fondo[0] / 10; this.W = f.fondo[1] / 10; this.su = f.scarto[0] / 10; this.sv = -f.scarto[1] / 10;
    this.forma = f.forma ? f.forma.map((q, i) => (i & 1 ? -q : q) / 10) : null; this.raggio = f.pista ? 105 : Math.hypot(this.L, this.W) / 2 + 6;
  }
  punto(u: number, v: number): [number, number] { return [this.x + this.ax * u - this.az * v, this.z + this.az * u + this.ax * v]; }
  locale(x: number, z: number): [number, number] { const dx = x - this.x, dz = z - this.z; return [dx * this.ax + dz * this.az, -dx * this.az + dz * this.ax]; }
  /** Distanza dal bordo della superficie, negativa dentro. */
  bordo(x: number, z: number): number {
    if (this.forma) { const p = this.forma; let d = Infinity, in_ = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const ax = p[j]!, az = p[j + 1]!, bx = p[i]! - ax, bz = p[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))); d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t)); if (p[i + 1]! > z !== p[j + 1]! > z && x < p[i]! + ((z - p[i + 1]!) / (p[j + 1]! - p[i + 1]!)) * (p[j]! - p[i]!)) in_ = !in_; } return in_ ? -d : d; }
    const [u, v] = this.locale(x, z); return Math.max(Math.abs(u - this.su) - this.L / 2, Math.abs(v - this.sv) - this.W / 2);
  }
  /** Come `bordo`, contando anche la pista di atletica. */
  ingombro(x: number, z: number): number { if (!this.f.pista) return this.bordo(x, z); const [u, v] = this.locale(x, z); return Math.hypot(Math.max(0, Math.abs(u) - PISTA.retto / 2), v) - PISTA.raggio - PISTA.largo; }
}
/** Pista di atletica regolamentare: rettilineo, raggio interno, otto corsie. */
export const PISTA = { retto: 84.39, raggio: 36.5, largo: 9.8 };
export class Campi {
  readonly tutti: Campo[]; private readonly m = new Map<string, Campo[]>();
  constructor(f: FileCampo[]) { this.tutti = f.map((c) => new Campo(c)); for (const c of this.tutti) for (let i = Math.floor((c.x - c.raggio) / 64); i <= (c.x + c.raggio) / 64; i++) for (let j = Math.floor((c.z - c.raggio) / 64); j <= (c.z + c.raggio) / 64; j++) { const k = `${i},${j}`, l = this.m.get(k); if (l) l.push(c); else this.m.set(k, [c]); } }
  /** Campo la cui superficie, allargata di `margine`, contiene il punto. */
  nel(x: number, z: number, margine = 0): Campo | null { for (const c of this.m.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) ?? []) if (c.ingombro(x, z) < margine) return c; return null; }
  vicino(x: number, z: number, max: number): Campo | null { let o: Campo | null = null, d = max; for (const c of this.tutti) { const e = c.ingombro(x, z); if (e < d) { d = e; o = c; } } return o; }
}

export interface Pannello { ax: number; az: number; bx: number; bz: number; ya: number; yb: number; alto: number }
/** Recinzione a pannelli di 4 m, a mezzo metro dalla superficie: assente dove cadrebbe su una strada o dentro un campo vicino, con un varco di 4 m verso la strada. Altezze consuete, non rilevate. */
export function recinzione(c: Campo, suolo: Suolo, campi: Campi): Pannello[] {
  const { f } = c; if (f.erba || f.pista || f.forma || (f.tipo === 'liscio' && !f.fari) ) return []; const p = nuovoPunto(), o: (Pannello & { via: number })[] = [], l = c.L / 2 + 0.5, w = c.W / 2 + 0.5, q: [number, number][] = [[-l, -w], [l, -w], [l, w], [-l, w]];
  for (let i = 0; i < 4; i++) { const a = q[i]!, b = q[(i + 1) % 4]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(d / 4), alto = f.tipo === 'tennis' ? 3 : i & 1 ? (f.tipo === '11' ? 5 : 4) : f.tipo === '11' ? 2.2 : 3;
    for (let k = 0; k < n; k++) { const g = (t: number): [number, number] => c.punto(c.su + a[0] + ((b[0] - a[0]) * t) / n, c.sv + a[1] + ((b[1] - a[1]) * t) / n), [ax, az] = g(k), [bx, bz] = g(k + 1), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const strada = Math.min(suolo.punto(ax, az, p).bordo, suolo.punto(bx, bz, p).bordo, suolo.punto(mx, mz, p).bordo); if (strada < 0.6 || campi.tutti.some((e) => e !== c && Math.hypot(e.x - mx, e.z - mz) < e.raggio && e.bordo(mx, mz) < 0.2)) continue; o.push({ ax, az, bx, bz, ya: suolo.quota(ax, az), yb: suolo.quota(bx, bz), alto, via: p.bordo }); } }
  if (o.length > 8) { let m = 0; o.forEach((e, i) => { if (e.via < o[m]!.via) m = i; }); o.splice(m, 1); } return o;
}
/** Pali della luce: posizione consueta ai lati lunghi, il numero viene dalla foto. */
export function fari(c: Campo, suolo: Suolo, campi: Campi): { x: number; y: number; z: number; alto: number; ax: number; az: number }[] {
  const n = c.f.fari, o = [], p = nuovoPunto(), alto = c.f.pista ? 28 : c.f.tipo === '11' || c.f.tipo === 'baseball' ? 16 : 9; if (!n) return []; const per = Math.max(1, n / 2), L = c.f.pista ? 150 : c.L, W = c.f.pista ? 100 : c.W;
  for (const s of [-1, 1]) for (let i = 0; i < per; i++) { const u = per === 1 ? 0 : (i / (per - 1) - 0.5) * L * 0.62, [x, z] = c.punto(c.su + u, c.sv + s * (W / 2 + 1.1)); if (suolo.punto(x, z, p).bordo > 0.8 && !campi.tutti.some((e) => e !== c && Math.hypot(e.x - x, e.z - z) < e.raggio && e.bordo(x, z) < 0.3)) o.push({ x, z, y: p.h, alto, ax: c.az * s, az: -c.ax * s }); } return o;
}
export function ostacoliCampo(c: Campo, suolo: Suolo, campi: Campi, o: Ostacoli): void {
  for (const p of recinzione(c, suolo, campi)) o.aggiungi({ tipo: 'parete', ax: p.ax, az: p.az, bx: p.bx, bz: p.bz, y0: Math.min(p.ya, p.yb) - 0.5, y1: Math.max(p.ya, p.yb) + p.alto });
  for (const f of fari(c, suolo, campi)) o.aggiungi({ tipo: 'tronco', x: f.x, z: f.z, r: 0.2, y0: f.y - 0.5, y1: f.y + f.alto });
  const palo = (u: number, v: number, alto: number): void => { const [x, z] = c.punto(u, v), y = suolo.quota(x, z); o.aggiungi({ tipo: 'tronco', x, z, r: 0.08, y0: y - 0.3, y1: y + alto }); };
  if (c.f.porte) for (const s of [-1, 1]) for (const t of [-1, 1]) palo((s * c.l) / 2, (t * larghezzaPorta(c)) / 2, 2.4);
  if (c.f.tipo === 'basket') for (const s of [-1, 1]) palo(s * (c.l / 2 + 0.9), 0, 3);
  if (c.f.tipo === 'tennis') { const a = c.punto(0, -6.4), b = c.punto(0, 6.4), y = suolo.quota(c.x, c.z); o.aggiungi({ tipo: 'parete', ax: a[0], az: a[1], bx: b[0], bz: b[1], y0: y - 0.3, y1: y + 1 }); }
}
export const larghezzaPorta = (c: Campo): number => (c.f.porte === 11 ? 7.32 : c.w < 16 ? 3 : 5);

/** Isole con le pompe e colonne, ordinate nella direzione della strada sotto la pensilina. */
export interface Isola { x: number; z: number; ax: number; az: number }
export interface Distributore { f: FileDistributore; x: number; z: number; y: number; ax: number; az: number; pianta: number[] | null; isole: Isola[]; totem: { x: number; y: number; z: number; ax: number; az: number } }
export function distributore(f: FileDistributore, suolo: Suolo): Distributore {
  const a = (f.dir * Math.PI) / 180, ax = Math.cos(a), az = -Math.sin(a), x = f.x / 10, z = -f.y / 10, p = f.pianta ? f.pianta.map((q, i) => (i & 1 ? -q : q) / 10) : null, isole: Isola[] = [], q = nuovoPunto(); let y = suolo.quota(x, z);
  if (p) { let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; for (let i = 0; i < p.length; i += 2) { const dx = p[i]! - x, dz = p[i + 1]! - z, u = dx * ax + dz * az, v = -dx * az + dz * ax; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); y = Math.max(y, suolo.quota(p[i]!, p[i + 1]!) - 0.6); }
    const nu = Math.max(1, Math.floor((u1 - u0) / 7.5)), nv = Math.max(1, Math.round((v1 - v0) / 8)); for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const u = u0 + ((u1 - u0) * (i + 0.5)) / nu, v = v0 + ((v1 - v0) * (j + 0.5)) / nv, X = x + ax * u - az * v, Z = z + az * u + ax * v; if ([[-1.6, 0], [1.6, 0], [0, 1], [0, -1]].every(([s, t]) => dentroPianta(p, X + ax * s! - az * t!, Z + az * s! + ax * t!)) && suolo.punto(X, Z, q).bordo > 1.5) isole.push({ x: X, z: Z, ax, az }); }
  }
  if (!isole.length) { const [X, Z] = suolo.fuori(x, z, 1.6); isole.push({ x: X, z: Z, ax, az }); }
  const t = f.totem, b = (t[2] * Math.PI) / 180, [tx, tz] = suolo.fuori(t[0] / 10, -t[1] / 10, 0.9); return { f, x, z, y, ax, az, pianta: p, isole, totem: { x: tx, z: tz, y: suolo.quota(tx, tz), ax: Math.cos(b), az: -Math.sin(b) } };
}
export const dentroPianta = (p: number[], x: number, z: number): boolean => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > z !== p[j + 1]! > z && x < p[i]! + ((z - p[i + 1]!) / (p[j + 1]! - p[i + 1]!)) * (p[j]! - p[i]!)) d = !d; return d; };
/** Altezza libera sotto la pensilina e spessore della fascia: misure consuete. */
export const PENSILINA = { luce: 4.7, fascia: 0.95 };
export function ostacoliDistributore(d: Distributore, suolo: Suolo, o: Ostacoli): void {
  for (const i of d.isole) { const y = suolo.quota(i.x, i.z), c = [[1.9, 0.5], [1.9, -0.5], [-1.9, -0.5], [-1.9, 0.5]].map(([u, v]) => [i.x + i.ax * u! - i.az * v!, i.z + i.az * u! + i.ax * v!]); for (let k = 0; k < 4; k++) { const a = c[k]!, b = c[(k + 1) % 4]!; o.aggiungi({ tipo: 'parete', ax: a[0]!, az: a[1]!, bx: b[0]!, bz: b[1]!, y0: y - 0.3, y1: y + 1.8 }); } }
  const t = d.totem; o.aggiungi({ tipo: 'tronco', x: t.x, z: t.z, r: 0.45, y0: t.y - 0.3, y1: t.y + 5 });
}
