import { describe, expect, it } from 'vitest';
import { distributore, fari, larghezzaPorta, recinzione, type Distributore } from '../src/nucleo/campi';
import { Dettagli } from '../src/nucleo/dettagli';
import { Paesaggio, UsoSuolo } from '../src/nucleo/paesaggio';
import { nuovoPunto, Suolo } from '../src/nucleo/suolo';
import { campo, Reti, stazione, tribuna } from '../src/resa/campi';
import { Costruttore } from '../src/resa/costruttore';
import { dati as leggi } from './aiuto';

const dati = await leggi(), suolo = new Suolo(dati.terreno, dati.grafo, null), dettagli = new Dettagli(dati, suolo, 96), { campi } = dettagli, uso = new UsoSuolo(dati), p = nuovoPunto(); suolo.pavimento = uso.pavimento;
describe('campi sportivi', () => {
  it('sono piani: dislivello sulla superficie sotto i 10 cm, tranne nei 3 m accanto a una strada, dove si raccordano', () => {
    const storti: string[] = []; for (const c of campi.tutti) { let a = Infinity, b = -Infinity; for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const [x, z] = c.punto(c.su + (i * c.L) / 20, c.sv + (j * c.W) / 20); if (c.bordo(x, z) > 0 || suolo.punto(x, z, p).vie < 3) continue; a = Math.min(a, p.h); b = Math.max(b, p.h); } if (b - a > 0.1) storti.push(`${c.f.tipo} ${c.x} ${-c.z}: ${(b - a).toFixed(2)}`); }
    expect(campi.tutti.length).toBe(57); expect(storti).toEqual([]);
  });
  it('righe regolamentari per il tennis e dentro la superficie per tutti', () => { for (const c of campi.tutti) { if (c.f.tipo === 'tennis') expect([c.l, c.w]).toEqual([23.8, 11]); expect(c.l).toBeLessThanOrEqual(c.L + 0.01); expect(c.w).toBeLessThanOrEqual(c.W + 0.01); if (c.f.porte) expect(larghezzaPorta(c)).toBeLessThan(c.w); } });
  it('nessun albero, auto in sosta, recinzione o palo sulle strade o sui campi', () => {
    const paesaggio = new Paesaggio(dati, uso, suolo, 96); for (const c of campi.tutti) { for (const e of recinzione(c, suolo, campi)) expect(suolo.punto((e.ax + e.bx) / 2, (e.az + e.bz) / 2, p).bordo).toBeGreaterThan(0.5); for (const e of fari(c, suolo, campi)) expect(suolo.punto(e.x, e.z, p).bordo).toBeGreaterThan(0.5); for (const t of paesaggio.alberi(Math.floor(c.x / 96), Math.floor(c.z / 96))) expect(campi.nel(t.x, t.z)).toBeNull(); }
    expect((dati.dettagli.auto ?? []).filter(([x, y]) => campi.nel(x / 10, -y / 10, -1)).length).toBe(0);
  });
  it('restano leggeri: meno di 12.000 triangoli ciascuno, tribune comprese', () => {
    const paesaggio = new Paesaggio(dati, uso, suolo, 96); let tribune = 0, max = 0;
    for (const c of campi.tutti) { const t = { fondi: new Costruttore(), righe: new Costruttore(), o: new Costruttore(), reti: new Reti() }; campo(c, suolo, campi, t); const n = (t.fondi.v.length + t.righe.v.length + t.o.v.length + t.reti.v.length) / 9; max = Math.max(max, n); expect([...t.fondi.v, ...t.righe.v, ...t.o.v, ...t.reti.v].every(Number.isFinite)).toBe(true); }
    for (const e of dati.edifici) if (e[1] === 'grandstand') { const a = e[2] as number[], v = paesaggio.contenuto(Math.floor(a[0]! / 960), Math.floor(-a[1]! / 960)); let w = v.next(); while (!w.done) w = v.next(); for (const k of w.value.case) if (k.campo) { tribune++; const o = new Costruttore(); tribuna(k, k.campo, suolo, o, false); max = Math.max(max, o.v.length / 9); expect(o.v.length).toBeGreaterThan(0); } }
    expect(tribune).toBeGreaterThanOrEqual(6); console.log('triangoli massimi', max); expect(max).toBeLessThan(12000);
  });
});
describe('distributori', () => {
  const tutti: Distributore[] = (dati.dettagli.distributori ?? []).map((f) => distributore(f, suolo));
  it('18, con pompe e totem fuori dalla strada su un piazzale pavimentato e quasi piano', () => {
    expect(tutti.length).toBe(18); const male: string[] = [];
    for (const d of tutti) { if (suolo.punto(d.totem.x, d.totem.z, p).bordo < 0.5) male.push(`${d.f.nome} totem in strada`); for (const i of d.isole) { if (suolo.punto(i.x, i.z, p).bordo < 1) male.push(`${d.f.nome} pompe in strada`); if (!uso.pavimento(i.x, i.z)) male.push(`${d.f.nome} pompe sull'erba`); const a = suolo.quota(i.x + i.ax * 1.9, i.z + i.az * 1.9), b = suolo.quota(i.x - i.ax * 1.9, i.z - i.az * 1.9); if (Math.abs(a - b) > 0.35) male.push(`${d.f.nome} pompe in pendenza ${(a - b).toFixed(2)}`); if (d.pianta && d.y + 4.7 - p.h < 3.9) male.push(`${d.f.nome} pensilina bassa`); } const o = new Costruttore(); stazione(d, suolo, o); if (!o.v.every(Number.isFinite)) male.push(`${d.f.nome} geometria`); }
    expect(male).toEqual([]);
  });
});
