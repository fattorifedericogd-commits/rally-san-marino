/** Monumenti del centro modellati a mano: Porta San Francesco, Palazzo Pubblico, pronao della Basilica. Fonti e stime in docs/luoghi.md. */
import { PORTA, type Casa } from '../nucleo/paesaggio';
import type { Suolo } from '../nucleo/suolo';
import { Costruttore, type Terna } from './costruttore';

const PIETRA = 0xc9ad7c, CHIARA = 0xdccba6, SCURA = 0x2b2420, LEGNO = 0x4a3527, COPPO = 0xb5744f, BIANCO = 0xf1ece0, AZZURRO = 0x6fb1de;
type Q = [number, number];
/** Faccia verticale a quota u, con aperture ad arco acuto: [centro v, mezza larghezza, base, imposta]. */
function parete(o: Costruttore, u: number, v0: number, v1: number, y0: number, y1: number, archi: [number, number, number, number][], col: number, verso: number): void {
  const P = (v: number, y: number): Terna => o.punto(u, y, v), q = (a: Q, b: Q, c: Q, d: Q): void => { if (verso > 0) o.quad(P(...a), P(...b), P(...c), P(...d), col); else o.quad(P(...d), P(...c), P(...b), P(...a), col); }; let v = v0;
  for (const [c, w, b, m] of archi) {
    q([v, y0], [c - w, y0], [c - w, y1], [v, y1]); if (b > y0) q([c - w, y0], [c + w, y0], [c + w, b], [c - w, b]);
    const n = 6, alto = (t: number): number => m + acuto(t) * w; for (let i = 0; i < n * 2; i++) { const a = -1 + i / n, e = -1 + (i + 1) / n; q([c + a * w, alto(a)], [c + e * w, alto(e)], [c + e * w, y1], [c + a * w, y1]); } v = c + w;
  }
  q([v, y0], [v1, y0], [v1, y1], [v, y1]);
}
/** Altezza dell'arco acuto a sesto 1,25 per t da -1 a 1. */
const acuto = (t: number): number => Math.sqrt(Math.max(0, 1.25 * 1.25 - (Math.abs(t) + 0.25) ** 2));
/** Ghiera chiara attorno a un arco acuto. */
function ghiera(o: Costruttore, u: number, c: number, w: number, m: number, s: number, col: number): void {
  const n = 7, P = (t: number, k: number): Terna => o.punto(u, m + acuto(t) * w * k, c + t * w * k); for (let i = 0; i < n * 2; i++) { const a = -1 + i / n, b = -1 + (i + 1) / n; o.quad(P(a, 1), P(b, 1), P(b, 1 + s / w), P(a, 1 + s / w), col); }
}
/** Fondo scuro di una finestra ad arco. */
function vano(o: Costruttore, u: number, c: number, w: number, b: number, m: number, col: number): void { const n = 6, P = (v: number, y: number): Terna => o.punto(u, y, v); o.quad(P(c - w, b), P(c + w, b), P(c + w, m), P(c - w, m), col); for (let i = 0; i < n * 2; i++) { const a = -1 + i / n, e = -1 + (i + 1) / n; o.quad(P(c + a * w, m), P(c + e * w, m), P(c + e * w, m + acuto(e) * w), P(c + a * w, m + acuto(a) * w), col); } }
function bandiera(o: Costruttore, u: number, y: number, v: number): void { o.cilindro(u, y, v, 0.05, 3.4, 0xd8d8d8, 5); o.blocco(u + 0.05, y + 2.7, v + 0.7, 0.04, 0.6, 1.3, BIANCO); o.blocco(u + 0.05, y + 2.1, v + 0.7, 0.04, 0.6, 1.3, AZZURRO); }
/** Merli squadrati lungo un tratto. */
function merli(o: Costruttore, a: Q, b: Q, y: number, col: number): void { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 1.7)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; o.blocco(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, 0.9, 1.15, 0.9, col); } }

