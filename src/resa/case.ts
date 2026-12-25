/** Edifici: muri con finestre calcolate nel materiale, tetti a falde con gronda, comignoli. */
import * as THREE from 'three';
import type { Casa, Muro } from '../nucleo/paesaggio';
import { PALETTE } from './palette';

type P = [number, number, number];
export function edifici(l: Casa[], mat: THREE.Material, semplici = false): THREE.Mesh | null {
  if (!l.length) return null; const v: number[] = [], k: number[] = [], mu: number[] = [], st: number[] = []; let stile: P = [0, 0, 0];
  const tri = (a: P, b: P, c: P, col: THREE.Color, m: [number, number, number, number][] | null, tipo = 0): void => { v.push(...a, ...c, ...b); for (const i of [0, 2, 1]) { k.push(col.r, col.g, col.b); mu.push(...(m ? m[i]! : [(i === 0 ? a : i === 1 ? b : c)[0] + (i === 0 ? a : i === 1 ? b : c)[2], 0, 0, tipo])); st.push(...stile); } };
  for (const c of l) {
    const p = c.pianta, n = p.length / 2, y0 = c.base, H = c.alto, y1 = y0 + H, seme = Math.abs(Math.sin(p[0]! * 12.9 + p[1]! * 78.2) * 43758.5) % 1, muro = new THREE.Color(PALETTE.muri[Math.floor(seme * PALETTE.muri.length)]!), tetto = new THREE.Color(PALETTE.tetti[Math.floor(seme * 97) % 3]!), capannone = c.tipo === 'industrial' || c.tipo === 'warehouse' || c.tipo === 'roof';
    if (capannone) muro.set(0xd6cfc4); stile = [Math.floor(seme * 31) % 3, 0, capannone ? 0 : seme]; const Q = (i: number, y: number): P => [p[(i % n) * 2]!, y, p[(i % n) * 2 + 1]!], lung = (i: number): number => Math.hypot(p[((i + 1) % n) * 2]! - p[(i % n) * 2]!, p[((i + 1) % n) * 2 + 1]! - p[(i % n) * 2 + 1]!);
    for (let i = 0; i < n; i++) { const L = lung(i), m = (x: number, y: number): [number, number, number, number] => [x, y, L, H]; tri(Q(i, y0), Q(i + 1, y0), Q(i + 1, y1), muro, [m(0, 0), m(L, 0), m(L, H)]); tri(Q(i, y0), Q(i + 1, y1), Q(i, y1), muro, [m(0, 0), m(L, H), m(0, H)]); }
    if (n === 4 && H > 2.6 && !capannone && Math.min(lung(0), lung(1)) > 2) { // due falde con gronda, colmo sul lato maggiore
      const s = lung(0) >= lung(1) ? 0 : 1, larg = (lung(s + 1) + lung(s + 3)) / 2, h = Math.min(larg * 0.2, 2.4), g = 0.45, cx = (p[0]! + p[2]! + p[4]! + p[6]!) / 4, cz = (p[1]! + p[3]! + p[5]! + p[7]!) / 4;
      const med = (i: number, j: number, y: number): P => { const a = Q(i, y), b = Q(j, y); return [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2]; }, m1 = med(s + 1, s + 2, y1 + h), m0 = med(s + 3, s + 4, y1 + h); tri(Q(s + 1, y1), Q(s + 2, y1), m1, muro, null); tri(Q(s + 3, y1), Q(s + 4, y1), m0, muro, null);
      const ux = (m1[0] - m0[0]), uz = (m1[2] - m0[2]), ul = Math.hypot(ux, uz) || 1, fuori = (a: P, lungo: number, y: number): P => { const dx = a[0] - cx, dz = a[2] - cz, t = (dx * ux + dz * uz) / ul, wx = dx - (t * ux) / ul, wz = dz - (t * uz) / ul, wl = Math.hypot(wx, wz) || 1; return [a[0] + (Math.sign(t) * ux * g) / ul + (lungo ? (wx / wl) * g : 0), y, a[2] + (Math.sign(t) * uz * g) / ul + (lungo ? (wz / wl) * g : 0)]; };
      const yb = y1 - (h / (larg / 2)) * g, e = [0, 1, 2, 3].map((i) => fuori(Q(s + i, y1), 1, yb)), k1 = fuori(m1, 0, y1 + h), k0 = fuori(m0, 0, y1 + h), su = (q: P): P => [q[0], q[1] + 0.13, q[2]];
      const [e0, e1, e2, e3] = e.map(su) as [P, P, P, P], K1 = su(k1), K0 = su(k0), sotto = tetto.clone().multiplyScalar(0.7); tri(e0, e1, K1, tetto, null, -1); tri(e0, K1, K0, tetto, null, -1); tri(e2, e3, K0, tetto, null, -1); tri(e2, K0, K1, tetto, null, -1);
      if (!semplici) { const b = (a: P, c_: P): void => { const a1: P = [a[0], a[1] - 0.2, a[2]], c1: P = [c_[0], c_[1] - 0.2, c_[2]]; tri(a1, c1, c_, sotto, null); tri(a1, c_, a, sotto, null); tri(c1, a1, c_, sotto, null); }; b(e0, e1); b(e2, e3); b(e1, K1); b(K1, e2); b(e3, K0); b(K0, e0);
        if (lung(s) > 7) { const t = 0.28 + seme * 0.4, bx = m0[0] + (m1[0] - m0[0]) * t, bz = m0[2] + (m1[2] - m0[2]) * t, r = 0.32, y = y1 + h - 0.5, Y = y1 + h + 1; const A: P[] = [[bx - r, y, bz - r], [bx + r, y, bz - r], [bx + r, y, bz + r], [bx - r, y, bz + r]], T = A.map((q): P => [q[0], Y, q[2]]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(A[i]!, A[j]!, T[j]!, muro, null); tri(A[i]!, T[j]!, T[i]!, muro, null); } tri(T[0]!, T[1]!, T[2]!, sotto, null); tri(T[0]!, T[2]!, T[3]!, sotto, null); } }
    } else { const col = H > 2.6 && !capannone ? tetto : new THREE.Color(0xb9ada0); for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(p[i * 2]!, p[i * 2 + 1]!)), [])) tri(Q(a!, y1), Q(b!, y1), Q(d!, y1), col, null, col === tetto ? -1 : 0); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setAttribute('muro', new THREE.Float32BufferAttribute(mu, 4)); g.setAttribute('stile', new THREE.Float32BufferAttribute(st, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
/** Muri, guardrail e recinti rilevati in OSM. */
export function muri(l: Muro[], mat: THREE.Material): THREE.Mesh | null {
  if (!l.length) return null; const v: number[] = [], k: number[] = [], c = new THREE.Color();
  const scatola = (a: number[], b: number[], s: number, y0: number, y1: number, col: number): void => { // a, b = estremi alla base
    const dx = b[0]! - a[0]!, dz = b[2]! - a[2]!, L = Math.hypot(dx, dz) || 1, nx = (-dz / L) * s, nz = (dx / L) * s, q = (e: number[], f: number, y: number): P => [e[0]! + nx * f, e[1]! + y, e[2]! + nz * f], A = q(a, -1, y0), B = q(b, -1, y0), C = q(b, 1, y0), D = q(a, 1, y0), E = q(a, -1, y1), F = q(b, -1, y1), G = q(b, 1, y1), H = q(a, 1, y1);
    for (const f of [[A, B, F, E], [C, D, H, G], [E, F, G, H], [D, A, E, H], [B, C, G, F]] as P[][]) for (const i of [0, 2, 1, 0, 3, 2]) { v.push(...f[i]!); c.set(col); k.push(c.r, c.g, c.b); } };
  for (const { tipo, alto, punti: q } of l) { const a = q.slice(0, 3), b = q.slice(3, 6), dx = b[0]! - a[0]!, dz = b[2]! - a[2]!, L = Math.hypot(dx, dz) || 1, palo = (e: number[], h: number, r: number, col: number): void => scatola([e[0]! - (dx / L) * r, e[1]!, e[2]! - (dz / L) * r], [e[0]! + (dx / L) * r, e[1]!, e[2]! + (dz / L) * r], r, -0.3, h, col);
    if (tipo === 'muro') { scatola(a, b, 0.2, -0.8, alto - 0.14, PALETTE.pietra); scatola(a, b, 0.26, alto - 0.14, alto, 0xd3c3ab); } else if (tipo === 'guardrail') { scatola(a, b, 0.05, alto - 0.34, alto, 0xcfd2d6); palo(a, alto - 0.05, 0.06, 0x9a9ea6); } else { palo(a, alto, 0.05, 0x6e5340); scatola(a, b, 0.03, alto - 0.18, alto - 0.08, 0x86684d); scatola(a, b, 0.03, alto * 0.45, alto * 0.45 + 0.1, 0x86684d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
