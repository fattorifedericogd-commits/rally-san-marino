/** Uso del suolo, vegetazione, muri ed edifici: dati per grafica e collisioni, generati in modo ripetibile. */
import { Campi, type Campo } from './campi';
import { TETTI, type Dati, type Edificio } from './dati';
import { CODICI, raggioTronco, specieA, type Nome } from './flora';
import { casuale } from './mate';
import { facciata, PIANO, type Facciata } from './facciate';
import type { Ostacoli } from './ostacoli';
import { nuovoPunto, type Suolo } from './suolo';

export const USO = { prato: 0, coltivo: 1, vigna: 2, bosco: 3, arbusti: 4, abitato: 5, acqua: 6, uliveto: 7, roccia: 8, piazzale: 9 } as const;
const TIPI: Record<string, number> = {
  'landuse=grass': 0, 'leisure=park': 0, 'leisure=garden': 0, 'landuse=meadow': 0, 'natural=grassland': 0,
  'landuse=farmland': 1, 'landuse=vineyard': 2, 'natural=wood': 3, 'landuse=forest': 3, 'natural=scrub': 4, 'natural=heath': 4, 'landuse=residential': 5, 'landuse=industrial': 5, 'landuse=commercial': 5, 'landuse=retail': 5, 'landuse=farmyard': 5,
  'natural=water': 6, 'landuse=reservoir': 6, 'leisure=swimming_pool': 6, 'landuse=orchard': 7, 'natural=bare_rock': 8, 'natural=scree': 8, 'landuse=quarry': 8,
};
/** Mappa dell'uso del suolo dai poligoni OSM: per ogni cella categoria e orientamento dell'appezzamento (0–255 = 0–180°). */
export class UsoSuolo {
  static readonly CELLA = 6; readonly mappa: Uint8Array; readonly colonne: number; readonly righe: number; readonly x0: number; readonly z0: number;
  constructor(d: Dati) {
    const C = UsoSuolo.CELLA, l = d.terreno.limiti; this.x0 = l.x0; this.z0 = l.z0; const w = this.colonne = Math.ceil((l.x1 - l.x0) / C), h = this.righe = Math.ceil((l.z1 - l.z0) / C), m = this.mappa = new Uint8Array(w * h * 2);
    const ordine = [5, 1, 2, 7, 0, 4, 3, 8, 6], pol = d.territorio.suolo.filter((p) => p[0] in TIPI).sort((a, b) => ordine.indexOf(TIPI[a[0]]!) - ordine.indexOf(TIPI[b[0]]!));
    for (const [tipo, ...anelli] of pol) { // riempimento per righe, regola pari-dispari: gli anelli interni restano vuoti
      const est = anelli[0]!; let a = Infinity, b = -Infinity, lungo = 0, ang = 0;
      for (let i = 0; i < est.length; i += 2) { const z = -est[i + 1]! / 10; a = Math.min(a, z); b = Math.max(b, z); if (i + 3 < est.length) { const dx = est[i + 2]! - est[i]!, dz = est[i + 1]! - est[i + 3]!, q = Math.hypot(dx, dz); if (q > lungo) { lungo = q; ang = Math.atan2(dz, dx); } } }
      const cat = TIPI[tipo]!, dir = Math.round((((ang + Math.PI * 2) % Math.PI) / Math.PI) * 255);
      for (let r = Math.max(0, Math.floor((a - l.z0) / C)); r <= Math.min(h - 1, Math.floor((b - l.z0) / C)); r++) {
        const z = l.z0 + (r + 0.5) * C, xs: number[] = [];
        for (const g of anelli) for (let i = 0, j = g.length - 2; i < g.length; j = i, i += 2) { const z1 = -g[i + 1]! / 10, z2 = -g[j + 1]! / 10; if (z1 > z !== z2 > z) xs.push(g[i]! / 10 + ((z - z1) / (z2 - z1)) * (g[j]! / 10 - g[i]! / 10)); }
        xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let c = Math.max(0, Math.round((xs[i]! - l.x0) / C)); c < Math.min(w, Math.round((xs[i + 1]! - l.x0) / C)); c++) { const o = (r * w + c) * 2; m[o] = cat; m[o + 1] = dir; }
      }
    }
    let i = 0, pieno = false; for (const n of d.piazzali) { if (pieno) for (let k = i; k < i + n; k++) { m[k * 2] = USO.piazzale; m[k * 2 + 1] = 0; } i += n; if (n !== 65535) pieno = !pieno; }
    if (i !== w * h) throw new Error('piazzali.bin non corrisponde alla mappa del suolo');
    for (const f of d.dettagli.distributori ?? []) { // piazzale del distributore: sotto la pensilina, attorno per 7 m e fino al totem sulla strada
      const x = f.x / 10, z = -f.y / 10, p = f.pianta?.map((q, k) => (k & 1 ? -q : q) / 10) ?? [x, z], tx = f.totem[0] / 10, tz = -f.totem[1] / 10; for (let r = Math.floor((z - 40 - l.z0) / C); r < (z + 40 - l.z0) / C; r++) for (let c = Math.floor((x - 40 - l.x0) / C); c < (x + 40 - l.x0) / C; c++) { const X = l.x0 + (c + 0.5) * C, Z = l.z0 + (r + 0.5) * C; let e = dentro(p, X, Z) ? 0 : distanza(X, Z, x, z, tx, tz) + 2; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) e = Math.min(e, distanza(X, Z, p[j]!, p[j + 1]!, p[k]!, p[k + 1]!)); if (e < 7 && r >= 0 && c >= 0 && r < h && c < w) { m[(r * w + c) * 2] = USO.piazzale; m[(r * w + c) * 2 + 1] = 0; } } }
    // centro storico: fra le case il suolo è lastricato
    const mura = involucro(d.territorio.linee); for (let r = Math.floor((100 - l.z0) / C); r < (650 - l.z0) / C; r++) for (let c = Math.floor((-1300 - l.x0) / C); c < (-820 - l.x0) / C; c++) { const o = (r * w + c) * 2; if ((m[o] === USO.abitato || m[o] === USO.prato) && dentro(mura, l.x0 + (c + 0.5) * C, l.z0 + (r + 0.5) * C)) m[o] = USO.piazzale; }
  }
  pavimento = (x: number, z: number): boolean => this.in(x, z) === USO.piazzale;
  private cella(x: number, z: number): number { const c = Math.floor((x - this.x0) / UsoSuolo.CELLA), r = Math.floor((z - this.z0) / UsoSuolo.CELLA); return c < 0 || r < 0 || c >= this.colonne || r >= this.righe ? -1 : (r * this.colonne + c) * 2; }
  in(x: number, z: number): number { const o = this.cella(x, z); return o < 0 ? 0 : this.mappa[o]!; }
  angolo(x: number, z: number): number { const o = this.cella(x, z); return o < 0 ? 0 : (this.mappa[o + 1]! / 255) * Math.PI; }
}

