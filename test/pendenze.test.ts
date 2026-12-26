/** La pendenza che si guida è quella dei dati, e le salite note tornano. */
import { expect, it } from 'vitest';
import { nuovoPunto, Suolo } from '../src/nucleo/suolo';
import { dati as leggi } from './aiuto';

const dati = await leggi(), g = dati.grafo, suolo = new Suolo(dati.terreno, g, null), p = nuovoPunto();
it('la strada nel gioco ha la pendenza dei dati', () => {
  const scarti: number[] = []; let ripide = 0, ripideGioco = 0;
  g.archi.forEach((a, k) => {
    if (a.ponte || a.galleria || a.classe === 'service' || a.classe === 'track' || k % 3) return; const q = g.punti[k]!, n = q.length / 3;
    for (let i = 0; i + 16 < n; i += 8) { const f = (j: number): [number, number, number] => [q[j * 3]!, q[j * 3 + 1]!, q[j * 3 + 2]!], [x0, y0, z0] = f(i), [x1, y1, z1] = f(i + 16); let d = 0; for (let j = i; j < i + 16; j++) d += Math.hypot(q[j * 3 + 3]! - q[j * 3]!, q[j * 3 + 5]! - q[j * 3 + 2]!); const vera = ((y1 - y0) / d) * 100, gioco = ((suolo.punto(x1, z1, p).h - suolo.punto(x0, z0, p).h) / d) * 100; scarti.push(Math.abs(vera - gioco)); if (Math.abs(vera) > 10) { ripide += Math.abs(vera); ripideGioco += Math.abs(gioco); } }
  });
  scarti.sort((a, b) => a - b); const c = (t: number): number => scarti[Math.floor(scarti.length * t)]!; expect(scarti.length).toBeGreaterThan(3000); expect(c(0.5)).toBeLessThan(0.05); expect(c(0.95)).toBeLessThan(0.3); expect(ripideGioco / ripide).toBeCloseTo(1, 2);
});
