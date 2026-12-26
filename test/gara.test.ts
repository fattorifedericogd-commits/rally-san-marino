/** Gare complete con ostacoli veri: conto alla rovescia, tappa intera, arrivo. TAPPA e AUTO_I limitano il giro. */
import { describe, expect, it } from 'vitest';
import { Auto, DT } from '../src/nucleo/auto';
import { AUTO } from '../src/nucleo/configAuto';
import { Gara, PENALITA_RIENTRO } from '../src/nucleo/gara';
import { Ostacoli } from '../src/nucleo/ostacoli';
import { allestisci, ostacoliAllestimento } from '../src/nucleo/allestimento';
import { Dettagli, ostacoliRotonda } from '../src/nucleo/dettagli';
import { Paesaggio, UsoSuolo } from '../src/nucleo/paesaggio';
import { Pilota } from '../src/nucleo/pilota';
import { nuovoPunto, Suolo, type Punto } from '../src/nucleo/suolo';
import { Percorso, passiTappa } from '../src/nucleo/tappa';
import { dati as leggi } from './aiuto';

const dati = await leggi();

const L = 96;
export function prepara(id: string): { percorso: Percorso; suolo: Suolo; ostacoli: Ostacoli; invasioni: number } {
  const t = dati.tappe.find((q) => q.id === id)!, percorso = new Percorso(dati.grafo, passiTappa(dati.grafo, t)), suolo = new Suolo(dati.terreno, dati.grafo, percorso), ostacoli = new Ostacoli(), uso = new UsoSuolo(dati), vicini = new Set<string>();
  for (let s = 0; s < percorso.lunghezza; s += 10) { const p = percorso.punto(s); for (const a of [-25, 0, 25]) for (const b of [-25, 0, 25]) vicini.add(`${Math.floor((p.x + a) / L)},${Math.floor((p.z + b) / L)}`); }
  const p: Punto = nuovoPunto(), dettagli = new Dettagli(dati, suolo, L), paesaggio = new Paesaggio(dati, uso, suolo, L); let invasioni = 0; ostacoliAllestimento(allestisci(percorso, suolo, dati.grafo), percorso, ostacoli);
  for (const k of vicini) {
    const [c, r] = k.split(',').map(Number) as [number, number], g = paesaggio.contenuto(c, r); let e = g.next(); while (!e.done) e = g.next(); const cont = e.value; Paesaggio.ostacoli(cont, ostacoli);
    const v = dettagli.settore(c, r); let w = v.next(); while (!w.done) w = v.next(); if (w.value) { Dettagli.ostacoli(w.value, ostacoli); for (const x of w.value.rotonde) ostacoliRotonda(x, suolo, ostacoli); }
    for (const { pianta: q } of cont.case) { let dentro = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const n = Math.ceil(Math.hypot(q[i]! - q[j]!, q[i + 1]! - q[j + 1]!) / 0.5); for (let h = 0; h <= n; h++) if (suolo.punto(q[j]! + ((q[i]! - q[j]!) * h) / n, q[j + 1]! + ((q[i + 1]! - q[j + 1]!) * h) / n, p).prova < 0) dentro = true; } if (dentro) invasioni++; }
  }
  return { percorso, suolo, ostacoli, invasioni };
}
describe('gara completa con ostacoli', () => {
  for (const t of dati.tappe) {
    if (process.env['TAPPA'] && process.env['TAPPA'] !== t.id) continue;
    it(`${t.nome}`, () => {
      const { percorso, suolo, ostacoli, invasioni } = prepara(t.id), righe: string[] = [`${t.nome}: edifici sulla carreggiata ${invasioni}`];
      for (const c of t.id === 'i-laghi' ? AUTO : [AUTO[2]!]) {
        const auto = new Auto(c, suolo, ostacoli), gara = new Gara(percorso, auto), pilota = new Pilota(percorso, auto); let urti = 0, primo = 0, prima = 0, fermo = 0, limite = percorso.lunghezza / 5; const dove: number[] = [];
        while (gara.stato !== 'arrivo' && gara.tempo < limite) { gara.passo(pilota.guida(auto)); if (auto.urto > 1 && prima <= 1) { urti++; dove.push(Math.round(gara.s)); primo ||= gara.s; } prima = auto.urto; fermo = auto.velocita < 1 && gara.stato === 'corsa' ? fermo + DT : 0; if (fermo > 4) { dove.push(-Math.round(gara.s)); break; } }
        righe.push(`  ${c.nome}: ${gara.stato} ${gara.totale.toFixed(1)} s, urti ${urti}, rientri ${gara.rientri} ${dove.slice(0, 12).join(' ')}`);
        expect.soft(gara.stato, `${t.nome}, ${c.nome}, fermo a ${gara.s.toFixed(0)} m`).toBe('arrivo'); expect.soft(urti, `${t.nome}, ${c.nome}: urti`).toBe(0);
      }
      expect.soft(invasioni).toBe(0); console.log(righe.join('\n'));
    }, 60000);
  }
  it('il rientro costa la penalità e rimette in strada', () => {
    const { percorso, suolo, ostacoli } = prepara('i-laghi'), auto = new Auto(AUTO[3]!, suolo, ostacoli), gara = new Gara(percorso, auto);
    for (let i = 0; i < 3.5 / DT; i++) gara.passo({ gas: 1, freno: 0, sterzo: 0, mano: 0 }); gara.rientra(); expect(gara.penalita).toBe(PENALITA_RIENTRO); expect(Math.abs(percorso.proietta(auto.p[0], auto.p[2], gara.s).lato)).toBeLessThan(0.5); expect(auto.velocita).toBeLessThan(0.5);
  }, 30000);
});
