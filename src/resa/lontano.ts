/** Sfondo: rilievo di tutta la mappa, Monte Titano a 10 m con la rupe e le tre torri, abitati lontani. */
import * as THREE from 'three';
import { TETTI, type Dati } from '../nucleo/dati';
import { altezzaStimata, vesti, type Casa, type UsoSuolo } from '../nucleo/paesaggio';
import type { Percorso } from '../nucleo/tappa';
import { edifici } from './case';
import { innesta, matCase, matSuolo } from './materiali';
import { TITANO, titano } from './titano';


export function sfondo(d: Dati, percorso: Percorso, foro: THREE.IUniform, uso: UsoSuolo): THREE.Group {
  const o = new THREE.Group(), T = d.terreno, l = T.limiti, mat = matSuolo({}, true, { uForo: foro });
  const maglia = (x0: number, z0: number, nx: number, nz: number, P: number, h: (x: number, z: number) => number, tieni: (x: number, z: number) => boolean, gonna: number): THREE.Mesh => {
    const w = nx + 1, q = new Float32Array((nx + 3) * (nz + 3)), W = nx + 3, v = new Float32Array(w * (nz + 1) * 3), n = new Float32Array(v.length), ix: number[] = [], t = new THREE.Vector3();
    for (let r = 0; r < nz + 3; r++) for (let c = 0; c < W; c++) q[r * W + c] = h(x0 + (c - 1) * P, z0 + (r - 1) * P);
    for (let r = 0; r <= nz; r++) for (let c = 0; c <= nx; c++) { const i = (r * w + c) * 3, a = (r + 1) * W + c + 1, orlo = gonna && (r === 0 || c === 0 || r === nz || c === nx) ? gonna : 0; v[i] = x0 + c * P; v[i + 1] = q[a]! - 0.5 - orlo; v[i + 2] = z0 + r * P; t.set(q[a - 1]! - q[a + 1]!, 2 * P, q[a - W]! - q[a + W]!).normalize().toArray(n, i); if (r < nz && c < nx && tieni(x0 + (c + 0.5) * P, z0 + (r + 0.5) * P)) { const b = r * w + c; ix.push(b, b + w, b + 1, b + 1, b + w, b + w + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; return m;
  };
  const P = 40, dentro = (x: number, z: number): boolean => x > TITANO.x0 + P && x < TITANO.x1 - P && z > TITANO.z0 + P && z < TITANO.z1 - P;
  const N = 64, cx = Math.floor((l.x1 - l.x0) / P), cz = Math.floor((l.z1 - l.z0) / P); for (let i = 0; i < cx; i += N) for (let j = 0; j < cz; j += N) o.add(maglia(l.x0 + i * P, l.z0 + j * P, Math.min(N, cx - i), Math.min(N, cz - j), P, (x, z) => T.quota(x, z), (x, z) => !dentro(x, z), 0)); // a riquadri: si disegna solo ciò che è inquadrato
  // La griglia a 10 m ammorbidisce la rupe: vicino alla linea OSM della parete si leggono le quote dei due lati, così il salto torna netto. Nessuna quota nuova.
  const rupe: number[][] = d.territorio.linee.filter(([t, , p]) => t === 'natural=cliff' && p.length >= 16 && -p[1]! / 10 > TITANO.z0 && -p[1]! / 10 < TITANO.z1 && p[0]! / 10 > TITANO.x0 && p[0]! / 10 < TITANO.x1).map(([, , p]) => p.map((q, i) => (i % 2 ? -q : q) / 10)), D = 42;
  const quota = (x: number, z: number): number => {
    let m = D, nx = 0, nz = 0; for (const p of rupe) for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i]!, az = p[i + 1]!, ux = p[i + 2]! - ax, uz = p[i + 3]! - az, l2 = ux * ux + uz * uz || 1, t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / l2)), s = Math.hypot(x - ax - ux * t, z - az - uz * t) * (Math.sign((x - ax) * -uz + (z - az) * ux) || 1); if (Math.abs(s) < m) { m = Math.abs(s); const k = Math.max(-1, Math.min(1, s / 13)) * (D - Math.abs(s)) * 0.7, L = Math.sqrt(l2); nx = (-uz / L) * k; nz = (ux / L) * k; } }
    return T.quota(x + nx, z + nz);
  };
  o.add(maglia(TITANO.x0, TITANO.z0, (TITANO.x1 - TITANO.x0) / 10, (TITANO.z1 - TITANO.z0) / 10, 10, quota, () => true, 25)); o.add(titano(d, uso, quota, foro));
  // abitati oltre i settori vicini
  const celle = new Map<string, Casa[]>(), centri = new Map<string, number[]>(), punti: [number, number][] = []; for (let s = 0; s < percorso.lunghezza; s += 200) { const q = percorso.punto(s); punti.push([q.x, q.z]); }
  for (const e of d.edifici) {
    const a = e[2] as number[], x = a[0]! / 10, z = -a[1]! / 10, tit = x > TITANO.x0 && x < TITANO.x1 && z > TITANO.z0 - 900 && z < TITANO.z1; if (!tit && !punti.some(([u, v]) => Math.abs(u - x) < 2200 && Math.abs(v - z) < 2200)) continue;
    let area = 0; const p: number[] = []; for (let i = 0; i < a.length - 2; i += 2) { p.push(a[i]! / 10, -a[i + 1]! / 10); area += (a[i]! * a[i + 3]! - a[i + 2]! * a[i + 1]!) / 200; } if (Math.abs(area) < 30 || Math.hypot(x + 868, z - 498) < 24 || Math.hypot(x + 716, z - 797) < 20 || Math.hypot(x + 638, z - 1093) < 10) continue; // le tre rocche sono modellate a parte
    if (area > 0) { const q: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i]!, p[i + 1]!); p.splice(0, p.length, ...q); }
    let b = Infinity, u = -Infinity; for (let i = 0; i < p.length; i += 2) { const h = T.quota(p[i]!, p[i + 1]!); b = Math.min(b, h); u = Math.max(u, h); } const k = `${Math.floor(x / 700)},${Math.floor(z / 700)}`; if (!celle.has(k)) { celle.set(k, []); centri.set(k, []); } celle.get(k)!.push({ base: b - 1, alto: u - b + 1 + (e[0] ? e[0] / 10 : altezzaStimata(Math.abs(area))), tipo: e[1], stimata: !e[0], tetto: TETTI.get(e), pianta: p, terra: u - b + 1 }); const K = celle.get(k)!.at(-1)!; vesti(e, K); centri.get(k)!.push(x, z);
  }
  const mc = innesta(matCase(), { vComune: 'attribute vec2 centro; uniform vec3 uForo;', vInizio: 'if (max(abs(centro.x - uForo.x), abs(centro.y - uForo.y)) < uForo.z) transformed = vec3(0., -1e4, 0.);' }, { uForo: foro });
  for (const [k, c] of celle) { const cen = centri.get(k)!, pos: number[] = [], pezzi = c.map((q) => edifici([q], mc, true)!); const g = new THREE.BufferGeometry(); let tot = 0; for (const m of pezzi) tot += m.geometry.getAttribute('position').count; for (const [n, dim] of [['position', 3], ['normal', 3], ['color', 3], ['muro', 4], ['stile', 4]] as const) { const v = new Float32Array(tot * dim); let i = 0; for (const m of pezzi) { const a = m.geometry.getAttribute(n).array as Float32Array; v.set(a, i); i += a.length; } g.setAttribute(n, new THREE.BufferAttribute(v, dim)); }
    pezzi.forEach((m, i) => { for (let j = m.geometry.getAttribute('position').count; j--; ) pos.push(cen[i * 2]!, cen[i * 2 + 1]!); }); g.setAttribute('centro', new THREE.Float32BufferAttribute(pos, 2)); const m = new THREE.Mesh(g, mc); m.matrixAutoUpdate = false; o.add(m); }
  return o;
}
