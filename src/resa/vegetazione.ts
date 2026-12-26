/** Piante: centinaia di piccole foglie ritagliate attorno a una massa piena più scura, con normali sferiche. Altezza unitaria. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { casuale } from '../nucleo/mate';
import type { Albero } from '../nucleo/paesaggio';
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
  const rnd = casuale(seme), pos: number[] = [], nor: number[] = [], col: number[] = [], uv: number[] = [], tot = m.reduce((s, q) => s + q[3] ** 2 * Math.sqrt(q[4] ?? 1), 0), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  for (const [mx, my, mz, r, s = 1] of m) for (let i = 0, k = Math.max(1, Math.round((quante * r * r * Math.sqrt(s)) / tot)); i < k; i++) {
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
const QUERCIA: Massa[] = [[0, 0.68, 0, 0.23, 1.15], [0.17, 0.54, 0.06, 0.16], [-0.16, 0.56, -0.08, 0.17], [0.02, 0.52, -0.17, 0.14], [-0.03, 0.83, 0.04, 0.14]], ULIVO: Massa[] = [[0, 0.62, 0, 0.3, 0.8], [0.24, 0.52, 0.04, 0.2], [-0.2, 0.56, 0.12, 0.2]], CESPO: Massa[] = [[0, 0.4, 0, 0.46, 0.85], [0.42, 0.28, 0.1, 0.32, 0.85], [-0.34, 0.26, -0.2, 0.3, 0.8]], CIPRESSO: Massa[] = [[0, 0.52, 0, 0.115, 4], [0.03, 0.4, 0.03, 0.105, 2.9]], VITE: Massa[] = [[0, 0.68, 0, 0.3, 0.95], [0, 0.62, 0.36, 0.26, 0.95], [0, 0.62, -0.36, 0.26, 0.95]];
const CEDRO: Massa[] = [[0, 0.24, 0, 0.27, 0.24], [0.04, 0.4, 0.02, 0.23, 0.26], [-0.03, 0.55, 0, 0.18, 0.3], [0.02, 0.69, -0.02, 0.13, 0.4], [0, 0.83, 0, 0.085, 0.7], [0, 0.93, 0, 0.045, 1.3]];
/** Una geometria per specie e per livello di dettaglio: 0 vicino, 1 medio, 2 lontano. */
export function specie(d: 0 | 1 | 2): Record<Albero['specie'], THREE.BufferGeometry> {
  // da vicino la massa interna è più piccola e scura: si vede solo tra le foglie
  const chioma = (m: Massa[], n: number, dim: number, seme: number, base: THREE.BufferGeometry[], trama = 0): THREE.BufferGeometry => { const masse: Massa[] = d < 2 ? m : m === VITE ? [[0, 0.64, 0, 0.4, 0.85]] : m === CESPO ? [[0, 0.36, 0, 0.55, 0.75]] : m === CEDRO ? [[0, 0.3, 0, 0.27, 0.5], [0, 0.62, 0, 0.17, 1.6]] : m.slice(0, 2), nudo = m === VITE, k = d === 2 || nudo ? 1 : 0.84;
    const q = [...base, ...masse.map((x, i) => segna(massa([x[0], x[1], x[2], x[3] * k, x[4] ?? 1], d === 2 && (m === VITE || m === CESPO) ? -1 : 0, seme + i, d === 2 ? 0.92 : 0.78), -1))]; if (d < 2 || (!nudo && m !== CESPO)) q.push(foglie(d === 2 ? masse : m, Math.round(n * [1, 0.32, 0.07][d]!), dim * [1, 1.5, 2][d]!, seme, trama)); return unisci(q); };
  const rami = (y: number, m: Massa[]): THREE.BufferGeometry[] => (d === 0 ? m.slice(1).map((q) => ramo(y, q)) : []);
  return { latifoglia: chioma(QUERCIA, 210, 0.092, 7, [tronco(0.6, 0.026, d === 2 ? 3 : 6), ...rami(0.36, QUERCIA)]), cipresso: chioma(CIPRESSO, 74, 0.062, 21, [tronco(0.12, 0.022, 3)], 1), conifera: chioma(CEDRO, 120, 0.1, 27, [tronco(0.85, 0.024, d === 2 ? 3 : 5)], 1), cespuglio: chioma(CESPO, 34, 0.2, 33, []), vite: chioma(VITE, d ? 0 : 16, 0.2, 44, d === 2 ? [] : [tronco(0.5, 0.035, 3)]), ulivo: chioma(ULIVO, 84, 0.1, 55, [tronco(0.42, 0.05, d === 2 ? 3 : 6)]) };
}
/** Ciuffo d'erba: tre riquadri incrociati con lame ritagliate, altezza unitaria. */
export function ciuffo(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], u: number[] = []; for (let i = 0; i < 3; i++) { const a = i * 1.047 + 0.3, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62, ox = -Math.sin(a) * 0.12, oz = Math.cos(a) * 0.12; for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]] as [number, number][]) { p.push(x * s + ox * (1 + y), y, z * s + oz * (1 + y)); n.push(0, 1, 0); u.push(((s + 1) / 2) * (i & 1 ? -1 : 1), y); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('foglia', new THREE.Float32BufferAttribute(u, 2)); return g;
}
