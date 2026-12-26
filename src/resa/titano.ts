/**
 * Il Titano visto da lontano: bosco sulla cresta e sui versanti, le tre rocche, le mura.
 * Piante di torri e mura: OpenStreetMap. Altezze: Montale 17,68 m da fonte; Guaita, Cesta e mura stimate dalle proporzioni di fotografie, misurate contro le piante (docs/luoghi.md).
 */
import { Campi } from '../nucleo/campi';
import * as THREE from 'three';
import type { Dati } from '../nucleo/dati';
import { casuale } from '../nucleo/mate';
import { USO, varco, type UsoSuolo } from '../nucleo/paesaggio';
import { innesta } from './materiali';

type P3 = [number, number, number];
type Pianta = [number, number][];
export const TITANO = { x0: -1500, x1: 60, z0: 100, z1: 1540 };
const PIETRA = 0xc9b693, CHIARA = 0xd8c7a4, OMBRA = 0x8f7f66, ROCCIA = 0xc6b89f, COPPI = 0xa8765a, BUIO = 0x3b352f;

class Muratore {
  readonly v: number[] = []; readonly k: number[] = []; private readonly c = new THREE.Color();
  quad(a: P3, b: P3, c: P3, d: P3, col: number): void { this.c.set(col); for (const p of [a, b, c, a, c, d]) { this.v.push(...p); this.k.push(this.c.r, this.c.g, this.c.b); } }
  /** allargata attorno al centro */ scala(p: Pianta, f: number): Pianta { const x = p.reduce((s, q) => s + q[0], 0) / p.length, z = p.reduce((s, q) => s + q[1], 0) / p.length; return p.map((q) => [x + (q[0] - x) * f, z + (q[1] - z) * f]); }
  tronco(p: Pianta, q: Pianta, y0: number, y1: number, col: number, tappo = true): void { for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; this.quad([p[i]![0], y0, p[i]![1]], [p[j]![0], y0, p[j]![1]], [q[j]![0], y1, q[j]![1]], [q[i]![0], y1, q[i]![1]], col); } if (tappo) this.punta(q, y1, 0, OMBRA); }
  punta(p: Pianta, y: number, h: number, col: number): void { const x = p.reduce((s, q) => s + q[0], 0) / p.length, z = p.reduce((s, q) => s + q[1], 0) / p.length, m: P3 = [x, y + h, z]; for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; this.quad([p[i]![0], y, p[i]![1]], [p[j]![0], y, p[j]![1]], m, m, col); } }
  scatola(x: number, z: number, dx: number, dz: number, lungo: number, largo: number, y0: number, y1: number, col: number): void { const a = lungo / 2, b = largo / 2, p: Pianta = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, w]) => [x + dx * u! - dz * w!, z + dz * u! + dx * w!]); this.tronco(p, p, y0, y1, col); }
  /** merli lungo una linea, a quota costante o che segue il terreno */
  merli(p: Pianta, y: (x: number, z: number) => number, h: number, passo: number, chiusa: boolean): void {
    for (let i = 0; i + (chiusa ? 0 : 1) < p.length; i++) { const a = p[i]!, b = p[(i + 1) % p.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.8) continue; const n = Math.max(1, Math.round(L / passo)), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; for (let j = 0; j < n; j++) { const t = ((j + 0.5) / n) * L, x = a[0] + dx * t, z = a[1] + dz * t, q = y(x, z); this.scatola(x, z, dx, dz, (L / n) * 0.56, 0.5, q - 0.1, q + h, CHIARA); } }
  }
  /** torre: fusto, beccatelli che sporgono, parapetto merlato, tettuccio di coppi */
  torre(p: Pianta, y0: number, y1: number, sporto = 1.17, tetto = 2.2): void {
    const c = this.scala(p, sporto), a = y1 - 2.6, b = y1 - 1.8; this.tronco(p, p, y0, a, PIETRA, false); this.tronco(p, c, a, b, OMBRA, false); this.tronco(c, c, b, y1 - 0.9, CHIARA); this.merli(c, () => y1 - 0.9, 0.9, 1.35, true);
    if (tetto) { const q = this.scala(p, 0.72); this.tronco(q, q, y1 - 0.9, y1 + 0.5, PIETRA, false); this.punta(this.scala(p, 0.95), y1 + 0.5, tetto - 0.5, COPPI); }
    p.forEach((q, i) => { const r = p[(i + 1) % p.length]!, L = Math.hypot(r[0] - q[0], r[1] - q[1]); if (L < 2.4) return; const dx = (r[0] - q[0]) / L, dz = (r[1] - q[1]) / L; this.scatola((q[0] + r[0]) / 2, (q[1] + r[1]) / 2, dx, dz, 0.6, 0.16, a - 3.2, a - 2, BUIO); });
  }
  mesh(m: THREE.Material): THREE.Mesh { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.k, 3)); g.computeVertexNormals(); const w = new THREE.Mesh(g, m); w.matrixAutoUpdate = false; return w; }
}
const sposta = (x: number, z: number, p: number[][]): Pianta => p.map((q) => [x + q[0]!, z + q[1]!]);
const rett = (x: number, z: number, a: number, l: number, w: number): Pianta => { const c = Math.cos(a), s = Math.sin(a); return ([[-l, -w], [l, -w], [l, w], [-l, w]] as Pianta).map(([u, v]) => [x + (c * u - s * v) / 2, z + (s * u + c * v) / 2]); };

