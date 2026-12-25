/** Chi gioca da tastiera ha solo tasti premuti o rilasciati: l'auto deve restare guidabile. */
import { expect, it } from 'vitest';
import { Auto, DT } from '../src/nucleo/auto';
import { AUTO, COMANDI } from '../src/nucleo/configAuto';
import { Gara } from '../src/nucleo/gara';
import { limita } from '../src/nucleo/mate';
import { Ostacoli } from '../src/nucleo/ostacoli';
import { Pilota } from '../src/nucleo/pilota';
import { Suolo } from '../src/nucleo/suolo';
import { Percorso, passiTappa } from '../src/nucleo/tappa';
import { dati as leggi } from './aiuto';

const dati = await leggi(), percorso = new Percorso(dati.grafo, passiTappa(dati.grafo, dati.tappe[0]!)), suolo = new Suolo(dati.terreno, dati.grafo, percorso);
for (const c of AUTO) it(`${c.nome}: "I Laghi" con comandi da tastiera`, () => {
  const auto = new Auto(c, suolo, new Ostacoli()), gara = new Gara(percorso, auto), pilota = new Pilota(percorso, auto, 0.5), k = { gas: 0, freno: 0, sterzo: 0, mano: 0 }; let m = 0, g = 0, f = 0, fuori = 0, i = 0, deriva = 0;
  const verso = (a: number, b: number, r: number): number => a + limita(b - a, -r * DT, r * DT);
  while (gara.stato !== 'arrivo' && gara.tempo < 400) {
    if (i++ % 12 === 0) { const w = pilota.guida(auto); m = w.sterzo > k.sterzo + 0.08 ? 1 : w.sterzo < k.sterzo - 0.08 ? -1 : 0; g = w.gas > 0.35 ? 1 : 0; f = w.freno > 0.25 ? 1 : 0; } // decisioni a 10 Hz
    k.sterzo = verso(k.sterzo, m, m === 0 || m * k.sterzo < 0 ? COMANDI.ritorno : COMANDI.sterzo); k.gas = verso(k.gas, g, COMANDI.gas); k.freno = verso(k.freno, f, COMANDI.freno); gara.passo(k);
    if (suolo.punto(auto.p[0], auto.p[2], { h: 0, superficie: 'erba', bordo: 0, carreggiata: 0 }).bordo > 1) fuori += DT; if (auto.velocita > 8) deriva = Math.max(deriva, Math.abs(auto.deriva) * 57.3);
  }
  console.log(`${c.nome}: ${gara.stato} ${gara.tempo.toFixed(1)} s, fuori ${fuori.toFixed(1)} s, deriva massima ${deriva.toFixed(0)}°`); expect(gara.stato).toBe('arrivo'); expect(fuori).toBeLessThan(5);
}, 60000);
