/** Svolgimento di una tappa: conto alla rovescia, tempo, penalità, arrivo. Nessuna dipendenza dalla grafica. */
import { DT, type Auto, type Comandi } from './auto';
import type { Grafo } from './dati';
import type { Percorso } from './tappa';

export const PENALITA_RIENTRO = 5, PARTENZA = 6, ARRIVO = 4;
const FERMO: Comandi = { gas: 0, freno: 0, sterzo: 0, mano: 1 };
export class Gara {
  stato: 'conto' | 'corsa' | 'arrivo' = 'conto'; conto = 3; tempo = 0; penalita = 0; rientri = 0; s = PARTENZA; lato = 0; private sottosopra = 0;
  constructor(readonly percorso: Percorso, readonly auto: Auto) { this.ricomincia(); }
  get totale(): number { return this.tempo + this.penalita; }
  get avanzamento(): number { return Math.min(1, Math.max(0, (this.s - PARTENZA) / (this.percorso.lunghezza - ARRIVO - PARTENZA))); }
  ricomincia(): void { this.stato = 'conto'; this.conto = 3; this.tempo = 0; this.penalita = 0; this.rientri = 0; this.s = PARTENZA; this.sottosopra = 0; this.colloca(PARTENZA); }
  private colloca(s: number): void { const p = this.percorso.punto(s); this.auto.colloca(p.x, p.z, this.percorso.direzione(s), p.y); }
  /** Riporta l'auto in strada nel punto più avanzato raggiunto lì vicino. */
  rientra(): void { if (this.stato !== 'corsa') return; this.penalita += PENALITA_RIENTRO; this.rientri++; this.s = Math.min(Math.max(PARTENZA, this.s), this.percorso.lunghezza - 8); this.colloca(this.s); this.sottosopra = 0; }
  passo(k: Comandi): void {
    if (this.stato === 'conto') { this.conto -= DT; this.auto.passo({ ...FERMO, gas: k.gas }); if (this.conto <= 0) this.stato = 'corsa'; return; }
    this.auto.passo(this.stato === 'arrivo' ? { gas: 0, freno: Math.abs(this.auto.vAvanti) > 1 ? 1 : 0, sterzo: k.sterzo, mano: Math.abs(this.auto.vAvanti) > 1 ? 0 : 1 } : k);
    if (this.stato !== 'corsa') return;
    this.tempo += DT; const q = this.percorso.proietta(this.auto.p[0], this.auto.p[2], this.s); if (Math.abs(q.lato) < 40) this.s = q.s; this.lato = q.lato;
    this.sottosopra = this.auto.capovolta && this.auto.velocita < 3 ? this.sottosopra + DT : 0; if (this.sottosopra > 1.5) this.rientra();
    if (this.s >= this.percorso.lunghezza - ARRIVO && Math.abs(q.lato) < 12) this.stato = 'arrivo';
  }
}

/** Guida senza tempo su tutte le strade: si parte da un luogo e si va dove si vuole. Stessa forma di `Gara`, così il ciclo di gioco è uno solo. */
export class Libero {
  readonly stato = 'corsa' as const; readonly conto = 0; tempo = 0; readonly penalita = 0; rientri = 0; readonly s = 0; lato = 0; readonly avanzamento = 0; /** nome della strada percorsa */ strada = '';
  private readonly celle = new Map<number, number[]>(); private sottosopra = 0; private attesa = 0; private buona: [number, number, number, number?];
  constructor(private readonly grafo: Grafo, readonly auto: Auto, public luogo: Luogo) {
    grafo.archi.forEach((a, i) => { if (CLASSI_AUTO.has(a.classe)) for (let q = grafo.punti[i]!, j = 0; j < q.length / 3; j++) { const k = this.cella(q[j * 3]!, q[j * 3 + 2]!), l = this.celle.get(k); if (l) l.push(i, j); else this.celle.set(k, [i, j]); } });
    this.buona = this.partenza(); this.ricomincia();
  }
  get totale(): number { return this.tempo; }
  private cella(x: number, z: number): number { return Math.floor(x / 32) * 4096 + Math.floor(z / 32); }
  private partenza(): [number, number, number] { const [, x, y, g] = this.luogo, a = (g * Math.PI) / 180; return [x, -y, Math.atan2(-Math.cos(a), Math.sin(a))]; }
  ricomincia(): void { this.tempo = 0; this.rientri = 0; this.sottosopra = 0; this.buona = this.partenza(); this.auto.colloca(...this.buona); this.attesa = 0; }
  /** Punto di strada più vicino: arco, campione, distanza. */
  vicina(x: number, z: number, y = NaN): { arco: number; j: number; d: number } | null {
    let m: { arco: number; j: number; d: number } | null = null; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = this.celle.get(this.cella(x + a * 32, z + b * 32)); if (l) for (let i = 0; i < l.length; i += 2) { const q = this.grafo.punti[l[i]!]!, j = l[i + 1]!, d = Math.hypot(q[j * 3]! - x, q[j * 3 + 2]! - z) + (Math.abs(q[j * 3 + 1]! - y) > 3.2 ? 12 : 0); if (!m || d < m.d) m = { arco: l[i]!, j, d }; } } return m;
  }
  rientra(): void { this.rientri++; this.sottosopra = 0; this.auto.colloca(...this.buona); }
  passo(k: Comandi): void {
    this.auto.passo(k); this.tempo += DT; this.sottosopra = this.auto.capovolta && this.auto.velocita < 3 ? this.sottosopra + DT : 0; if (this.sottosopra > 1.5) this.rientra(); if ((this.attesa -= DT) > 0) return; this.attesa = 0.25;
    const [x, y, z] = this.auto.p, v = this.vicina(x, z, y); if (!v) { this.lato = 99; return; } const a = this.grafo.archi[v.arco]!, q = this.grafo.punti[v.arco]!, w = this.grafo.larghezze[v.arco]![v.j]! / 20; this.lato = v.d > w + 1 ? v.d : 0; if (v.d > w + 0.5 || this.auto.capovolta) return;
    this.strada = a.nome >= 0 ? this.grafo.nomi[a.nome]! : ''; const i = Math.max(0, v.j - 1), n = Math.min(q.length / 3 - 1, v.j + 1), dx = q[n * 3]! - q[i * 3]!, dz = q[n * 3 + 2]! - q[i * 3 + 2]!, d = Math.atan2(-dx, -dz), verso = Math.cos(d - this.auto.direzione) < 0 ? Math.PI : 0; this.buona = [q[v.j * 3]!, q[v.j * 3 + 2]!, d + verso, q[v.j * 3 + 1]!]; // al centro della strada, nel verso di marcia
  }
}
/** Nome, x est, y nord, gradi da est in senso antiorario. */
export type Luogo = [nome: string, x: number, y: number, dir: number];
const CLASSI_AUTO = new Set(['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'primary_link', 'secondary_link', 'tertiary_link']);
