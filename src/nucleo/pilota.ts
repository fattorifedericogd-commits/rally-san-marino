/** Pilota automatico: percorre una tappa per scovare buchi e ostacoli, e misura tempi credibili. */
import type { Auto, Comandi } from './auto';
import { FONDI } from './configAuto';
import { limita } from './mate';
import type { Percorso } from './tappa';

export class Pilota {
  readonly v: Float64Array; s = 0; lato = 0;
  constructor(private readonly p: Percorso, auto: Auto, foga = 0.62) {
    const n = p.n, ds = p.lunghezza / (n - 1), v = new Float64Array(n);
    const mu = (i: number): number => FONDI[p.fondo[i]!].picco * auto.cfg.aderenza * foga * (1 - auto.bagnato * (1 - FONDI[p.fondo[i]!].bagnato));
    for (let i = 0; i < n; i++) { const k = Math.max(Math.abs(p.curva[i]!), Math.abs(p.curva[Math.min(n - 1, i + 1)]!)); v[i] = Math.min(50, Math.sqrt((mu(i) * 9.81) / Math.max(k, 1e-4))); }
    for (let i = n - 2; i >= 0; i--) { const pend = (p.y[i + 1]! - p.y[i]!) / ds, a = Math.max(1, 9.81 * (mu(i) * 0.75 + pend)); v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * a * ds)); }
    this.v = v;
  }
  guida(a: Auto): Comandi {
    const q = this.p.proietta(a.p[0], a.p[2], this.s); this.s = q.s; this.lato = q.lato;
    const vel = Math.max(a.vAvanti, 0), m = this.p.punto(q.s + 3 + vel * 0.42), dx = m.x - a.p[0], dz = m.z - a.p[2], dir = a.direzione, l = Math.hypot(dx, dz) || 1;
    let e = Math.atan2(-dx, -dz) - dir; e = Math.atan2(Math.sin(e), Math.cos(e));
    const delta = Math.atan((2 * a.cfg.passo * Math.sin(e)) / l) * (1 + vel * vel * 0.0012) + 0.018 * limita(q.lato, -3, 3), fermo = Math.min(a.cfg.sterzoMax, (a.cfg.passo * 9.81 * 1.05) / Math.max(vel * vel, 1) + 0.19);
    const meta = Math.min(this.v[this.p.indice(q.s + vel * 0.12)]!, this.v[this.p.indice(q.s + 1)]!), dv = meta - a.vAvanti;
    return { sterzo: limita((delta * 1.1) / fermo, -1, 1), gas: dv > 0 ? limita(dv * 0.6, 0, 1) * limita(1.6 - 0.6 * Math.max(...a.ruote.map((r) => r.scorrimento)), 0.15, 1) : 0, freno: dv < -0.6 ? limita(-dv * 0.35, 0, 1) : 0, mano: 0 };
  }
}
