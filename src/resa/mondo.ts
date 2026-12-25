/** Terreno, strade, alberi ed edifici a settori, caricati attorno all'auto. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Dati, Edificio } from '../nucleo/dati';
import { limita, morbido } from '../nucleo/mate';
import type { Ostacoli } from '../nucleo/ostacoli';
import { UsoSuolo, alberi, casa, ostacoliAlberi, ostacoliCasa, type Albero, type Casa } from '../nucleo/paesaggio';
import type { Nastro, Punto, Suolo } from '../nucleo/suolo';
import { retinato } from './materiali';
import { PALETTE } from './palette';

const LATO = 96, PEZZO = 24, RAGGIO = 6;
const lin = (h: number): THREE.Color => new THREE.Color(h);
const colUso = PALETTE.uso.map(lin), colFondo = Object.fromEntries(Object.entries(PALETTE.fondi).map(([k, v]) => [k, lin(v)])) as Record<string, THREE.Color>, colBanchina = lin(PALETTE.banchina);

function specie(dett: number): Record<Albero['specie'], THREE.BufferGeometry> {
  const tinta = (g: THREE.BufferGeometry, c: number | null): THREE.BufferGeometry => { const n = g.getAttribute('position').count, a = new Float32Array(n * 3), k = c === null ? new THREE.Color(1, 1, 1) : lin(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
  const palla = (r: number, x: number, y: number, z: number, sy = 1): THREE.BufferGeometry => { const g = new THREE.IcosahedronGeometry(r, dett), p = g.getAttribute('position'), n = g.getAttribute('normal'); for (let i = 0; i < p.count; i++) { n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); } g.scale(1, sy, 1); g.translate(x, y, z); return tinta(g, null); };
  const tronco = (h: number, r: number): THREE.BufferGeometry => tinta(new THREE.CylinderGeometry(r * 0.7, r, h, 5).translate(0, h / 2, 0), PALETTE.tronco);
  const u = (l: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(l)!; // altezza unitaria
  return { latifoglia: u([tronco(0.4, 0.035), palla(0.23, 0, 0.66, 0, 1.3), palla(0.16, 0.14, 0.5, 0.07), palla(0.15, -0.13, 0.52, -0.08)]), cipresso: u([tronco(0.15, 0.03), palla(0.12, 0, 0.55, 0, 3.7)]), cespuglio: u([palla(0.5, 0, 0.35, 0, 0.8), palla(0.35, 0.4, 0.25, 0.1, 0.8)]), vite: tinta(new THREE.CapsuleGeometry(0.27, 1, 1, dett ? 6 : 4).rotateX(Math.PI / 2).scale(0.9, 1.35, 1).translate(0, 0.6, 0), null), ulivo: u([tronco(0.4, 0.05), palla(0.36, 0, 0.62, 0, 0.8), palla(0.22, 0.24, 0.52, 0)]) };
}

interface Settore { gruppo: THREE.Group; usato: number }
export class Mondo {
  readonly radice = new THREE.Group(); readonly uso: UsoSuolo; private readonly settori = new Map<string, Settore>(); private readonly collisi = new Set<string>();
  private readonly pezzi = new Map<string, [Nastro, number][]>(); private readonly case = new Map<string, Edificio[]>(); private readonly geo = specie(1); private readonly geoLontana = specie(0); private coda: [number, number][] = []; private centro = '';
  private readonly matTerreno = new THREE.MeshLambertMaterial({ vertexColors: true }); private readonly matStrada = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  private readonly matAlberi = retinato(new THREE.MeshLambertMaterial({ vertexColors: true })); private readonly matCase = retinato(new THREE.MeshLambertMaterial({ vertexColors: true }));
  private readonly foro = { value: new THREE.Vector3(0, 0, 0) }; private readonly p: Punto = { h: 0, superficie: 'erba', bordo: 0, carreggiata: 0 }; private readonly c = new THREE.Color();
  constructor(private readonly dati: Dati, private readonly suolo: Suolo, private readonly ostacoli: Ostacoli) {
    this.uso = new UsoSuolo(dati);
    for (const n of suolo.nastri) for (let i = 0; i < n.x.length - 1; i += PEZZO) { const j = Math.min(i + PEZZO / 2, n.x.length - 1); this.in(this.pezzi, n.x[j]!, n.z[j]!).push([n, i]); }
    for (const e of dati.edifici) { const a = e[2] as number[]; this.in(this.case, a[0]! / 10, -a[1]! / 10).push(e); }
    this.radice.add(this.sfondo());
  }
  private chiave(x: number, z: number): string { return `${Math.floor(x / LATO)},${Math.floor(z / LATO)}`; }
  private in<T>(m: Map<string, T[]>, x: number, z: number): T[] { const k = this.chiave(x, z); let l = m.get(k); if (!l) m.set(k, (l = [])); return l; }
  private colore(x: number, z: number, out: THREE.Color): THREE.Color { // media di 4 letture: i confini tra campi restano morbidi
    out.setRGB(0, 0, 0); for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]] as const) out.add(colUso[this.uso.in(x + a, z + b)]!); out.multiplyScalar(0.25);
    const v = 1 + 0.07 * Math.sin(x * 0.021 + Math.sin(z * 0.017) * 2) * Math.cos(z * 0.019); return out.multiplyScalar(v);
  }
  /** Rilievo lontano di tutta la mappa, forato dove ci sono i settori vicini. */
  private sfondo(): THREE.Mesh {
    const l = this.dati.terreno.limiti, P = 50, nx = Math.floor((l.x1 - l.x0) / P), nz = Math.floor((l.z1 - l.z0) / P), v = new Float32Array((nx + 1) * (nz + 1) * 3), k = new Float32Array(v.length), ix: number[] = []; let o = 0;
    for (let r = 0; r <= nz; r++) for (let c = 0; c <= nx; c++, o += 3) { const x = l.x0 + c * P, z = l.z0 + r * P; v[o] = x; v[o + 1] = this.dati.terreno.quota(x, z) - 0.5; v[o + 2] = z; this.colore(x, z, this.c).toArray(k, o); if (r < nz && c < nx) { const a = r * (nx + 1) + c, b = a + nx + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.onBeforeCompile = (s) => {
      s.uniforms['uForo'] = this.foro; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPianta;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPianta = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPianta; uniform vec3 uForo;').replace('#include <clipping_planes_fragment>', 'if (max(abs(vPianta.x - uForo.x), abs(vPianta.y - uForo.y)) < uForo.z) discard;');
    };
    const w = new THREE.Mesh(g, m); w.frustumCulled = false; return w;
  }
  private terreno(x0: number, z0: number): THREE.Mesh {
    let vicino = false; for (let i = 0; i <= 3 && !vicino; i++) for (let j = 0; j <= 3; j++) if (this.suolo.vicinoAStrada(x0 + (i * LATO) / 3.01, z0 + (j * LATO) / 3.01)) { vicino = true; break; }
    const n = vicino ? 48 : 12, d = LATO / n, m = n + 3, h = new Float32Array(m * m), p = this.p; // una riga in più per lato, per normali continue
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) { this.suolo.punto(x0 + (c - 1) * d, z0 + (r - 1) * d, p); h[r * m + c] = p.h - 0.45 * morbido((2.3 - p.bordo) / 1.1); }
    const q = n + 1, tot = q * q + q * 4, v = new Float32Array(tot * 3), nn = new Float32Array(tot * 3), k = new Float32Array(tot * 3), ix: number[] = [], t = new THREE.Vector3();
    for (let r = 0; r < q; r++) for (let c = 0; c < q; c++) {
      const i = (r * q + c) * 3, a = (r + 1) * m + c + 1, x = x0 + c * d, z = z0 + r * d; v[i] = x; v[i + 1] = h[a]!; v[i + 2] = z;
      t.set(h[a - 1]! - h[a + 1]!, 2 * d, h[a - m]! - h[a + m]!).normalize().toArray(nn, i); this.colore(x, z, this.c).toArray(k, i);
      if (r < n && c < n) { const b = r * q + c; if ((r + c) & 1) ix.push(b, b + q, b + 1, b + 1, b + q, b + q + 1); else ix.push(b, b + q, b + q + 1, b, b + q + 1, b + 1); }
    }
    let s = q * q; for (const [f, inv] of [[(i: number): number => i, false], [(i: number): number => n * q + i, true], [(i: number): number => i * q, true], [(i: number): number => i * q + n, false]] as [(i: number) => number, boolean][]) { // gonne ai bordi contro le fessure
      for (let i = 0; i < q; i++) { const a = f(i), o = (s + i) * 3; v[o] = v[a * 3]!; v[o + 1] = v[a * 3 + 1]! - 5; v[o + 2] = v[a * 3 + 2]!; for (let j = 0; j < 3; j++) { nn[o + j] = nn[a * 3 + j]!; k[o + j] = k[a * 3 + j]!; } if (i < n) { const b = f(i + 1); if (inv) ix.push(a, s + i, b, b, s + i, s + i + 1); else ix.push(a, b, s + i, b, s + i + 1, s + i); } } s += q;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); g.setIndex(ix);
    const w = new THREE.Mesh(g, this.matTerreno); w.receiveShadow = true; return w;
  }
  /** Quota del margine: affonda dove cade sulla carreggiata di un'altra strada, così gli incroci restano liberi. */
  private orlo(x: number, z: number, atteso: number): number { const p = this.suolo.punto(x, z, this.p); return p.h + (p.bordo < atteso * 0.4 ? -0.3 : 0.02); }
  private strade(l: [Nastro, number][]): THREE.Mesh {
    const v: number[] = [], k: number[] = [], ix: number[] = [], a = new THREE.Color(), b = new THREE.Color();
    for (const [n, i0] of l) {
      const i1 = Math.min(i0 + PEZZO, n.x.length - 1), f = colFondo[n.fondo]!, sterrata = n.fondo === 'sterrato' || n.fondo === 'ghiaia', lift = n.priorita ? 0.035 : 0.015; let fila = 0;
      for (let i = i0; i <= i1; i++) {
        const p = Math.max(0, i - 1), s = Math.min(n.x.length - 1, i + 1), dx = n.x[s]! - n.x[p]!, dz = n.z[s]! - n.z[p]!, d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d, w = n.semi[i]!, t = w + n.banchina[i]!, base = v.length / 3;
[-t - 3.1, -t - 2.6, -t - 1.2, -t, -w, 0, w, t, t + 1.2, t + 2.6, t + 3.1].forEach((o, j) => {
          const x = n.x[i]! + nx * o, z = n.z[i]! + nz * o, fuori = j < 4 || j > 6; v.push(x, j === 0 || j === 10 ? this.suolo.quota(x, z) - 0.4 : fuori ? this.orlo(x, z, Math.abs(o) - w) : this.suolo.quota(x, z) + lift, z);
          if (j < 3 || j > 7) this.colore(x, z, a); else if (fuori) this.colore(x, z, a).lerp(colBanchina, 0.5); else { a.copy(f); if (sterrata && j === 5) a.lerp(this.colore(x, z, b), 0.4); }
          k.push(a.r, a.g, a.b); if (i > i0 && j < 10) { const c = base + j, q = fila + j; ix.push(q, q + 1, c, q + 1, c + 1, c); }
        }); fila = base;
        // svolte strette e capi: un disco copre il ventaglio esterno e il giunto con le altre strade
        const giro = i > 0 && i < n.x.length - 1 ? Math.abs(Math.atan2((n.x[i]! - n.x[i - 1]!) * (n.z[i + 1]! - n.z[i]!) - (n.z[i]! - n.z[i - 1]!) * (n.x[i + 1]! - n.x[i]!), (n.x[i]! - n.x[i - 1]!) * (n.x[i + 1]! - n.x[i]!) + (n.z[i]! - n.z[i - 1]!) * (n.z[i + 1]! - n.z[i]!))) : 1;
        if (giro > 0.16) { const c = v.length / 3, S = 20; v.push(n.x[i]!, this.suolo.quota(n.x[i]!, n.z[i]!) + lift, n.z[i]!); k.push(f.r, f.g, f.b); for (const [q, tipo] of [[w, 0], [t, 1], [t + 1.4, 2], [t + 2.8, 3]] as const) for (let e = 0; e < S; e++) { const x = n.x[i]! + Math.cos((e / S) * 6.2832) * q, z = n.z[i]! + Math.sin((e / S) * 6.2832) * q, y = tipo === 3 ? this.suolo.quota(x, z) - 0.4 : tipo ? this.orlo(x, z, q - w) - 0.02 : this.suolo.quota(x, z) + lift; v.push(x, y, z); if (tipo === 0) a.copy(f); else { this.colore(x, z, a); if (tipo === 1) a.lerp(colBanchina, 0.5); } k.push(a.r, a.g, a.b); }
          for (let e = 0; e < S; e++) { const g = (e + 1) % S; ix.push(c, c + 1 + g, c + 1 + e); if (!n.priorita || i > 0) for (const o of [0, S, S * 2]) { const A = c + 1 + o + e, B = c + 1 + o + g; ix.push(A, B, A + S, B, B + S, A + S); } } }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.matStrada); m.receiveShadow = true; return m;
  }
  private piante(l: Albero[]): THREE.Object3D[] {
    const o: THREE.Object3D[] = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), t = new THREE.Vector3();
    for (const sp of Object.keys(this.geo) as Albero['specie'][]) {
      const e = l.filter((a) => a.specie === sp); if (!e.length) continue; const w = new THREE.InstancedMesh(this.geo[sp], this.matAlberi, e.length); w.userData['sp'] = sp;
      e.forEach((a, i) => { w.setMatrixAt(i, m.compose(t.set(a.x, a.y - 0.1, a.z), q.setFromAxisAngle(su, sp === 'vite' ? 0 : a.giro), s.set(a.alto, a.alto * (0.9 + a.tinta * 0.2), a.alto))); this.c.set(sp === 'latifoglia' ? PALETTE.chiome[Math.floor(a.tinta * 4.99)]! : PALETTE[sp]); w.setColorAt(i, this.c); });
      w.castShadow = true; w.receiveShadow = true; w.computeBoundingSphere(); o.push(w);
    }
    return o;
  }
  private edifici(l: Casa[]): THREE.Mesh {
    const v: number[] = [], k: number[] = [], tri = (a: number[], b: number[], c: number[], col: THREE.Color): void => { v.push(...a, ...c, ...b); for (let i = 0; i < 3; i++) k.push(col.r, col.g, col.b); }, tetto = lin(PALETTE.tetto), piano = lin(PALETTE.piano);
    for (const c of l) {
      const p = c.pianta, n = p.length / 2, y0 = c.base, y1 = c.base + c.alto, muro = lin(PALETTE.muri[Math.abs(Math.round(p[0]! * 7 + p[1]!)) % PALETTE.muri.length]!), P = (i: number, y: number): number[] => [p[(i % n) * 2]!, y, p[(i % n) * 2 + 1]!];
      for (let i = 0; i < n; i++) { tri(P(i, y0), P(i + 1, y0), P(i + 1, y1), muro); tri(P(i, y0), P(i + 1, y1), P(i, y1), muro); }
      const lung = (i: number): number => Math.hypot(p[((i + 1) % n) * 2]! - p[i * 2]!, p[((i + 1) % n) * 2 + 1]! - p[i * 2 + 1]!);
      if (n === 4 && c.alto > 3) { // falde semplici, colmo lungo il lato maggiore
        const s = lung(0) >= lung(1) ? 0 : 1, h = Math.min(lung(s + 1) * 0.22, 2.6), med = (i: number, j: number): number[] => { const a = P(i, y1), b = P(j, y1); return [(a[0]! + b[0]!) / 2, y1 + h, (a[2]! + b[2]!) / 2]; }, m1 = med(s + 1, s + 2), m0 = med(s + 3, s + 4);
        tri(P(s, y1), P(s + 1, y1), m1, tetto); tri(P(s, y1), m1, m0, tetto); tri(P(s + 2, y1), P(s + 3, y1), m0, tetto); tri(P(s + 2, y1), m0, m1, tetto); tri(P(s + 1, y1), P(s + 2, y1), m1, muro); tri(P(s + 3, y1), P(s + 4, y1), m0, muro);
      } else for (const [a, b, d] of THREE.ShapeUtils.triangulateShape(Array.from({ length: n }, (_, i) => new THREE.Vector2(p[i * 2]!, p[i * 2 + 1]!)), [])) tri(P(a!, y1), P(b!, y1), P(d!, y1), c.alto > 3 && c.tipo !== 'industrial' ? tetto : piano);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.matCase); m.castShadow = true; m.receiveShadow = true; return m;
  }
  private crea(c: number, r: number): void {
    const k = `${c},${r}`, x0 = c * LATO, z0 = r * LATO, l = this.dati.terreno.limiti; if (this.settori.has(k)) return; const g = new THREE.Group(); this.settori.set(k, { gruppo: g, usato: 0 });
    if (x0 + LATO < l.x0 || x0 > l.x1 || z0 + LATO < l.z0 || z0 > l.z1) return;
    g.add(this.terreno(x0, z0)); const s = this.pezzi.get(k); if (s) g.add(this.strade(s));
    const a = alberi(x0, z0, LATO, this.uso, this.suolo), e = (this.case.get(k) ?? []).map((q) => casa(q, this.suolo)); for (const o of this.piante(a)) g.add(o); if (e.length) g.add(this.edifici(e));
    if (!this.collisi.has(k)) { this.collisi.add(k); ostacoliAlberi(a, this.ostacoli); e.forEach((q) => ostacoliCasa(q, this.ostacoli)); }
    g.traverse((o) => { o.matrixAutoUpdate = false; }); this.radice.add(g);
  }
  /** Chiome e filari oltre due settori usano la versione leggera. */
  private dettaglio(c: number, r: number, solo?: string): void {
    for (const k of solo ? [solo] : this.settori.keys()) { const [a, b] = k.split(',').map(Number) as [number, number], g = Math.max(Math.abs(a - c), Math.abs(b - r)) > 1 ? this.geoLontana : this.geo; for (const o of this.settori.get(k)!.gruppo.children) if (o instanceof THREE.InstancedMesh) o.geometry = g[o.userData['sp'] as Albero['specie']]; }
  }
  /** Aggiorna i settori attorno all'auto. budget = millisecondi disponibili in questo fotogramma. */
  aggiorna(x: number, z: number, budget: number): number {
    const c = Math.floor(x / LATO), r = Math.floor(z / LATO), k = `${c},${r}`;
    const cambia = k !== this.centro; if (cambia) {
      this.centro = k; this.coda = [];
      for (let i = -RAGGIO; i <= RAGGIO; i++) for (let j = -RAGGIO; j <= RAGGIO; j++) if (!this.settori.has(`${c + i},${r + j}`)) this.coda.push([c + i, r + j]);
      this.coda.sort((a, b) => Math.hypot(b[0] - c, b[1] - r) - Math.hypot(a[0] - c, a[1] - r));
      for (const [q, s] of this.settori) { const [a, b] = q.split(',').map(Number) as [number, number]; if (Math.max(Math.abs(a - c), Math.abs(b - r)) > RAGGIO + 1) { this.radice.remove(s.gruppo); s.gruppo.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); else if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); }); this.settori.delete(q); } }
    }
    if (cambia) this.dettaglio(c, r);
    const t = performance.now(); while (this.coda.length && performance.now() - t < budget) { const [a, b] = this.coda.pop()!; this.crea(a, b); this.dettaglio(c, r, `${a},${b}`); }
    // il foro nello sfondo copre solo la zona quadrata già completa
    let pieno = RAGGIO; for (const [a, b] of this.coda) pieno = Math.min(pieno, Math.max(Math.abs(a - c), Math.abs(b - r)) - 1);
    this.foro.value.set((c + 0.5) * LATO, (r + 0.5) * LATO, limita((pieno + 0.5) * LATO, 0, 1e4)); return this.coda.length;
  }
}
