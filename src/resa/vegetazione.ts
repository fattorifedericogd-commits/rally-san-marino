/** Piante: centinaia di piccole foglie ritagliate attorno a una massa piena più scura, con normali sferiche. Altezza unitaria. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { casuale } from '../nucleo/mate';
import type { Forma } from '../nucleo/flora';
import { PALETTE } from './palette';

type Massa = [x: number, y: number, z: number, raggio: number, schiaccia?: number];
const BIANCO = new THREE.Color(1, 1, 1), TRONCO = new THREE.Color(PALETTE.tronco);
/** Le chiome hanno colore bianco (lo dà l'istanza) sfumato dal basso; il legno tiene il proprio. */
function tinta(g: THREE.BufferGeometry, f: (y: number) => THREE.Color): THREE.BufferGeometry { const p = g.getAttribute('position'), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) f(p.getY(i)).toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }
function massa([x, y, z, r, s = 1]: Massa, dett: number /* -1: ottaedro, per le piante basse e lontane */, seme: number, scuro: number): THREE.BufferGeometry {
  const g = dett < 0 ? new THREE.OctahedronGeometry(r, 0) : new THREE.IcosahedronGeometry(r, dett), p = g.getAttribute('position'), n = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, c = p.getZ(i) / r, k = 1 + 0.09 * Math.sin(a * 5 + seme) * Math.cos(c * 4 + b * 3 + seme); p.setXYZ(i, a * r * k, b * r * k * s, c * r * k); n.setXYZ(i, a, b, c); }
  g.translate(x, y, z); const c = new THREE.Color(); return tinta(g, (h) => { const t = Math.min(1, Math.max(0, (h - y + r * s) / (2 * r * s))); return c.copy(BIANCO).multiplyScalar(scuro * (0.62 + 0.46 * t)); });
}
/** Chiome: riquadri con foglie ritagliate, sparsi sul guscio delle masse. `trama` = 0 foglie, 1 aghi. */
function foglie(m: Massa[], quante: number, dim: number, seme: number, trama = 0): THREE.BufferGeometry {
  const rnd = casuale(seme), pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], tot = m.reduce((s, q) => s + q[3] ** 2 * (q[4] ?? 1) ** 0.85, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  for (const [mx, my, mz, r, s = 1] of m) for (let i = 0, k = Math.max(1, Math.round((quante * r * r * s ** 0.85) / tot)); i < k; i++) {
    const u = rnd() * 1.8 - 0.8, f = i * 2.4 + rnd(), q = Math.sqrt(Math.max(0, 1 - u * u)); n.set(q * Math.cos(f), u, q * Math.sin(f)).normalize(); const d = r * (0.86 + rnd() * 0.26); c.set(mx + n.x * d, my + n.y * d * s, mz + n.z * d);
    t.set(n.x + (rnd() - 0.5) * 1.3, n.y + (rnd() - 0.5) * 1.3, n.z + (rnd() - 0.5) * 1.3).normalize(); if (trama) a.set(-t.z, 0, t.x).normalize(); else a.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(t).normalize(); b.crossVectors(t, a).normalize(); const g = dim * (0.8 + rnd() * 0.5); a.multiplyScalar(g); b.multiplyScalar(g);
    const l = 0.7 + 0.42 * ((n.y + 1) / 2) + (rnd() - 0.5) * 0.16, v: [THREE.Vector3, number, number][] = [[c.clone().sub(a).sub(b), 0, 0], [c.clone().add(a).sub(b), 1, 0], [c.clone().add(a).add(b), 1, 1], [c.clone().sub(a).add(b), 0, 1]];
    for (const j of [0, 1, 2, 0, 2, 3]) { const [w, x, y] = v[j]!; pos.push(w.x, w.y, w.z); nor.push(n.x, n.y, n.z); col.push(l, l, l); uv.push((x + trama) / 2, y); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('foglia', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
/** Legno e masse interne non hanno trama: foglia.x = -2 e -1. */
const segna = (g: THREE.BufferGeometry, v: number): THREE.BufferGeometry => { g.setAttribute('foglia', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 2).fill(v), 2)); return g; };
const tronco = (h: number, r: number, lati = 5): THREE.BufferGeometry => segna(tinta(new THREE.CylinderGeometry(r * 0.5, r, h, lati, 1, true).translate(0, h / 2, 0), () => TRONCO), -2);
/** Rami che dal fusto entrano nelle masse. */
const ramo = (y: number, m: Massa): THREE.BufferGeometry => { const d = new THREE.Vector3(m[0], m[1] - y, m[2]), l = d.length(); return segna(tinta(new THREE.CylinderGeometry(0.007, 0.014, l, 3, 1, true).translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(0, y, 0), () => TRONCO), -2); };
const unisci = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(l)!;
const ULIVO: Massa[] = [[0, 0.62, 0, 0.3, 0.8], [0.24, 0.52, 0.04, 0.2], [-0.2, 0.56, 0.12, 0.2]], CESPO: Massa[] = [[0, 0.4, 0, 0.46, 0.85], [0.42, 0.28, 0.1, 0.32, 0.85], [-0.34, 0.26, -0.2, 0.3, 0.8]], CIPRESSO: Massa[] = [[0, 0.52, 0, 0.115, 4], [0.03, 0.4, 0.03, 0.105, 2.9]], VITE: Massa[] = [[0, 0.68, 0, 0.3, 0.95], [0, 0.62, 0.36, 0.26, 0.95], [0, 0.62, -0.36, 0.26, 0.95]];
const CEDRO: Massa[] = [[0, 0.24, 0, 0.27, 0.24], [0.04, 0.4, 0.02, 0.23, 0.26], [-0.03, 0.55, 0, 0.18, 0.3], [0.02, 0.69, -0.02, 0.13, 0.4], [0, 0.83, 0, 0.085, 0.7], [0, 0.93, 0, 0.045, 1.3]];
/** Quercia: larga, con rami bassi e masse sfalsate. */ const QUERCIA: Massa[] = [[0, 0.68, 0, 0.23, 1.15], [0.19, 0.53, 0.06, 0.17, 0.85], [-0.18, 0.56, -0.08, 0.18, 0.85], [0.02, 0.5, -0.19, 0.15, 0.85], [-0.03, 0.84, 0.04, 0.14]];
/** Carpino, orniello, olmo, acero: chioma slanciata a uovo. */ const SNELLO: Massa[] = [[0, 0.56, 0, 0.17, 1.75], [0.07, 0.76, 0.03, 0.12, 1.4], [-0.09, 0.44, -0.05, 0.12, 1.2]];
/** Robinia: tronco alto e palchi radi, separati. */ const ROBINIA: Massa[] = [[0.02, 0.86, 0, 0.14, 0.8], [0.16, 0.7, 0.05, 0.13, 0.7], [-0.15, 0.74, -0.06, 0.13, 0.7], [-0.03, 0.56, 0.14, 0.11, 0.65], [0.05, 0.6, -0.15, 0.1, 0.65]];
/** Pioppo: alto, stretto, frondoso quasi da terra. */ const PIOPPO: Massa[] = [[0, 0.5, 0, 0.12, 2.5], [0.045, 0.72, 0.02, 0.095, 2.3], [-0.05, 0.36, -0.04, 0.095, 1.9]];
/** Salice: largo e basso, cortine che scendono. */ const SALICE: Massa[] = [[0, 0.66, 0, 0.3, 0.95], [0.24, 0.42, 0.06, 0.17, 1.7], [-0.23, 0.44, -0.08, 0.17, 1.7], [0.02, 0.42, 0.25, 0.16, 1.7], [-0.04, 0.42, -0.25, 0.16, 1.7]];
/** Tiglio, ippocastano, leccio: globo pieno e regolare. */ const TONDO: Massa[] = [[0, 0.6, 0, 0.29, 1.2], [0, 0.42, 0, 0.27, 0.75]];
/** Pino domestico e marittimo: ombrello su tronco nudo. */ const PINO: Massa[] = [[0, 0.83, 0, 0.27, 0.46], [0.17, 0.77, 0.08, 0.17, 0.5], [-0.17, 0.78, -0.07, 0.17, 0.5]];
/** Abete e pino nero giovane: cono fitto a palchi. */ const ABETE: Massa[] = [[0, 0.22, 0, 0.19, 0.6], [0, 0.38, 0, 0.155, 0.7], [0, 0.54, 0, 0.12, 0.8], [0, 0.7, 0, 0.085, 1], [0, 0.85, 0, 0.05, 1.8]];
/** Una geometria per specie e per livello di dettaglio: 0 vicino, 1 medio, 2 lontano. */
export function specie(d: 0 | 1 | 2): Record<Forma, THREE.BufferGeometry> {
  // da vicino la massa interna è più piccola e scura: si vede solo tra le foglie
  const chioma = (m: Massa[], n: number, dim: number, seme: number, base: THREE.BufferGeometry[], trama = 0): THREE.BufferGeometry => { const masse: Massa[] = d < 2 ? m : m === VITE ? [[0, 0.64, 0, 0.4, 0.85]] : m === CESPO ? [[0, 0.36, 0, 0.55, 0.75]] : m === CEDRO ? [[0, 0.3, 0, 0.27, 0.5], [0, 0.62, 0, 0.17, 1.6]] : m === ABETE ? [[0, 0.3, 0, 0.18, 1.1], [0, 0.65, 0, 0.1, 2.4]] : m === SALICE ? [[0, 0.52, 0, 0.36, 0.95]] : m === ROBINIA ? [[0, 0.8, 0, 0.2, 0.8], [0, 0.58, 0, 0.17, 0.6]] : m.slice(0, 2), nudo = m === VITE, k = d === 2 || nudo ? 1 : 0.84;
    const q = [...base, ...masse.map((x, i) => segna(massa([x[0], x[1], x[2], x[3] * (d < 2 && (x[4] ?? 1) > 1.3 ? 0.66 : k), x[4] ?? 1], d === 2 && (m === VITE || m === CESPO) ? -1 : 0, seme + i, d === 2 ? 0.92 : 0.66), -1))]; if (d < 2 || (!nudo && m !== CESPO)) q.push(foglie(d === 2 ? masse : m, Math.round(n * [1, 0.32, 0.07][d]!), dim * [1, 1.5, 2][d]!, seme, trama)); return unisci(q); };
  const rami = (y: number, m: Massa[]): THREE.BufferGeometry[] => (d === 0 ? m.slice(1).map((q) => ramo(y, q)) : []);
  const L = d === 2 ? 3 : 6, a = (h: number, r: number): THREE.BufferGeometry => tronco(h, r, L);
  return {
    quercia: chioma(QUERCIA, 210, 0.092, 7, [a(0.6, 0.026), ...rami(0.36, QUERCIA)]), snello: chioma(SNELLO, 170, 0.084, 11, [a(0.6, 0.018)]), robinia: chioma(ROBINIA, 120, 0.086, 13, [a(0.8, 0.018), ...rami(0.45, ROBINIA)]), pioppo: chioma(PIOPPO, 170, 0.07, 17, [a(0.4, 0.017)]),
    salice: chioma(SALICE, 190, 0.098, 19, [a(0.55, 0.032)]), tondo: chioma(TONDO, 170, 0.098, 23, [a(0.4, 0.026)]), pino: chioma(PINO, 130, 0.092, 25, [a(0.85, 0.022), ...rami(0.62, PINO)], 1), abete: chioma(ABETE, 130, 0.086, 29, [a(0.8, 0.018)], 1),
    cipresso: chioma(CIPRESSO, 210, 0.056, 21, [tronco(0.12, 0.022, 3)], 1), cedro: chioma(CEDRO, 120, 0.1, 27, [tronco(0.85, 0.024, d === 2 ? 3 : 5)], 1), cespuglio: chioma(CESPO, 34, 0.2, 33, []), vite: chioma(VITE, d ? 0 : 16, 0.2, 44, d === 2 ? [] : [tronco(0.5, 0.035, 3)]), ulivo: chioma(ULIVO, 84, 0.1, 55, [a(0.42, 0.05)]) };
}
/** Da lontano forme simili condividono la geometria, ristretta o allargata: meno disegni, stessa sagoma. */
export const LONTANE: Partial<Record<Forma, readonly [Forma, number]>> = { tondo: ['quercia', 0.85], robinia: ['quercia', 0.8], salice: ['quercia', 1.05], ulivo: ['quercia', 0.95], pioppo: ['snello', 0.68], cipresso: ['abete', 0.6], cedro: ['abete', 1.25] };
/** Ciuffo d'erba: tre riquadri incrociati con lame ritagliate, altezza unitaria. */
export function ciuffo(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], u: number[] = []; for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, ox = -Math.sin(a) * 0.12, oz = Math.cos(a) * 0.12; for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as [number, number][]) { p.push(x * s + ox * (1 + y), y, z * s + oz * (1 + y)); n.push(0, 1, 0); u.push(((s + 1) / 2) * (i & 1 ? -1 : 1), y); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('foglia', new THREE.Float32BufferAttribute(u, 2)); return g;
}
