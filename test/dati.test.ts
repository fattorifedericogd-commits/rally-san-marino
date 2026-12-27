import { describe, expect, it } from 'vitest';
import { Auto, DT } from '../src/nucleo/auto';
import { AUTO } from '../src/nucleo/configAuto';
import { Pilota } from '../src/nucleo/pilota';
import { nuovoPunto, Suolo, type Punto } from '../src/nucleo/suolo';
import { Percorso, impronta, passiTappa, validaTappa } from '../src/nucleo/tappa';
import { dati } from './aiuto';
const P = (): Punto => (nuovoPunto());

describe('tappe', () => {
  it('le prove ufficiali sono valide e misurano quanto calcolato dagli strumenti', async () => {
    const d = await dati(), km = [3.86, 7.61, 13.0, 6.33, 7.46, 5.37];
    d.tappe.forEach((t, i) => { expect(validaTappa(d.grafo, t)).toEqual([]); expect(Math.abs(new Percorso(d.grafo, passiTappa(d.grafo, t)).lunghezza / 1000 - km[i]!)).toBeLessThan(0.02); });
  });
  it('spiega perché una tappa non è valida', async () => {
    const d = await dati(), t = d.tappe[0]!, con = (x: object): string[] => validaTappa(d.grafo, { ...t, ...x });
    expect(con({ percorso: [] })[0]).toMatch(/vuoto/); expect(con({ percorso: [t.percorso[0], t.percorso[5]] })[0]).toMatch(/interrompe/); expect(con({ percorso: [['xxx', 1]] })[0]).toMatch(/non esiste/); expect(con({ tipo: 'anello' })[0]).toMatch(/non si chiude/); expect(con({ giri: 3 })[0]).toMatch(/anello/);
    const [id, v] = t.percorso[0]!; expect(con({ percorso: [[id, v], [id, -v]] }).join()).toMatch(/Inversione/); expect(impronta({ ...t, nome: 'x' })).toBe(impronta(t)); expect(impronta({ ...t, giri: 2 })).not.toBe(impronta(t));
  });
});
describe('I Laghi', () => {
  it('sede stradale continua: nessun buco o gradino', async () => {
    const d = await dati(), p = new Percorso(d.grafo, passiTappa(d.grafo, d.tappe[0]!)), s = new Suolo(d.terreno, d.grafo, p), o = P(), peggio: [number, number, number][] = [];
    for (let q = 1; q < p.lunghezza - 1; q += 0.5) {
      const a = p.punto(q), dir = p.direzione(q), i = p.indice(q), w = p.semi[i]!;
      for (const l of [-0.95, -0.5, 0, 0.5, 0.95]) {
        const x = a.x + Math.cos(dir) * l * w, z = a.z - Math.sin(dir) * l * w, h = s.punto(x, z, o).h, sup = o.superficie, av = s.quota(x - Math.sin(dir) * 0.25, z - Math.cos(dir) * 0.25), av2 = s.quota(x - Math.sin(dir) * 0.5, z - Math.cos(dir) * 0.5);
        expect(sup).not.toBe('erba'); peggio.push([Math.abs(av2 - 2 * av + h), q, l]); if (l === 0) expect(Math.abs(h - a.y)).toBeLessThan(0.12);
      }
    }
    peggio.sort((a, b) => b[0] - a[0]); console.log('gradini maggiori su 0,25 m (m, progressiva, lato):', peggio.slice(0, 5).map((v) => v.map((n) => n.toFixed(3)).join(' ')).join(' | ')); expect(peggio[0]![0]).toBeLessThan(0.045); expect(peggio.filter((v) => v[0] > 0.04).length).toBeLessThan(2);
  });
  for (const c of AUTO) it(`il pilota automatico arriva in fondo con ${c.nome}`, async () => {
    const d = await dati(), p = new Percorso(d.grafo, passiTappa(d.grafo, d.tappe[0]!)), s = new Suolo(d.terreno, d.grafo, p), a = new Auto(c, s), i = p.punto(3); a.colloca(i.x, i.z, p.direzione(3));
    const g = new Pilota(p, a); let t = 0, fuori = 0, aria = 0, vm = 0, dm = 0; const usc: string[] = [], o = P(), traccia: string[] = []; let c0 = performance.now();
    while (g.s < p.lunghezza - 3 && t < 600) { a.passo(g.guida(a)); t += DT; s.punto(a.p[0], a.p[2], o); if (o.bordo > 0) { if (!usc.length || g.s - Number(usc[usc.length - 1]) > 30) usc.push(g.s.toFixed(0)); fuori += DT; } if (process.env.TRACCIA && Math.round(t / DT) % 60 === 0) traccia.push(`${t.toFixed(1)}s s=${g.s.toFixed(0)} lato=${g.lato.toFixed(1)} v=${(a.vAvanti*3.6).toFixed(0)}/${(g.v[p.indice(g.s)]!*3.6).toFixed(0)} dev=${a.deriva.toFixed(2)} m${a.marcia} ${a.giri.toFixed(0)}`); aria = Math.max(aria, a.aria); vm = Math.max(vm, a.vAvanti); dm = Math.max(dm, Math.abs(a.deriva)); expect(a.capovolta).toBe(false); }
    c0 = performance.now() - c0; console.log(`${c.nome}: ${Math.floor(t / 60)}:${(t % 60).toFixed(1)}, media ${((p.lunghezza / t) * 3.6).toFixed(0)} km/h, massima ${(vm * 3.6).toFixed(0)}, fuori strada ${fuori.toFixed(1)} s a [${usc.join(', ')}], volo ${aria.toFixed(2)} s, deriva ${((dm * 180) / Math.PI).toFixed(0)}°, fisica ${((c0 / t) * DT).toFixed(3)} ms per passo`);
    if (traccia.length) console.log(traccia.join('\n'));
    expect(t).toBeLessThan(600); expect(fuori).toBeLessThan(6);
  });
});
