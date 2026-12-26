/** Edifici: muri con finestre calcolate nel materiale, tetti a falde con gronda, comignoli. */
import * as THREE from 'three';
import { pilastri, type Casa, type Muro } from '../nucleo/paesaggio';
import { PALETTE } from './palette';

type P = [number, number, number];
/** Tinta del tetto dal colore misurato: i coppi scelgono la tinta di tavolozza più vicina per luminosità, gli altri tetti tengono il proprio colore. */
function copertura(c: Casa, seme: number): { colore: THREE.Color; coppi: boolean } {
  if (c.tetto === undefined) { const coppi = !(c.tipo === 'industrial' || c.tipo === 'warehouse' || c.tipo === 'roof'); return { colore: new THREE.Color(coppi ? PALETTE.tetti[Math.floor(seme * 97) % 3]! : 0xb9ada0), coppi }; }
  const r = c.tetto >> 16, g = (c.tetto >> 8) & 255, b = c.tetto & 255, l = (r + g + b) / 765, coppi = r > b * 1.22; if (!coppi) return { colore: new THREE.Color(c.tetto).lerp(new THREE.Color(0xb9ada0), 0.25), coppi };
  const k = new THREE.Color(PALETTE.tetti[l > 0.62 ? 1 : l > 0.5 ? 0 : 2]!); return { colore: k.offsetHSL((seme - 0.5) * 0.015, r > b * 1.7 ? 0.05 : -0.08, (l - 0.55) * 0.18), coppi };
}
/** Pianta rientrata di d metri lungo le bisettrici, o null se si incrocia. */
function rientra(p: number[], d: number): number[] | null {
  const n = p.length / 2, o: number[] = []; let area = 0; const s = (a: number[]): number => { let t = 0; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) t += a[j]! * a[i + 1]! - a[i]! * a[j + 1]!; return t; }; const v = Math.sign(area = s(p));
  for (let i = 0; i < n; i++) { const a = ((i + n - 1) % n) * 2, b = i * 2, c = ((i + 1) % n) * 2, ux = p[b]! - p[a]!, uz = p[b + 1]! - p[a + 1]!, wx = p[c]! - p[b]!, wz = p[c + 1]! - p[b + 1]!, lu = Math.hypot(ux, uz) || 1, lw = Math.hypot(wx, wz) || 1, mx = -uz / lu - wz / lw, mz = ux / lu + wx / lw, k = (d * v * 2) / Math.max(mx * mx + mz * mz, 1); o.push(p[b]! + mx * k, p[b + 1]! + mz * k); }
  for (let i = 0; i < n; i++) { const b = i * 2, c = ((i + 1) % n) * 2; if ((o[c]! - o[b]!) * (p[c]! - p[b]!) + (o[c + 1]! - o[b + 1]!) * (p[c + 1]! - p[b + 1]!) < 0) return null; }
  return s(o) * v > Math.abs(area) * 0.04 ? o : null;
}
/** Tettoie, come le pensiline dei distributori: copertura sottile su pilastri, aperta sui lati. */
function tettoia(p: number[], y0: number, H: number, col: THREE.Color, tri: (a: P, b: P, c: P, col: THREE.Color, m: null) => void): void {
  const n = p.length / 2, alto = Math.max(3.2, H), y1 = y0 + alto, y = y1 - 0.45, b = new THREE.Color(0xe8e2d6), q = (i: number, h: number): P => [p[(i % n) * 2]!, h, p[(i % n) * 2 + 1]!];
  for (let i = 0; i < n; i++) { tri(q(i, y), q(i + 1, y), q(i + 1, y1), b, null); tri(q(i, y), q(i + 1, y1), q(i, y1), b, null); }
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(p[i * 2]!, p[i * 2 + 1]!)), []) as [number, number, number][]) { tri(q(i, y1), q(j, y1), q(k, y1), col, null); tri(q(i, y1), q(k, y1), q(j, y1), col, null); tri(q(i, y), q(j, y), q(k, y), b, null); tri(q(i, y), q(k, y), q(j, y), b, null); }
  for (const [x, z] of pilastri(p)) { const r = 0.14, k: P[] = [[x - r, y0, z - r], [x + r, y0, z - r], [x + r, y0, z + r], [x - r, y0, z + r]]; for (let i = 0; i < 4; i++) { const a = k[i]!, e = k[(i + 1) % 4]!, A: P = [a[0], y, a[2]], E: P = [e[0], y, e[2]]; tri(e, a, A, b, null); tri(e, A, E, b, null); tri(a, e, A, b, null); tri(e, E, A, b, null); } }
}
export function edifici(l: Casa[], mat: THREE.Material, semplici = false): THREE.Mesh | null {
  if (!l.length) return null; const v: number[] = [], k: number[] = [], mu: number[] = [], st: number[] = []; let stile: P = [0, 0, 0];
  const tri = (a: P, b: P, c: P, col: THREE.Color, m: [number, number, number, number][] | null, tipo = 0): void => { v.push(...a, ...c, ...b); for (const i of [0, 2, 1]) { k.push(col.r, col.g, col.b); mu.push(...(m ? m[i]! : [(i === 0 ? a : i === 1 ? b : c)[0] + (i === 0 ? a : i === 1 ? b : c)[2], 0, 0, tipo])); st.push(...stile); } };
  for (const c of l) {
    if (c.modello === 'porta' || c.modello === 'palazzo') continue;
    // il pronao della Basilica è modellato a parte: qui la pianta si ferma alla facciata
    const p = c.modello === 'basilica' ? c.pianta.filter((_, i, q) => { const x = q[i & ~1]!, z = q[i | 1]!; return Math.hypot(x + 1077.6, z - 309.1) > 1 && Math.hypot(x + 1066.5, z - 304.3) > 1; }) : c.pianta, n = p.length / 2, y0 = c.base, H = c.alto, y1 = y0 + H, seme = Math.abs(Math.sin(p[0]! * 12.9 + p[1]! * 78.2) * 43758.5) % 1, muro = new THREE.Color(PALETTE.muri[Math.floor(seme * PALETTE.muri.length)]!), cop = copertura(c, seme), tetto = cop.colore, capannone = !cop.coppi && (c.tipo === 'industrial' || c.tipo === 'warehouse' || c.tipo === 'roof' || H > 7);
    if (capannone) muro.set(0xd6cfc4); const sasso = !!c.pietra; if (sasso) muro.set([0xcfb486, 0xc4a878, 0xd6c096, 0xbfa27a][Math.floor(seme * 53) % 4]!); stile = [Math.floor(seme * 31) % 3, sasso ? 1 : 0, capannone ? 0 : seme]; const Q = (i: number, y: number): P => [p[(i % n) * 2]!, y, p[(i % n) * 2 + 1]!], lung = (i: number): number => Math.hypot(p[((i + 1) % n) * 2]! - p[(i % n) * 2]!, p[((i + 1) % n) * 2 + 1]! - p[(i % n) * 2 + 1]!);
    if (c.tipo === 'roof') { tettoia(p, y0, H, tetto, tri); continue; }
    for (let i = 0; i < n; i++) { const L = lung(i), cieco = c.tipo === 'basilica', m = (x: number, y: number): [number, number, number, number] => [x, y, cieco ? 0 : L, H]; tri(Q(i, y0), Q(i + 1, y0), Q(i + 1, y1), muro, [m(0, 0), m(L, 0), m(L, H)]); tri(Q(i, y0), Q(i + 1, y1), Q(i, y1), muro, [m(0, 0), m(L, H), m(0, H)]); }
    if (n === 4 && H > 2.6 && cop.coppi && Math.min(lung(0), lung(1)) > 2) { // due falde con gronda, colmo sul lato maggiore
      const s = lung(0) >= lung(1) ? 0 : 1, larg = (lung(s + 1) + lung(s + 3)) / 2, h = Math.min(larg * 0.2, 2.4), g = 0.45, cx = (p[0]! + p[2]! + p[4]! + p[6]!) / 4, cz = (p[1]! + p[3]! + p[5]! + p[7]!) / 4;
      const med = (i: number, j: number, y: number): P => { const a = Q(i, y), b = Q(j, y); return [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2]; }, m1 = med(s + 1, s + 2, y1 + h), m0 = med(s + 3, s + 4, y1 + h); tri(Q(s + 1, y1), Q(s + 2, y1), m1, muro, null); tri(Q(s + 3, y1), Q(s + 4, y1), m0, muro, null);
      const ux = (m1[0] - m0[0]), uz = (m1[2] - m0[2]), ul = Math.hypot(ux, uz) || 1, fuori = (a: P, lungo: number, y: number): P => { const dx = a[0] - cx, dz = a[2] - cz, t = (dx * ux + dz * uz) / ul, wx = dx - (t * ux) / ul, wz = dz - (t * uz) / ul, wl = Math.hypot(wx, wz) || 1; return [a[0] + (Math.sign(t) * ux * g) / ul + (lungo ? (wx / wl) * g : 0), y, a[2] + (Math.sign(t) * uz * g) / ul + (lungo ? (wz / wl) * g : 0)]; };
      const yb = y1 - (h / (larg / 2)) * g, e = [0, 1, 2, 3].map((i) => fuori(Q(s + i, y1), 1, yb)), k1 = fuori(m1, 0, y1 + h), k0 = fuori(m0, 0, y1 + h), su = (q: P): P => [q[0], q[1] + 0.13, q[2]];
      const [e0, e1, e2, e3] = e.map(su) as [P, P, P, P], K1 = su(k1), K0 = su(k0), sotto = tetto.clone().multiplyScalar(0.7); tri(e0, e1, K1, tetto, null, -1); tri(e0, K1, K0, tetto, null, -1); tri(e2, e3, K0, tetto, null, -1); tri(e2, K0, K1, tetto, null, -1);
      if (!semplici) { const b = (a: P, c_: P): void => { const a1: P = [a[0], a[1] - 0.2, a[2]], c1: P = [c_[0], c_[1] - 0.2, c_[2]]; tri(a1, c1, c_, sotto, null); tri(a1, c_, a, sotto, null); tri(c1, a1, c_, sotto, null); }; b(e0, e1); b(e2, e3); b(e1, K1); b(K1, e2); b(e3, K0); b(K0, e0);
        if (lung(s) > 7) { const t = 0.28 + seme * 0.4, bx = m0[0] + (m1[0] - m0[0]) * t, bz = m0[2] + (m1[2] - m0[2]) * t, r = 0.32, y = y1 + h - 0.5, Y = y1 + h + 1; const A: P[] = [[bx - r, y, bz - r], [bx + r, y, bz - r], [bx + r, y, bz + r], [bx - r, y, bz + r]], T = A.map((q): P => [q[0], Y, q[2]]); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(A[i]!, A[j]!, T[j]!, muro, null); tri(A[i]!, T[j]!, T[i]!, muro, null); } tri(T[0]!, T[1]!, T[2]!, sotto, null); tri(T[0]!, T[2]!, T[3]!, sotto, null); } }
    } else { // piante articolate: falde a padiglione sotto i coppi, lastrico con cordolo altrimenti
      let per = 0, area = 0; for (let i = 0; i < n; i++) { per += lung(i); const j = (i + 1) % n; area += p[i * 2]! * p[j * 2 + 1]! - p[j * 2]! * p[i * 2 + 1]!; } const largo = Math.abs(area) / Math.max(per, 1), d = Math.min(largo * 0.8, 6);
      const fuori_ = cop.coppi && H > 2.6 ? rientra(p, -0.4) : null, a = fuori_ ? (rientra(p, d) ?? rientra(p, d * 0.45)) : null, tipo = cop.coppi ? -1 : 0, chiudi = (q: number[], y: number): void => { for (const [i, j, k_] of THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(q[i * 2]!, q[i * 2 + 1]!)), [])) tri([q[i! * 2]!, y, q[i! * 2 + 1]!], [q[j! * 2]!, y, q[j! * 2 + 1]!], [q[k_! * 2]!, y, q[k_! * 2 + 1]!], tetto, null, tipo); };
      const fascia = (q: number[], ya: number, w: number[], yb: number, col: THREE.Color, t: number): void => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, A: P = [q[i * 2]!, ya, q[i * 2 + 1]!], B: P = [q[j * 2]!, ya, q[j * 2 + 1]!], C: P = [w[j * 2]!, yb, w[j * 2 + 1]!], D: P = [w[i * 2]!, yb, w[i * 2 + 1]!]; tri(A, B, C, col, null, t); tri(A, C, D, col, null, t); } };
      if (a && fuori_) { const h = Math.min(Math.hypot(a[0]! - p[0]!, a[1]! - p[1]!) * 0.3, 2.6); fascia(fuori_, y1 - 0.12, a, y1 + h, tetto, -1); if (!semplici) fascia(p, y1 - 0.3, fuori_, y1 - 0.12, tetto.clone().multiplyScalar(0.7), 0); chiudi(a, y1 + h); }
      else { const i = !semplici && !cop.coppi && H > 3 ? rientra(p, 0.3) : null; if (i) { fascia(p, y1, p, y1 + 0.5, muro, 0); fascia(p, y1 + 0.5, i, y1 + 0.5, muro, 0); fascia(i, y1 + 0.5, i, y1 + 0.05, muro, 0); chiudi(i, y1 + 0.06); } else chiudi(p, y1); }
    }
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
