/** Specie degli alberi: codici di specie.bin (strumenti/flora.py), forma della chioma, larghezza e colori d'autunno. */
export type Forma = 'quercia' | 'snello' | 'robinia' | 'pioppo' | 'salice' | 'tondo' | 'pino' | 'abete' | 'cedro' | 'cipresso' | 'cespuglio' | 'vite' | 'ulivo';
export interface Specie { forma: Forma; /** larghezza rispetto alla forma */ largo: number; /** tinte possibili della chioma */ tinte: readonly number[] }
export const SPECIE = {
  roverella: { forma: 'quercia', largo: 1, tinte: [0xb9672e, 0xa4552a, 0xc98438, 0x8f8a3e, 0xad7434] }, castagno: { forma: 'quercia', largo: 1.05, tinte: [0xdc9a34, 0xc9832e, 0xe2ae45] },
  carpino: { forma: 'snello', largo: 1, tinte: [0xe3ab38, 0xd9982f, 0xc7a243] }, orniello: { forma: 'snello', largo: 1.15, tinte: [0xb2472c, 0xc9632b, 0x9c4a3a] }, olmo: { forma: 'snello', largo: 1.2, tinte: [0xd8b03c, 0xa99a3c, 0xc99b34] }, acero: { forma: 'snello', largo: 1.35, tinte: [0xf0b840, 0xe59a2e, 0xd4572a] },
  robinia: { forma: 'robinia', largo: 1, tinte: [0xb9ab42, 0x9a9d40, 0xcdb544] }, pioppo: { forma: 'pioppo', largo: 1, tinte: [0xeec148, 0xe2b43c, 0xc3ab40] }, salice: { forma: 'salice', largo: 1, tinte: [0xa3a55a, 0xb8ad58, 0x8f9a58] },
  leccio: { forma: 'tondo', largo: 1.1, tinte: [0x43552f, 0x4d5f36] }, viale: { forma: 'tondo', largo: 1, tinte: [0xe0a336, 0xcf7a2c, 0xb9592a, 0xc9a53c] },
  pino: { forma: 'pino', largo: 1, tinte: [0x4d6b3a, 0x5a7540] }, abete: { forma: 'abete', largo: 1, tinte: [0x35543f, 0x3f5d40] }, cedro: { forma: 'cedro', largo: 1, tinte: [0x3f5f4b, 0x567565] }, cipresso: { forma: 'cipresso', largo: 1, tinte: [0x35523a, 0x3b5a38] },
  cespuglio: { forma: 'cespuglio', largo: 1, tinte: [0x8a7a34, 0x9c7d38, 0x7a7436, 0xa35f34] }, vite: { forma: 'vite', largo: 1, tinte: [] }, ulivo: { forma: 'ulivo', largo: 1, tinte: [0x8a9a74] },
} as const satisfies Record<string, Specie>;
export type Nome = keyof typeof SPECIE;
/** Ordine dei codici in specie.bin. */
export const CODICI: readonly Nome[] = ['roverella', 'castagno', 'carpino', 'orniello', 'olmo', 'acero', 'robinia', 'pioppo', 'salice', 'leccio', 'viale', 'pino', 'abete', 'cedro', 'cipresso', 'cespuglio'];
export const SEMPREVERDI: ReadonlySet<Nome> = new Set(['leccio', 'pino', 'abete', 'cedro', 'cipresso', 'ulivo']);
/** Raggio del tronco in metri, per gli urti. */
export const raggioTronco = (n: Nome, alto: number): number => (n === 'cipresso' || n === 'abete' ? 0.3 : n === 'pioppo' || SPECIE[n].forma === 'snello' ? 0.1 + alto * 0.014 : 0.12 + alto * 0.02);
/** Specie di un albero che non è nella mappa delle chiome: dipende solo dal punto. */
export function specieA(x: number, z: number, inPaese: boolean): Nome { const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1; return inPaese ? (h < 0.55 ? 'viale' : h < 0.75 ? 'acero' : h < 0.85 ? 'olmo' : 'roverella') : h < 0.4 ? 'roverella' : h < 0.62 ? 'olmo' : h < 0.8 ? 'acero' : 'robinia'; }
