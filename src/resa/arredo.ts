/** Arredo dei luoghi: pali, tralicci e cavi, fermate, distributori, semafori, monumenti, treno, rotonde. Tutto disegnato qui, con le posizioni di `dettagli.json`. */
import { barriera, passerella } from './passerelle';
import type { Cosa, Fili, Rotonda, Segno, Settore } from '../nucleo/dettagli';
import type { Suolo } from '../nucleo/suolo';
import { barra, Costruttore, type Terna } from './costruttore';
import { PALETTE } from './palette';

const ACCIAIO = 0x9a9ea6, SCURO = 0x3a3d45, BIANCO = 0xf4efe6, ROSSO = 0xc23b2c, BLU = 0x2f6fae, MARMO = 0xeee6d8, PIETRA = 0xc9b79c, BRONZO = 0x5f6b58, CORTEN = 0x9a4f2c, LEGNO = 0x8a6a4c, VERDE = 0x5f7a3a;
const poligono = (n: number, r: number, y: number, fase = 0): [number, number][] => Array.from({ length: n }, (_, i) => { const a = fase + (i / n) * 6.2832; return [Math.sin(a) * r, y + Math.cos(a) * r]; });
/** Cartello su palo, rivolto verso chi arriva (direzione u). */
function cartello(o: Costruttore, tipo: 'stop' | 'precedenza', u: number, v: number): void {
  o.cilindro(u, 0, v, 0.03, 2.55, ACCIAIO, 5); const s = (p: [number, number][]): [number, number][] => p.map(([a, b]) => [a + v, b]);
  if (tipo === 'stop') { o.lastra(s(poligono(8, 0.42, 2.45, 0.3927)), u + 0.04, BIANCO); o.lastra(s(poligono(8, 0.38, 2.45, 0.3927)), u + 0.055, ROSSO, 0.035); o.lastra(s([[-0.25, 2.36], [0.25, 2.36], [0.25, 2.54], [-0.25, 2.54]]), u + 0.065, BIANCO, 0.035); }
  else { o.lastra(s(poligono(3, 0.52, 2.4, Math.PI)), u + 0.04, ROSSO); o.lastra(s(poligono(3, 0.33, 2.4, Math.PI)), u + 0.055, BIANCO, 0.035); }
}
const DISEGNI: Record<string, (o: Costruttore, c: Cosa) => void> = {
  palo: (o) => { o.cilindro(0, 0, 0, 0.14, 8, 0xa3978a, 6, 0.09); o.blocco(0, 7.5, 0, 0.08, 0.08, 1.3, SCURO); for (const v of [-0.55, 0, 0.55]) o.cilindro(0, 7.58, v, 0.04, 0.14, BIANCO, 4); },
  traliccio: (o) => { const H = 21, q = (y: number, i: number): Terna => { const r = 1.35 * (1 - y / H) + 0.22; return o.punto(i === 0 || i === 3 ? -r : r, y, i < 2 ? -r : r); }; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; barra(o, q(-0.5, i), q(H, i), 0.06, ACCIAIO); for (let k = 0; k < 6; k++) barra(o, q((k * H) / 6, k & 1 ? i : j), q(((k + 1) * H) / 6, k & 1 ? j : i), 0.03, ACCIAIO); } for (const y of [15.5, 18, 20.5]) { barra(o, o.punto(0, y, -2.7), o.punto(0, y, 2.7), 0.07, ACCIAIO); for (const v of [-2.6, 2.6]) o.cilindro(0, y - 0.8, v, 0.06, 0.75, 0x6f8a86, 5); } },
  antenna: (o) => { o.cilindro(0, 0, 0, 0.35, 23, ACCIAIO, 8, 0.16); for (const y of [18, 21]) for (let i = 0; i < 3; i++) { const a = i * 2.094; o.blocco(Math.cos(a) * 0.5, y, Math.sin(a) * 0.5, 0.22, 1.8, 0.22, BIANCO); } o.blocco(1.2, 0, 0, 1.6, 2, 1.2, 0xc9c2b6); },
  lampione_doppio: (o) => { o.cilindro(0, 0, 0, 0.1, 9, 0xa3a8ae, 6, 0.06); o.blocco(0, 8.95, 0, 0.09, 0.07, 3.1, 0xa3a8ae); for (const v of [-1.75, 1.75]) { o.blocco(0, 8.93, v, 0.34, 0.12, 0.95, 0x5a5f67); o.blocco(0, 8.9, v, 0.26, 0.04, 0.7, 0xffe9b8); } },
  lampione: (o) => { o.cilindro(0, 0, 0, 0.08, 7, SCURO, 6, 0.05); barra(o, o.punto(0, 6.95, 0), o.punto(1.1, 7.2, 0), 0.035, SCURO); o.blocco(1.25, 7.12, 0, 0.6, 0.1, 0.24, SCURO); o.blocco(1.25, 7.08, 0, 0.5, 0.04, 0.18, 0xffe9b8); },
  fermata: (o) => { o.cilindro(0, 0, 0, 0.035, 2.75, ACCIAIO, 5); o.blocco(0, 2.05, 0, 0.05, 0.66, 0.5, BLU); o.blocco(0, 2.35, 0, 0.06, 0.28, 0.34, BIANCO); o.blocco(0, 1.2, 0, 0.05, 0.6, 0.36, BIANCO); },
  fermata_tetto: (o) => { const v = 1.7; for (const s of [-v, v]) { o.blocco(-0.75, 0, s, 0.08, 2.4, 0.08, SCURO); o.blocco(0.45, 0, s, 0.08, 2.4, 0.08, SCURO); o.blocco(-0.15, 0.35, s, 1.1, 1.75, 0.03, 0x9db4b8); } o.blocco(-0.78, 0.35, 0, 0.03, 1.75, v * 2, 0x9db4b8); o.blocco(-0.1, 2.4, 0, 1.75, 0.12, v * 2 + 0.3, 0x4c5a68); o.blocco(-0.5, 0.42, 0, 0.4, 0.06, 2.6, LEGNO); for (const s of [-1, 1]) o.blocco(-0.5, 0, s, 0.3, 0.42, 0.06, SCURO); },
  panchina: (o) => { o.blocco(0, 0.42, 0, 0.45, 0.06, 1.7, LEGNO); o.blocco(-0.22, 0.55, 0, 0.05, 0.35, 1.7, LEGNO); for (const s of [-0.7, 0.7]) o.blocco(-0.02, 0, s, 0.4, 0.42, 0.07, SCURO); },
  fontanella: (o) => { o.blocco(0, 0, 0, 0.34, 1.05, 0.34, 0x47564c, 0.8); o.palla(0, 1.1, 0, 0.15, 0x47564c); o.blocco(0.3, 0, 0, 0.4, 0.25, 0.42, PIETRA); }, // cestino dell'arredo pubblico sammarinese: cilindro beige con coperchio conico d'acciaio
  cestino: (o) => { o.cilindro(0, 0, 0, 0.25, 0.92, 0xcdbb95, 9); o.cilindro(0, 0.92, 0, 0.27, 0.2, 0xb9bcc0, 9, 0.02); o.blocco(0.235, 0.74, 0, 0.05, 0.12, 0.26, 0x2c2a28); },
  cassonetti: (o) => { [0xd9b23a, 0x3f6ea8, 0x5c8f78].forEach((c, i) => { const v = (i - 1) * 1.75; o.blocco(0, 0.18, v, 1.05, 1.05, 1.5, 0x7fa894, 1.06); o.blocco(0, 1.24, v, 1.12, 0.13, 1.6, c, 0.86); for (const k of [-0.62, 0.62]) { o.blocco(0.56, 0.4, v + k, 0.03, 0.62, 0.13, BIANCO); o.blocco(0.565, 0.58, v + k, 0.03, 0.22, 0.13, 0xb8322a); o.blocco(0, 0, v + k, 0.8, 0.18, 0.12, SCURO); } }); },
  campana: (o) => { o.cilindro(0, 0.05, 0, 0.72, 1.15, 0x2f7d4f, 10, 0.62); o.cilindro(0, 1.2, 0, 0.62, 0.4, 0x2f7d4f, 10, 0.2); o.cilindro(0.63, 1.0, 0, 0.13, 0.16, 0x1d2a22, 6); },
  armadietto: (o) => { o.blocco(0, 0, 0, 0.36, 0.14, 0.66, PIETRA); o.blocco(0, 0.14, 0, 0.32, 1.18, 0.6, 0xc4c5bf); o.blocco(0, 1.32, 0, 0.38, 0.06, 0.66, 0xa9aaa4); }, posta: (o) => { o.blocco(0, 0, 0, 0.1, 0.8, 0.1, SCURO); o.blocco(0, 0.75, 0, 0.32, 0.62, 0.46, BLU); o.blocco(0.165, 1.12, 0, 0.01, 0.05, 0.3, BIANCO); },
  sbarra: (o) => { o.blocco(0, 0, 0, 0.3, 1.05, 0.3, 0xe0a23a); for (let i = 0; i < 6; i++) o.blocco(0, 0.92, 0.3 + i * 0.5, 0.06, 0.1, 0.5, i & 1 ? ROSSO : BIANCO); },
  autovelox: (o) => { o.blocco(0, 0, 0, 0.55, 1.5, 0.55, 0xe08a2c); o.blocco(0, 1.5, 0, 0.6, 0.35, 0.6, 0xe08a2c, 0.75); for (const y of [0.95, 1.25]) o.blocco(0.28, y, 0, 0.02, 0.18, 0.3, SCURO); },
  semaforo: (o) => { o.cilindro(0, 0, 0, 0.07, 3.5, SCURO, 6); o.blocco(0.12, 2.5, 0, 0.24, 0.98, 0.32, 0x23262b); [0xe04a34, 0x5a4a22, 0x24452f].forEach((c, i) => o.lastra(poligono(8, 0.115, 3.3 - i * 0.3), 0.21, c)); },
  busto: (o) => { o.blocco(0, 0, 0, 0.6, 0.2, 0.6, PIETRA); o.blocco(0, 0.2, 0, 0.42, 1.15, 0.42, MARMO, 0.9); o.blocco(0, 1.35, 0, 0.26, 0.24, 0.42, BRONZO, 0.6); o.palla(0, 1.72, 0, 0.15, BRONZO, 1.25); },
  statua: (o) => { o.blocco(0, 0, 0, 1.1, 0.25, 1.1, PIETRA); o.blocco(0, 0.25, 0, 0.75, 0.95, 0.75, MARMO, 0.92); o.blocco(0, 1.2, 0, 0.42, 1.1, 0.5, BRONZO, 0.75); o.blocco(0, 1.95, 0, 0.3, 0.45, 0.6, BRONZO, 0.6); o.palla(0, 2.55, 0, 0.15, BRONZO, 1.2); },
  stele: (o) => { o.blocco(0, 0, 0, 0.9, 0.22, 1.3, PIETRA); o.blocco(0, 0.22, 0, 0.28, 1.9, 0.9, MARMO, 0.88); o.blocco(0.13, 1.1, 0, 0.04, 0.5, 0.55, 0xa09482); },
  fontana: (o) => { o.cilindro(0, 0, 0, 1.15, 0.55, PIETRA, 10); o.cilindro(0, 0.5, 0, 0.98, 0.06, 0x7fa5ae, 10); o.cilindro(0, 0.5, 0, 0.2, 0.9, MARMO, 7, 0.14); o.cilindro(0, 1.35, 0, 0.2, 0.18, MARMO, 8, 0.5); },
  /** Marmo bianco, corona con le tre torri, un braccio teso in avanti e la bandiera nell'altra mano. Altezza stimata. */
  liberta: (o) => { o.blocco(0, 0, 0, 2.6, 0.3, 2.6, PIETRA); o.blocco(0, 0.3, 0, 2, 0.35, 2, MARMO); o.blocco(0, 0.65, 0, 1.25, 1.75, 1.25, MARMO, 0.9); o.blocco(0, 2.4, 0, 1.4, 0.18, 1.4, MARMO); o.blocco(0, 2.58, 0, 0.72, 1.25, 0.82, MARMO, 0.62); o.blocco(0.03, 3.8, 0, 0.42, 0.62, 0.58, MARMO, 1.1); o.palla(0.03, 4.66, 0, 0.17, MARMO, 1.2); for (const v of [-0.11, 0, 0.11]) o.blocco(0.03, 4.8, v, 0.08, v ? 0.17 : 0.23, 0.07, MARMO); barra(o, o.punto(0.05, 4.3, 0.28), o.punto(0.85, 4.45, 0.42), 0.07, MARMO); barra(o, o.punto(0.05, 4.3, -0.28), o.punto(0.12, 3.75, -0.5), 0.07, MARMO); barra(o, o.punto(0.12, 2.6, -0.52), o.punto(0.12, 5.6, -0.52), 0.03, MARMO); o.blocco(-0.22, 4.75, -0.52, 0.65, 0.7, 0.06, MARMO); },
  /** Treno bianco azzurro della ferrovia Rimini-San Marino: azzurro sotto, bianco sopra. */
  vagone: (o, c) => {
    const L = c.nome ? 11.4 : 6.4, W = 2.3, n = Math.round(L / 1.25); o.blocco(0, 0.45, 0, L - 0.6, 0.45, W - 0.5, SCURO); o.blocco(0, 0.9, 0, L, 1.05, W, 0x3f7fb5); o.blocco(0, 1.95, 0, L, 1.05, W, BIANCO); o.blocco(0, 3, 0, L + 0.1, 0.3, W + 0.1, 0x8e9296, 0.86);
    for (let i = 0; i < n; i++) { const u = -L / 2 + (L * (i + 0.5)) / n; for (const s of [-1, 1]) o.blocco(u, 2.08, (s * W) / 2, (L / n) * 0.62, 0.72, 0.05, 0x3a4b58); } for (const s of [-1, 1]) { for (const v of [-0.6, 0.6]) o.blocco((s * L) / 2, 2.08, v, 0.05, 0.72, 0.7, 0x3a4b58); for (const f of L > 8 ? [0.38, 0.24] : [0.3]) for (const v of [-0.6, 0.6]) o.blocco(s * L * f, 0.12, v, 0.8, 0.8, 0.12, 0x55565b); o.blocco(0, 0, s * 0.6, L + 1.5, 0.14, 0.08, 0x7a5a48); }
    if (c.nome) { barra(o, o.punto(-0.8, 3.3, 0), o.punto(0.2, 4.1, 0), 0.05, SCURO); barra(o, o.punto(0.2, 4.1, 0), o.punto(-0.5, 4.8, 0), 0.05, SCURO); barra(o, o.punto(-0.5, 4.8, -0.6), o.punto(-0.5, 4.8, 0.6), 0.04, SCURO); }
  },
};
function filo(o: Costruttore, f: Fili): void {
  const [ax, ay, az, bx, by, bz] = f.punti as [number, number, number, number, number, number], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, n = Math.max(2, Math.min(10, Math.round(l / 14))), giu = f.tipo === 'funivia' ? l * 0.03 : Math.min(3.5, l * l * 0.00035 + 0.15);
  for (const [d, su] of f.tipo === 'cavi' ? [[-2.6, 0], [2.6, 0], [-2.6, -2.5], [2.6, -2.5]] : f.tipo === 'funivia' ? [[-3, 0], [3, 0]] : [[-0.55, 0], [0, 0], [0.55, 0]]) { const p = (t: number): Terna => [ax + (bx - ax) * t + nx * d!, ay + (by - ay) * t + su! - 4 * giu * t * (1 - t), az + (bz - az) * t + nz * d!], s = f.tipo === 'cavi_bassi' ? 0.018 : 0.03; for (let i = 0; i < n; i++) { const a = p(i / n), b = p((i + 1) / n), g = (q: Terna, h: number, v: number): Terna => [q[0] + nx * h, q[1] + v, q[2] + nz * h]; for (const [h, v] of [[s, 0], [0, s]] as const) { o.quad(g(a, -h, -v), g(b, -h, -v), g(b, h, v), g(a, h, v), 0x4a4650); o.quad(g(a, h, v), g(b, h, v), g(b, -h, -v), g(a, -h, -v), 0x4a4650); } } }
}
const tinta = (s: string): number => parseInt(s, 16);
/** Opere viste solo dall'alto: volumi semplici con l'ingombro misurato. Quelle descritte da una fonte sono in docs/luoghi.md. */
const OPERE: Record<string, (o: Costruttore) => void> = {
  sagome: (o) => { for (const [v, h, c] of [[-1.5, 2.4, 0xb8553a], [-0.5, 2.8, 0x4f7f94], [0.5, 2.6, 0xd9a13c], [1.5, 2.3, 0x6b7f4a]] as const) { o.blocco(v * 0.15, 0, v, 0.16, h * 0.76, 0.6, c, 0.75); o.palla(v * 0.15, h - 0.25, v, 0.24, c, 1.1); } },
  lastra: (o) => { o.blocco(0, 0, 0, 1.2, 0.3, 3.2, PIETRA); o.blocco(0, 0.3, 0, 0.35, 2.3, 2.6, 0xb8b2a8, 0.95); }, pergola: (o) => { for (const v of [-1.6, 1.6]) for (const u of [-1.2, 1.2]) o.blocco(u, 0, v, 0.14, 2.4, 0.14, LEGNO); for (let i = -3; i <= 3; i++) o.blocco(0, 2.4, i * 0.6, 3.2, 0.14, 0.1, LEGNO); },
  /** «Ombre», albero stilizzato in acciaio corten alto circa 3 m, rotonda dei Tavolucci. */
  albero: (o) => { o.cilindro(0, 0, 0, 1.6, 0.12, PIETRA, 12); o.cilindro(0, 0.1, 0, 0.17, 1.5, CORTEN, 6, 0.12); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28, r = 1.05 + (i % 2) * 0.25; barra(o, o.punto(0, 1.2 + (i % 3) * 0.2, 0), o.punto(Math.cos(a) * r, 2.5 + (i % 2) * 0.35, Math.sin(a) * r), 0.055, CORTEN); barra(o, o.punto(Math.cos(a) * r * 0.55, 2, Math.sin(a) * r * 0.55), o.punto(Math.cos(a + 0.5) * r * 0.9, 3, Math.sin(a + 0.5) * r * 0.9), 0.04, CORTEN); } },
  vortice: (o) => { let p: Terna | null = null; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 11, r = 2.4 * (1 - t) + 0.25, q = o.punto(Math.cos(a) * r, 0.25 + t * 3.2, Math.sin(a) * r); if (p) barra(o, p, q, 0.09, 0xb9bec4); p = q; } o.cilindro(0, 0, 0, 0.12, 3.3, ACCIAIO, 6); },
  matita: (o) => { const c = [0xd9482f, 0x3f7fb5, 0xe0ab35][Math.floor(Math.abs(o.punto(0, 0, 0)[0] * 3)) % 3]!; o.cilindro(0, 0, 0, 0.3, 3.4, c, 6); o.cilindro(0, 3.4, 0, 0.3, 0.6, 0xe2c08f, 6, 0.09); o.cilindro(0, 4, 0, 0.09, 0.18, c, 6, 0); },
  lampada: (o) => { o.cilindro(0, 0, 0, 0.7, 0.15, SCURO, 10); barra(o, o.punto(0, 0.1, 0), o.punto(-0.9, 2.2, 0), 0.07, SCURO); barra(o, o.punto(-0.9, 2.2, 0), o.punto(0.7, 3.5, 0), 0.07, SCURO); o.cilindro(0.9, 2.95, 0, 0.65, 0.6, SCURO, 9, 0.2); },
  cippo: (o) => { o.blocco(0, 0, 0, 0.9, 0.25, 0.9, PIETRA); o.blocco(0, 0.25, 0, 0.55, 1.5, 0.55, MARMO, 0.75); }, stele: (o) => { o.blocco(0, 0, 0, 1.4, 0.25, 1.4, PIETRA); o.blocco(0, 0.25, 0, 0.55, 2.7, 0.55, MARMO, 0.7); },
  /** Vecchia cabina della funivia, rotonda di Borgo Maggiore. */
  cabina: (o) => { o.blocco(0, 0.35, 0, 3.2, 0.95, 1.9, 0x3f7fb5); o.blocco(0, 1.3, 0, 3.2, 0.95, 1.9, 0x415260, 0.97); for (const u of [-1.55, -0.5, 0.5, 1.55]) for (const v of [-0.94, 0.94]) o.blocco(u, 1.3, v, 0.1, 0.95, 0.06, BIANCO); o.blocco(0, 2.25, 0, 3.25, 0.18, 1.95, BIANCO, 0.9); barra(o, o.punto(0, 2.4, 0), o.punto(0, 4.1, 0), 0.08, SCURO); o.blocco(0, 4.1, 0, 2, 0.16, 0.25, SCURO); for (const u of [-1, 1]) o.blocco(u, 0, 0, 0.25, 0.35, 1.7, 0x8a8a88); },
  argano: (o) => { o.blocco(0, 0, 0, 1.6, 0.3, 1.2, 0x8a8a88); o.cilindro(0, 0.3, 0, 0.75, 0.25, 0xc9462f, 12); o.cilindro(0, 0.3, 0, 0.12, 0.8, SCURO, 6); },
  cavallo: (o) => { o.blocco(0, 0, 0, 2.4, 0.7, 1.1, PIETRA); for (const u of [-0.65, 0.6]) for (const v of [-0.2, 0.2]) o.blocco(u, 0.7, v, 0.16, 0.95, 0.15, BRONZO, 0.8); o.blocco(0, 1.55, 0, 1.6, 0.62, 0.55, BRONZO, 0.85); barra(o, o.punto(0.65, 2, 0), o.punto(1.15, 2.8, 0), 0.19, BRONZO); o.blocco(1.35, 2.65, 0, 0.62, 0.28, 0.24, BRONZO, 0.8); barra(o, o.punto(-0.8, 2.05, 0), o.punto(-1.15, 1.2, 0), 0.07, BRONZO); },
};
function rotonda(o: Costruttore, r: Rotonda, suolo: Suolo, terra: Costruttore): void {
  const X = r.x + r.cx, Z = -(r.y + r.cy), N = 32, q = (x: number, z: number, d: number): Terna => [x, suolo.quota(x, z) + d, z], c = (i: number, R: number, d: number): Terna => { const a = (i / N) * 6.2832; return q(X + Math.cos(a) * R, Z + Math.sin(a) * R, d); };
  const anello = (R0: number, d0: number, R1: number, d1: number, col: number, su = o): void => { for (let i = 0; i < N; i++) su.quad(c(i, R0, d0), c(i, R1, d1), c(i + 1, R1, d1), c(i + 1, R0, d0), col); };
  if (r.sormonto > r.isola) { anello(r.sormonto + 0.3, 0.05, r.sormonto, 0.05, BIANCO, terra); const m = (r.sormonto + r.isola) / 2; anello(r.sormonto, 0.05, m, 0.1, 0xc0a294, terra); anello(m, 0.1, r.isola, 0.14, 0xc0a294, terra); }
  anello(r.isola, 0.05, r.isola - 0.02, 0.24, 0xe2dccf); anello(r.isola - 0.02, 0.24, r.isola - 0.28, 0.24, 0xe2dccf);
  const S = 0.26, base = tinta(r.base), R = r.isola - 0.28; for (let k = 0; k < 4; k++) anello((R * (4 - k)) / 4, S - 0.02 + k * 0.05, (R * (3 - k)) / 4, S - 0.02 + (k + 1) * 0.05, base); // colmo leggero
  const alza = (x: number, y: number): number => S + 0.03 + 0.2 * Math.max(0, 1 - Math.hypot(x - r.cx, y - r.cy) / R);
  let k = 0; for (const f of r.forme) { const su = 0.012 * (k++ % 5); switch (f[0]) {
    case 'disco': { const [, x, y, R0, col] = f, n = 14, p = (i: number): Terna => { const a = (i / n) * 6.2832, u = x + Math.cos(a) * R0, v = y - Math.sin(a) * R0; return q(r.x + u, -(r.y + v), alza(u, v) + su); }; for (let i = 0; i < n; i++) o.tri(q(r.x + x, -(r.y + y), alza(x, y) + su + 0.02), p(i + 1), p(i), tinta(col)); break; }
    case 'poli': { const [, col, h, p] = f, n = p.length / 2; let ar = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += p[i * 2]! * p[j * 2 + 1]! - p[j * 2]! * p[i * 2 + 1]!; } const g = (i: number, d: number): Terna => { const j = ar > 0 ? i % n : (n - (i % n)) % n, u = p[j * 2]!, v = p[j * 2 + 1]!; return q(r.x + u, -(r.y + v), alza(u, v) + su + d); }, xy = Array.from({ length: n }, (_, i) => g(i, h)); for (const [a, b, e] of orecchie(xy)) o.tri(xy[a]!, xy[b]!, xy[e]!, tinta(col)); if (h) for (let i = 0; i < n; i++) o.quad(g(i, -0.1), g(i + 1, -0.1), g(i + 1, h), g(i, h), tinta(col)); break; }
    case 'opera': { const [, t, x, y, dir] = f, a = (dir * Math.PI) / 180, e = r.x + x, z = -(r.y + y); OPERE[t]?.(o.posa(e, suolo.quota(e, z) + alza(x, y) - 0.05, z, Math.cos(a), -Math.sin(a))); break; }
    default: { const [t, x, y, h] = f, e = r.x + x, z = -(r.y + y); o.posa(e, suolo.quota(e, z) + alza(x, y) - 0.05, z); if (t === 'cespuglio') o.palla(0, h * 0.4, 0, h * 0.6, VERDE, 0.9); else if (t === 'cipresso') o.cilindro(0, 0.2, 0, h * 0.14, h, 0x35523a, 7, 0); else if (t === 'latifoglia') { o.cilindro(0, 0, 0, 0.16, h * 0.5, PALETTE.tronco, 6); o.palla(0, h * 0.68, 0, h * 0.34, 0xe07f2c); } else { o.cilindro(0, 0, 0, 0.2, h, ACCIAIO, 8, 0.1); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.4; o.blocco(Math.cos(a) * 0.7, h - 0.2, Math.sin(a) * 0.7, 0.55, 0.2, 0.55, SCURO); } } }
  } }
}
/** Triangoli di un poligono semplice antiorario visto da nord-est, con il taglio delle orecchie. */
function orecchie(p: Terna[]): [number, number, number][] {
  const v = p.map((_, i) => i), o: [number, number, number][] = [], ar = (a: Terna, b: Terna, c: Terna): number => (b[0] - a[0]) * -(c[2] - a[2]) + (b[2] - a[2]) * (c[0] - a[0]); let giri = 0;
  while (v.length > 3 && giri++ < 400) { let ok = false; for (let i = 0; i < v.length; i++) { const a = v[(i + v.length - 1) % v.length]!, b = v[i]!, c = v[(i + 1) % v.length]!; if (ar(p[a]!, p[b]!, p[c]!) <= 1e-6 || v.some((k) => k !== a && k !== b && k !== c && ar(p[a]!, p[b]!, p[k]!) > 0 && ar(p[b]!, p[c]!, p[k]!) > 0 && ar(p[c]!, p[a]!, p[k]!) > 0)) continue; o.push([a, b, c]); v.splice(i, 1); ok = true; break; } if (!ok) break; }
  if (v.length === 3) o.push([v[0]!, v[1]!, v[2]!]); return o;
}
function parapetto(o: Costruttore, q: number[]): void { const p = (i: number, h: number): Terna => [q[i * 3]!, q[i * 3 + 1]! + h, q[i * 3 + 2]!]; barra(o, p(0, 0.05), p(1, 0.05), 0.16, 0xbdb5a8); barra(o, p(0, 0.98), p(1, 0.98), 0.05, ACCIAIO); barra(o, p(0, 0.62), p(1, 0.62), 0.03, ACCIAIO); barra(o, p(0, 0), p(0, 1), 0.045, ACCIAIO); }
/** Isola spartitraffico: cordolo bianco e interno pavimentato o a prato, come nella foto. */
function isola(o: Costruttore, [col, ...p]: [string, ...number[]], suolo: Suolo): void {
  const n = p.length / 2, g = (i: number, d: number): Terna => { const j = i % n, x = p[j * 2]! / 10, z = -p[j * 2 + 1]! / 10; return [x, suolo.quota(x, z) + d, z]; }; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2]! / 10 / n; cz -= p[i * 2 + 1]! / 10 / n; }
  const alto = Array.from({ length: n }, (_, i) => g(i, 0.2)), dentro = alto.map(([x, , z]): Terna => { const l = Math.hypot(cx - x, cz - z) || 1, t = Math.min(0.3, 0.25 / l), u = x + (cx - x) * t, w = z + (cz - z) * t; return [u, suolo.quota(u, w) + 0.23, w]; });
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.quad(g(i, -0.3), g(j, -0.3), alto[j]!, alto[i]!, 0xe2dccf); o.quad(alto[i]!, alto[j]!, dentro[j]!, dentro[i]!, 0xf0ebe0); } for (const [a, b, c] of orecchie(dentro)) o.tri(dentro[a]!, dentro[b]!, dentro[c]!, tinta(col));
}
export function* arredo(s: Settore, suolo: Suolo, o: Costruttore, terra: Costruttore): Generator<void, void> {
  for (const [i, c] of s.cose.entries()) { DISEGNI[c.tipo]?.(o.posa(c.x, c.y, c.z, c.ax, c.az), c); if (i % 12 === 11) yield; }
  for (const t of s.segni) if (!t.vero && (t.tipo === 'stop' || t.tipo === 'precedenza')) { const [x, z] = fuori(t, suolo); cartello(o.posa(x, suolo.quota(x, z), z, -t.ax, -t.az), t.tipo, 0, 0); }
  yield; for (const f of s.fili) filo(o, f); for (const q of s.parapetti) parapetto(o, q); for (const q of s.barriere) barriera(o, q); for (const q of s.ponti) passerella(o, q.tipo, q.punti, suolo); yield; for (const r of s.rotonde) { rotonda(o, r, suolo, terra); yield; } for (const q of s.isole) { isola(o, q, suolo); yield; }
}
const fuori = (t: Segno, suolo: Suolo): [number, number] => suolo.fuori(t.x - t.az * (t.semi + 0.5), t.z + t.ax * (t.semi + 0.5), 0.35);
