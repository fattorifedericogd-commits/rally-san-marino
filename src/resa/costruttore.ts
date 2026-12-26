/** Raccoglie triangoli colorati in coordinate del mondo: da qui escono arredo, rotonde e segnaletica in un solo disegno per settore. */
import * as THREE from 'three';
export type Terna = [number, number, number];
const c = new THREE.Color();
export class Costruttore {
  readonly v: number[] = []; readonly k: number[] = []; private ox = 0; private oy = 0; private oz = 0; private ax = 1; private az = 0;
  get vuoto(): boolean { return !this.v.length; }
  /** Riferimento locale: u in avanti, v a destra, y in alto. */
  posa(x: number, y: number, z: number, ax = 1, az = 0): this { this.ox = x; this.oy = y; this.oz = z; this.ax = ax; this.az = az; return this; }
  punto(u: number, y: number, v: number): Terna { return [this.ox + this.ax * u - this.az * v, this.oy + y, this.oz + this.az * u + this.ax * v]; }
  tri(a: Terna, b: Terna, d: Terna, col: number): void { this.v.push(...a, ...b, ...d); c.set(col); for (let i = 0; i < 3; i++) this.k.push(c.r, c.g, c.b); }
  quad(a: Terna, b: Terna, d: Terna, e: Terna, col: number): void { this.tri(a, b, d, col); this.tri(a, d, e, col); }
  /** Blocco centrato in (u, v), da y0 a y1; `s` restringe la cima. */
  blocco(u: number, y0: number, v: number, lu: number, h: number, lv: number, col: number, s = 1): void {
    const q = (a: number, b: number, y: number, f: number): Terna => this.punto(u + (a * lu * f) / 2, y, v + (b * lv * f) / 2), y1 = y0 + h, B = [q(-1, -1, y0, 1), q(1, -1, y0, 1), q(1, 1, y0, 1), q(-1, 1, y0, 1)] as const, T = [q(-1, -1, y1, s), q(1, -1, y1, s), q(1, 1, y1, s), q(-1, 1, y1, s)] as const;
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(B[j]!, B[i]!, T[i]!, T[j]!, col); } this.quad(T[3], T[2], T[1], T[0], col);
  }
  cilindro(u: number, y0: number, v: number, r: number, h: number, col: number, n = 8, r1 = r): void {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, A = this.punto(u + Math.cos(a) * r, y0, v + Math.sin(a) * r), B = this.punto(u + Math.cos(b) * r, y0, v + Math.sin(b) * r), C = this.punto(u + Math.cos(b) * r1, y0 + h, v + Math.sin(b) * r1), D = this.punto(u + Math.cos(a) * r1, y0 + h, v + Math.sin(a) * r1); this.quad(B, A, D, C, col); if (r1 > 0) this.tri(this.punto(u, y0 + h, v), C, D, col); }
  }
  /** Lastra verticale di fronte alla direzione u: contorno in (v, y), visibile dai due lati. */
  lastra(p: [number, number][], u: number, col: number, spessore = 0.04): void {
    const n = p.length, f = (i: number, d: number): Terna => this.punto(u + d, p[i]![1], p[i]![0]); for (let i = 1; i + 1 < n; i++) { this.tri(f(0, spessore), f(i, spessore), f(i + 1, spessore), col); this.tri(f(0, 0), f(i + 1, 0), f(i, 0), 0x8d9097); }
  }
  /** Sfera sfaccettata, per chiome basse e teste delle statue. */
  palla(u: number, y: number, v: number, r: number, col: number, sy = 1): void {
    const P = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * 6.2832), q = (a: number, e: number): Terna => this.punto(u + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * r * sy, v + Math.sin(a) * Math.cos(e) * r);
    P.forEach((a, i) => { const b = P[(i + 1) % 6]!; for (const [e, f] of [[-0.7, 0.2], [0.2, 0.95]] as const) this.quad(q(b, e), q(a, e), q(a, f), q(b, f), col); this.tri(this.punto(u, y + r * sy, v), q(b, 0.95), q(a, 0.95), col); });
  }
  geometria(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.k, 3)); g.computeVertexNormals(); return g; }
}
/** Barra tra due punti qualsiasi, a sezione quadrata. */
export function barra(o: Costruttore, a: Terna, b: Terna, s: number, col: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz) || 1, h = Math.hypot(dx, dz), px: Terna = h > 0.01 ? [(-dz / h) * s, 0, (dx / h) * s] : [s, 0, 0], q: Terna = [(dy * px[2] - dz * px[1]) / l, (dz * px[0] - dx * px[2]) / l, (dx * px[1] - dy * px[0]) / l];
  const p = (e: Terna, i: number, j: number): Terna => [e[0] + px[0] * i + q[0] * j, e[1] + px[1] * i + q[1] * j, e[2] + px[2] * i + q[2] * j], C = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  for (let i = 0; i < 4; i++) { const [u, v] = C[i]!, [w, z] = C[(i + 1) % 4]!; o.quad(p(a, u, v), p(b, u, v), p(b, w, z), p(a, w, z), col); }
}
