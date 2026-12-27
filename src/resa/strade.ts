/** Nastri stradali. Margini, strade laterali e prova stanno su tre strati: la prova copre sempre le altre. */
import * as THREE from 'three';
import { nuovoPunto, type Nastro, type Suolo } from '../nucleo/suolo';
import { PALETTE } from './palette';

const FONDO = Object.fromEntries(Object.entries(PALETTE.fondi).map(([k, v]) => [k, new THREE.Color(v)])) as Record<string, THREE.Color>, p = nuovoPunto();
class Reticolo {
  pos: number[] = []; nor: number[] = []; ix: number[] = []; col: number[] = []; corsia: number[] = []; dati: number[] = []; bordo: number[] = [];
  mesh(m: THREE.Material): THREE.Mesh | null {
    if (!this.ix.length) return null; const g = new THREE.BufferGeometry(), a = (n: string, v: number[], k: number): void => { if (v.length) g.setAttribute(n, new THREE.Float32BufferAttribute(v, k)); };
    a('position', this.pos, 3); a('normal', this.nor, 3); a('color', this.col, 3); a('corsia', this.corsia, 2); a('dati', this.dati, 4); a('bordo', this.bordo, 1); g.setIndex(this.ix); const w = new THREE.Mesh(g, m); w.receiveShadow = true; return w;
  }
}
/** Griglia righe × colonne con una riga in più ai capi: le normali restano continue tra un settore e l'altro. */
function griglia(x: Float64Array, y: Float64Array, z: Float64Array, col: number, righe: number, saltaPrima: boolean, saltaUltima: boolean, o: Reticolo, piatto: number, tieni: (r: number, c: number) => boolean): void {
  const r0 = saltaPrima ? 1 : 0, r1 = saltaUltima ? righe - 1 : righe, base = o.pos.length / 3, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let r = r0; r < r1; r++) for (let c = 0; c < col; c++) { const i = r * col + c, u = (Math.max(0, r - 1)) * col + c, d = Math.min(righe - 1, r + 1) * col + c, s = r * col + Math.max(0, c - 1), e = r * col + Math.min(col - 1, c + 1); a.set(x[d]! - x[u]!, y[d]! - y[u]!, z[d]! - z[u]!); b.set(x[e]! - x[s]!, y[e]! - y[s]!, z[e]! - z[s]!); a.cross(b).normalize(); if (a.y < 0) a.negate(); a.y += piatto; a.normalize(); o.pos.push(x[i]!, y[i]!, z[i]!); o.nor.push(a.x, a.y, a.z); }
  for (let r = r0; r + 1 < r1; r++) for (let c = 0; c + 1 < col; c++) if (tieni(r, c)) { const i = base + (r - r0) * col + c; o.ix.push(i, i + 1, i + col, i + 1, i + col + 1, i + col); }
}
export function* strade(pezzi: [Nastro, number][], lungo: number, suolo: Suolo, mat: { margini: THREE.Material; laterali: THREE.Material; prova: THREE.Material }): Generator<void, THREE.Mesh[]> {
  const mg = new Reticolo(), lt = new Reticolo(), pr = new Reticolo();
  for (const [n, i0] of pezzi) {
    const ni = suolo.nastri.indexOf(n);
    const passo = n.priorita ? 2 : 3, ult = n.x.length - 1, i1 = Math.min(i0 + lungo, ult), a = Math.max(0, i0 - 1), b = Math.min(ult, i1 + 1), righe = b - a + 1, f = FONDO[n.fondo]!, sterrata = n.fondo === 'sterrato' || n.fondo === 'ghiaia' ? 1 : 0, tot = righe * 5, x = new Float64Array(tot), y = new Float64Array(tot), z = new Float64Array(tot), dentro = new Uint8Array(tot), o = n.priorita ? pr : lt, M = 10, mx = new Float64Array(righe * M), my = new Float64Array(righe * M), mz = new Float64Array(righe * M);
    for (let r = 0; r < righe; r++) {
      const i = a + r, h = Math.max(0, i - 1), k = Math.min(ult, i + 1), dx = n.x[k]! - n.x[h]!, dz = n.z[k]! - n.z[h]!, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, sg = n.segni[i]!, w = n.semi[i]!, t = w + n.banchina[i]!, vera = !(i < i0 || i > i1); let sx = 1, dx_ = 1;
      for (let c = 0; c < 5; c++) { const q = w * (c / 2 - 1), j = r * 5 + c; x[j] = n.x[i]! + nx * q; z[j] = n.z[i]! + nz * q; suolo.punto(x[j]!, z[j]!, p, n.y[i]! + 0.8); y[j] = p.h + (n.priorita ? 0.03 : 0.015); if (!n.priorita && p.prova < -0.8) dentro[j] = 1; if ((c === 0 || c === 4) && !n.strato[i] && (n.priorita ? p.laterale < 0.15 : p.prova < 0.15 || suolo.altra(x[j]!, z[j]!, ni) < -0.3)) { if (c) dx_ = 0; else sx = 0; } }
      if (vera) for (let c = 0; c < 5; c++) { o.col.push(f.r, f.g, f.b); o.corsia.push(w * (c / 2 - 1), i * passo); const st = sg & 4 && !sterrata ? 1 : 0; o.dati.push(w, st * sx, st * dx_, sterrata ? 1 : -(sg & 3) * sx * dx_); }
      [-t - 3.1, -t - 2.5, -t - 1.1, -t, -w + 0.45, w - 0.45, t, t + 1.1, t + 2.5, t + 3.1].forEach((q, c) => {
        const j = r * M + c, vx = n.x[i]! + nx * q, vz = n.z[i]! + nz * q; suolo.terra(vx, vz, p); mx[j] = vx; mz[j] = vz; const oltre = Math.abs(q) - w; my[j] = c === 0 || c === M - 1 ? p.h - 0.4 : p.h + (oltre > 0 && p.bordo < oltre * 0.35 - 0.2 ? -0.3 : 0.01); if (vera) mg.bordo.push(p.carreggiata);
      });
    }
    griglia(x, y, z, 5, righe, a < i0, b > i1, o, 2.2, (r, c) => { const j = r * 5 + c; return !(dentro[j] && dentro[j + 1] && dentro[j + 5] && dentro[j + 6]); });
    griglia(mx, my, mz, M, righe, a < i0, b > i1, mg, 0, (r, c) => c !== 4 && !(n.strato[a + r] && n.strato[a + r + 1]));
    if (!n.priorita) for (const i of [i0 === 0 ? 0 : -1, i1 === ult ? ult : -1]) { // un disco chiude i giunti tra strade laterali
      if (i < 0 || n.strato[i] || suolo.punto(n.x[i]!, n.z[i]!, p, n.y[i]! + 0.8).prova < 3) continue; const w = n.semi[i]!, base = lt.pos.length / 3, S = 14; for (let e = 0; e <= S; e++) { const q = e ? w : 0, vx = n.x[i]! + Math.cos((e / S) * 6.2832) * q, vz = n.z[i]! + Math.sin((e / S) * 6.2832) * q; lt.pos.push(vx, suolo.quota(vx, vz, n.y[i]! + 0.8) + 0.012, vz); lt.nor.push(0, 1, 0); lt.col.push(f.r, f.g, f.b); lt.corsia.push(q, 0); lt.dati.push(w, 0, 0, sterrata); if (e) lt.ix.push(base, base + (e % S) + 1, base + e); }
    }
    yield;
  }
  return [mg.mesh(mat.margini), lt.mesh(mat.laterali), pr.mesh(mat.prova)].filter((m): m is THREE.Mesh => m !== null);
}