export interface Albero { x: number; y: number; z: number; alto: number; specie: Nome; /** chioma stretta nella mappa delle altezze */ stretta?: boolean; tinta: number; giro: number }
export interface Muro { tipo: 'muro' | 'guardrail' | 'recinto'; alto: number; /** x, y, z alternati */ punti: number[] }
export interface Casa { base: number; alto: number; tipo: string; stimata: boolean; /** colore misurato, 0xrrggbb */ tetto: number | undefined; /** x, z alternati, senza ripetere il primo */ pianta: number[]; /** centro storico: muri in conci di arenaria */ pietra?: boolean; /** quota del piano terra sul fronte strada, sopra `base` */ terra?: number; /** per ogni muro: guarda la strada */ fronte?: boolean[]; facciata?: Facciata; /** tribuna: il campo su cui affaccia */ campo?: Campo; /** porzioni di muro coperte da un'insegna: indice del muro, inizio e fine lungo il muro, altezze sopra il piano terra */ scritte?: { muro: number; da: number; a: number; giu: number; su: number }[]; /** ha un modello proprio al posto di quello generato */ modello?: 'porta' | 'palazzo' | 'basilica' }
export interface Contenuto { alberi: Albero[]; case: Casa[]; muri: Muro[] }
const ALTEZZE: Record<string, [Muro['tipo'], number]> = { 'barrier=wall': ['muro', 1.1], 'barrier=retaining_wall': ['muro', 1.6], 'barrier=city_wall': ['muro', 4], 'barrier=guard_rail': ['guardrail', 0.75], 'barrier=fence': ['recinto', 1.1], 'barrier=handrail': ['recinto', 1] };

