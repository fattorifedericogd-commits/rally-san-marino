/** Modelli originali delle auto: scocca a sezioni, abitacolo con vetri, cerchi, fari, livrea. Nessun riferimento a marchi. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Auto } from '../nucleo/auto';

type P = [number, number, number];
/** Sezione: ascissa dall'avantreno (a) o dal retrotreno (p), larghezza relativa, quota del cofano, bombatura. */
type Sezione = ['a' | 'p', number, number, number, number];
interface Modello {
  sezioni: Sezione[]; fondo: number; /** abitacolo: base parabrezza, tetto davanti, tetto dietro, base lunotto; quota tetto; larghezza base e tetto */ vetri: [number, number, number, number]; tetto: number; largVetri: [number, number]; quotaVetri: number;
  corpo: number; fascia: number; fiancata: number; tettoCol: number; strisce: number; cerchio: number; numero: string; fari: 'tondi' | 'quadri' | 'doppi'; paraurti: number | null; passaruota: number; ala: 'nessuna' | 'coda' | 'becco' | 'grande'; extra: number; presa: boolean; vetro2: boolean;
}
const MODELLI: Record<string, Modello> = {
  lepre: { sezioni: [['a', -0.56, 0.8, 0.5, 0.02], ['a', -0.5, 0.92, 0.66, 0.05], ['a', -0.2, 1, 0.76, 0.06], ['a', 0.5, 1, 0.82, 0.05], ['p', -0.6, 1, 0.84, 0.03], ['p', 0.12, 1, 0.83, 0.02], ['p', 0.42, 0.94, 0.78, 0.02], ['p', 0.48, 0.86, 0.6, 0]], fondo: 0.2, vetri: [0.42, 0.86, 1.86, 2.36], tetto: 1.33, largVetri: [0.93, 0.76], quotaVetri: 0.83, corpo: 0xc8342a, fascia: 0xfbf1df, fiancata: 0xb52c24, tettoCol: 0xfbf1df, strisce: 0.2, cerchio: 0xf1e7d4, numero: '27', fari: 'tondi', paraurti: 0xd9d6cf, passaruota: 0, ala: 'nessuna', extra: 2, presa: false, vetro2: true },
  volpe: { sezioni: [['a', -0.72, 0.84, 0.46, 0], ['a', -0.68, 0.94, 0.58, 0.02], ['a', -0.2, 1, 0.68, 0.03], ['a', 0.55, 1, 0.78, 0.03], ['p', -0.7, 1, 0.82, 0.02], ['p', 0.1, 1, 0.84, 0.02], ['p', 0.56, 0.96, 0.86, 0.01], ['p', 0.66, 0.92, 0.6, 0]], fondo: 0.18, vetri: [0.62, 1.2, 1.94, 2.62], tetto: 1.26, largVetri: [0.92, 0.72], quotaVetri: 0.81, corpo: 0xf7f1e4, fascia: 0xe2662b, fiancata: 0x2b3a63, tettoCol: 0xf7f1e4, strisce: 0.26, cerchio: 0xe9b44a, numero: '14', fari: 'doppi', paraurti: 0x23252b, passaruota: 0.035, ala: 'coda', extra: 4, presa: false, vetro2: true },
  airone: { sezioni: [['a', -0.8, 0.88, 0.5, 0], ['a', -0.77, 0.96, 0.7, 0.01], ['a', -0.2, 1, 0.78, 0.02], ['a', 0.6, 1, 0.86, 0.02], ['p', -0.7, 1, 0.9, 0.01], ['p', 0.15, 1, 0.92, 0.01], ['p', 0.62, 0.98, 0.92, 0], ['p', 0.68, 0.94, 0.62, 0]], fondo: 0.18, vetri: [0.62, 1.2, 2.16, 2.78], tetto: 1.34, largVetri: [0.93, 0.76], quotaVetri: 0.89, corpo: 0x2b6a92, fascia: 0xf3c13f, fiancata: 0xf4ede0, tettoCol: 0x2b6a92, strisce: 0.3, cerchio: 0xf4ede0, numero: '8', fari: 'quadri', paraurti: 0x23252b, passaruota: 0.06, ala: 'becco', extra: 4, presa: false, vetro2: true },
  falco: { sezioni: [['a', -0.74, 0.9, 0.42, 0], ['a', -0.7, 0.97, 0.62, 0.01], ['a', -0.2, 1, 0.74, 0.03], ['a', 0.5, 1, 0.84, 0.03], ['p', -0.75, 1, 0.88, 0.02], ['p', 0.1, 1.02, 0.92, 0.01], ['p', 0.5, 1, 0.92, 0], ['p', 0.58, 0.96, 0.56, 0]], fondo: 0.15, vetri: [0.5, 1.04, 1.86, 2.5], tetto: 1.3, largVetri: [0.92, 0.74], quotaVetri: 0.87, corpo: 0xf0b429, fascia: 0x1f2329, fiancata: 0xf6efe1, tettoCol: 0xf0b429, strisce: 0.34, cerchio: 0xf6efe1, numero: '3', fari: 'quadri', paraurti: null, passaruota: 0.095, ala: 'grande', extra: 6, presa: true, vetro2: false },
};
class Pezzi { // triangoli colorati, sfaccettati
  v: number[] = []; k: number[] = []; private readonly c = new THREE.Color();
  tri(a: P, b: P, c: P, col: number): void { this.v.push(...a, ...b, ...c); this.c.set(col); for (let i = 0; i < 3; i++) this.k.push(this.c.r, this.c.g, this.c.b); }
  quad(a: P, b: P, c: P, d: P, col: number): void { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** quadrilatero visto da entrambi i lati del piano x = 0: aggiunge anche lo specchio */ doppio(a: P, b: P, c: P, d: P, col: number): void { this.quad(a, b, c, d, col); const s = (p: P): P => [-p[0], p[1], p[2]]; this.quad(s(d), s(c), s(b), s(a), col); }
  scatola(x: number, y: number, z: number, lx: number, ly: number, lz: number, col: number, inclina = 0): void { const g = new THREE.BoxGeometry(lx, ly, lz); if (inclina) g.rotateX(inclina); this.geo(g.translate(x, y, z), col); }
  geo(g: THREE.BufferGeometry, col: number): void { const n = g.index ? g.toNonIndexed() : g, p = n.getAttribute('position'); this.c.set(col); for (let i = 0; i < p.count; i++) { this.v.push(p.getX(i), p.getY(i), p.getZ(i)); this.k.push(this.c.r, this.c.g, this.c.b); } }
  geometria(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.k, 3)); g.computeVertexNormals(); return g; }
}
const NERO = 0x1d1f25, VETRO = 0x2a3444, GOMMA = 0x212126;
function costruisci(auto: Auto): { corpo: THREE.BufferGeometry; luci: THREE.BufferGeometry; stop: THREE.BufferGeometry; ruota: THREE.BufferGeometry; numeri: THREE.BufferGeometry } {
  const c = auto.cfg, m = MODELLI[c.id] ?? MODELLI['airone']!, o = new Pezzi(), luci = new Pezzi(), stop = new Pezzi(), g0 = -c.baricentro, za = -c.passo * (1 - c.pesoAnt), zp = c.passo * c.pesoAnt, W = c.carreggiata / 2 + (c.id === 'airone' ? 0.13 : 0.075), R = c.raggio;
  const sez = m.sezioni.map(([r, d, w, h, b]) => { const z = (r === 'a' ? za : zp) + d, x = W * w, y = g0 + h, f = g0 + m.fondo + (Math.abs(w - 1) > 0.1 ? 0.06 : 0), meta = f + (y - f) * 0.45; return { z, p: [[0, f], [x * 0.9, f], [x, f + 0.07], [x, meta], [x * 0.985, y - 0.07], [x * 0.93, y], [x * m.strisce, y + b], [0, y + b]] as [number, number][] }; });
  const tinte = [NERO, NERO, m.fiancata, m.corpo, m.corpo, m.corpo, m.fascia];
  for (let i = 0; i + 1 < sez.length; i++) for (let j = 0; j < 7; j++) { const A = sez[i]!, B = sez[i + 1]!, a = A.p[j]!, b = A.p[j + 1]!, d = B.p[j]!, e = B.p[j + 1]!; o.doppio([a[0], a[1], A.z], [b[0], b[1], A.z], [e[0], e[1], B.z], [d[0], d[1], B.z], tinte[j]!); }
  for (const s of [sez[0]!, sez[sez.length - 1]!]) for (let j = 1; j < 7; j++) { const a = s.p[j]!, b = s.p[j + 1]!; o.doppio([0, a[1], s.z], [a[0], a[1], s.z], [b[0], b[1], s.z], [0, b[1], s.z], m.corpo); }
  // abitacolo
  const [v0, v1, v2, v3] = m.vetri.map((v) => za + v) as [number, number, number, number], qb = g0 + m.quotaVetri, qt = g0 + m.tetto, wb = W * m.largVetri[0], wt = W * m.largVetri[1], b0: P = [wb, qb, v0], b3: P = [wb, qb, v3], t1: P = [wt, qt - 0.04, v1], t2: P = [wt, qt - 0.05, v2], cen = (p: P, y = 0): P => [0, p[1] + y, p[2]];
  o.doppio(t1, cen(t1, 0.05), cen(t2, 0.05), t2, m.tettoCol); o.doppio(b0, b3, t2, t1, m.corpo); o.doppio(cen(b0, 0.02), b0, t1, cen(t1, 0.05), m.corpo); o.doppio(b3, cen(b3, 0.02), cen(t2, 0.05), t2, m.corpo);
  const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], vetro = (a: P, b: P, d: P, e: P, i: number, n: P): void => { const f = (u: number, v: number): P => { const q = mix(mix(a, b, u), mix(e, d, u), v); return [q[0] + n[0], q[1] + n[1], q[2] + n[2]]; }; o.doppio(f(i, 0.1), f(1 - i, 0.1), f(1 - i, 0.9), f(i, 0.9), VETRO); };
  { const f = (s: number, z: number): void => { const [b, t] = s ? [b0, t1] : [b3, t2], e = 0.012 * z, A: P = [b[0] * 0.93, b[1] + 0.05, b[2] + e + (t[2] - b[2]) * 0.08], B: P = [t[0] * 0.92, t[1] - 0.02, t[2] + e - (t[2] - b[2]) * 0.06], A0: P = [0, A[1] + 0.02, A[2] + e], B0: P = [0, B[1] + 0.04, B[2] + e]; if (s) o.doppio(A0, A, B, B0, VETRO); else o.doppio(A, A0, B0, B, VETRO); }; f(1, -1); f(0, 1); }
  const mz = v1 + (v2 - v1) * (m.vetro2 ? 0.52 : 0.8), bm: P = [wb, qb, mz], tm: P = [wt, qt - 0.045, mz]; vetro(b0, bm, tm, t1, 0.07, [0.012, 0, 0]); vetro(bm, b3, t2, tm, 0.09, [0.012, 0, 0]);
  // passaruota: vano scuro, orlo, eventuale allargamento
  for (const z of [za, zp]) for (const s of [-1, 1]) {
    const x = s * (W + m.passaruota), y = g0 + R, r = R + 0.055, N = 14, pt = (i: number, q: number, dx = 0): P => { const a = -0.25 + (i / N) * (Math.PI + 0.5); return [x + s * dx, y + Math.sin(a) * q, z - Math.cos(a) * q]; };
    for (let i = 0; i < N; i++) { const f = 0.006 - m.passaruota, a = pt(i, r, f), b = pt(i + 1, r, f), d: P = [x + s * f, y - 0.05, z], q = pt(i, r + 0.05, 0.028), e = pt(i + 1, r + 0.05, 0.028), base = (p: P): P => [s * W * 0.985, p[1] + (p[1] > y ? 0.07 : 0), p[2]]; if (s > 0) { o.tri(d, b, a, NERO); o.quad(a, b, e, q, m.passaruota ? m.corpo : 0x8f8c86); if (m.passaruota) o.quad(q, e, base(e), base(q), m.corpo); } else { o.tri(d, a, b, NERO); o.quad(b, a, q, e, m.passaruota ? m.corpo : 0x8f8c86); if (m.passaruota) o.quad(e, q, base(q), base(e), m.corpo); } }
    if (z === zp) o.scatola(s * (W - 0.08), g0 + 0.2, z + R + 0.1, 0.2, 0.26, 0.02, m.fascia === m.corpo ? NERO : m.fascia);
  }
  const zd = sez[0]!.z, zr = sez[sez.length - 1]!.z, hd = g0 + m.sezioni[1]![3], hr = g0 + m.sezioni[m.sezioni.length - 2]![3], wd = W * m.sezioni[0]![2];
  // frontale
  o.scatola(0, hd - 0.13, zd - 0.012, wd * 1.05, 0.13, 0.05, NERO); for (let i = -2; i <= 2; i++) o.scatola((i * wd) / 5.4, hd - 0.13, zd - 0.04, 0.012, 0.12, 0.01, 0x8d9097);
  const faro = (x: number, y: number, r: number, z: number): void => { o.geo(new THREE.CylinderGeometry(r * 1.18, r * 1.18, 0.05, 14).rotateX(Math.PI / 2).translate(x, y, z), 0xc9ccd2); luci.geo(new THREE.CylinderGeometry(r, r, 0.03, 14).rotateX(Math.PI / 2).translate(x, y, z - 0.028), 0xfff1cf); };
  for (const s of [-1, 1]) { if (m.fari === 'quadri') { o.scatola(s * wd * 0.76, hd - 0.13, zd - 0.02, 0.3, 0.17, 0.05, 0x3a3d45); luci.scatola(s * wd * 0.76, hd - 0.13, zd - 0.05, 0.26, 0.13, 0.02, 0xfff1cf); } else { faro(s * wd * 0.8, hd - 0.12, m.fari === 'tondi' ? 0.105 : 0.08, zd - 0.03); if (m.fari === 'doppi') faro(s * wd * 0.53, hd - 0.12, 0.08, zd - 0.03); } luci.scatola(s * wd * 0.8, hd - 0.29, zd - 0.03, 0.16, 0.05, 0.03, 0xf09a30); }
  for (let i = 0; i < m.extra; i++) { const x = (i - (m.extra - 1) / 2) * (m.extra > 4 ? 0.2 : 0.25); if (m.extra === 6 && Math.abs(i - 2.5) > 2) continue; o.geo(new THREE.CylinderGeometry(0.1, 0.07, 0.09, 12).rotateX(-Math.PI / 2).translate(x, hd + 0.05, zd - 0.05), NERO); luci.geo(new THREE.CylinderGeometry(0.082, 0.082, 0.02, 12).rotateX(Math.PI / 2).translate(x, hd + 0.05, zd - 0.1), 0xfff6dc); }
  const par = m.paraurti; o.scatola(0, g0 + 0.33, zd - 0.03, W * 1.82, 0.1, 0.12, par ?? m.corpo); o.scatola(0, g0 + 0.36, zr + 0.03, W * 1.84, 0.12, 0.12, par ?? m.corpo); if (m.passaruota > 0.05) o.scatola(0, g0 + 0.17, zd + 0.02, W * 1.86, 0.05, 0.3, NERO);
  o.scatola(0, g0 + 0.36, zr + 0.1, 0.42, 0.1, 0.01, 0xf4efe6);
  // coda, scarico, luci
  for (const s of [-1, 1]) { o.scatola(s * W * 0.68, hr - 0.17, zr + 0.005, 0.36, 0.15, 0.03, NERO); stop.scatola(s * W * 0.72, hr - 0.17, zr + 0.022, 0.24, 0.1, 0.02, 0xffffff); luci.scatola(s * W * 0.5, hr - 0.17, zr + 0.022, 0.07, 0.1, 0.02, 0xf09a30); o.scatola(s * (wb + 0.09), qb + 0.09, v0 + 0.24, 0.13, 0.1, 0.08, m.corpo); o.scatola(s * (W + 0.004), (g0 + m.fondo + qb) / 2 + 0.08, v0 + 0.25, 0.012, 0.42, 0.012, 0x2b2d33); o.scatola(s * (W * 0.995 + 0.004), (g0 + m.fondo + qb) / 2 + 0.08, mz + 0.06, 0.012, 0.42, 0.012, 0x2b2d33); o.scatola(s * (W + 0.008), qb - 0.12, mz - 0.1, 0.02, 0.025, 0.12, 0x2b2d33); }
  o.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8).rotateX(Math.PI / 2).translate(-W * 0.55, g0 + 0.24, zr + 0.06), 0x77787d);
  o.scatola(0, qb + 0.035, v0 + 0.03, 0.6, 0.015, 0.02, NERO); // tergicristalli
  if (m.ala === 'coda') o.scatola(0, hr + 0.05, zr - 0.08, W * 1.8, 0.03, 0.24, m.corpo, -0.35); if (m.ala === 'becco') { o.scatola(0, hr + 0.12, zr - 0.1, W * 1.8, 0.035, 0.24, NERO, -0.18); for (const s of [-1, 1]) o.scatola(s * W * 0.84, hr + 0.06, zr - 0.1, 0.05, 0.12, 0.22, NERO); }
  if (m.ala === 'grande') { o.scatola(0, qt + 0.06, zr - 0.12, W * 1.94, 0.04, 0.38, m.corpo, -0.16); o.scatola(0, qt - 0.12, zr - 0.08, W * 1.8, 0.03, 0.22, NERO, -0.12); for (const s of [-1, 1]) o.scatola(s * W * 0.95, (hr + qt) / 2 + 0.04, zr - 0.1, 0.035, qt - hr + 0.16, 0.42, m.corpo); }
  if (m.presa) { o.scatola(0, qt + 0.06, v1 + 0.22, 0.5, 0.11, 0.42, m.corpo, 0.08); o.scatola(0, qt + 0.065, v1 + 0.005, 0.42, 0.07, 0.02, NERO); for (const s of [-1, 1]) { o.scatola(s * (W + 0.02), g0 + 0.62, zp - R - 0.2, 0.08, 0.26, 0.05, NERO); o.scatola(s * 0.24, g0 + 0.83, za + 0.28, 0.2, 0.02, 0.24, NERO, 0.12); } }
  if (c.id !== 'lepre') o.geo(new THREE.CylinderGeometry(0.006, 0.006, 0.42, 4).translate(0.2, qt + 0.2, v2 - 0.1), NERO);
  // ruota: spalla, canale, razze
  const w = new Pezzi(), L = 0.2; w.geo(new THREE.CylinderGeometry(R, R, L, 22).rotateZ(Math.PI / 2), GOMMA); for (const s of [-1, 1]) { w.geo(new THREE.CylinderGeometry(R * 0.68, R * 0.68, 0.008, 20).rotateZ(Math.PI / 2).translate((s * L) / 2, 0, 0), 0x34363d); w.geo(new THREE.TorusGeometry(R * 0.64, 0.02, 5, 20).rotateY(Math.PI / 2).translate(s * (L / 2 + 0.006), 0, 0), m.cerchio); w.geo(new THREE.CylinderGeometry(R * 0.2, R * 0.2, 0.03, 10).rotateZ(Math.PI / 2).translate(s * (L / 2 + 0.008), 0, 0), m.cerchio); const N = c.id === 'lepre' ? 4 : c.id === 'falco' ? 6 : 5; for (let i = 0; i < N; i++) w.geo(new THREE.BoxGeometry(0.022, R * 0.5, R * (N > 5 ? 0.13 : 0.2)).translate(0, R * 0.4, 0).rotateX((i / N) * 6.2832).translate(s * (L / 2 + 0.007), 0, 0), m.cerchio); }
  const num = [1, -1].map((s) => new THREE.CircleGeometry(0.185, 24).rotateY((s * Math.PI) / 2).translate(s * (W + 0.012), qb - 0.24, (v0 + mz) / 2 + 0.12));
  return { corpo: o.geometria(), luci: luci.geometria(), stop: stop.geometria(), ruota: w.geometria(), numeri: mergeGeometries(num)! };
}
export class AutoMesh {
  private readonly sporge: number;
  readonly radice = new THREE.Group(); private readonly ruote: THREE.Mesh[] = []; private readonly stop = new THREE.MeshBasicMaterial({ color: 0x8a1712 });
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly r = new THREE.Quaternion();
  constructor(private readonly auto: Auto) {
    this.sporge = MODELLI[auto.cfg.id]?.passaruota ?? 0; const g = costruisci(auto), lam = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), num = document.createElement('canvas'); num.width = num.height = 128; const c = num.getContext('2d')!; c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#1d1f25'; c.font = '800 84px "Avenir Next", Futura, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(MODELLI[auto.cfg.id]?.numero ?? '1', 64, 70); const t = new THREE.CanvasTexture(num); t.colorSpace = THREE.SRGBColorSpace;
    const corpo = new THREE.Mesh(g.corpo, lam); corpo.castShadow = true; corpo.receiveShadow = true; this.radice.add(corpo, new THREE.Mesh(g.luci, new THREE.MeshBasicMaterial({ vertexColors: true })), new THREE.Mesh(g.stop, this.stop), new THREE.Mesh(g.numeri, new THREE.MeshLambertMaterial({ map: t })));
    for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(g.ruota, lam); w.castShadow = true; this.ruote.push(w); this.radice.add(w); }
  }
  libera(): void { this.radice.traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); }
  /** t = frazione tra il passo di fisica precedente e l'attuale. */
  aggiorna(t: number, frena: boolean): void {
    const f = this.auto; this.radice.position.lerpVectors(this.a.fromArray(f.pPrec), this.b.fromArray(f.p), t); this.radice.quaternion.slerpQuaternions(this.q.fromArray(f.qPrec), this.r.fromArray(f.q), t);
    this.ruote.forEach((g, i) => { const [x, y, z] = f.attacco(i), r = f.ruote[i]!; g.position.set(x + Math.sign(x) * this.sporge, y + Math.min(r.corsa, f.cfg.escursione), z); g.rotation.set(-r.angolo % (Math.PI * 2), r.sterzo, 0, 'YXZ'); }); this.stop.color.set(frena ? 0xff4630 : 0x8a1712);
  }
}
