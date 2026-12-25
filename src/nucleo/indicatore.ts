/** Quale curva annunciare e quanto è impegnativa. Solo calcolo, ricavato dal percorso: vale per ogni tappa. */
import { limita } from './mate';
import type { Curva } from './allestimento';

/** 0 = si fa quasi in pieno, 1 = da impostare, 2 = da frenare davvero */
export type Grado = 0 | 1 | 2;
export interface Annuncio { curva: Curva; grado: Grado; /** metri all'ingresso, 0 se si è già dentro */ distanza: number; /** curva che segue subito dopo */ poi: Curva | null }
export function grado(c: Curva): Grado { const a = Math.abs(c.angolo); return (c.raggio < 21 && a > 0.95) || a > 2 ? 2 : (c.raggio < 32 && a > 0.6) || a > 1.2 ? 1 : 0; }
/** Anticipo di circa 4,5 secondi, mai meno di 60 m né più di 200. */
export function annuncio(curve: readonly Curva[], s: number, velocita: number): Annuncio | null {
  const i = curve.findIndex((c) => (c.da + c.a) / 2 > s); if (i < 0) return null; const c = curve[i]!, d = c.da - s; if (d > limita(velocita * 4.5, 60, 200)) return null;
  const n = curve[i + 1]; return { curva: c, grado: grado(c), distanza: Math.max(0, d), poi: n && n.da - c.a < 45 ? n : null };
}
