/** Cavalcavia e sottopassaggi: due livelli distinti, entrambi percorribili. Righe e specie degli alberi. */
import { describe, expect, it } from 'vitest';
import { CODICI, SPECIE } from '../src/nucleo/flora';
import { nuovoPunto, Suolo } from '../src/nucleo/suolo';
import { mezzerie } from '../src/nucleo/tappa';
import { dati as leggi } from './aiuto';

const dati = await leggi(), suolo = new Suolo(dati.terreno, dati.grafo, null), p = nuovoPunto();
describe('ponti e gallerie', () => {
  it('ce ne sono di entrambi i tipi', () => { expect(suolo.opere.filter((o) => o.tipo === 'ponte').length).toBeGreaterThan(40); expect(suolo.opere.filter((o) => o.tipo === 'galleria').length).toBeGreaterThan(10); });
  it('chi sta sull’opera resta sul suo piano', () => {
    for (const o of suolo.opere) for (let j = 1; j + 1 < o.x.length; j++) { const h = suolo.punto(o.x[j]!, o.z[j]!, p, o.y[j]! + 0.8).h; expect(Math.abs(h - o.y[j]!)).toBeLessThan(0.35); expect(p.superficie).not.toBe('erba'); }
  });
  it('in galleria c’è il soffitto, e sotto un ponte ci passa un’auto', () => {
    let sotto = 0; for (const o of suolo.opere) { const j = o.x.length >> 1, x = o.x[j]!, z = o.z[j]!, y = o.y[j]!; if (o.x.length < 5) continue; // i ponticelli di pochi metri hanno sotto solo la propria prosecuzione
      if (o.tipo === 'galleria') { const s = suolo.soffitto(x, z, y + 1) - y; expect(s).toBeGreaterThan(2); expect(s).toBeLessThan(7); } else { suolo.terra(x, z, p); if (p.carreggiata < 0) { sotto++; expect(y - o.misura - p.h).toBeGreaterThan(4); } } }
    expect(sotto).toBeGreaterThan(5);
  });
});
describe('righe', () => {
  it('tipo 3: continua nelle curve strette, tratteggiata nei rettilinei', () => {
    const n = 120, x = new Float64Array(n), z = new Float64Array(n), s = new Uint8Array(n).fill(3 | 4); for (let i = 0; i < n; i++) if (i < 60) z[i] = -i * 2; else { const a = ((i - 59) * 2) / 40; x[i] = 40 - 40 * Math.cos(a); z[i] = -118 - 40 * Math.sin(a); }
    mezzerie(x, z, s); expect(s[20]! & 3).toBe(1); expect(s[90]! & 3).toBe(2); expect(s[20]! & 4).toBe(4);
  });
  it('le strade principali hanno la mezzeria', () => { let con = 0, tot = 0; for (const a of dati.grafo.archi) if (a.classe === 'secondary' && !a.senso && !a.anello) { tot += a.n; if (a.mezzeria) con += a.n; } expect(con / tot).toBeGreaterThan(0.85); });
});
it('ogni albero ha una specie nota e le conifere sono una minoranza', () => {
  const c = new Array<number>(16).fill(0), A = dati.alberi; for (let i = -20; i < 20; i++) for (let j = -20; j < 20; j++) A.nel(i * 2, j * 2, (_x, _z, _alto, _chioma, s) => { c[s]!++; });
  const tot = c.reduce((a, b) => a + b); expect(tot).toBeGreaterThan(5000); expect(CODICI.length).toBe(16); for (const n of CODICI) expect(SPECIE[n].tinte.length).toBeGreaterThan(0); expect((c[11]! + c[12]! + c[13]! + c[14]!) / tot).toBeLessThan(0.12);
});
