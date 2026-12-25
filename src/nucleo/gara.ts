/** Svolgimento di una tappa: conto alla rovescia, tempo, penalità, arrivo. Nessuna dipendenza dalla grafica. */
import { DT, type Auto, type Comandi } from './auto';
import type { Percorso } from './tappa';

export const PENALITA_RIENTRO = 5, PARTENZA = 6, ARRIVO = 4;
const FERMO: Comandi = { gas: 0, freno: 0, sterzo: 0, mano: 1 };
export class Gara {
  stato: 'conto' | 'corsa' | 'arrivo' = 'conto'; conto = 3; tempo = 0; penalita = 0; rientri = 0; s = PARTENZA; lato = 0; private sottosopra = 0;
  constructor(readonly percorso: Percorso, readonly auto: Auto) { this.ricomincia(); }
  get totale(): number { return this.tempo + this.penalita; }
  get avanzamento(): number { return Math.min(1, Math.max(0, (this.s - PARTENZA) / (this.percorso.lunghezza - ARRIVO - PARTENZA))); }
  ricomincia(): void { this.stato = 'conto'; this.conto = 3; this.tempo = 0; this.penalita = 0; this.rientri = 0; this.s = PARTENZA; this.sottosopra = 0; this.colloca(PARTENZA); }
  private colloca(s: number): void { const p = this.percorso.punto(s); this.auto.colloca(p.x, p.z, this.percorso.direzione(s)); }
  /** Riporta l'auto in strada nel punto più avanzato raggiunto lì vicino. */
  rientra(): void { if (this.stato !== 'corsa') return; this.penalita += PENALITA_RIENTRO; this.rientri++; this.s = Math.min(Math.max(PARTENZA, this.s), this.percorso.lunghezza - 8); this.colloca(this.s); this.sottosopra = 0; }
  passo(k: Comandi): void {
    if (this.stato === 'conto') { this.conto -= DT; this.auto.passo({ ...FERMO, gas: k.gas }); if (this.conto <= 0) this.stato = 'corsa'; return; }
    this.auto.passo(this.stato === 'arrivo' ? { gas: 0, freno: Math.abs(this.auto.vAvanti) > 1 ? 0.6 : 0, sterzo: k.sterzo, mano: Math.abs(this.auto.vAvanti) > 1 ? 0 : 1 } : k);
    if (this.stato !== 'corsa') return;
    this.tempo += DT; const q = this.percorso.proietta(this.auto.p[0], this.auto.p[2], this.s); if (Math.abs(q.lato) < 40) this.s = q.s; this.lato = q.lato;
    this.sottosopra = this.auto.capovolta && this.auto.velocita < 3 ? this.sottosopra + DT : 0; if (this.sottosopra > 1.5) this.rientra();
    if (this.s >= this.percorso.lunghezza - ARRIVO && Math.abs(q.lato) < 12) this.stato = 'arrivo';
  }
}
