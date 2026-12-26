import { describe, expect, it } from 'vitest';
import { Dettagli, type Insegna } from '../src/nucleo/dettagli';
import { Paesaggio, UsoSuolo, type Casa } from '../src/nucleo/paesaggio';
import { nuovoPunto, Suolo } from '../src/nucleo/suolo';
import { dati as leggi } from './aiuto';

const dati = await leggi(), suolo = new Suolo(dati.terreno, dati.grafo, null), dettagli = new Dettagli(dati, suolo, 96), uso = new UsoSuolo(dati), p = nuovoPunto(); suolo.pavimento = uso.pavimento;
const paesaggio = new Paesaggio(dati, uso, suolo, 96), fine = <T>(g: Generator<void, T>): T => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
const muro = (c: Casa, x: number, z: number): number => { let m = Infinity; const q = c.pianta; for (let i = 0; i < q.length; i += 2) { const ax = q[i]!, az = q[i + 1]!, bx = q[(i + 2) % q.length]! - ax, bz = q[(i + 3) % q.length]! - az, t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1))); m = Math.min(m, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return m; };
describe('insegne lette nelle foto', () => {
  const lette = dati.dettagli.insegne.filter((i) => i.length > 7);
  it('su una parete, fuori dalla strada, sopra la testa di chi passa e sotto la gronda', () => {
    const storte: string[] = [];
    for (const i of lette) {
      const x = i[0] / 10, z = -i[1] / 10, c = Math.floor(x / 96), r = Math.floor(z / 96), s = fine(dettagli.settore(c, r))!, q = s.insegne.find((e) => e.nome === i[6] && e.quota) as Insegna; expect(q, i[6]).toBeDefined();
      const case_ = [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => fine(paesaggio.contenuto(c + a, r + b)).case)), v = case_.map((e) => [muro(e, q.x, q.z), e] as const).sort((a, b) => a[0] - b[0])[0]!, tetto = v[1].base + v[1].alto; suolo.punto(q.x, q.z, p);
      if (v[0] > 0.6 || p.bordo < 0.15 || q.y - p.h < 2.25 || q.y + q.alta! > tetto + 0.1) storte.push(`${i[6]}: parete ${v[0].toFixed(1)} bordo ${p.bordo.toFixed(1)} sopra il suolo ${(q.y - p.h).toFixed(1)} cima ${(q.y + q.alta! - p.h).toFixed(1)} gronda ${(tetto - p.h).toFixed(1)} ${v[1].stimata ? 'altezza stimata' : ''}`);
    }
    expect(lette.length).toBe(44); expect(storte).toEqual([]);
  });
  it('nessuna parola tagliata e nessun doppione sulla stessa parete', () => {
    const v = dati.dettagli.insegne; expect(v.filter((i) => i[6].length > 42).map((i) => i[6])).toEqual([]);
    expect(lette.filter((a) => v.some((b) => a !== b && a[6].toLowerCase() === b[6].toLowerCase() && Math.hypot(a[0] - b[0], a[1] - b[1]) < 600)).map((i) => i[6])).toEqual([]);
  });
});