function porta(o: Costruttore, suolo: Suolo): void {
  const { x, z, ax, az, semi: S, arco: W } = PORTA, y = suolo.quota(x - ax * S, z - az * S), H = 11.4, m = 2.9; o.posa(x, y, z, ax, az);
  for (const [u, d] of [[-S, 1], [S, -1]] as const) { const su = d > 0 ? 0 : 2; parete(o, u, -S, S, -3, H - 1.5, [[0, W, -3, m + su]], PIETRA, d); ghiera(o, u - d * 0.04, 0, W, m + su, 0.5, CHIARA); }
  for (const v of [-S, S]) o.quad(o.punto(-S, -3, v), o.punto(S, -3, v), o.punto(S, H - 1.5, v), o.punto(-S, H - 1.5, v), PIETRA);
  for (const v of [-W, W]) o.quad(o.punto(-S, -3, v), o.punto(S, -1, v), o.punto(S, m + 2, v), o.punto(-S, m, v), 0x8d7750);
  for (let i = 0; i < 12; i++) { const a = -1 + i / 6, b = a + 1 / 6; o.quad(o.punto(-S, m + acuto(a) * W, a * W), o.punto(-S, m + acuto(b) * W, b * W), o.punto(S, m + 2 + acuto(b) * W, b * W), o.punto(S, m + 2 + acuto(a) * W, a * W), 0x6d5a3d); }
  for (let i = 0; i < 4; i++) { const n = 5, l = (S * 2) / (n * 2 - 1); for (let k = 0; k < n * 2 - 1; k++) { const t = -S + (k + 0.5) * l, [u, v] = [[-S + 0.3, t], [t, S - 0.3], [S - 0.3, t], [t, -S + 0.3]][i] as Q, lato = i % 2 === 0; o.blocco(u, H - 1.5, v, lato ? (k % 2 ? 0.3 : 0.6) : l, 1.5, lato ? l : k % 2 ? 0.3 : 0.6, k % 2 ? LEGNO : PIETRA); } }
  // tetto a padiglione con gronda sporgente e travi in legno
  const G = S + 0.95, c = o.punto(0, H + 2.1, 0), e = [[-G, -G], [G, -G], [G, G], [-G, G]].map(([u, v]) => o.punto(u!, H, v!)) as Terna[]; for (let i = 0; i < 4; i++) o.tri(e[(i + 1) % 4]!, e[i]!, c, COPPO); o.blocco(0, H - 0.14, 0, G * 2, 0.14, G * 2, LEGNO);
  // caditoia con stemma, finestra e bandiera sul fronte esterno
  o.blocco(-S - 0.45, 6.3, 0, 0.9, 1.5, 3.1, CHIARA); for (const v of [-1.35, -0.45, 0.45, 1.35]) o.blocco(-S - 0.35, 5.2, v, 0.7, 1.1, 0.34, CHIARA); o.blocco(-S - 0.95, 6.35, 0, 0.12, 1.3, 0.8, 0xbfae8a); o.blocco(-S - 0.03, 7.9, 0.2, 0.1, 1.3, 1.3, CHIARA); o.blocco(-S - 0.08, 8.05, 0.2, 0.08, 0.95, 0.8, SCURA); bandiera(o, -S - 0.8, 7.8, -0.5);
}

