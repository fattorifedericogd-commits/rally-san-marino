/** Segnaletica a terra: strisce pedonali come a San Marino, linee di arresto, triangoli di precedenza, stalli, marciapiedi. Segue la superficie della strada. */
import type { Segno, Settore } from '../nucleo/dettagli';
import { nuovoPunto, type Suolo } from '../nucleo/suolo';
import { Costruttore, type Terna } from './costruttore';

const BIANCO = 0xf4efe6, AZZURRO = 0x3f8ccb, GIALLO = 0xe9ab35, SU = 0.05;
const pt = nuovoPunto(); let dove: Suolo;
type Dove = (u: number, v: number) => Terna;
function piano(o: Costruttore, f: Dove, u0: number, u1: number, v0: number, v1: number, col: number, passo = 1.2, ovunque = false): void { const n = Math.max(1, Math.ceil(Math.abs(u1 - u0) / passo)), m = Math.max(1, Math.ceil(Math.abs(v1 - v0) / 1.6)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, c = v0 + ((v1 - v0) * j) / m, d = v0 + ((v1 - v0) * (j + 1)) / m; const m_ = f((a + b) / 2, (c + d) / 2); if (ovunque || dove.punto(m_[0], m_[2], pt).carreggiata < 0.35) o.quad(f(a, c), f(b, c), f(b, d), f(a, d), col); } }
/** Misure lette sulle ortofoto: passo delle bande 1 m, bande di 3 m, fascia azzurra che sporge 0,8 m per parte. */
function striscia(o: Costruttore, s: Segno, suolo: Suolo): void {
  const f: Dove = (u, v) => { const k = u + v * s.obliqua, x = s.x + s.ax * k - s.az * v, z = s.z + s.az * k + s.ax * v; return [x, suolo.quota(x, z) + SU, z]; }, w = s.semi - 0.12, n = Math.max(2, Math.round(w * 2)), p = (w * 2) / (n - 0.0), banda = s.tipo === 'gialla' ? GIALLO : BIANCO;
  for (let i = 0; i < n; i++) { const a = -w + i * p, b = a + p * 0.25, c = a + p * 0.75, d = a + p; piano(o, f, -1.5, 1.5, b, c, banda); if (s.tipo === 'azzurra') { piano(o, f, -1.5, 1.5, a, b, AZZURRO); piano(o, f, -1.5, 1.5, c, d, AZZURRO); } if (s.tipo === 'dosso') { piano(o, f, -2.7, -1.65, b, c, GIALLO); piano(o, f, 1.65, 2.7, b, c, GIALLO); } }
  if (s.tipo === 'azzurra') { piano(o, f, -2.3, -1.5, -w, w, AZZURRO); piano(o, f, 1.5, 2.3, -w, w, AZZURRO); }
}
function arresto(o: Costruttore, s: Segno, suolo: Suolo): void {
  const f: Dove = (u, v) => { const x = s.x + s.ax * u - s.az * v, z = s.z + s.az * u + s.ax * v; return [x, suolo.quota(x, z) + SU, z]; }, v0 = s.unico ? -s.semi + 0.3 : 0.2, v1 = s.semi - 0.3; if (v1 - v0 < 1) return;
  if (s.tipo === 'stop') { piano(o, f, -0.25, 0.25, v0, v1, BIANCO); return; } const n = Math.floor((v1 - v0) / 0.75), p = (v1 - v0) / n; for (let i = 0; i < n; i++) { const a = v0 + i * p; o.tri(f(0.35, a + 0.1), f(0.35, a + p - 0.1), f(-0.4, a + p / 2), BIANCO); }
}
export function segnaletica(s: Settore, suolo: Suolo): Costruttore {
  dove = suolo; const o = new Costruttore(); for (const t of s.segni) if (t.tipo === 'stop' || t.tipo === 'precedenza') arresto(o, t, suolo); else striscia(o, t, suolo);
  for (const [a, b, c, d] of s.stalli as [number, number, number, number][]) { const l = Math.hypot(c - a, d - b) || 1, ux = (c - a) / l, uz = (d - b) / l, f: Dove = (u, v) => { const x = a + ux * u - uz * v, z = b + uz * u + ux * v; return [x, suolo.quota(x, z) + 0.09, z]; }; piano(o, f, 0, l, -0.06, 0.06, BIANCO, 1.6, true); }
  return o;
}
/** Marciapiede ribassato: cordolo chiaro e piano, 6 cm sopra la strada. */
export function marciapiedi(s: Settore, o: Costruttore): void {
  const H = 0.07; for (const q of s.marciapiedi) { const p = (i: number, h: number): Terna => [q[i * 3]!, q[i * 3 + 1]! + h, q[i * 3 + 2]!], m = (i: number, j: number, t: number, h: number): Terna => { const a = p(i, h), b = p(j, h); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
    const su = (a: Terna, b: Terna, c: Terna, d: Terna, col: number): void => { const y = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]); if (y < 0) o.quad(a, b, c, d, col); else o.quad(d, c, b, a, col); };
    su(p(0, H), p(1, H), m(1, 2, 0.12, H), m(0, 3, 0.12, H), 0xd9d3c8); su(m(0, 3, 0.12, H), m(1, 2, 0.12, H), p(2, H), p(3, H), 0xb3a79c); for (const [i, j] of [[0, 1], [2, 3]] as const) { o.quad(p(i, -0.25), p(j, -0.25), p(j, H), p(i, H), 0xc9c2b6); o.quad(p(j, -0.25), p(i, -0.25), p(i, H), p(j, H), 0xc9c2b6); } }
}
