/** Facciate: colore, piani, balconi e piano terra. Rilevati dalle foto dove esistono, altrimenti dedotti dal tipo di edificio. */
import type { Edificio } from './dati';

export interface Facciata {
  colore: number; piani: number; /** 0 nessuno, 1 pochi, 2 diversi, 3 continui */ balconi: number; /** 0 nessuno, 1 persiane, 2 tapparelle */ oscuranti: number;
  /** 0 abitazione, 1 garage, 2 negozi, 3 vetrata, 4 arcate, 5 cieco */ terra: number; /** 0 intonaco, 1 pietra, 2 mattone, 3 pannelli, 4 vetro, 5 cemento */ muro: number; rilevata: boolean;
}
export type Riga = [indice: number, colore: number, piani: number, balconi: number, oscuranti: number, terra: number, muro: number];
export const FACCIATE = new WeakMap<Edificio, Riga>();
/** Intonaci misurati sulle foto: da qui, con le stesse frequenze, vengono i colori degli edifici che nessuna foto mostra. */
export const INTONACI: number[] = [0xead8b4, 0xe3c7a0, 0xeee6d6, 0xdcb48c];
const PIETRE = [0xcfb486, 0xc4a878, 0xd6c096, 0xbfa27a], PANNELLI = [0xd9d6ce, 0xcfd2d3, 0xe2ddcf, 0xc4c9cc, 0xb9c3c9, 0xddd2bd];
export const PIANO = 3.05;
export function carica(righe: Riga[], e: Edificio[]): void {
  const t: number[] = []; for (const r of righe) { const x = e[r[0]]; if (!x) throw new Error('facciate.json non corrisponde a edifici.json'); FACCIATE.set(x, r); const c = r[1]; if (c >= 0 && r[6] === 0 && ((c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) > 140 && (c & 255) > (c >> 16) * 0.5) t.push(c); }
  if (t.length) INTONACI.splice(0, INTONACI.length, ...t);
}
/** `alto` = altezza sopra il piano di campagna del fronte, `coppi` = il tetto misurato è in laterizio. */
export function facciata(e: Edificio | undefined, q: { alto: number; area: number; tipo: string; coppi: boolean; pietra: boolean; seme: number }): Facciata {
  const r = e && FACCIATE.get(e), s = (k: number): number => (q.seme * k) % 1, scegli = (l: readonly number[], k: number): number => l[Math.floor(s(k) * l.length)]!, { alto: H, area: a, tipo } = q;
  const capannone = !q.pietra && !q.coppi && (tipo === 'industrial' || tipo === 'warehouse' || tipo === 'manufacture' || a > 600), piani = Math.max(1, Math.round(H / PIANO)), casa = s(311);
  const f: Facciata = q.pietra ? { colore: scegli(PIETRE, 53), piani, balconi: piani > 1 && casa < 0.3 ? 1 : 0, oscuranti: casa > 0.35 ? 1 : 0, terra: casa > 0.75 ? 2 : 0, muro: 1, rilevata: false }
    : capannone ? { colore: scegli(PANNELLI, 71), piani: Math.max(1, Math.round(H / 4)), balconi: 0, oscuranti: 0, terra: 1, muro: 3, rilevata: false }
    : a < 40 || H < 2.4 ? { colore: scegli(INTONACI, 97), piani: 1, balconi: 0, oscuranti: 0, terra: casa < 0.6 ? 1 : 5, muro: 0, rilevata: false }
    : tipo === 'church' ? { colore: scegli(PIETRE, 53), piani: 1, balconi: 0, oscuranti: 0, terra: 5, muro: 1, rilevata: false }
    : { colore: scegli(INTONACI, 97), piani, balconi: piani > 2 ? (casa < 0.7 ? 2 : 3) : piani > 1 && casa < 0.55 ? 1 : 0, oscuranti: s(173) < 0.42 ? 1 : s(173) < 0.85 ? 2 : 0, terra: s(229) < 0.35 ? 1 : 0, muro: s(419) < 0.08 ? 2 : 0, rilevata: false };
  if (f.muro === 2) f.colore = scegli([0xb0603f, 0xa8735a, 0xb5603e, 0x9c6a4c], 37);
  if (!r) return f; if (r[1] >= 0) { f.colore = r[1]; f.muro = r[6]; f.rilevata = true; } else if (r[6] === 3 && !q.pietra) { f.muro = 3; if (!capannone) f.colore = scegli(PANNELLI, 71); }
  if (r[2]) f.piani = r[2]; f.balconi = q.pietra && !f.rilevata ? f.balconi : r[3]; f.oscuranti = r[4]; f.terra = r[5]; return f;
}