/** Palazzo Pubblico: pianta OSM, fronte sulla piazza a sud-est con tre arcate acute, torre dell'orologio a sinistra e arretrata, come si vede dall'ortofoto. */
function palazzo(o: Costruttore, suolo: Suolo, k: Casa): void {
  // spigoli del fronte: s sinistra del portico, d destra, viste dalla piazza
  const s: Q = [-1104.7, 337.6], d: Q = [-1098.4, 333.6], cx = (s[0] + d[0]) / 2, cz = (s[1] + d[1]) / 2, L = Math.hypot(d[0] - s[0], d[1] - s[1]), rx = (d[0] - s[0]) / L, rz = (d[1] - s[1]) / L, ax = -rz, az = rx, y = suolo.quota(cx - ax * 3, cz - az * 3), H = 13.5;
  o.posa(cx, y, cz, ax, az); const loc = (x: number, z: number): Q => [(x - cx) * ax + (z - cz) * az, -(x - cx) * az + (z - cz) * ax], p = Array.from({ length: k.pianta.length / 2 }, (_, i) => loc(k.pianta[i * 2]!, k.pianta[i * 2 + 1]!)), n = p.length, giu = Math.min(k.base - y, 0) - 1;
  let fronte = -1; for (let i = 0; i < n; i++) { const a = p[i]!, b = p[(i + 1) % n]!; if (Math.abs(a[0]) < 0.4 && Math.abs(b[0]) < 0.4) { fronte = i; continue; }
    o.quad(o.punto(a[0], giu, a[1]), o.punto(b[0], giu, b[1]), o.punto(b[0], H, b[1]), o.punto(a[0], H, a[1]), PIETRA); merli(o, a, b, H, PIETRA);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = Math.floor(l / 3.6); if (f < 2) continue; const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as const; let nx = -e[1], nz = e[0]; const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, bx = p.reduce((t, q) => t + q[0], 0) / n, bz = p.reduce((t, q) => t + q[1], 0) / n; if ((mx - bx) * nx + (mz - bz) * nz < 0) { nx = -nx; nz = -nz; }
    for (let j = 0; j < f; j++) for (const [h, r] of [[2, 1.5], [7.2, 2.6]] as const) { const t = ((j + 0.5) / f) * l, F = (q: number, w: number): Terna => o.punto(a[0] + e[0] * (t + q) + nx * 0.05, h + w, a[1] + e[1] * (t + q) + nz * 0.05); o.quad(F(-0.75, -0.15), F(0.75, -0.15), F(0.75, r + 0.2), F(-0.75, r + 0.2), CHIARA); const F2 = (q: number, w: number): Terna => o.punto(a[0] + e[0] * (t + q) + nx * 0.09, h + w, a[1] + e[1] * (t + q) + nz * 0.09); o.quad(F2(-0.5, 0), F2(0.5, 0), F2(0.5, r), F2(-0.5, r), SCURA); } }
  if (fronte < 0) return; const w = L / 2, g = L / 3, r = g / 2 - 0.42;
  parete(o, 0, -w, w, giu, H, [-g, 0, g].map((c): [number, number, number, number] => [c, r, 0, 2.7]), PIETRA, 1); for (const c of [-g, 0, g]) { ghiera(o, 0.04, c, r, 2.7, 0.24, CHIARA); vano(o, 0.05, c, r * 0.72, 6.9, 8.7, SCURA); ghiera(o, 0.07, c, r * 0.72, 8.7, 0.2, CHIARA); o.blocco(0.09, 6.9, c, 0.08, 1.9, 0.12, CHIARA); }
  o.quad(o.punto(-3, giu, -w), o.punto(-3, giu, w), o.punto(-3, 5, w), o.punto(-3, 5, -w), 0x7a6646); o.blocco(0.12, 5.6, 0, 0.3, 0.25, L, CHIARA); o.blocco(0.12, 11.6, 0, 0.3, 0.25, L, CHIARA); merli(o, [-0.45, -w], [-0.45, w], H, PIETRA);
  o.blocco(0.5, 5.75, 0, 1, 0.2, 2.6, CHIARA); o.blocco(0.95, 5.95, 0, 0.1, 0.9, 2.6, CHIARA); for (const c of [-g, 0, g]) o.blocco(0.06, 10.2, c, 0.12, 1, 0.8, BIANCO);
  // copertura piana
  const q = p.map(([a, b]) => o.punto(a, H - 0.05, b)); for (let i = 1; i + 1 < n; i++) o.tri(q[0]!, q[i]!, q[i + 1]!, 0xb9b1a0);
  // torre dell'orologio, sul lato sinistro e arretrata
  const [tu, tv] = [-6.2, w + 2.4], T = 21.5, a = 2.1; o.blocco(tu, 0, tv, a * 2, T, a * 2, PIETRA); o.blocco(tu, T - 0.3, tv, a * 2 + 0.7, 0.5, a * 2 + 0.7, CHIARA); for (const [A, B] of [[[tu + a, tv - a], [tu + a, tv + a]], [[tu - a, tv - a], [tu - a, tv + a]], [[tu - a, tv - a], [tu + a, tv - a]], [[tu - a, tv + a], [tu + a, tv + a]]] as [Q, Q][]) merli(o, A, B, T + 0.2, PIETRA);
  const disco = (u: number, R: number, col: number): void => { for (let i = 0; i < 16; i++) { const e = (i / 16) * 6.2832, f = ((i + 1) / 16) * 6.2832; o.tri(o.punto(u, T - 4, tv), o.punto(u, T - 4 + Math.sin(e) * R, tv + Math.cos(e) * R), o.punto(u, T - 4 + Math.sin(f) * R, tv + Math.cos(f) * R), col); } }; disco(tu + a + 0.05, 1.25, CHIARA); disco(tu + a + 0.09, 1.05, BIANCO); o.blocco(tu + a + 0.13, T - 4, tv, 0.04, 0.85, 0.1, SCURA); o.blocco(tu + a + 0.13, T - 4.05, tv + 0.3, 0.04, 0.1, 0.6, SCURA);
  vano(o, tu + a + 0.06, tv, 0.55, T - 8.4, T - 7.2, SCURA); bandiera(o, tu, T + 0.2, tv);
}

