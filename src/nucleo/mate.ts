export const limita = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const misto = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Gradino morbido tra 0 e 1. */
export const morbido = (t: number): number => { const x = limita(t, 0, 1); return x * x * (3 - 2 * x); };
/** Smorzamento esponenziale indipendente dal passo temporale. */
export const insegui = (v: number, meta: number, ritmo: number, dt: number): number => meta + (v - meta) * Math.exp(-ritmo * dt);
/** Interpolazione lineare in una tabella [x, y] ordinata. */
export function tabella(t: readonly (readonly [number, number])[], x: number): number {
  if (x <= t[0]![0]) return t[0]![1];
  for (let i = 1; i < t.length; i++) {
    const [x1, y1] = t[i]!;
    if (x <= x1) { const [x0, y0] = t[i - 1]!; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
  }
  return t[t.length - 1]![1];
}
/** Generatore pseudocasuale ripetibile. */
export function casuale(seme: number): () => number {
  let a = seme >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
