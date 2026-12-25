/** Ostacoli solidi visti in pianta: tronchi (cerchi) e pareti (segmenti), con quota di base e altezza. */
export interface Tronco { tipo: 'tronco'; x: number; z: number; r: number; y0: number; y1: number; /** balla di paglia: cede e vola via con questa velocità */ paglia?: Paglia }
export interface Paglia { via: boolean; vx: number; vz: number }
export interface Parete { tipo: 'parete'; ax: number; az: number; bx: number; bz: number; y0: number; y1: number }
export type Ostacolo = Tronco | Parete;
const C = 12;
export class Ostacoli {
  private readonly m = new Map<number, Ostacolo[]>(); n = 0;
  private k(c: number, r: number): number { return (c + 4096) * 8192 + r + 4096; }
  aggiungi(o: Ostacolo): void {
    this.n++; const [x0, x1, z0, z1] = o.tipo === 'tronco' ? [o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r] : [Math.min(o.ax, o.bx), Math.max(o.ax, o.bx), Math.min(o.az, o.bz), Math.max(o.az, o.bz)];
    for (let c = Math.floor(x0 / C); c <= Math.floor(x1 / C); c++) for (let r = Math.floor(z0 / C); r <= Math.floor(z1 / C); r++) { const k = this.k(c, r), l = this.m.get(k); if (l) l.push(o); else this.m.set(k, [o]); }
  }
  attorno(x: number, z: number, raggio: number, f: (o: Ostacolo) => void): void {
    const visti = new Set<Ostacolo>();
    for (let c = Math.floor((x - raggio) / C); c <= Math.floor((x + raggio) / C); c++) for (let r = Math.floor((z - raggio) / C); r <= Math.floor((z + raggio) / C); r++) for (const o of this.m.get(this.k(c, r)) ?? []) if (!visti.has(o)) { visti.add(o); f(o); }
  }
}
