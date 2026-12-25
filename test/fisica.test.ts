import { describe, expect, it } from 'vitest';
import { Auto, DT, type Comandi, curvaGomma } from '../src/nucleo/auto';
import { AUTO } from '../src/nucleo/configAuto';
import { Ostacoli } from '../src/nucleo/ostacoli';
import type { Superficie } from '../src/nucleo/suolo';

const piano = (pend = 0, superficie: Superficie = 'asfalto') => ({ punto: (_x: number, z: number, o: { h: number; superficie: Superficie; bordo: number; carreggiata: number }) => { o.h = -z * pend; o.superficie = superficie; o.bordo = -1; o.carreggiata = -1; return o; } });
const N: Comandi = { gas: 0, freno: 0, sterzo: 0, mano: 0 };
const corri = (a: Auto, s: number, k: Comandi | ((t: number) => Comandi)): void => { for (let t = 0; t < s; t += DT) a.passo(typeof k === 'function' ? k(t) : k); };
const lancia = (a: Auto, v: number): void => { let t = 0; while (a.vAvanti < v && t < 40) { a.passo({ ...N, gas: 1 }); t += DT; } };

describe('fisica', () => {
  it('curva di aderenza con picco a 1', () => { expect(curvaGomma(1, 1, 0.8)).toBeCloseTo(1); expect(curvaGomma(0.5, 1, 0.8)).toBeLessThan(1); expect(curvaGomma(9, 1, 0.8)).toBeLessThan(0.85); });
  for (const c of AUTO) describe(c.nome, () => {
    it('sta ferma in piano e in salita al 15% col freno', () => {
      for (const p of [0, 0.15]) { const a = new Auto(c, piano(p)); corri(a, 1, { ...N, mano: 1 }); const [x, , z] = a.p; corri(a, 3, { ...N, mano: 1 }); expect(Math.hypot(a.p[0] - x, a.p[2] - z)).toBeLessThan(0.15); expect(a.alto[1]).toBeGreaterThan(0.97); }
    });
    it('accelerazione, velocità massima e frenata credibili', () => {
      const a = new Auto(c, piano()); let t = 0; while (a.vAvanti < 100 / 3.6 && t < 30) { a.passo({ ...N, gas: 1 }); t += DT; }
      const t100 = t; corri(a, 25, { ...N, gas: 1 }); const vmax = a.vAvanti * 3.6; const b = new Auto(c, piano()); lancia(b, 100 / 3.6); const z0 = b.p[2]; t = 0; while (b.vAvanti > 0.3 && t < 15) { b.passo({ ...N, freno: 1 }); t += DT; }
      const m = z0 - b.p[2]; console.log(`${c.nome}: 0-100 ${t100.toFixed(1)} s, massima ${vmax.toFixed(0)} km/h, frenata 100-0 ${m.toFixed(0)} m, deriva laterale ${Math.abs(b.p[0]).toFixed(2)} m`);
      expect(t100).toBeGreaterThan(3); expect(t100).toBeLessThan(14); expect(vmax).toBeGreaterThan(130); expect(vmax).toBeLessThan(230); expect(m).toBeGreaterThan(33); expect(m).toBeLessThan(60);
    });
    it('in salita rallenta, in discesa frena più lungo', () => {
      const vel = (p: number): number => { const a = new Auto(c, piano(p)); corri(a, 8, { ...N, gas: 1 }); return a.vAvanti; }; expect(vel(0.12)).toBeLessThan(vel(0) * 0.93); expect(vel(0.18)).toBeGreaterThan(5);
      const fr = (p: number): number => { const a = new Auto(c, piano(p)); lancia(a, 20); const z = a.p[2]; let t = 0; while (a.vAvanti > 0.3 && t < 15) { a.passo({ ...N, freno: 1 }); t += DT; } return z - a.p[2]; }; expect(fr(-0.12)).toBeGreaterThan(fr(0) * 1.08);
    });
    it('tiene la curva su asfalto e di più che su sterrato, senza ribaltarsi', () => {
      const lat = (s: Superficie): number => { const a = new Auto(c, piano(0, s)); lancia(a, 16); let m = 0, n = 0; for (let t = 0; t < 4; t += DT) { a.passo({ ...N, gas: a.vAvanti < 16 ? 0.7 : 0, sterzo: Math.min(1, t * 3) }); if (t > 1.5) { m += Math.abs(a.w[1]) * a.velocita; n++; } expect(a.alto[1]).toBeGreaterThan(0.85); } return m / n / 9.81; };
      const as = lat('asfalto'), st = lat('sterrato'); console.log(`${c.nome}: tenuta ${as.toFixed(2)} g asfalto, ${st.toFixed(2)} g sterrato`); expect(as).toBeGreaterThan(0.65); expect(as).toBeLessThan(1.25); expect(st).toBeLessThan(as);
    });
    it('freno a mano: derapa e si recupera', () => {
      const a = new Auto(c, piano(0, 'sterrato')); lancia(a, 18); let m = 0; corri(a, 0.7, (t) => { m = Math.max(m, Math.abs(a.deriva)); return { ...N, sterzo: 1, mano: t > 0.15 ? 1 : 0 }; });
      for (let t = 0; t < 1.2; t += DT) { a.passo({ ...N, gas: 0.6, sterzo: 0.3 }); m = Math.max(m, Math.abs(a.deriva)); } corri(a, 2, { ...N, gas: 0.2 }); console.log(`${c.nome}: deriva massima ${((m * 180) / Math.PI).toFixed(0)}°, dopo il recupero ${((a.deriva * 180) / Math.PI).toFixed(0)}°`);
      expect(m).toBeGreaterThan(0.3); expect(Math.abs(a.deriva)).toBeLessThan(0.15);
    });
    it('retromarcia', () => { const a = new Auto(c, piano()); corri(a, 3, { ...N, freno: 1 }); expect(a.vAvanti).toBeLessThan(-2); corri(a, 4, { ...N, gas: 1 }); expect(a.vAvanti).toBeGreaterThan(3); });
  });
  it('un tronco e un muro fermano l\'auto', () => {
    for (const o of [{ tipo: 'tronco', x: 0.3, z: -60, r: 0.25, y0: -1, y1: 5 }, { tipo: 'parete', ax: -9, az: -60, bx: 9, bz: -60, y0: -1, y1: 5 }] as const) {
      const w = new Ostacoli(); w.aggiungi(o); const a = new Auto(AUTO[3]!, piano(), w); let u = 0; for (let t = 0; t < 7; t += DT) { a.passo({ ...N, gas: 1 }); u = Math.max(u, a.urto); if (o.tipo === 'parete') expect(a.p[2]).toBeGreaterThan(-60); } expect(u).toBeGreaterThan(8);
    }
  });
});
