/** Allestimento della tappa, ricavato solo dal percorso: vale per le prove ufficiali e per quelle create da chi gioca. */
import type { Grafo } from './dati';
import { casuale } from './mate';
import type { Ostacoli, Paglia } from './ostacoli';
import { nuovoPunto, type Suolo } from './suolo';
import type { Percorso } from './tappa';

export interface Oggetto { x: number; y: number; z: number; /** rotazione attorno alla verticale */ dir: number; s: number; variante: number }
export interface Portale { s: number; tipo: 'partenza' | 'arrivo' | 'chilometro'; km: number }
export interface Curva { da: number; a: number; /** angolo totale in radianti, positivo a sinistra */ angolo: number; /** raggio medio in metri */ raggio: number }
export interface Allestimento { portali: Portale[]; balle: Oggetto[]; frecce: Oggetto[]; bandiere: Oggetto[]; paletti: Oggetto[]; pubblico: Oggetto[]; fettucce: { s: number; punti: number[] }[]; curve: Curva[] }

export function curve(p: Percorso): Curva[] {
  const o: Curva[] = [], ds = p.lunghezza / (p.n - 1); let i = 0;
  while (i < p.n) { const v = Math.sign(p.curva[i]!); if (Math.abs(p.curva[i]!) < 1 / 90) { i++; continue; } let j = i, a = 0; while (j < p.n && Math.abs(p.curva[j]!) >= 1 / 90 && Math.sign(p.curva[j]!) === v) a += p.curva[j++]! * ds; if (Math.abs(a) > 0.35) o.push({ da: i * ds, a: j * ds, angolo: a, raggio: ((j - i) * ds) / Math.abs(a) }); i = j; }
  return o;
}
export function allestisci(p: Percorso, suolo: Suolo, grafo: Grafo): Allestimento {
  const rnd = casuale(Math.round(p.lunghezza * 10)), t = nuovoPunto(), o: Allestimento = { portali: [], balle: [], frecce: [], bandiere: [], paletti: [], pubblico: [], fettucce: [], curve: curve(p) };
  /** Punto a `d` metri dal bordo della banchina (lato 1 = destra), o null se cade su un'altra strada. */
  const accanto = (s: number, lato: number, d: number, ruota: number, variante = 0, min = d * 0.55): Oggetto | null => {
    const q = p.punto(s), i = p.indice(s), dir = p.direzione(s), w = (p.semi[i]! + p.banchina[i]! + d) * lato, x = q.x + Math.cos(dir) * w, z = q.z - Math.sin(dir) * w; suolo.punto(x, z, t); return t.bordo < min ? null : { x, y: t.h, z, dir: dir + ruota, s, variante };
  };
  const metti = (l: Oggetto[], q: Oggetto | null): void => { if (q) l.push(q); };
  const nastro = (da: number, a: number, lato: number, d: number): void => { let l: number[] = []; const chiudi = (): void => { if (l.length > 3) o.fettucce.push({ s: da, punti: l }); l = []; }; for (let s = Math.max(2, da); s <= Math.min(a, p.lunghezza - 2); s += 4) { const q = accanto(s, lato, d, 0); if (q) l.push(q.x, q.y, q.z); else chiudi(); } chiudi(); };
  const folla = (da: number, a: number, lato: number, n: number): void => { for (let k = 0; k < n; k++) metti(o.pubblico, accanto(da + rnd() * (a - da), lato, 2.6 + rnd() * rnd() * 6, rnd() * 6, Math.floor(rnd() * 1000), 1.8)); };

  o.portali.push({ s: 10, tipo: 'partenza', km: 0 }, { s: p.lunghezza - 4, tipo: 'arrivo', km: 0 });
  for (let km = 1; km * 1000 < p.lunghezza - 350; km++) o.portali.push({ s: p.lunghezza - km * 1000, tipo: 'chilometro', km });
  o.portali = o.portali.filter((q) => q.tipo !== 'chilometro' || q.s > 250);
  for (const [da, a] of [[4, 46], [p.lunghezza - 60, p.lunghezza - 6]] as const) for (const lato of [-1, 1]) { nastro(da, a, lato, 1.4); folla(da, a, lato, 26); for (let s = da + 4; s < a; s += 13) metti(o.bandiere, accanto(s, lato, 1.9, 0, lato > 0 ? 0 : 1)); }
  for (const c of o.curve) {
    const forte = Math.abs(c.angolo), est = c.angolo > 0 ? 1 : -1, meta = (c.da + c.a) / 2, dentro = c.da > 60 && c.a < p.lunghezza - 70; if (!dentro) continue;
    if (forte > 0.6) { // frecce rivolte a chi arriva e balle di paglia lungo l'esterno
      for (let s = c.da + (c.a - c.da) * 0.25; s <= c.a; s += 7) metti(o.frecce, accanto(s, est, 1.5, (-est * Math.min(forte, 1.4)) / 2.4, est));
      for (let s = c.da + 2; s <= c.a + 4; s += 2.1) metti(o.balle, accanto(s, est, 0.75, 0, Math.floor(rnd() * 4), 0.5));
    }
    if (forte > 0.9) { nastro(c.da - 12, c.a + 16, est, 2.6); folla(c.da - 6, c.a + 12, est, Math.min(34, Math.round(forte * 14))); if (forte > 1.3) { nastro(c.da - 6, c.a + 6, -est, 1.8); folla(c.da, c.a, -est, 10); } }
    if (forte > 0.45) for (const d of [-9, 0, 9]) metti(o.bandiere, accanto(meta + d, est, 2.3, 0, Math.floor(rnd() * 3)));
  }
  for (let s = 60; s < p.lunghezza - 20; s += 24) for (const lato of [-1, 1]) metti(o.paletti, accanto(s, lato, 0.25, 0, lato, 0.1));
  // incroci laterali chiusi con balle e fettuccia
  const usati = new Set(p.passi.map((q) => q.arco)), visti = new Set<string>();
  for (const passo of p.passi) for (const nodo of [grafo.archi[passo.arco]!.da, grafo.archi[passo.arco]!.a]) for (const a of grafo.adiacenti[nodo]!) {
    const k = `${a}:${nodo}`; if (usati.has(a) || visti.has(k)) continue; visti.add(k); const arco = grafo.archi[a]!, pt = grafo.punti[a]!, n = pt.length / 3, inverti = arco.a === nodo, w = arco.larghezza / 2 + 0.3;
    for (let i = 1; i < n; i++) { const j = inverti ? n - 1 - i : i, h = inverti ? j + 1 : j - 1, x = pt[j * 3]!, z = pt[j * 3 + 2]!; suolo.punto(x, z, t); if (t.prova < 5) continue; if (t.prova > 14) break;
      const dx = x - pt[h * 3]!, dz = z - pt[h * 3 + 2]!, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l, dir = Math.atan2(-dx, -dz), s = p.proietta(x, z, p.lunghezza / 2, p.lunghezza).s, f: number[] = [];
      for (const q of [-w, 0, w]) f.push(x + nx * q, suolo.quota(x + nx * q, z + nz * q), z + nz * q); o.fettucce.push({ s, punti: f });
      for (let q = -w + 0.6; q <= w - 0.4; q += 1.35) { const bx = x + nx * q + (dx / l) * 0.9, bz = z + nz * q + (dz / l) * 0.9; o.balle.push({ x: bx, y: suolo.quota(bx, bz), z: bz, dir: dir + Math.PI / 2, s, variante: Math.floor(rnd() * 4) }); } break; }
  }
  return o;
}
/** Restituisce lo stato delle balle, nello stesso ordine di `a.balle`. */
export function ostacoliAllestimento(a: Allestimento, p: Percorso, o: Ostacoli): Paglia[] { // bandiere, frecce, paletti e fettucce cedono
  const balle = a.balle.map((): Paglia => ({ via: false, vx: 0, vz: 0 })); a.balle.forEach((b, i) => o.aggiungi({ tipo: 'tronco', x: b.x, z: b.z, r: 0.5, y0: b.y, y1: b.y + 0.9, paglia: balle[i]! }));
  for (const q of a.portali) { const c = p.punto(q.s), i = p.indice(q.s), d = p.direzione(q.s), w = p.semi[i]! + p.banchina[i]! + 0.75; for (const l of [-1, 1]) o.aggiungi({ tipo: 'tronco', x: c.x + Math.cos(d) * w * l, z: c.z - Math.sin(d) * w * l, r: 0.35, y0: c.y - 1, y1: c.y + 5 }); }
  return balle;
}