/** Porta San Francesco: pianta originale OSM, che coincide con ortofoto e passaggio pedonale; l'allineamento automatico l'aveva spostata di circa 7 m. */
export const PORTA = { x: -1076.3, z: 498, ax: 0.853, az: -0.522, semi: 4.3, arco: 1.55 };
/** Vero sulla pianta della porta: il tratto di mura lì è la porta stessa. */
export const varco = (x: number, z: number): boolean => { const u = (x - PORTA.x) * PORTA.ax + (z - PORTA.z) * PORTA.az, v = -(x - PORTA.x) * PORTA.az + (z - PORTA.z) * PORTA.ax; return u > -7 && u < 6 && Math.abs(v) < 6.5; };
const MONUMENTI: [NonNullable<Casa['modello']>, number, number][] = [['porta', -1075.1, 504.3], ['palazzo', -1110.8, 339.5], ['basilica', -1096.3, 272.3]];
/** Involucro convesso delle mura di Città: dentro, gli edifici sono in pietra a vista. */
function involucro(l: Dati['territorio']['linee']): number[] {
  const q: [number, number][] = []; for (const [t, , p] of l) if (t === 'barrier=city_wall') for (let i = 0; i < p.length; i += 2) { const x = p[i]! / 10, z = -p[i + 1]! / 10; if (Math.hypot(x + 1060, z - 380) < 420) q.push([x, z]); }
  q.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const giro = (l_: [number, number][]): [number, number][] => { const o: [number, number][] = []; for (const c of l_) { while (o.length > 1) { const a = o[o.length - 2]!, b = o[o.length - 1]!; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break; o.pop(); } o.push(c); } o.pop(); return o; }; return [...giro(q), ...giro([...q].reverse())].flat();
}
const distanza = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
const dentro = (p: number[], x: number, z: number): boolean => { let d = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1]! > z !== p[j + 1]! > z && x < p[i]! + ((z - p[i + 1]!) / (p[j + 1]! - p[i + 1]!)) * (p[j]! - p[i]!)) d = !d; return d; };
/** Pilastri di una tettoia: un metro all'interno degli spigoli, al massimo sei. */
export function pilastri(p: number[]): [number, number][] {
  const n = p.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2]! / n; cz += p[i * 2 + 1]! / n; } const o: [number, number][] = [];
  for (let i = 0; i < n; i += Math.max(1, Math.ceil(n / 6))) { const x = p[i * 2]!, z = p[i * 2 + 1]!, l = Math.hypot(cx - x, cz - z) || 1, t = Math.min(0.4, 1 / l); o.push([x + (cx - x) * t, z + (cz - z) * t]); } return o;
}
/** Contenuto di ogni settore: elementi rilevati da OSM più la vegetazione generata dentro i poligoni OSM. */
export class Paesaggio {
  private readonly case = new Map<string, Edificio[]>(); private readonly punti = new Map<string, [number, number, Albero['specie']][]>(); private readonly linee = new Map<string, [Muro['tipo'], number, number[]][]>();
  private readonly mura: number[]; readonly campi: Campi; private readonly insegne: { x: number; z: number; ax: number; az: number; giu: number; su: number; semi: number; negozio: boolean }[];
  private casa(e: Edificio): Casa {
    const k = casa(e, this.suolo), a = e[2] as number[], m = MONUMENTI.find(([, x, z]) => Math.abs(x - a[0]! / 10) < 0.3 && Math.abs(z + a[1]! / 10) < 0.3); if (dentro(this.mura, k.pianta[0]!, k.pianta[1]!)) { k.pietra = true; vesti(e, k); } if (k.tipo === 'grandstand') { const c = this.campi.vicino(k.pianta[0]!, k.pianta[1]!, 60); if (c) k.campo = c; } if (!m) { this.versoInsegna(e, k); return k; } k.modello = m[0]; k.pietra = true;
    if (m[0] === 'porta') { k.base = this.suolo.quota(PORTA.x, PORTA.z) - 2; k.alto = 13; k.pianta = []; } else k.alto = m[0] === 'palazzo' ? 24 : Math.max(k.alto, 14); return k;
  }
  /** L'insegna letta in una foto dice da quale lato sono stati contati i piani: su un pendio il piano terra sta lì, non sulla strada più bassa. */
  private versoInsegna(e: Edificio, k: Casa): void {
    const p = k.pianta, n = p.length;
    for (const i of this.insegne) {
      if (Math.abs(i.x - p[0]!) > 90 || Math.abs(i.z - p[1]!) > 90) continue; let d = 0.8, muro = -1;
      for (let q = 0; q < n; q += 2) { const ax = p[q]!, az = p[q + 1]!, bx = p[(q + 2) % n]!, bz = p[(q + 3) % n]!, l = Math.hypot(bx - ax, bz - az) || 1, v = distanza(i.x, i.z, ax, az, bx, bz) + (((bz - az) * i.ax - (bx - ax) * i.az) / l < 0.5 ? 5 : 0); if (v < d) { d = v; muro = q / 2; } }
      if (muro < 0) continue; const h = this.suolo.quota(i.x, i.z) - k.base; if (k.stimata) { if (h > (k.terra ?? 0.6) + 1.5) { k.terra = h; vesti(e, k); } k.alto = Math.max(k.alto, h + i.su + 0.6); }
      const t = (i.x - p[muro * 2]!) * -i.az + (i.z - p[muro * 2 + 1]!) * i.ax, f = k.facciata!, y = h - (k.terra ?? 0.6); (k.scritte ??= []).push({ muro, da: Math.abs(t) - i.semi, a: Math.abs(t) + i.semi, giu: y + i.giu, su: y + i.su });
      if (i.negozio && i.su < 5.2 && Math.abs(y) < 2) { if (!f.rilevata) f.terra = 2; if (k.fronte && (f.terra === 2 || f.terra === 3)) k.fronte[muro] = true; }
    }
  }
  constructor(private readonly dati: Dati, readonly uso: UsoSuolo, private readonly suolo: Suolo, readonly lato: number) {
    this.mura = involucro(dati.territorio.linee); this.insegne = dati.dettagli.insegne.filter((i) => i[7]).map((i) => { const [x, z] = suolo.fuori(i[0] / 10, -i[1] / 10, 0.4), g = (i[2] * Math.PI) / 180, giu = Math.max(2.3, i[7]! / 10 - i[8]! / 20); return { x, z, ax: Math.cos(g), az: -Math.sin(g), giu, su: giu + i[8]! / 10, semi: i[3] / 20, negozio: i[5] !== 'grande' }; });
    this.campi = new Campi(dati.dettagli.campi ?? []); const via = new Set((dati.dettagli.distributori ?? []).map((d) => String(d.via))); // le pensiline dei distributori hanno un modello proprio
    for (const e of dati.edifici) { const a = e[2] as number[]; if (!via.has(`${a[0]},${a[1]}`)) this.lista(this.case, a[0]! / 10, -a[1]! / 10).push(e); }
    for (const [t, , x, y] of dati.territorio.punti) if (t === 'natural=tree' || t === 'natural=shrub') this.lista(this.punti, x / 10, -y / 10).push([x / 10, -y / 10, t === 'natural=tree' ? specieA(x, y, uso.in(x / 10, -y / 10) === USO.abitato) : 'cespuglio']);
    for (const [t, , p] of dati.territorio.linee) {
      const passo = t === 'natural=tree_row' ? 7 : t === 'barrier=hedge' ? 1.3 : 4, tipo = ALTEZZE[t]; if (!tipo && passo === 4) continue; let resto = 0, prima: [number, number] | null = null;
      for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i]! / 10, az = -p[i + 1]! / 10, dx = p[i + 2]! / 10 - ax, dz = -p[i + 3]! / 10 - az, l = Math.hypot(dx, dz); let s = resto;
        for (; s <= l; s += passo) { const x = ax + (dx * s) / (l || 1), z = az + (dz * s) / (l || 1); if (!tipo) this.lista(this.punti, x, z).push([x, z, t === 'natural=tree_row' ? specieA(i, p[0]!, uso.in(x, z) === USO.abitato) : 'cespuglio']); else { if (prima) this.lista(this.linee, x, z).push([tipo[0], tipo[1], [...prima, x, z]]); prima = [x, z]; } }
        resto = s - l; }
    }
  }
  private chiave(x: number, z: number): string { return `${Math.floor(x / this.lato)},${Math.floor(z / this.lato)}`; }
  private lista<T>(m: Map<string, T[]>, x: number, z: number): T[] { const k = this.chiave(x, z); let l = m.get(k); if (!l) m.set(k, (l = [])); return l; }
  alberi(c: number, r: number): Albero[] {
    const { suolo, uso, lato } = this, x0 = c * lato, z0 = r * lato, rnd = casuale(Math.imul(c * 96, 73856093) ^ Math.imul(r * 96, 19349663)), o: Albero[] = [], p = nuovoPunto(), passo = 8;
    const metti = (x: number, z: number, specie: Albero['specie'], alto: number, spazio: number, stretta = false): void => { if (x < x0 || z < z0 || x >= x0 + lato || z >= z0 + lato || this.campi.nel(x, z, 1.2)) return; suolo.punto(x, z, p); if (p.bordo > spazio) o.push({ x, y: p.h, z, alto, specie, tinta: rnd(), giro: rnd() * 6.28, stretta }); };
    // dove arriva la mappa delle chiome gli alberi sono quelli rilevati; un tronco che cadrebbe sulla strada si sposta sul ciglio
    let rilevati = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) this.dati.alberi.nel(c + i, r + j, () => rilevati++);
    if (rilevati) this.dati.alberi.nel(c, r, (x, z, alto, s, quale) => { const cesp = s === 2, d = cesp ? 0.9 : 1.6, v = rnd(); const b = suolo.punto(x, z, p).bordo; if (b < d) { if (b < -2.5) return; [x, z] = suolo.fuori(x, z, d + 0.1); } metti(x, z, cesp ? 'cespuglio' : CODICI[quale]!, cesp ? 1.1 + v * 0.9 : Math.max(3.2, alto + v - 0.5), d - 0.2, s === 1); });
    for (const [x, z, s] of this.punti.get(`${c},${r}`) ?? []) { const h = rnd(); if (s === 'cespuglio') metti(x, z, s, 1.1 + h * 0.3, 0.5); else metti(x, z, s, 6 + h * 3, 1.4); }
    for (let x = x0; x < x0 + lato; x += passo) for (let z = z0; z < z0 + lato; z += passo) {
      const u = uso.in(x + 4, z + 4), a = rilevati && uso.in(x + 4, z + 4) !== USO.uliveto ? 1 : rnd(), jx = x + rnd() * passo, jz = z + rnd() * passo, h = rnd();
      if (u === USO.bosco) { if (a < 0.72) metti(jx, jz, specieA(jx, jz, false), 6 + h * 5, 2.8); else if (a < 0.9) metti(jx, jz, 'cespuglio', 1.1 + h, 1); }
      else if (u === USO.arbusti) { if (a < 0.45) metti(jx, jz, 'cespuglio', 1.2 + h * 1.4, 1); else if (a < 0.55) metti(jx, jz, specieA(jx, jz, false), 4 + h * 3, 2.4); }
      else if (u === USO.uliveto) metti(x + 4, z + 4, 'ulivo', 3 + h * 1.2, 2);
      else if (u === USO.abitato) { if (a < 0.05) metti(jx, jz, 'cipresso', 7 + h * 5, 1.6); else if (a < 0.1) metti(jx, jz, specieA(jx, jz, true), 4.5 + h * 3.5, 2.4); else if (a < 0.16) metti(jx, jz, 'cespuglio', 0.9 + h * 0.5, 0.8); }
      else if (u === USO.prato) { if (a < 0.03) metti(jx, jz, specieA(jx, jz, false), 5.5 + h * 4, 2.6); else if (a < 0.08) metti(jx, jz, 'cespuglio', 0.9 + h, 1); }
      else if (u === USO.coltivo && a < 0.004) metti(jx, jz, specieA(jx, jz, false), 7 + h * 3, 4);
    }
    // filari paralleli al lato più lungo della vigna
    const R = lato * 0.71, cx = x0 + lato / 2, cz = z0 + lato / 2, visti = new Set<number>();
    for (let x = x0 + 3; x < x0 + lato; x += 6) for (let z = z0 + 3; z < z0 + lato; z += 6) if (uso.in(x, z) === USO.vigna) visti.add(uso.angolo(x, z));
    for (const g of visti) { const ux = Math.cos(g), uz = Math.sin(g), a0 = Math.round((-cx * uz + cz * ux) / 2.8) * 2.8, b0 = Math.round((cx * ux + cz * uz) / 1.7) * 1.7;
      for (let a = a0 - Math.ceil(R / 2.8) * 2.8; a <= a0 + R; a += 2.8) for (let b = b0 - Math.ceil(R / 1.7) * 1.7; b <= b0 + R; b += 1.7) { const x = -a * uz + b * ux, z = a * ux + b * uz; if (uso.in(x, z) !== USO.vigna || uso.angolo(x, z) !== g) continue; const n = o.length; metti(x, z, 'vite', 1.55, 1.5); if (o.length > n) o[n]!.giro = Math.PI / 2 - g; } }
    return o;
  }
  *contenuto(c: number, r: number): Generator<void, Contenuto> {
    const alberi = this.alberi(c, r); yield; const muri: Muro[] = [], p = nuovoPunto();
    for (const [tipo, alto, l] of this.linee.get(`${c},${r}`) ?? []) { const q: number[] = []; for (let i = 0; i < 4; i += 2) { const [x, z] = this.suolo.fuori(l[i]!, l[i + 1]!, 0.35); q.push(x, this.suolo.punto(x, z, p).h, z); } if (Math.hypot(q[0]! - q[3]!, q[2]! - q[5]!) < 9 && this.suolo.punto((q[0]! + q[3]!) / 2, (q[2]! + q[5]!) / 2, p).bordo > 0.1 && !varco((q[0]! + q[3]!) / 2, (q[2]! + q[5]!) / 2)) muri.push({ tipo, alto, punti: q }); }
    yield; const case_: Casa[] = []; for (const e of this.case.get(`${c},${r}`) ?? []) { case_.push(this.casa(e)); yield; }
    return { alberi, case: case_, muri };
  }
  static ostacoli(k: Contenuto, o: Ostacoli): void { // cespugli, viti e recinti cedono
    for (const t of k.alberi) if (t.specie !== 'cespuglio' && t.specie !== 'vite') o.aggiungi({ tipo: 'tronco', x: t.x, z: t.z, r: raggioTronco(t.specie, t.alto), y0: t.y, y1: t.y + t.alto });
    for (const c of k.case) if (c.modello === 'porta') for (const v of [-1, 1]) { const { x, z, ax, az, semi: S, arco: w } = PORTA, q = (u: number, t: number): [number, number] => [x + ax * u - az * t * v, z + az * u + ax * t * v], P = [q(-S, w), q(S, w), q(S, S), q(-S, S)]; for (let i = 0; i < 4; i++) { const a = P[i]!, b = P[(i + 1) % 4]!; o.aggiungi({ tipo: 'parete', ax: a[0], az: a[1], bx: b[0], bz: b[1], y0: c.base, y1: c.base + c.alto }); } } else if (c.tipo === 'roof') for (const [x, z] of pilastri(c.pianta)) o.aggiungi({ tipo: 'tronco', x, z, r: 0.2, y0: c.base, y1: c.base + 3.2 }); else for (let p = c.pianta, i = 0, j = p.length - 2; i < p.length; j = i, i += 2) o.aggiungi({ tipo: 'parete', ax: p[j]!, az: p[j + 1]!, bx: p[i]!, bz: p[i + 1]!, y0: c.base, y1: c.base + c.alto });
    for (const { tipo, alto, punti: q } of k.muri) if (tipo !== 'recinto') o.aggiungi({ tipo: 'parete', ax: q[0]!, az: q[2]!, bx: q[3]!, bz: q[5]!, y0: Math.min(q[1]!, q[4]!) - 0.5, y1: Math.max(q[1]!, q[4]!) + alto });
  }
}

