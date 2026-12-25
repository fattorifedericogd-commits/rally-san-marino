/** Piante stilizzate: chiome di foglie a rombo attorno a una massa piena, con normali sferiche. Altezza unitaria. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { casuale } from '../nucleo/mate';
import type { Albero } from '../nucleo/paesaggio';
import { PALETTE } from './palette';

type Massa = [x: number, y: number, z: number, raggio: number, schiaccia?: number];
const BIANCO = new THREE.Color(1, 1, 1), TRONCO = new THREE.Color(PALETTE.tronco);
/** Le chiome hanno colore bianco (lo dà l'istanza) sfumato dal basso; il tronco compensa con un colore proprio marcato da `legno`. */
function tinta(g: THREE.BufferGeometry, f: (y: number) => THREE.Color): THREE.BufferGeometry { const p = g.getAttribute('position'), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) f(p.getY(i)).toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }
function massa([x, y, z, r, s = 1]: Massa, dett: number /* -1: ottaedro, per le piante basse e lontane */, seme: number, scuro: number): THREE.BufferGeometry {
  const g = dett < 0 ? new THREE.OctahedronGeometry(r, 0) : new THREE.IcosahedronGeometry(r, dett), p = g.getAttribute('position'), n = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, c = p.getZ(i) / r, k = 1 + 0.09 * Math.sin(a * 5 + seme) * Math.cos(c * 4 + b * 3 + seme); p.setXYZ(i, a * r * k, b * r * k * s, c * r * k); n.setXYZ(i, a, b, c); }
  g.translate(x, y, z); const c = new THREE.Color(); return tinta(g, (h) => { const t = Math.min(1, Math.max(0, (h - y + r * s) / (2 * r * s))); return c.copy(BIANCO).multiplyScalar(scuro * (0.62 + 0.46 * t)); });
}
/** Foglie: rombi sparsi sul guscio delle masse. */
function foglie(m: Massa[], quante: number, dim: number, seme: number): THREE.BufferGeometry {
  const rnd = casuale(seme), pos: number[] = [], nor: number[] = [], col: number[] = [], tot = m.reduce((s, q) => s + q[3] ** 2, 0), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [mx, my, mz, r, s = 1] of m) for (let i = 0, t = Math.round((quante * r * r) / tot); i < t; i++) {
    const u = rnd() * 2 - 1, f = rnd() * 6.283, q = Math.sqrt(1 - u * u); n.set(q * Math.cos(f), u, q * Math.sin(f)); if (n.y < -0.75) continue; const d = r * (0.93 + rnd() * 0.32); c.set(mx + n.x * d, my + n.y * d * s, mz + n.z * d);
    a.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).addScaledVector(n, -0.15).normalize(); b.crossVectors(a, n).normalize(); const g = dim * (0.7 + rnd() * 0.7); a.multiplyScalar(g); b.multiplyScalar(g * 0.62);
    const l = (0.72 + 0.4 * ((n.y + 1) / 2)) * (0.86 + rnd() * 0.3), v = [c.clone().add(a), c.clone().add(b), c.clone().sub(a), c.clone().sub(b)];
    for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(v[k]!.x, v[k]!.y, v[k]!.z); nor.push(n.x, n.y, n.z); col.push(l, l, l); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const tronco = (h: number, r: number, lati = 5): THREE.BufferGeometry => tinta(new THREE.CylinderGeometry(r * 0.55, r, h, lati, 1, true).translate(0, h / 2, 0), () => TRONCO);
const unisci = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(l)!;
const QUERCIA: Massa[] = [[0, 0.68, 0, 0.23, 1.15], [0.17, 0.54, 0.06, 0.16], [-0.16, 0.56, -0.08, 0.17], [0.02, 0.52, -0.17, 0.14], [-0.03, 0.83, 0.04, 0.14]], ULIVO: Massa[] = [[0, 0.62, 0, 0.3, 0.8], [0.24, 0.52, 0.04, 0.2], [-0.2, 0.56, 0.12, 0.2]], CESPO: Massa[] = [[0, 0.4, 0, 0.46, 0.85], [0.42, 0.28, 0.1, 0.32, 0.85], [-0.34, 0.26, -0.2, 0.3, 0.8]], CIPRESSO: Massa[] = [[0, 0.52, 0, 0.115, 4], [0.03, 0.4, 0.03, 0.105, 2.9]], VITE: Massa[] = [[0, 0.68, 0, 0.3, 0.95], [0, 0.62, 0.36, 0.26, 0.95], [0, 0.62, -0.36, 0.26, 0.95]];
/** Una geometria per specie e per livello di dettaglio: 0 vicino, 1 medio, 2 lontano. */
export function specie(d: 0 | 1 | 2): Record<Albero['specie'], THREE.BufferGeometry> {
  const chioma = (m: Massa[], n: number, dim: number, seme: number, base: THREE.BufferGeometry[]): THREE.BufferGeometry => { const masse: Massa[] = d < 2 ? m : m === VITE ? [[0, 0.64, 0, 0.4, 0.85]] : m === CESPO ? [[0, 0.36, 0, 0.55, 0.75]] : m.slice(0, 2), q = [...base, ...masse.map((x, i) => massa(x, d === 0 && m !== VITE ? 1 : d === 2 && (m === VITE || m === CESPO) ? -1 : 0, seme + i, d === 2 ? 0.95 : 0.78))]; if (d < 2) q.push(foglie(m, d ? n * 0.28 : n, d ? dim * 1.75 : dim, seme)); return unisci(q); };
  return { latifoglia: chioma(QUERCIA, 340, 0.043, 7, [tronco(0.5, 0.032, d === 2 ? 3 : 6)]), cipresso: chioma(CIPRESSO, 90, 0.03, 21, [tronco(0.12, 0.022, 3)]), cespuglio: chioma(CESPO, 70, 0.1, 33, []), vite: chioma(VITE, d ? 0 : 34, 0.1, 44, d === 2 ? [] : [tronco(0.5, 0.035, 3)]), ulivo: chioma(ULIVO, 130, 0.05, 55, [tronco(0.42, 0.05, d === 2 ? 3 : 6)]) };
}
/** Ciuffo d'erba: otto lame, altezza unitaria. */
export function ciuffo(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = []; for (let i = 0; i < 8; i++) { const a = i * 2.4, d = 0.1 + (i % 4) * 0.13, x = Math.cos(a) * d, z = Math.sin(a) * d, w = 0.115, h = 0.55 + (i % 3) * 0.22, q = a + 0.8; p.push(x - Math.cos(q) * w, 0, z - Math.sin(q) * w, x + Math.cos(q) * w, 0, z + Math.sin(q) * w, x * 1.7, h, z * 1.7); for (let k = 0; k < 3; k++) n.push(0, 1, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
