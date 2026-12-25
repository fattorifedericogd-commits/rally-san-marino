/** Tutti i parametri di guida. Il pannello di regolazione (solo sviluppo) modifica questi oggetti. */
import type { Superficie } from './suolo';

export type Trazione = 'anteriore' | 'posteriore' | 'integrale';
export interface ConfigAuto {
  id: string; nome: string; epoca: string; trazione: Trazione; colore: number;
  massa: number; inerzia: [beccheggio: number, imbardata: number, rollio: number];
  passo: number; carreggiata: number; baricentro: number; /** quota di peso statico davanti */ pesoAnt: number; raggio: number;
  molla: number; ammortizzatore: number; antirollio: [number, number]; escursione: number;
  coppia: [giri: number, nm: number][]; giriMax: number; rapporti: number[]; finale: number; inerziaMotore: number; frenoMotore: number;
  /** quota di coppia davanti (solo integrale) e bloccaggio dei differenziali in Nm per rad/s */ ripartizione: number; bloccaggioAnt: number; bloccaggioPost: number; bloccaggioCentro: number;
  freno: number; frenoAnt: number; frenoMano: number; sterzoMax: number; resistenzaAria: number; aderenza: number;
}
const comune = { inerziaMotore: 0.14, freno: 5200, frenoAnt: 0.62, frenoMano: 3200, sterzoMax: 0.62, escursione: 0.24, raggio: 0.31 };
export const AUTO: ConfigAuto[] = [
  { ...comune, id: 'lepre', nome: 'Lepre 1300', epoca: 'anni sessanta', trazione: 'anteriore', colore: 0xc9402f, massa: 720, inerzia: [850, 980, 240], passo: 2.1, carreggiata: 1.26, baricentro: 0.46, pesoAnt: 0.62, molla: 27000, ammortizzatore: 2300, antirollio: [5000, 9000],
    coppia: [[800, 70], [2500, 105], [4500, 122], [6200, 112], [7200, 80]], giriMax: 7000, rapporti: [3.3, 2.1, 1.5, 1.15], finale: 4.3, frenoMotore: 28, ripartizione: 1, bloccaggioAnt: 60, bloccaggioPost: 0, bloccaggioCentro: 0, resistenzaAria: 0.42, aderenza: 0.98 },
  { ...comune, id: 'volpe', nome: 'Volpe 2000', epoca: 'anni settanta', trazione: 'posteriore', colore: 0xf2efe4, massa: 980, inerzia: [1250, 1400, 330], passo: 2.4, carreggiata: 1.42, baricentro: 0.46, pesoAnt: 0.52, molla: 34000, ammortizzatore: 3000, antirollio: [11000, 6000],
    coppia: [[800, 120], [2500, 170], [4500, 212], [6500, 205], [8000, 150]], giriMax: 7800, rapporti: [2.9, 2.05, 1.55, 1.22, 1], finale: 4.4, frenoMotore: 38, ripartizione: 0, bloccaggioAnt: 0, bloccaggioPost: 130, bloccaggioCentro: 0, resistenzaAria: 0.44, aderenza: 1.02 },
  { ...comune, id: 'airone', nome: 'Airone GT', epoca: 'primi anni ottanta', trazione: 'integrale', colore: 0x2f6f8f, massa: 1120, inerzia: [1500, 1650, 380], passo: 2.5, carreggiata: 1.46, baricentro: 0.45, pesoAnt: 0.55, molla: 40000, ammortizzatore: 3500, antirollio: [9000, 9000],
    coppia: [[800, 130], [2200, 210], [3500, 330], [5500, 325], [7000, 230]], giriMax: 6800, rapporti: [3, 2.05, 1.5, 1.15, 0.92], finale: 4.2, frenoMotore: 40, ripartizione: 0.45, bloccaggioAnt: 60, bloccaggioPost: 130, bloccaggioCentro: 110, resistenzaAria: 0.47, aderenza: 1.05 },
  { ...comune, id: 'falco', nome: 'Falco Evo B', epoca: 'gruppo B', trazione: 'integrale', colore: 0xe8b23a, massa: 980, inerzia: [1300, 1450, 340], passo: 2.42, carreggiata: 1.5, baricentro: 0.41, pesoAnt: 0.47, molla: 42000, ammortizzatore: 3700, antirollio: [9000, 11000],
    coppia: [[800, 140], [2500, 230], [4000, 440], [6500, 470], [8200, 350]], giriMax: 8000, rapporti: [2.9, 2.05, 1.55, 1.22, 1], finale: 4.5, frenoMotore: 42, ripartizione: 0.36, bloccaggioAnt: 70, bloccaggioPost: 160, bloccaggioCentro: 140, resistenzaAria: 0.62, aderenza: 1.1 },
];

export interface ConfigFondo { /** attrito di picco e in scivolata piena */ picco: number; slitta: number; /** angolo di deriva di picco (rad) e scorrimento di picco */ deriva: number; scorrimento: number; rotolamento: number; bagnato: number }
export const FONDI: Record<Superficie, ConfigFondo> = {
  asfalto: { picco: 1.02, slitta: 0.8, deriva: 0.15, scorrimento: 0.11, rotolamento: 0.013, bagnato: 0.72 },
  pave: { picco: 0.88, slitta: 0.7, deriva: 0.15, scorrimento: 0.12, rotolamento: 0.018, bagnato: 0.62 },
  ghiaia: { picco: 0.68, slitta: 0.6, deriva: 0.28, scorrimento: 0.24, rotolamento: 0.03, bagnato: 0.88 },
  sterrato: { picco: 0.74, slitta: 0.65, deriva: 0.25, scorrimento: 0.21, rotolamento: 0.024, bagnato: 0.78 },
  erba: { picco: 0.6, slitta: 0.54, deriva: 0.3, scorrimento: 0.26, rotolamento: 0.045, bagnato: 0.72 },
};

/** Aiuti alla guida, da 0 (spento) a 1. */
export const AIUTI = {
  stabilita: 0.45, controsterzo: 0.6, antibloccaggio: true,
  /** limita il pattinamento fuori strada a bassa velocità */ trazione: 1,
  /** quota della pendenza annullata sull'erba a bassa velocità, col gas premuto: permette di risalire le scarpate */ rientro: 0.9,
};
export type Livello = 'basso' | 'medio' | 'alto';
/** Sensibilità scelta da chi gioca: rapidità della sterzata da tastiera, ampiezza massima e curva dello stick. */
export const SENSIBILITA: Record<Livello, { rapidita: number; ampiezza: number; stick: number }> = {
  basso: { rapidita: 0.6, ampiezza: 0.78, stick: 1.9 }, medio: { rapidita: 1, ampiezza: 1, stick: 1.4 }, alto: { rapidita: 1.55, ampiezza: 1.15, stick: 1.05 },
};
export const COMANDI = { /** velocità di sterzata della tastiera */ sterzo: 4.2, ritorno: 6, gas: 6, freno: 7 };
