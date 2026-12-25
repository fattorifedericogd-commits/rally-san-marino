/** Allestimento, annuncio delle curve e rientro in strada, su tutte le prove. */
import { describe, expect, it } from 'vitest';
import { allestisci, curve } from '../src/nucleo/allestimento';
import { Auto, DT } from '../src/nucleo/auto';
import { AUTO, COMANDI } from '../src/nucleo/configAuto';
import { annuncio, grado } from '../src/nucleo/indicatore';
import { limita } from '../src/nucleo/mate';
import { Ostacoli } from '../src/nucleo/ostacoli';
import { nuovoPunto, Suolo, type Punto } from '../src/nucleo/suolo';
import { Percorso, passiTappa } from '../src/nucleo/tappa';
import { dati as leggi } from './aiuto';

const d = await leggi(), t = nuovoPunto();
describe('tracciato segnalato', () => {
  for (const tappa of d.tappe) it(`${tappa.nome}: nulla sulla carreggiata, ogni curva annunciata in tempo`, () => {
    const p = new Percorso(d.grafo, passiTappa(d.grafo, tappa)), s = new Suolo(d.terreno, d.grafo, p), a = allestisci(p, s, d.grafo);
    for (const [n, l] of Object.entries({ balle: a.balle, frecce: a.frecce, bandiere: a.bandiere, paletti: a.paletti, pubblico: a.pubblico })) { const dentro = l.filter((o) => s.punto(o.x, o.z, t).prova < (n === 'balle' ? 0.4 : 0)); expect(dentro.length, `${n} sulla prova`).toBe(0); expect(l.length, n).toBeGreaterThan(10); }
    for (const f of a.fettucce) for (let i = 0; i < f.punti.length; i += 3) expect(s.punto(f.punti[i]!, f.punti[i + 2]!, t).prova).toBeGreaterThan(0);
    const c = curve(p); expect(c.length).toBeGreaterThan(5); const viste = new Set<number>();
    for (let m = 0; m < p.lunghezza; m += 2) { const q = annuncio(c, m, 20); if (!q) continue; expect(q.distanza).toBeLessThanOrEqual(200); if (!viste.has(q.curva.da)) viste.add(q.curva.da); }
    expect(viste.size).toBe(c.length); for (const q of c) { const giro = p.direzione(q.a) - p.direzione(q.da), g = Math.atan2(Math.sin(giro), Math.cos(giro)); if (Math.abs(q.angolo) > 0.6 && Math.abs(q.angolo) < 2.4) expect(Math.sign(g), `verso a ${q.da.toFixed(0)} m`).toBe(Math.sign(q.angolo)); }
  });
  it('un tornante è impegnativo, una piega larga no', () => { expect(grado({ da: 0, a: 40, angolo: 3, raggio: 13 })).toBe(2); expect(grado({ da: 0, a: 40, angolo: -0.5, raggio: 80 })).toBe(0); });
});
describe('rientro in strada', () => { // muso verso l'esterno, da fermo, solo gas e sterzo da tastiera
  const p = new Percorso(d.grafo, passiTappa(d.grafo, d.tappe.find((q) => q.id === 'i-laghi')!)), s = new Suolo(d.terreno, d.grafo, p);
  for (const c of AUTO) it(c.nome, () => {
    for (const dist of [6, 12, 18]) {
      let ok = 0, n = 0; for (let m = 60; m < p.lunghezza - 60; m += 190) for (const l of [-1, 1]) {
        const q = p.punto(m), dir = p.direzione(m), x = q.x + Math.cos(dir) * dist * l, z = q.z - Math.sin(dir) * dist * l; if (s.punto(x, z, t).bordo < 2) continue; n++; const a = new Auto(c, s, null); a.colloca(x, z, dir - l * 0.5); let k = 0, tempo = 0, su = false;
        while (tempo < 12 && !su) { const o = p.proietta(a.p[0], a.p[2], m), g = p.punto(Math.min(o.s + 12, p.lunghezza - 1)); let e = Math.atan2(-(g.x - a.p[0]), -(g.z - a.p[2])) - a.direzione; e = Math.atan2(Math.sin(e), Math.cos(e)); const w = Math.abs(e) < 0.06 ? 0 : Math.sign(e); k += limita(w - k, -COMANDI.sterzo * DT, COMANDI.sterzo * DT); a.passo({ gas: 1, freno: 0, sterzo: k, mano: 0 }); tempo += DT; su = s.punto(a.p[0], a.p[2], t).carreggiata < 0 && Math.abs(o.lato) < 5; } if (su) ok++;
      }
      expect(ok / n, `${dist} m: ${ok}/${n}`).toBeGreaterThanOrEqual(0.9);
    }
  }, 60000);
});
it('una balla di paglia rallenta l\'auto ma non la ferma, un tronco sì', () => {
  const piano = { punto: (_x: number, _z: number, o: Punto) => { o.h = 0; o.superficie = 'asfalto' as const; o.bordo = o.carreggiata = -1; return o; } }, vel = (paglia: boolean): number => { const o = new Ostacoli(); o.aggiungi({ tipo: 'tronco', x: 0, z: -12, r: 0.5, y0: 0, y1: 0.9, ...(paglia ? { paglia: { via: false, vx: 0, vz: 0 } } : {}) }); const a = new Auto(AUTO[2]!, piano, o); a.colloca(0, 0, 0); a.v[2] = -15; let min = 15; for (let i = 0; i < 120; i++) { a.passo({ gas: 0, freno: 0, sterzo: 0, mano: 0 }); min = Math.min(min, a.vAvanti); } return min; };
  expect(vel(true)).toBeGreaterThan(11); expect(vel(false)).toBeLessThan(3);
});
