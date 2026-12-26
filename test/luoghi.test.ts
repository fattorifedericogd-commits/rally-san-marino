/** Dettagli dei luoghi e giro libero. */
import { describe, expect, it } from 'vitest';
import { Auto, DT } from '../src/nucleo/auto';
import { AUTO } from '../src/nucleo/configAuto';
import { Dettagli } from '../src/nucleo/dettagli';
import { Libero } from '../src/nucleo/gara';
import { Ostacoli } from '../src/nucleo/ostacoli';
import { nuovoPunto, Suolo } from '../src/nucleo/suolo';
import { dati as leggi } from './aiuto';

const dati = await leggi(), d = dati.dettagli, suolo = new Suolo(dati.terreno, dati.grafo, null), dettagli = new Dettagli(dati, suolo, 96), p = nuovoPunto();
const settore = (x: number, z: number) => { const g = dettagli.settore(Math.floor(x / 96), Math.floor(z / 96)); let r = g.next(); while (!r.done) r = g.next(); return r.value; };
describe('giro libero', () => {
  for (const l of d.luoghi) it(`da ${l[0]}`, () => {
    const o = new Ostacoli(), auto = new Auto(AUTO[1]!, suolo, o); for (const a of [-96, 0, 96]) for (const b of [-96, 0, 96]) { const s = settore(l[1] + a, -l[2] + b); if (s) Dettagli.ostacoli(s, o); }
    const g = new Libero(dati.grafo, auto, l); expect(suolo.punto(auto.p[0], auto.p[2], p).carreggiata).toBeLessThan(-0.8);
    for (let i = 0; i < 2.5 / DT; i++) g.passo({ gas: 0.5, freno: 0, sterzo: 0, mano: 0 }); expect(auto.vAvanti).toBeGreaterThan(3); expect(auto.urto).toBeLessThan(1);
    g.rientra(); expect(auto.velocita).toBeLessThan(0.5); expect(suolo.punto(auto.p[0], auto.p[2], p).carreggiata).toBeLessThan(-0.8);
  });
});
describe('dettagli', () => {
  it('le strisce pedonali stanno sulla carreggiata', () => { const fuori = d.strisce.filter(([x, y]) => suolo.punto(x / 10, -y / 10, p).carreggiata > 0.5).length; expect(fuori / d.strisce.length).toBeLessThan(0.06); });
  it('le isole delle rotonde sono alla quota delle strade', () => { for (const r of d.rotonde) { const x = r.x + r.cx, z = -(r.y + r.cy), c = suolo.quota(x, z); let m = 0; for (let i = 0; i < 12; i++) m += suolo.quota(x + Math.cos(i / 1.9) * (r.isola + 1), z + Math.sin(i / 1.9) * (r.isola + 1)) / 12; expect(Math.abs(c - m), `${r.nome ?? ''} ${r.x},${r.y}`).toBeLessThan(0.8); } });
  it('le auto in sosta non occupano la carreggiata', () => { const l = d.auto ?? []; let n = 0; for (const [x, y] of l) if (suolo.punto(x / 10, -y / 10, p).carreggiata < -1.6 ) n++; console.log('auto', l.length, 'su strade di servizio o vicoli', n); expect(n / Math.max(1, l.length)).toBeLessThan(0.03); });
});
