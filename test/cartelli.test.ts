import { expect, it } from 'vitest';
import { nuovoPunto, Suolo } from '../src/nucleo/suolo';
import { Dettagli } from '../src/nucleo/dettagli';
import { DISEGNI } from '../src/resa/cartelli';
import { dati as leggi } from './aiuto';

it('ogni cartello ha il suo disegno, e nessun palo sta sulla carreggiata salvo sulle isole', async () => {
  const dati = await leggi(), suolo = new Suolo(dati.terreno, dati.grafo, null), pali = dati.dettagli.pali!; expect(pali.length).toBeGreaterThan(500);
  for (const [, , , , ...codici] of pali) { expect(codici.length).toBeGreaterThan(0); for (const c of codici) expect(DISEGNI[c], c).toBeTypeOf('function'); }
  const d = new Dettagli(dati, suolo, 96), p = nuovoPunto(), chiavi = new Set(pali.map(([x, y]) => `${Math.floor(x / 960)},${Math.floor(-y / 960)}`)); let n = 0;
  for (const k of chiavi) { const [c, r] = k.split(',').map(Number) as [number, number], g = d.settore(c, r); let e = g.next(); while (!e.done) e = g.next(); for (const t of e.value!.pali) { n++; if (!t.isola) expect(suolo.punto(t.x, t.z, p).carreggiata).toBeGreaterThan(0.1); } }
  expect(n).toBeGreaterThan(pali.length * 0.93);
});
