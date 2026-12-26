/** Auto in sosta e insegne delle attività. Le auto stanno dove l'ortofoto del 2023 ne mostra una, con il suo colore; i modelli sono generici. */
import * as THREE from 'three';
import type { Insegna, Sosta } from '../nucleo/dettagli';
import { Costruttore } from './costruttore';

/** Tinte dell'indice `colore`, nell'ordine di strumenti/auto_foto.py. */
export const TINTE = [0xf1f1ee, 0xb9bdc2, 0x7d8288, 0x3b3e44, 0x23252a, 0xb03a30, 0x35588f, 0x6f9cc4, 0x4d6b50, 0xc9b48e, 0xd9a63a, 0x6d4a3a];
/** Profili a sezioni lungo l'auto, u in avanti: [u, y basso, y cintura, y tetto]; lunghezza unitaria. */
const TIPI = [
  { w: 1.68, cofano: 0.8, cintura: 0.92, tetto: 1.47, av: [0.24, 0.05], di: [-0.45, -0.38] }, // utilitaria
  { w: 1.8, cofano: 0.84, cintura: 0.95, tetto: 1.5, av: [0.22, 0.06], di: [-0.42, -0.3] }, // berlina
  { w: 1.86, cofano: 0.98, cintura: 1.1, tetto: 1.7, av: [0.25, 0.11], di: [-0.47, -0.42] }, // suv, familiare
  { w: 1.98, cofano: 1.15, cintura: 1.3, tetto: 2.25, av: [0.4, 0.27], di: [-0.495, -0.49] }, // furgone
] as const;
export const tipoAuto = (l: number, seme: number): number => (l > 5.1 ? 3 : l < 4.05 ? 0 : seme < 0.45 ? 2 : 1);
const VETRO = 0x4a5868, GOMMA = 0x1a1b1e;
export function modelloAuto(tipo: number, vicina: boolean): THREE.BufferGeometry {
  const t = TIPI[tipo]!, o = new Costruttore().posa(0, 0, 0), W = t.w / 2, b = 0.26, B = 0xffffff, p = (u: number, y: number, v: number): [number, number, number] => o.punto(u, y, v), S = 0.8, [a0, a1] = t.av, [d0, d1] = t.di;
  const fianco = [[-0.5, b], [-0.5, t.cintura - 0.04], [d0, t.cintura], [a0, t.cintura], [0.47, t.cofano - 0.1], [0.5, t.cofano - 0.3], [0.5, b]] as const;
  for (const s of [-1, 1]) for (let i = 1; i + 1 < fianco.length; i++) { const q = (k: number): [number, number, number] => p(fianco[k]![0], fianco[k]![1], s * W); if (s > 0) o.tri(q(0), q(i + 1), q(i), B); else o.tri(q(0), q(i), q(i + 1), B); }
  for (let i = 0; i + 1 < fianco.length; i++) { const [u, y] = fianco[i]!, [x, z] = fianco[i + 1]!; if (i === 2) continue; o.quad(p(u, y, -W), p(u, y, W), p(x, z, W), p(x, z, -W), i === 0 || i > 3 ? 0xe6e6e6 : B); }
  const T = t.tetto, cab = [p(d0, t.cintura, -W), p(d1, T, -W * S), p(a1, T, -W * S), p(a0, t.cintura, -W)], cbb = [p(d0, t.cintura, W), p(d1, T, W * S), p(a1, T, W * S), p(a0, t.cintura, W)] as const;
  o.quad(cab[1]!, cbb[1], cbb[2], cab[2]!, B); o.quad(cab[2]!, cbb[2], cbb[3], cab[3]!, VETRO); o.quad(cab[0]!, cbb[0], cbb[1], cab[1]!, VETRO); o.quad(cab[0]!, cab[1]!, cab[2]!, cab[3]!, VETRO); o.quad(cbb[3], cbb[2], cbb[1], cbb[0], VETRO);
  if (vicina) {
    for (const s of [-1, 1]) { const m = (a1 + d1) / 2, f = s * (W + 0.006), g = s * (W * S + 0.012); for (const u of tipo === 3 ? [a1 - 0.14, a1 - 0.15] : [m + 0.02]) o.quad(p(u - 0.012, t.cintura, f), p(u + 0.012, t.cintura, f), p(u + 0.01, T, g), p(u - 0.01, T, g), B); if (tipo === 3) o.quad(p(d0, t.cintura, f), p(a1 - 0.15, t.cintura, f), p(a1 - 0.15, T, g), p(d1, T, g), B); o.blocco(a0 - 0.03, t.cintura, s * (W + 0.07), 0.035, 0.12, 0.16, B); }
    for (const v of [-0.7, 0.7]) { o.blocco(0.496, t.cofano - 0.27, v * W, 0.012, 0.13, 0.34, 0xf6f2e0); o.blocco(-0.498, t.cintura - 0.25, v * W * 1.1, 0.01, 0.16, 0.26, 0xa8261c); } o.blocco(0.5, 0.42, 0, 0.004, 0.11, 0.5, 0xeef2f6); o.blocco(-0.5, 0.52, 0, 0.004, 0.11, 0.5, 0xeef2f6); o.blocco(0.499, t.cofano - 0.24, 0, 0.008, 0.09, W * 0.75, 0x2b2d31);
  }
  const n = vicina ? 10 : 5, R = tipo === 3 ? 0.34 : 0.32; for (const u of [-0.31, 0.32]) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, c = ((i + 1) / n) * 6.2832, L = 4.3, f = s * (W + 0.012), q = (e: number, r: number, v: number): [number, number, number] => p(u + (Math.cos(e) * r) / L, R + Math.sin(e) * r, v); o.tri(p(u, R, f), q(a, R, f), q(c, R, f), GOMMA); if (vicina) o.tri(p(u, R, f * 1.004), q(a, R * 0.6, f * 1.004), q(c, R * 0.6, f * 1.004), 0xa5a8ad); }
  return o.geometria();
}
export function soste(l: Sosta[], geo: THREE.BufferGeometry[], mat: THREE.Material): THREE.InstancedMesh[] {
  const o: THREE.InstancedMesh[] = [], m = new THREE.Matrix4(), u = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), c = new THREE.Color(), g: Sosta[][] = [[], [], [], []]; for (const t of l) g[tipoAuto(t.lungo, Math.abs(Math.sin(t.x * 12.9 + t.z * 7.7) * 437.5) % 1)]!.push(t);
  g.forEach((e, k) => { if (!e.length) return; const w = new THREE.InstancedMesh(geo[k]!, mat, e.length); w.userData['sosta'] = k; e.forEach((t, i) => { const L = Math.max(3.4, Math.min(6.4, t.lungo)); u.set(t.ax, t.beccheggio, t.az).normalize(); d.set(-t.az, t.rollio, t.ax).addScaledVector(u, -d.dot(u)).normalize(); m.makeBasis(u.clone().multiplyScalar(L), n.crossVectors(d, u), d).setPosition(t.x, t.y, t.z); w.setMatrixAt(i, m); w.setColorAt(i, c.set(TINTE[t.colore] ?? TINTE[1]!)); }); w.castShadow = true; w.receiveShadow = true; w.computeBoundingSphere(); o.push(w); }); return o;
}
const STILI: Record<string, [fondo: string, testo: string][]> = { grande: [['#2f3b52', '#fbf3e4'], ['#b8452f', '#fff6e6'], ['#f3ead9', '#33405a']], ponte: [['#f1f0ea', '#2f6fae']], banca: [['#24426b', '#f7f3ea'], ['#1f5c57', '#f7f3ea']], farmacia: [['#f7f5ee', '#1f8a4c']], bar: [['#f2e4c8', '#8e3b26'], ['#5b2f28', '#f6e6c6'], ['#38513f', '#f6ecd2']], negozio: [['#f5efe2', '#3a3d48'], ['#3d4657', '#f5efe2'], ['#c9803a', '#fff7e8'], ['#8d3f3a', '#fff3e2']] };
/** Insegne con il nome reale in un carattere neutro: nessun marchio riprodotto. Una sola immagine per settore. */
export function insegne(l: Insegna[], creaImmagine: () => HTMLCanvasElement = () => document.createElement('canvas')): THREE.Mesh | null {
  if (!l.length) return null; const R = 64, righe = Math.min(32, l.length), im = creaImmagine(), alto = 2 ** Math.ceil(Math.log2(righe * R)); im.width = 512; im.height = alto; const x = im.getContext('2d')!, v: number[] = [], uv: number[] = [], nn: number[] = [], k: number[] = []; x.textAlign = 'center'; x.textBaseline = 'middle';
  l.slice(0, righe).forEach((s, i) => {
    const st = STILI[s.tipo] ?? STILI['negozio']!, [fondo, testo] = s.tinte ?? st[s.nome.length % st.length]!, grande = s.tipo === 'grande', ponte = s.tipo === 'ponte', h = s.alta ?? (grande ? 1 : ponte ? 0.95 : s.tinte ? 0.74 : 0.62), croce = s.tipo === 'farmacia' ? 44 : 0; x.font = `700 38px "Avenir Next", Futura, "Century Gothic", system-ui, sans-serif`;
    const tw = Math.min(480, x.measureText(s.nome).width + 40 + croce), w = ponte ? s.largo : Math.min(Math.max(1.2, s.largo * 0.9), (tw / R) * h), px = Math.min(512, Math.max(80, tw)); x.fillStyle = fondo; x.fillRect(0, i * R, 512, R); x.fillStyle = testo; x.fillText(s.nome, px / 2 + croce / 2, i * R + R / 2 + 2, px - 30 - croce); if (croce) { x.fillRect(16, i * R + 26, 34, 12); x.fillRect(27, i * R + 15, 12, 34); }
    const rx = s.az, rz = -s.ax, P = (a: number, b: number, d: number): number[] => [s.x + (rx * a * w) / 2 + s.ax * d, s.y + b * h, s.z + (rz * a * w) / 2 + s.az * d], u1 = px / 512, V = 1 - (i * R) / alto, V0 = 1 - ((i + 1) * R) / alto, D = 0.1; // rx, rz: verso destra per chi guarda la facciata
    const f = (a: number[], b: number[], c: number[], d: number[], t: number[][], n: number[]): void => { for (const [q, e] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]] as [number[], number][]) { v.push(...q); uv.push(...t[e]!); nn.push(...n); k.push(1, 1, 1); } }, bordo = [[0.01, V - 0.02 / righe], [0.01, V - 0.02 / righe], [0.01, V - 0.02 / righe], [0.01, V - 0.02 / righe]];
    f(P(-1, 0, D), P(1, 0, D), P(1, 1, D), P(-1, 1, D), [[0, V0], [u1, V0], [u1, V], [0, V]], [s.ax, 0, s.az]); f(P(-1, 1, D), P(1, 1, D), P(1, 1, 0), P(-1, 1, 0), bordo, [0, 1, 0]); f(P(1, 0, D), P(1, 0, 0), P(1, 1, 0), P(1, 1, D), bordo, [rx, 0, rz]); f(P(-1, 0, 0), P(-1, 0, D), P(-1, 1, D), P(-1, 1, 0), bordo, [-rx, 0, -rz]); f(P(-1, 0, 0), P(1, 0, 0), P(1, 0, D), P(-1, 0, D), bordo, [0, -1, 0]);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
  const t = new THREE.CanvasTexture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); m.userData['insegna'] = true; m.receiveShadow = true; return m;
}
