/** Opzioni scelte da chi gioca, conservate nel browser. */
import type { Livello } from './nucleo/configAuto';
export interface Opzioni { guida: Livello; grafica: Livello; curve: 'sì' | 'no' }
export const LIVELLI: readonly Livello[] = ['basso', 'medio', 'alto'];
export const opzioni: Opzioni = { guida: 'medio', grafica: 'medio', curve: 'sì' };
try { const v = JSON.parse(localStorage.getItem('titano:opzioni') ?? '{}') as Partial<Opzioni>; if (v.guida && LIVELLI.includes(v.guida)) opzioni.guida = v.guida; if (v.grafica && LIVELLI.includes(v.grafica)) opzioni.grafica = v.grafica; if (v.curve === 'no') opzioni.curve = 'no'; } catch { /* memoria non disponibile */ }
export function salva(): void { try { localStorage.setItem('titano:opzioni', JSON.stringify(opzioni)); } catch { /* memoria non disponibile */ } }