/** Edificio pronto: quota di base, altezza (stimata se OSM non la riporta), pianta fuori dalla sede stradale. */
export function casa(e: Edificio, suolo: Suolo): Casa {
  const [dm, tipo, est] = e as [number, string, number[]], pianta: number[] = [], p = nuovoPunto(); let basso = Infinity, alto = -Infinity, area = 0;
  const aggiungi = (x0: number, z0: number): void => { const [x, z] = suolo.fuori(x0, z0, 0.4), h = suolo.quota(x, z); basso = Math.min(basso, h); alto = Math.max(alto, h); pianta.push(x, z); };
  for (let i = 0; i < est.length - 2; i += 2) {
    const x = est[i]! / 10, z = -est[i + 1]! / 10, dx = est[i + 2]! / 10 - x, dz = -est[i + 3]! / 10 - z, n = Math.ceil(Math.hypot(dx, dz) / 1.5); aggiungi(x, z);
    for (let k = 1; k < n; k++) if (suolo.punto(x + (dx * k) / n, z + (dz * k) / n, p).bordo < 0.3) aggiungi(x + (dx * k) / n, z + (dz * k) / n); // muro che sporge sulla strada: si spezza e arretra
  }
  for (let i = 0, j = pianta.length - 2; i < pianta.length; j = i, i += 2) area += pianta[j]! * pianta[i + 1]! - pianta[i]! * pianta[j + 1]!;
  if (area < 0) { const q: number[] = []; for (let i = pianta.length - 2; i >= 0; i -= 2) q.push(pianta[i]!, pianta[i + 1]!); pianta.splice(0, pianta.length, ...q); }
  const n = pianta.length / 2, vie: number[] = [], k: Casa = { base: basso - 0.6, alto: Math.max(alto - basso, 0) + 0.6 + (dm ? dm / 10 : altezzaStimata(Math.abs(area) / 2)), tipo, stimata: !dm, tetto: TETTI.get(e), pianta }; let min = Infinity, quale = 0, lungo = 0;
  // fronte: i muri che guardano la strada più vicina; il piano terra sta alla loro quota
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = pianta[i * 2]!, az = pianta[i * 2 + 1]!, dx = pianta[j * 2]! - ax, dz = pianta[j * 2 + 1]! - az, l = Math.hypot(dx, dz) || 1; suolo.punto(ax + dx / 2 + (dz / l) * 3, az + dz / 2 - (dx / l) * 3, p); const v = l < 2.2 ? Infinity : p.bordo; vie.push(v); if (v < min - 0.5 || (v < min + 0.5 && l > lungo)) { min = Math.min(v, min); quale = i; lungo = l; } }
  k.fronte = vie.map((v, q) => q === quale || v < Math.min(min + 3, 28)); let t = Infinity, su = -Infinity, media = 0, quanti = 0; for (let i = 0; i < n; i++) if (k.fronte[i]) { const j = (i + 1) % n; const h = suolo.quota((pianta[i * 2]! + pianta[j * 2]!) / 2, (pianta[i * 2 + 1]! + pianta[j * 2 + 1]!) / 2); t = Math.min(t, h); su = Math.max(su, h); media += h; quanti++; } t = Math.abs(area) > 900 ? Math.min(t + 1.8, su - 0.1) : Math.min(t + 0.9, media / quanti); k.terra = Math.max(0.15, t - k.base);
  vesti(e, k); return k;
}
/** Il tetto misurato è in laterizio, oppure lo si suppone dal tipo. */
export const inCoppi = (tetto: number | undefined, tipo: string): boolean => (tetto === undefined ? !(tipo === 'industrial' || tipo === 'warehouse' || tipo === 'roof') : (tetto >> 16) > (tetto & 255) * 1.22);
export const semeCasa = (p: number[]): number => Math.abs(Math.sin(p[0]! * 12.9 + p[1]! * 78.2) * 43758.5) % 1;
/** Assegna la facciata e, dove i piani sono stati contati, l'altezza che ne deriva. */
export function vesti(e: Edificio, k: Casa): void {
  let area = 0; const q = k.pianta; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) area += q[j]! * q[i + 1]! - q[i]! * q[j + 1]!;
  const t = k.terra ?? 0.6, f = facciata(e, { alto: k.alto - t, area: Math.abs(area) / 2, tipo: k.tipo, coppi: inCoppi(k.tetto, k.tipo), pietra: !!k.pietra, seme: semeCasa(q) }); k.facciata = f; if (f.muro === 3 && f.terra === 2 && k.stimata) k.alto = Math.max(k.alto - altezzaStimata(Math.abs(area) / 2) + 3.5, t + 6); else if (f.rilevata && k.stimata) k.alto = Math.max(k.alto - altezzaStimata(Math.abs(area) / 2) + 2.6, t + f.piani * PIANO + 0.35);
}
export const altezzaStimata = (a: number): number => (a < 35 ? 2.8 : a < 90 ? 5 : a > 900 ? 8 : 6.4);