/** Pronao della Basilica: posizione e ingombro dalla pianta OSM, otto colonne (sei sul fronte, una per lato). */
function pronao(o: Costruttore, suolo: Suolo): void {
  const s: Q = [-1077.6, 309.1], d: Q = [-1066.5, 304.3], cx = (s[0] + d[0]) / 2, cz = (s[1] + d[1]) / 2, L = Math.hypot(d[0] - s[0], d[1] - s[1]), rx = (d[0] - s[0]) / L, rz = (d[1] - s[1]) / L, y = suolo.quota(cx, cz), P = 4.8, H = 8.2; o.posa(cx, y, cz, -rz, rx);
  for (let i = 0; i < 4; i++) o.blocco(-P / 2 + (4 - i) * 0.18, -1.2, 0, P + (4 - i) * 0.36, 1.2 + (i + 1) * 0.17, L + (4 - i) * 0.5, CHIARA);
  const B = 0.68, col = (u: number, v: number): void => { o.blocco(u, B, v, 1.05, 0.28, 1.05, CHIARA); o.cilindro(u, B + 0.28, v, 0.42, H - 1.9, 0xe2d3b2, 12, 0.36); o.cilindro(u, B + H - 1.62, v, 0.36, 0.75, CHIARA, 8, 0.58); o.blocco(u, B + H - 0.87, v, 1.12, 0.17, 1.12, CHIARA); };
  for (let i = 0; i < 6; i++) col(-0.6, -L / 2 + 0.6 + (i * (L - 1.2)) / 5); for (const v of [-L / 2 + 0.6, L / 2 - 0.6]) col(-2.75, v);
  const t = B + H - 0.7; o.blocco(-P / 2 + 0.1, t, 0, P + 0.2, 1.35, L + 0.1, 0xd8c59d); o.blocco(-P / 2 + 0.1, t + 1.35, 0, P + 0.8, 0.3, L + 0.7, CHIARA); o.blocco(-P / 2, t + 1.65, 0, P * 0.96, 0.7, L * 0.96, 0xd8c59d); o.blocco(0.22, t + 0.42, 0, 0.04, 0.46, L * 0.84, 0x9c8763);
}

export function monumenti(l: Casa[], o: Costruttore, suolo: Suolo): void { for (const c of l) if (c.modello === 'porta') porta(o, suolo); else if (c.modello === 'palazzo') palazzo(o, suolo, c); else if (c.modello === 'basilica') pronao(o, suolo); }
