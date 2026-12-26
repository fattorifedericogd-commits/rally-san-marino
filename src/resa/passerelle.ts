/** Barriere della superstrada e le due passerelle pedonali che la scavalcano: il ponte di confine di Dogana e quello a traliccio di Serravalle. */
import type { Barriera } from '../nucleo/dettagli';
import type { Suolo } from '../nucleo/suolo';
import { barra, type Costruttore, type Terna } from './costruttore';

const BIANCO = 0xf0efe9, GRIGIO = 0x9aa0a6, ACCIAIO = 0xb9b6ae, CEMENTO = 0xb8b3a8, SCURO = 0x55585e;
/** Tratto di spartitraffico: profilo in cemento oppure doppia lama d'acciaio su montanti. */
export function barriera(o: Costruttore, b: Barriera): void {
  const [ax, ay, az, bx, by, bz] = b.punti as [number, number, number, number, number, number], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, P = (e: number, y: number, d: number): Terna => (e ? [bx + nx * d, by + y, bz + nz * d] : [ax + nx * d, ay + y, az + nz * d]);
  const fascia = (y0: number, d0: number, y1: number, d1: number, col: number): void => { for (const s of [-1, 1]) if (s > 0) o.quad(P(0, y0, d0), P(1, y0, d0), P(1, y1, d1), P(0, y1, d1), col); else o.quad(P(1, y0, -d0), P(0, y0, -d0), P(0, y1, -d1), P(1, y1, -d1), col); };
  if (b.tipo === 'newjersey') { fascia(-0.2, 0.3, 0.12, 0.3, CEMENTO); fascia(0.12, 0.3, 0.38, 0.14, CEMENTO); fascia(0.38, 0.14, 1, 0.08, CEMENTO); o.quad(P(0, 1, 0.08), P(1, 1, 0.08), P(1, 1, -0.08), P(0, 1, -0.08), 0xc9c4b8); return; }
  const D = b.tipo === 'guardrail' ? 0.06 : 0.27; for (const [y, h, c] of [[0.5, 0.1, ACCIAIO], [0.6, 0.06, 0x8f8b83], [0.66, 0.1, ACCIAIO]] as const) fascia(y, y === 0.6 ? D - 0.05 : D, y + h, y === 0.6 ? D - 0.05 : D, c); o.quad(P(0, 0.76, D), P(1, 0.76, D), P(1, 0.76, D - 0.09), P(0, 0.76, D - 0.09), ACCIAIO); o.quad(P(0, 0.76, 0.09 - D), P(1, 0.76, 0.09 - D), P(1, 0.76, -D), P(0, 0.76, -D), ACCIAIO);
  o.posa(ax, ay, az, (bx - ax) / l, (bz - az) / l); for (const v of D > 0.1 ? [-0.16, 0.16] : [0]) o.blocco(0, -0.3, v, 0.08, 1.02, 0.07, SCURO);
}
export function passerella(o: Costruttore, tipo: string, q: number[], suolo: Suolo): void {
  const [ax, az, bx, bz] = q as [number, number, number, number], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; let y = -Infinity; for (let i = 0; i <= 12; i++) y = Math.max(y, suolo.quota(ax + ((bx - ax) * i) / 12, az + ((bz - az) * i) / 12));
  const confine = tipo === 'ponte_confine', H = y + (confine ? 5.3 : 5.6), freccia = confine ? 0.55 : 1.5, W = confine ? 1.1 : 1.5, arco = (t: number): number => H + freccia * 4 * t * (1 - t), P = (t: number, dy: number, v: number): Terna => [ax + ux * L * t - uz * v, arco(t) + dy, az + uz * L * t + ux * v], N = confine ? 14 : 20;
  for (let i = 0; i < N; i++) {
    const t = i / N, s = (i + 1) / N; o.quad(P(t, 0, -W), P(s, 0, -W), P(s, 0, W), P(t, 0, W), 0x8e8a82); o.quad(P(t, -0.3, W), P(s, -0.3, W), P(s, -0.3, -W), P(t, -0.3, -W), confine ? 0xc9c8c2 : 0x7d838a);
    for (const v of [-1, 1]) { const V = W * v, f = (c: number, y0: number, y1: number, d: number): void => { const a = P(t, y0, V + v * d), b = P(s, y0, V + v * d), e = P(s, y1, V + v * d), g = P(t, y1, V + v * d); o.quad(a, b, e, g, c); o.quad(b, a, g, e, c); };
      if (confine) { f(BIANCO, -0.35, 1.05, 0); barra(o, P(t, 1.08, V), P(s, 1.08, V), 0.06, BIANCO); barra(o, P(t, -0.35, V), P(s, -0.62, V * 0.4), 0.04, GRIGIO); barra(o, P(t, 1.05, V), P(t, 2.1, V * 0.9), 0.025, GRIGIO); }
      else { barra(o, P(t, -0.15, V), P(s, -0.15, V), 0.16, GRIGIO); barra(o, P(t, 2.25, V), P(s, 2.25, V), 0.09, GRIGIO); barra(o, P(t, -0.1, V), P(s, 2.2, V), 0.05, 0x868c93); barra(o, P(t, 2.2, V), P(s, -0.1, V), 0.05, 0x868c93); barra(o, P(t, 0, V), P(t, 2.25, V), 0.045, GRIGIO); } }
    if (!confine) barra(o, P(t, 2.25, -W), P(t, 2.25, W), 0.05, GRIGIO);
  }
  const giu = (t: number): number => suolo.quota(ax + ux * L * t, az + uz * L * t);
  if (!confine) { for (const t of [0, 1]) { const g = giu(t); o.posa(ax + ux * L * t, g, az + uz * L * t, ux, uz); o.blocco(t ? 1.1 : -1.1, -1, 0, 3, H - g + 0.7, 4, CEMENTO); o.blocco(t ? 1.1 : -1.1, H - g - 0.3, 0, 3.3, 0.25, 4.3, 0xa7a298); } return; }
  // pila bianca verso Dogana e torre a traliccio con scala a chiocciola dall'altra parte; altezza della torre stimata dalle foto
  const g0 = giu(0), g1 = giu(1), T = 27; o.posa(ax, g0, az, ux, uz); o.blocco(-0.9, -1, 0, 2, H - g0 + 2.6, 2.6, BIANCO); o.blocco(-0.9, H - g0 + 1.6, 0, 2.02, 0.12, 2.62, 0xd8d6ce); o.posa(bx + ux * 1.8, g1, bz + uz * 1.8, ux, uz); const R = (h: number): number => 1.35 * (1 - (h / T) * 0.72), S = 9;
  for (let i = 0; i < S; i++) { const h = (i / S) * T, k = ((i + 1) / S) * T, a = R(h), b = R(k), c: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; c.forEach(([u, v], j) => { const [u2, v2] = c[(j + 1) % 4]!; barra(o, o.punto(u * a, h, v * a), o.punto(u * b, k, v * b), 0.1, BIANCO); barra(o, o.punto(u * b, k, v * b), o.punto(u2 * b, k, v2 * b), 0.05, BIANCO); barra(o, o.punto(u * a, h, v * a), o.punto(u2 * b, k, v2 * b), 0.045, BIANCO); }); }
  const top = o.punto(0, T - 0.5, 0); barra(o, top, o.punto(0, T + 3, 0), 0.05, GRIGIO); for (const t of [0.02, 0.25, 0.5, 0.75]) for (const v of [-1, 1]) barra(o, top, P(t, 1.1, W * v), 0.03, SCURO);
  const giri = H - g1, n = Math.round(giri / 0.2); for (let i = 0; i < n; i++) { const a = i * 0.36, b = a + 0.36, h = i * 0.2; const f = (r: number, e: number, y2: number): Terna => o.punto(Math.cos(e) * r + 0.2, y2, Math.sin(e) * r); o.quad(f(1.5, a, h), f(1.5, b, h), f(2.6, b, h), f(2.6, a, h), 0xdad9d3); o.quad(f(2.6, a, h - 0.1), f(2.6, b, h + 0.1), f(2.6, b, h + 0.3), f(2.6, a, h + 0.1), BIANCO); barra(o, f(2.6, a, h + 1), f(2.6, b, h + 1.2), 0.03, BIANCO); if (i % 2) barra(o, f(2.6, a, h), f(2.6, a, h + 1), 0.02, BIANCO); }
}
