/** Impalcati, spalle, pile e parapetti dei ponti; pareti, soffitto, luci e portali delle gallerie. Misure da `Suolo.opere`, forme semplici: nessun dato descrive la struttura vera. */
import type { Ostacoli } from '../nucleo/ostacoli';
import { nuovoPunto, type Opera, type Suolo } from '../nucleo/suolo';
import { barra, type Costruttore, type Terna } from './costruttore';

const CEMENTO = 0xb8b3a8, CHIARO = 0xc9c4b8, OMBRA = 0x8f8a80, ACCIAIO = 0xb9b6ae, SCURO = 0x55585e, LUCE = 0xfff1c4, p = nuovoPunto();
interface Sezione { x: number; y: number; z: number; nx: number; nz: number; w: number; t: number }
function sezioni(o: Opera): Sezione[] {
  const n = o.x.length - 1; return Array.from(o.x, (x, i) => { const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = o.x[b]! - o.x[a]!, dz = o.z[b]! - o.z[a]!, l = Math.hypot(dx, dz) || 1; return { x, y: o.y[i]!, z: o.z[i]!, nx: -dz / l, nz: dx / l, w: o.semi[i]! + o.banchina, t: o.traverso[i]! }; });
}
/** Punto a `v` metri a destra dell'asse, `h` metri sopra il piano. */
const P = (s: Sezione, v: number, h: number): Terna => [s.x + s.nx * v, s.y + s.t * Math.max(-s.w, Math.min(s.w, v)) + h, s.z + s.nz * v];
export function ponti(o: Opera, suolo: Suolo, a: Costruttore, urti: Ostacoli | null): void { if (o.x.length > 1) (o.tipo === 'ponte' ? ponte : galleria)(o, sezioni(o), suolo, a, urti); }

function ponte(o: Opera, s: Sezione[], suolo: Suolo, a: Costruttore, urti: Ostacoli | null): void {
  const H = o.misura, n = s.length - 1; let lungo = 0; const passi = s.map((q, i) => (lungo += i ? Math.hypot(q.x - s[i - 1]!.x, q.z - s[i - 1]!.z) : 0));
  for (let i = 0; i < n; i++) {
    const A = s[i]!, B = s[i + 1]!, U = A.w + 0.45, V = B.w + 0.45; a.quad(P(A, -U, -0.03), P(A, U, -0.03), P(B, V, -0.03), P(B, -V, -0.03), CEMENTO); a.quad(P(A, U * 0.82, -H), P(A, -U * 0.82, -H), P(B, -V * 0.82, -H), P(B, V * 0.82, -H), OMBRA);
    for (const l of [-1, 1]) {
      const m = P(A, l * (U + 0.35), 0), altro = suolo.punto(m[0], m[2], p, m[1] + 0.5).bordo < -0.05 && Math.abs(p.h - m[1]) < 0.8, f = (h0: number, u0: number, v0: number, h1: number, u1: number, v1: number, c: number): void => { if (l > 0) a.quad(P(A, u0, h0), P(B, v0, h0), P(B, v1, h1), P(A, u1, h1), c); else a.quad(P(B, -v0, h0), P(A, -u0, h0), P(A, -u1, h1), P(B, -v1, h1), c); };
      f(-H, U * 0.82, V * 0.82, -H * 0.45, U, V, OMBRA); f(-H * 0.45, U, V, 0.16, U, V, CEMENTO); if (altro) continue; // accanto c'è l'altra carreggiata: in mezzo sta la barriera
      f(0.16, U, V, 0.16, U - 0.35, V - 0.35, CHIARO); f(0.16, U - 0.35, V - 0.35, -0.03, U - 0.35, V - 0.35, CEMENTO);
      const e = l * (U - 0.15), g = l * (V - 0.15); for (const h of [0.55, 0.85, 1.12]) barra(a, P(A, e, h), P(B, g, h), h > 1 ? 0.045 : 0.03, ACCIAIO); barra(a, P(A, e, 0.1), P(A, e, 1.12), 0.04, SCURO);
      const q = P(A, e, 0), r = P(B, g, 0); urti?.aggiungi({ tipo: 'parete', ax: q[0], az: q[2], bx: r[0], bz: r[2], y0: Math.min(q[1], r[1]) - 0.6, y1: Math.max(q[1], r[1]) + 1.1 });
    }
  }
  const suolo_ = (q: Sezione, v: number): number => suolo.terra(q.x + q.nx * v, q.z + q.nz * v, p).h;
  for (const [i, v] of [[0, 1], [n, -1]] as const) { if (!o.apre[i ? 1 : 0]) continue; const q = s[i]!, fx = q.nz * v, fz = -q.nx * v, g = Math.min(suolo_(q, 0), suolo_(q, q.w), suolo_(q, -q.w), suolo.terra(q.x + fx * 2.5, q.z + fz * 2.5, p).h) - q.y - 1.5; a.posa(q.x, q.y, q.z, fx, fz); a.blocco(0.5, g, 0, 1.2, -g - H * 0.5, q.w * 2 + 0.8, CEMENTO); }
  if (lungo > 30) { const k = Math.round(lungo / 24); for (let j = 1; j < k; j++) { const i = passi.findIndex((d) => d >= (lungo * j) / k), q = s[i]!, g = suolo_(q, 0); if (p.carreggiata < 1.2 || q.y - H - g < 1.5) continue; a.posa(q.x, g, q.z, q.nz, -q.nx); const alto = q.y - H - g; a.blocco(0, -1.5, 0, 1.1, alto + 1.5, Math.min(q.w * 1.2, 5), CEMENTO); a.blocco(0, alto - 0.7, 0, 1.5, 0.75, q.w * 1.7, CHIARO); urti?.aggiungi({ tipo: 'tronco', x: q.x, z: q.z, r: 1, y0: g - 1, y1: g + alto - 0.2 }); } }
}

