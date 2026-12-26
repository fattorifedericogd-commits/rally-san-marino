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
describe('superstrada', () => {
  it('lo spartitraffico previsto dai dati è tutto nel gioco', () => {
    let previsti = 0, posati = 0; const visti = new Set<string>(); for (const [t, ...q] of d.linee) if (t === 'spartitraffico' || t === 'newjersey') for (let i = 0; i + 3 < q.length; i += 2) { const ax = q[i]! / 10, ay = q[i + 1]! / 10, bx = q[i + 2]! / 10, by = q[i + 3]! / 10; previsti += Math.hypot(bx - ax, by - ay); for (const u of [0, 1]) visti.add(`${Math.floor((ax + (bx - ax) * u) / 96)},${Math.floor(-(ay + (by - ay) * u) / 96)}`); }
    let muri = 0; for (const k of visti) { const [c, r] = k.split(',').map(Number) as [number, number], s = settore(c * 96 + 1, r * 96 + 1); if (!s) continue; for (const b of s.barriere) if (b.tipo !== 'guardrail') posati += Math.hypot(b.punti[3]! - b.punti[0]!, b.punti[5]! - b.punti[2]!); muri += s.barriere.length; }
    expect(previsti).toBeGreaterThan(12000); expect(posati / previsti).toBeGreaterThan(0.98); expect(muri).toBeGreaterThan(3000);
  });
  it('lo spartitraffico ferma l’auto che prova a cambiare carreggiata', () => {
    const l = d.linee.filter(([t, ...q]) => t === 'spartitraffico' && q.length > 60).slice(0, 12); let prove = 0;
    for (const [, ...q] of l) { const i = Math.floor(q.length / 4) * 2, x = q[i]! / 10, z = -q[i + 1]! / 10, tx = q[i + 2]! / 10 - x, tz = -q[i + 3]! / 10 - z, L = Math.hypot(tx, tz), nx = -tz / L, nz = tx / L, o = new Ostacoli(), auto = new Auto(AUTO[1]!, suolo, o);
      for (const a of [-96, 0, 96]) for (const b of [-96, 0, 96]) { const s = settore(x + a, z + b); if (s) Dettagli.ostacoli({ ...s, auto: [] }, o); }
      auto.colloca(x + nx * 4.5, z + nz * 4.5, Math.atan2(nx, nz)); for (let k = 0; k < 2 / DT; k++) auto.passo({ gas: 1, freno: 0, sterzo: 0, mano: 0 }); prove++; expect((auto.p[0] - x) * nx + (auto.p[2] - z) * nz).toBeGreaterThan(0); }
    expect(prove).toBeGreaterThan(5);
  });
});
describe('dettagli', () => {
  it('le strisce pedonali stanno sulla carreggiata', () => { const fuori = d.strisce.filter(([x, y]) => suolo.punto(x / 10, -y / 10, p).carreggiata > 0.5).length; expect(fuori / d.strisce.length).toBeLessThan(0.06); });
  it('le isole delle rotonde sono alla quota delle strade', () => { for (const r of d.rotonde) { const x = r.x + r.cx, z = -(r.y + r.cy), c = suolo.quota(x, z); let m = 0; for (let i = 0; i < 12; i++) m += suolo.quota(x + Math.cos(i / 1.9) * (r.isola + 1), z + Math.sin(i / 1.9) * (r.isola + 1)) / 12; expect(Math.abs(c - m), `${r.nome ?? ''} ${r.x},${r.y}`).toBeLessThan(0.8); } });
  it('le auto in sosta non occupano la carreggiata', () => { const l = d.auto ?? []; let n = 0; for (const [x, y] of l) if (suolo.punto(x / 10, -y / 10, p).carreggiata < -1.6 ) n++; console.log('auto', l.length, 'su strade di servizio o vicoli', n); expect(n / Math.max(1, l.length)).toBeLessThan(0.03); });
});
