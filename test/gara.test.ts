/** Gare complete con ostacoli veri: conto alla rovescia, tappa intera, arrivo. TAPPA e AUTO_I limitano il giro. */
import { describe, expect, it } from 'vitest';
import { Auto, DT } from '../src/nucleo/auto';
import { AUTO } from '../src/nucleo/configAuto';
import { Gara, PENALITA_RIENTRO } from '../src/nucleo/gara';
import { Ostacoli } from '../src/nucleo/ostacoli';
import { UsoSuolo, alberi, casa, ostacoliAlberi, ostacoliCasa } from '../src/nucleo/paesaggio';
import { Pilota } from '../src/nucleo/pilota';
import { Suolo, type Punto } from '../src/nucleo/suolo';
import { Percorso, passiTappa } from '../src/nucleo/tappa';
import { dati as leggi } from './aiuto';

const dati = await leggi();

const L = 96;
export function prepara(id: string): { percorso: Percorso; suolo: Suolo; ostacoli: Ostacoli; invasioni: number } {
  const t = dati.tappe.find((q) => q.id === id)!, percorso = new Percorso(dati.grafo, passiTappa(dati.grafo, t)), suolo = new Suolo(dati.terreno, dati.grafo, percorso), ostacoli = new Ostacoli(), uso = new UsoSuolo(dati), vicini = new Set<string>();
  for (let s = 0; s < percorso.lunghezza; s += 10) { const p = percorso.punto(s); for (const a of [-25, 0, 25]) for (const b of [-25, 0, 25]) vicini.add(`${Math.floor((p.x + a) / L)},${Math.floor((p.z + b) / L)}`); }
  for (const k of vicini) { const [c, r] = k.split(',').map(Number) as [number, number]; ostacoliAlberi(alberi(c * L, r * L, L, uso, suolo), ostacoli); }
  const p: Punto = { h: 0, superficie: 'erba', bordo: 0, carreggiata: 0 }; let invasioni = 0;
  for (const e of dati.edifici) { const a = e[2] as number[]; if (![-1, 0, 1].some((i) => [-1, 0, 1].some((j) => vicini.has(`${Math.floor(a[0]! / 10 / L) + i},${Math.floor(-a[1]! / 10 / L) + j}`)))) continue; const c = casa(e, suolo); ostacoliCasa(c, ostacoli); const q = c.pianta; let dentro = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) { const n = Math.ceil(Math.hypot(q[i]! - q[j]!, q[i + 1]! - q[j + 1]!) / 0.5); for (let k = 0; k <= n; k++) { const x = q[j]! + ((q[i]! - q[j]!) * k) / n, z = q[j + 1]! + ((q[i + 1]! - q[j + 1]!) * k) / n, bordo = suolo.punto(x, z, p).bordo; if (bordo < 0 && Math.abs(percorso.proietta(x, z, percorso.lunghezza / 2, percorso.lunghezza).lato) < 12) dentro = true; } } if (dentro) invasioni++; }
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
