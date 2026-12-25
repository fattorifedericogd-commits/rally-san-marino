/** Opzioni scelte da chi gioca, conservate nel browser. */
import type { Livello } from './nucleo/configAuto';
export type Grafica = Livello | 'automatico';
export interface Opzioni { guida: Livello; /** automatico: si regola sul computer; un livello scelto a mano non cambia mai da solo */ dettaglio: Grafica; curve: 'sì' | 'no' }
export const LIVELLI: readonly Livello[] = ['basso', 'medio', 'alto'];
export const opzioni: Opzioni = { guida: 'medio', dettaglio: 'automatico', curve: 'sì' };
try { const v = JSON.parse(localStorage.getItem('titano:opzioni') ?? '{}') as Partial<Opzioni>; if (v.guida && LIVELLI.includes(v.guida)) opzioni.guida = v.guida; if (v.dettaglio && ['automatico', ...LIVELLI].includes(v.dettaglio)) opzioni.dettaglio = v.dettaglio; if (v.curve === 'no') opzioni.curve = 'no'; } catch { /* memoria non disponibile */ }
export function salva(): void { try { localStorage.setItem('titano:opzioni', JSON.stringify(opzioni)); } catch { /* memoria non disponibile */ } }
