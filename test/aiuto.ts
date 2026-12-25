import { readFile } from 'node:fs/promises';
import { caricaDati, type Dati } from '../src/nucleo/dati';
let d: Promise<Dati> | undefined;
export const dati = (): Promise<Dati> => (d ??= caricaDati(async (n) => { const b = await readFile(new URL(`../public/dati/${n}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; }));