function rocche(quota: (x: number, z: number) => number, d: Dati): THREE.Mesh {
  const m = new Muratore(), bassa = (p: Pianta): number => Math.min(...p.map((q) => quota(q[0], q[1]))), alta = (p: Pianta): number => Math.max(...p.map((q) => quota(q[0], q[1])));
  const blocco = (p: Pianta, h: number, tetto: boolean, base = alta(p)): number => { const y = base + h; m.tronco(p, p, bassa(p) - 6, y, PIETRA); if (tetto) m.punta(m.scala(p, 1.1), y, 1.7, COPPI); else m.merli(p, () => y, 0.9, 1.6, true); return y; };
  /** roccia viva sotto le mura, come si vede nelle foto: affiora solo dove il versante scende */
  const sperone = (p: Pianta, y: number, h: number): void => { const n = 3; let a = m.scala(p, 1.1); for (let i = 0; i < n; i++) { const f = 1.16 + i * 0.13, b = m.scala(p, f).map((q, j): [number, number] => { const s = Math.sin(j * 12.9 + i * 78.2) * 43758.5, e = (s - Math.floor(s) - 0.5) * 2.6; return [q[0] + e, q[1] - e * 0.7]; }); m.tronco(b, a, y - (h * (i + 1)) / n, y - (h * i) / n, i % 2 ? ROCCIA : 0xb8aa92, i === 0); a = b; } };
  { // Guaita: torre a pianta irregolare, corpo merlato, campanile a vela sul corpo a nord-ovest, case di guardia
    const X = -875, Z = 503, t = sposta(X, Z, [[2.2, 2.4], [6.9, -3.8], [10.8, -0.1], [11.3, 3.6], [10.5, 7.1], [7.8, 7.8]]), y = alta(t); sperone(m.scala(t, 1.9), y - 0.5, 24); m.tronco(m.scala(t, 1.5), m.scala(t, 1.42), bassa(t) - 8, y + 8, PIETRA); m.merli(m.scala(t, 1.42), () => y + 8, 0.9, 1.6, true); m.torre(t, y + 6, y + 18, 1.14, 0);
    const s = m.scala(t, 0.78); m.tronco(s, s, y + 17, y + 22.4, PIETRA); m.punta(m.scala(t, 0.94), y + 22.4, 1.7, COPPI);
    const c = sposta(X, Z, [[-13, -24], [-7.3, -22], [-0.9, -13.7], [-7.1, -8.8], [-14.8, -19.2]]), yc = blocco(c, 6.5, false, y - 1), k = rett(X - 10.5, Z - 18, 0.9, 3.8, 3.8); m.tronco(k, k, yc - 1, yc + 7, PIETRA); m.tronco(m.scala(k, 0.55), m.scala(k, 0.55), yc + 4.2, yc + 6, BUIO); for (const q of k) m.scatola(q[0], q[1], 1, 0, 0.9, 0.9, yc + 7, yc + 9.4, PIETRA); m.punta(m.scala(k, 1.25), yc + 9.4, 1.2, COPPI);
    for (const [p, h] of [[[[-20.4, -4.1], [-14.8, -4], [-15.7, -11.2], [-17.2, -13.9], [-21.2, -13.7]], 4], [[[-3.9, 20.3], [-1.7, 15.8], [3.7, 18.4], [1.6, 22.9]], 3.5], [[[-22.2, 4.9], [-25.5, -0.3], [-21.1, -3.1], [-17.8, 2.1]], 3.5]] as [number[][], number][]) blocco(sposta(X, Z, p), h, true);
  }
  { // Cesta: sperone verso est, torre poligonale, corpo con tetto, cortile merlato, campaniletto
    const X = -716, Z = 797, p = sposta(X, Z, [[-7, -11.7], [-4.3, -12.6], [-0.3, -12.6], [2.1, -1.5], [4.1, 5], [7.3, 11.6], [2, 12.9], [-4.4, 11.8], [-8.6, 3.1], [-9.1, -3.2], [-6.1, -9]]), y = blocco(p, 6.5, false), e = rett(X - 0.6, Z - 9, 1.35, 6.4, 5.4); sperone(p, y - 6.4, 24); m.tronco(e, e, y - 6, y + 0.9, PIETRA); m.punta(m.scala(e, 1.18), y + 0.9, 1.5, COPPI);
    const t: Pianta = Array.from({ length: 6 }, (_, i) => [X - 0.4 + Math.cos(i * 1.0472) * 2.7, Z - 3 + Math.sin(i * 1.0472) * 2.7]); m.torre(t, y - 1, y + 7.2, 1.2, 2);
    const c = rett(X - 4.6, Z + 6.5, 0.4, 4.6, 3.6); m.tronco(c, c, y - 1, y + 2.6, PIETRA); m.punta(m.scala(c, 1.15), y + 2.6, 1.1, COPPI); const g = rett(X - 5.2, Z + 5, 0.4, 1.5, 1.5); m.tronco(g, g, y + 2, y + 5.6, PIETRA); m.punta(m.scala(g, 1.5), y + 5.6, 0.7, COPPI);
  }
  { // Montale: torre isolata a pianta pentagonale, 17,68 m
    const X = -638, Z = 1093, t: Pianta = Array.from({ length: 5 }, (_, i) => [X - 0.2 + Math.cos(i * 1.2566 + 0.3) * 3.3, Z - 0.1 + Math.sin(i * 1.2566 + 0.3) * 3.3]), y = alta(t); m.tronco(m.scala(t, 1.25), t, bassa(t) - 4, y + 2, PIETRA, false); m.torre(t, y, y + 15.9, 1.18, 1.78);
  }
  // mura: tracciato reale da OSM, camminamento e merli
  for (const [tipo, , q] of d.territorio.linee) { if (tipo !== 'barrier=city_wall') continue; const p: Pianta = []; for (let i = 0; i < q.length; i += 2) p.push([q[i]! / 10, -q[i + 1]! / 10]); const x = p[0]![0], z = p[0]![1]; if (x < TITANO.x0 || x > TITANO.x1 || z < TITANO.z0 || z > TITANO.z1) continue; const H = 5.2;
    for (let i = 0; i + 1 < p.length; i++) { const a = p[i]!, b = p[i + 1]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 7)), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L; for (let j = 0; j < n; j++) { const f = (u: number): [number, number] => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], s = f(j / n), t = f((j + 1) / n); if (varco((s[0] + t[0]) / 2, (s[1] + t[1]) / 2)) continue; const ys = quota(...s), yt = quota(...t), o = 0.55; for (const l of [-o, o]) m.quad([s[0] - dz * l, ys - 3, s[1] + dx * l], [t[0] - dz * l, yt - 3, t[1] + dx * l], [t[0] - dz * l, yt + H, t[1] + dx * l], [s[0] - dz * l, ys + H, s[1] + dx * l], PIETRA); m.quad([s[0] + dz * o, ys + H, s[1] - dx * o], [t[0] + dz * o, yt + H, t[1] - dx * o], [t[0] - dz * o, yt + H, t[1] + dx * o], [s[0] - dz * o, ys + H, s[1] + dx * o], OMBRA); } }
    m.merli(p, (u, w) => varco(u, w) ? -50 : quota(u, w) + H, 0.95, 1.9, false);
  }
  return m.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
}
/** Bosco: leccio e roverella, scuro con macchie d'autunno, dove OSM segna bosco o dove il versante è ripido e non costruito. Mai sulla parete nuda né sulle case. */
function bosco(quota: (x: number, z: number) => number, uso: UsoSuolo, d: Dati, foro: THREE.IUniform): THREE.Group {
  const o = new THREE.Group(), g = new THREE.IcosahedronGeometry(1, 0), n = g.getAttribute('normal'), p = g.getAttribute('position'), col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); col.fill(0.66 + 0.36 * ((p.getY(i) + 1) / 2), i * 3, i * 3 + 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  const campi = new Campi(d.dettagli.campi ?? []), occupato = new Set<string>(), C = 12, segna = (x: number, z: number): void => { occupato.add(`${Math.floor(x / C)},${Math.floor(z / C)}`); }; for (const e of d.edifici) { const a = e[2] as number[]; if (a[0]! / 10 < TITANO.x0 || a[0]! / 10 > TITANO.x1) continue; for (let i = 0; i < a.length - 2; i += 2) { segna(a[i]! / 10, -a[i + 1]! / 10); segna((a[i]! + a[i + 2]!) / 20, -(a[i + 1]! + a[i + 3]!) / 20); } }
  for (const [tipo, , a] of d.territorio.linee) if (tipo === 'barrier=city_wall') for (let i = 0; i + 3 < a.length; i += 2) for (let j = 0; j <= 6; j++) segna((a[i]! + ((a[i + 2]! - a[i]!) * j) / 6) / 10, -(a[i + 1]! + ((a[i + 3]! - a[i + 1]!) * j) / 6) / 10);
  const mat = innesta(new THREE.MeshLambertMaterial({ vertexColors: true }), { vComune: 'uniform vec3 uForo;', vInizio: 'if (max(abs(instanceMatrix[3].x - uForo.x), abs(instanceMatrix[3].z - uForo.y)) < uForo.z) transformed = vec3(0.);' }, { uForo: foro });
  const verdi = [0x4d5b31, 0x5c6a37, 0x45532f, 0x6b7038, 0x55623a], caldi = [0x9c7a34, 0xb56a2d, 0x8a6a35, 0xa8542c], rnd = casuale(1739), S = 9.5, M = 520, m = new THREE.Matrix4(), q = new THREE.Quaternion(), t = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  for (let bx = TITANO.x0; bx < TITANO.x1; bx += M) for (let bz = TITANO.z0; bz < TITANO.z1; bz += M) {
    const l: { x: number; y: number; z: number; r: number; h: number; c: number }[] = [];
    for (let x = bx; x < bx + M; x += S) for (let z = bz; z < bz + M; z += S) { const u = x + (rnd() - 0.5) * 8, w = z + (rnd() - 0.5) * 8, a = rnd(), b = rnd(), e = rnd(); if (u < TITANO.x0 + 45 || u > TITANO.x1 - 45 || w < TITANO.z0 + 45 || w > TITANO.z1 - 45) continue; const k = uso.in(u, w), y = quota(u, w), pend = Math.hypot(quota(u + 5, w) - quota(u - 5, w), quota(u, w + 5) - quota(u, w - 5)) / 10; if (campi.nel(u, w, 5) || occupato.has(`${Math.floor(u / C)},${Math.floor(w / C)}`) || pend > 1.7 || (pend > 1 && a > 0.55) || !(k === USO.bosco || k === USO.roccia || pend > 0.5)) continue; const v = Math.min(Math.hypot(u + 870, w - 500) - 27, Math.hypot(u + 716, w - 797) - 17, Math.hypot(u + 638, w - 1093) - 8); if (v < 0) continue; const r = (3.2 + b * 2) * (v < 70 ? 0.62 + (v / 70) * 0.38 : 1); l.push({ x: u, y: y + r * 0.55, z: w, r, h: r * (0.85 + e * 0.4), c: e > 0.76 ? caldi[Math.floor(b * 3.99)]! : verdi[Math.floor(b * 4.99)]! }); }
    if (!l.length) continue; const w = new THREE.InstancedMesh(g, mat, l.length); l.forEach((e, i) => { w.setMatrixAt(i, m.compose(t.set(e.x, e.y, e.z), q.setFromAxisAngle(s.set(0, 1, 0), e.x), s.set(e.r, e.h, e.r))); w.setColorAt(i, c.set(e.c)); }); w.computeBoundingSphere(); w.matrixAutoUpdate = false; o.add(w);
  }
  return o;
}
export function titano(d: Dati, uso: UsoSuolo, quota: (x: number, z: number) => number, foro: THREE.IUniform): THREE.Group { const g = new THREE.Group(); g.add(rocche(quota, d), bosco(quota, uso, d, foro)); return g; }