function galleria(o: Opera, s: Sezione[], suolo: Suolo, a: Costruttore, urti: Ostacoli | null): void {
  const H = o.misura, n = s.length - 1, M = s.map((q) => { let d = Infinity; for (const e of suolo.opere) if (e !== o && e.tipo === 'galleria') for (let k = 0; k < e.x.length; k++) { const l = Math.hypot(e.x[k]! - q.x, e.z[k]! - q.z); if (l > 2.5) d = Math.min(d, l); } return Math.min(q.w + 0.3, Math.max(q.w - o.banchina + 0.1, d / 2 - 0.1)); }); let s0 = 0;
  for (let i = 0; i < n; i++) {
    const A = s[i]!, B = s[i + 1]!, U = M[i]!, V = M[i + 1]!; a.quad(P(A, -U, -0.03), P(A, U, -0.03), P(B, V, -0.03), P(B, -V, -0.03), OMBRA); a.quad(P(A, U, H), P(A, -U, H), P(B, -V, H), P(B, V, H), OMBRA);
    for (const l of [-1, 1]) { for (const [h0, h1, c] of [[-0.1, 1, SCURO], [1, 1.12, 0xe6dfd0], [1.12, H, CEMENTO]] as const) a.quad(P(A, l * U, h0), P(B, l * V, h0), P(B, l * V, h1), P(A, l * U, h1), c); const q = P(A, l * U, 0), r = P(B, l * V, 0); urti?.aggiungi({ tipo: 'parete', ax: q[0], az: q[2], bx: r[0], bz: r[2], y0: Math.min(q[1], r[1]) - 1, y1: Math.min(q[1], r[1]) + H - 0.3 }); }
    s0 += Math.hypot(B.x - A.x, B.z - A.z); if (s0 > 8) { s0 = 0; for (const l of [-1, 1]) { a.posa(A.x + A.nx * U * 0.55 * l, A.y, A.z + A.nz * U * 0.55 * l, A.nz, -A.nx); a.blocco(0, H - 0.14, 0, 1.3, 0.1, 0.22, LUCE); } }
  }
  for (const [i, v] of [[0, 1], [n, -1]] as const) { // portale: copre il taglio nel terreno disegnato
    if (!o.apre[i ? 1 : 0]) continue; const q = s[i]!, m = M[i]!, fx = q.nz * v, fz = -q.nx * v, L = q.w + 3.2, D = 4.4; let su = H + 0.7; for (const w of [-L, -m, 0, m, L]) for (const u of [2.4, D]) { suolo.terra(q.x + fx * u + q.nx * w, q.z + fz * u + q.nz * w, p); su = Math.max(su, Math.min(p.h - q.y, H + 5)); }
    const sotto = (w: number): number => Math.min(0, suolo.terra(q.x - fx + q.nx * w, q.z - fz + q.nz * w, p).h - q.y) - 1.2; a.posa(q.x, q.y, q.z, fx, fz);
    for (const l of [-1, 1]) { const b = sotto(L * l); a.blocco(D / 2, b, ((m + L) / 2) * l * v, D, su - b, L - m, CEMENTO); a.blocco(-0.12, H - 0.05, 0, 0.24, 0.35, m * 2 + 1.2, CHIARO); const r = (w: number): [number, number] => [q.x + q.nx * w * l, q.z + q.nz * w * l], [ax, az] = r(m), [bx, bz] = r(L); urti?.aggiungi({ tipo: 'parete', ax, az, bx, bz, y0: q.y - 1.5, y1: q.y + su }); }
    a.blocco(D / 2, H, 0, D, su - H, m * 2 + 0.1, CEMENTO); a.blocco(0.15, su - 0.02, 0, 0.3, 0.25, L * 2, CHIARO);
  }
}
