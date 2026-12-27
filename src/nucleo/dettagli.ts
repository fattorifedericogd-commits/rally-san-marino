/** Dettagli dei luoghi (strumenti/dettagli.py): strisce, precedenze, arredo, insegne, rotonde, auto in sosta. Quote e urti, divisi per settore. */
import type { Dati } from './dati';
import type { Ostacoli } from './ostacoli';
import { Campi, distributore, ostacoliCampo, ostacoliDistributore, PENSILINA, type Campo, type Distributore, type FileCampo, type FileDistributore } from './campi';
import { nuovoPunto, type Punto, type Suolo } from './suolo';

export type TipoStriscia = 'bianca' | 'azzurra' | 'dosso' | 'gialla';
export type Forma = ['disco', number, number, number, string] | ['poli', string, number, number[]] | ['torre' | 'cespuglio' | 'latifoglia' | 'cipresso', number, number, number] | ['opera', string, number, number, number];
export interface Rotonda { x: number; y: number; /** centro, raggio dell'isola e della corona sormontabile */ cx: number; cy: number; isola: number; sormonto: number; base: string; forme: Forma[]; nome?: string }
/** File `dettagli.json`: decimetri, x est e y nord, gradi da est in senso antiorario. */
export interface FileDettagli {
  strisce: [x: number, y: number, dir: number, semi: number, obliqua: number, tipo: TipoStriscia][]; arresti: [x: number, y: number, dir: number, semi: number, tipo: 'stop' | 'precedenza', unico: 0 | 1, /** 1: il cartello vero è tra i pali */ vero?: 1][];
  /** cartelli veri: posizione, verso in cui guardano, 1 se su un'isola, codici dall'alto in basso */ pali?: [x: number, y: number, dir: number, isola: 0 | 1, ...codici: string[]][];
  punti: [tipo: string, x: number, y: number, dir: number, nome?: string][]; linee: [string, ...number[]][]; /** le ultime quattro voci solo per quelle lette nelle foto: quota sopra la strada e altezza della tabella in dm, colore del fondo e del testo */ insegne: [x: number, y: number, dir: number, largo: number, fila: number, tipo: string, nome: string, quota?: number, alta?: number, fondo?: string, testo?: string][];
  campi?: FileCampo[]; distributori?: FileDistributore[];
  marciapiedi: [arco: string, lati: number][]; rotonde: Rotonda[]; /** isole spartitraffico: colore, contorno in decimetri */ isole: [string, ...number[]][]; /** partenze del giro libero */ luoghi: import('./gara').Luogo[]; /** centro, direzione, lunghezza, colore del tetto (indice) */ auto?: [number, number, number, number, number][]; /** righe degli stalli: due estremi */ stalli?: [number, number, number, number][];
}
/** Nel gioco: x est, z = -nord, `ax`/`az` versore in avanti. La destra è (-az, ax). */
export interface Posto { x: number; y: number; z: number; ax: number; az: number }
export interface Cosa extends Posto { tipo: string; nome: string }
export interface Segno extends Posto { tipo: TipoStriscia | 'stop' | 'precedenza'; semi: number; obliqua: number; unico: boolean; /** stop o precedenza con il cartello vero tra i pali */ vero?: boolean }
export interface Palo extends Posto { isola: boolean; codici: string[] }
export interface Insegna extends Posto { nome: string; tipo: string; largo: number; /** fondo e testo, se noti */ tinte?: [string, string]; /** quota sopra il suolo e altezza della tabella, misurate nella foto */ quota?: number; alta?: number }
/** `beccheggio` e `rollio`: pendenza del suolo in avanti e verso destra. */
export interface Sosta extends Posto { lungo: number; colore: number; beccheggio: number; rollio: number }
export interface Fili { tipo: string; punti: number[] }
export interface Barriera { tipo: string; punti: number[] }
export interface Settore { pali: Palo[]; campi: Campo[]; distributori: Distributore[]; barriere: Barriera[]; ponti: Fili[]; cose: Cosa[]; segni: Segno[]; insegne: Insegna[]; rotonde: Rotonda[]; auto: Sosta[]; stalli: number[][]; marciapiedi: number[][]; fili: Fili[]; parapetti: number[][]; isole: [string, ...number[]][] }

const ALTI: Record<string, number> = { palo: 8, traliccio: 21, antenna: 24, lampione: 7, lampione_doppio: 9, semaforo: 3.4, autovelox: 1.9, fermata: 2.7, fontana: 1, statua: 2.6, busto: 1.9, stele: 2.2, liberta: 5.5, posta: 1.3, armadietto: 1.4, campana: 1.6, sbarra: 1.1 };
const RAGGI: Record<string, number> = { traliccio: 1.3, antenna: 0.9, fontana: 1.1, statua: 0.6, busto: 0.35, stele: 0.5, liberta: 1.3, cassonetti: 0.7, campana: 0.75, armadietto: 0.35 };
const vuoto = (): Settore => ({ pali: [], campi: [], distributori: [], cose: [], segni: [], insegne: [], rotonde: [], auto: [], stalli: [], marciapiedi: [], fili: [], parapetti: [], isole: [], barriere: [], ponti: [] });

export class Dettagli {
  private readonly m = new Map<string, Settore>(); private readonly p: Punto = nuovoPunto(); readonly file: FileDettagli; readonly campi: Campi;
  constructor(dati: Dati, private readonly suolo: Suolo, private readonly lato: number, usati: ReadonlySet<number> = new Set()) {
    const d = this.file = dati.dettagli, posto = (x: number, y: number, g: number): Posto => { const a = (g * Math.PI) / 180; return { x: x / 10, y: 0, z: -y / 10, ax: Math.cos(a), az: -Math.sin(a) }; };
    this.campi = new Campi(d.campi ?? []); for (const c of this.campi.tutti) this.in(c.x, c.z).campi.push(c); for (const f of d.distributori ?? []) this.in(f.x / 10, -f.y / 10).distributori.push(distributore(f, suolo));
    for (const [x, y, g, s, o, tipo] of d.strisce) { const q = posto(x, y, g); this.in(q.x, q.z).segni.push({ ...q, tipo, semi: s / 10, obliqua: o / 100, unico: true }); }
    for (const [x, y, g, isola, ...codici] of d.pali ?? []) { const q = posto(x, y, g); this.in(q.x, q.z).pali.push({ ...q, isola: !!isola, codici }); }
    for (const [x, y, g, s, tipo, u, vero] of d.arresti) { const q = posto(x, y, g); this.in(q.x, q.z).segni.push({ ...q, tipo, semi: s / 10, obliqua: 0, unico: !!u, vero: !!vero }); }
    for (const [tipo, x, y, g, nome] of d.punti) { const q = posto(x, y, g); this.in(q.x, q.z).cose.push({ ...q, tipo, nome: nome ?? '' }); }
    for (const [x, y, g, l, fila, tipo, nome, quota, alta, fondo, testo] of d.insegne) { const q = posto(x, y, g); q.y = fila; this.in(q.x, q.z).insegne.push({ ...q, tipo, nome, largo: l / 10, ...(quota && alta && fondo && testo ? { quota: quota / 10, alta: alta / 10, tinte: [`#${fondo}`, `#${testo}`] as [string, string] } : {}) }); }
    for (const q of d.isole) this.in((q[1] as number) / 10, -(q[2] as number) / 10).isole.push(q);
    for (const r of d.rotonde) suolo.spiana(r.x + r.cx, -(r.y + r.cy), Math.max(r.isola, r.sormonto) + 1.5);
    for (const [, ...q] of d.isole as [string, ...number[]][]) { let x = 0, y = 0, R = 0; const n = q.length / 2; for (let i = 0; i < n; i++) { x += q[i * 2]! / 10 / n; y += q[i * 2 + 1]! / 10 / n; } for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(q[i * 2]! / 10 - x, q[i * 2 + 1]! / 10 - y)); suolo.spiana(x, -y, R + 0.5); }
    for (const r of d.rotonde) this.in(r.x, -r.y).rotonde.push(r);
    for (const [x, y, g, l, c] of d.auto ?? []) { const q = posto(x, y, g); this.in(q.x, q.z).auto.push({ ...q, lungo: l / 10, colore: c, beccheggio: 0, rollio: 0 }); }
    for (const [a, b, c, e] of d.stalli ?? []) this.in(a / 10, -b / 10).stalli.push([a / 10, -b / 10, c / 10, -e / 10]);
    for (const [tipo, ...q] of d.linee) for (let i = 0; i + 3 < q.length; i += 2) {
      const ax = q[i]! / 10, az = -q[i + 1]! / 10, bx = q[i + 2]! / 10, bz = -q[i + 3]! / 10, l = Math.hypot(bx - ax, bz - az); if (l < 0.1) continue;
      if (tipo.startsWith('cavi') || tipo === 'funivia') { this.in((ax + bx) / 2, (az + bz) / 2).fili.push({ tipo, punti: [ax, az, bx, bz] }); continue; }
      if (tipo.startsWith('ponte')) { this.in((ax + bx) / 2, (az + bz) / 2).ponti.push({ tipo, punti: [ax, az, bx, bz] }); continue; }
      if (tipo === 'newjersey' || tipo === 'spartitraffico' || tipo === 'guardrail') { const n = Math.ceil(l / 4); for (let k = 0; k < n; k++) { const f = (t: number): number[] => [ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n]; this.in(...(f(k + 0.5) as [number, number])).barriere.push({ tipo, punti: [...f(k), ...f(k + 1)] }); } continue; }
      if (tipo !== 'marciapiede') continue; const n = Math.ceil(l / 4); for (let k = 0; k < n; k++) { const u = k / n, v = (k + 1) / n, nx = (-(bz - az) / l) * 0.75, nz = ((bx - ax) / l) * 0.75, f = (t: number, s: number): number[] => [ax + (bx - ax) * t + nx * s, az + (bz - az) * t + nz * s]; this.in(ax + (bx - ax) * u, az + (bz - az) * u).marciapiedi.push([...f(u, -1), ...f(v, -1), ...f(v, 1), ...f(u, 1)]); }
    }
    const perId = new Map(d.marciapiedi);
    dati.grafo.archi.forEach((a, i) => { // marciapiedi e parapetti seguono la carreggiata misurata
      const lati = usati.has(i) ? 0 : perId.get(a.id) ?? 0, ponte = a.ponte && !a.opera && !a.galleria && a.classe !== 'footway' && a.classe !== 'path'; if (!lati && !ponte) return; const q = dati.grafo.punti[i]!, w = dati.grafo.larghezze[i]!, n = q.length / 3;
      const lungo = (j: number, s: number, fuori: number): [number, number] => { const h = Math.max(0, j - 1), k = Math.min(n - 1, j + 1), dx = q[k * 3]! - q[h * 3]!, dz = q[k * 3 + 2]! - q[h * 3 + 2]!, l = Math.hypot(dx, dz) || 1, m = s * (w[j]! / 20 + fuori); return [q[j * 3]! - (dz / l) * m, q[j * 3 + 2]! + (dx / l) * m]; };
      for (const s of [-1, 1]) for (let j = 0; j + 1 < n; j++) { const x = q[j * 3]!, z = q[j * 3 + 2]!; // s = 1 è la destra
        if (lati & (s < 0 ? 1 : 2)) this.in(x, z).marciapiedi.push([...lungo(j, s, 0.1), ...lungo(j + 1, s, 0.1), ...lungo(j + 1, s, 1.6), ...lungo(j, s, 1.6)]);
        if (ponte) this.in(x, z).parapetti.push([...lungo(j, s, a.banchina + 0.35), ...lungo(j + 1, s, a.banchina + 0.35)]); }
    });
  }
  private in(x: number, z: number): Settore { const k = `${Math.floor(x / this.lato)},${Math.floor(z / this.lato)}`; let s = this.m.get(k); if (!s) this.m.set(k, (s = vuoto())); return s; }
  /** Settore pronto: ogni elemento alla sua quota e fuori dalla carreggiata. */
  *settore(c: number, r: number): Generator<void, Settore | null> {
    const g = this.m.get(`${c},${r}`); if (!g) return null; const { suolo, p } = this, h = (x: number, z: number): number => suolo.punto(x, z, p).h, o = vuoto(), sposta = <T extends Posto>(t: T, d: number): T => { const [x, z] = suolo.fuori(t.x, t.z, d); return { ...t, x, z, y: h(x, z) }; };
    o.segni = g.segni.map((t) => ({ ...t, y: h(t.x, t.z) })); yield;
    o.cose = g.cose.map((t) => (t.tipo === 'lampione_doppio' ? { ...t, y: h(t.x, t.z) } : t.tipo === 'vagone' ? sposta(t, 1.5) : sposta(t, 0.3 + (RAGGI[t.tipo] ?? 0.1)))); yield;
    o.pali = g.pali.map((t) => (t.isola ? { ...t, y: h(t.x, t.z) + 0.2 } : sposta(t, 0.45))).filter((t) => t.isola || suolo.punto(t.x, t.z, p).carreggiata > 0.1); yield; // in un incrocio largo può non esserci un ciglio vicino: meglio nessun cartello che uno in mezzo alla strada
    o.insegne = g.insegne.map((t) => { const fila = t.y, [x, z] = suolo.fuori(t.x, t.z, 0.35); return { ...t, x: x + t.ax * 0.12, z: z + t.az * 0.12, y: h(x, z) + (t.quota ? Math.max(2.3, t.quota - t.alta! / 2) : (t.tipo === 'grande' ? 4.1 : 2.75) + fila * 0.85) }; }); yield;
    o.campi = g.campi; o.distributori = g.distributori; for (const e of g.distributori) if (e.pianta && e.f.nome) { const q = insegnaPensilina(e, suolo); if (q) o.insegne.push(q); } yield;
    o.rotonde = g.rotonde; o.isole = g.isole.filter((q) => suolo.punto((q[1] as number) / 10, -(q[2] as number) / 10, p).prova > 0.3); yield;
    for (const [i, t] of g.auto.entries()) { if (i % 20 === 19) yield; const m = suolo.punto(t.x, t.z, p).prova; if (m > 1.25 && suolo.punto(t.x + t.ax * 1.8, t.z + t.az * 1.8, p).prova > 0.3 && suolo.punto(t.x - t.ax * 1.8, t.z - t.az * 1.8, p).prova > 0.3) { const q = this.appoggia(t); if (q) o.auto.push(q); } }
    yield; const L = this.lato, orlo = (v: number): boolean => Math.abs(v - Math.round(v / L) * L) < 5; // una riga resta solo se accanto c'è un'auto
    o.stalli = g.stalli.filter(([a, b, e, f]) => { const x = (a! + e!) / 2, z = (b! + f!) / 2; return (orlo(x) || orlo(z) || o.auto.some((t) => Math.hypot(t.x - x, t.z - z) < 3)) && suolo.punto(a!, b!, p).carreggiata > 0 && suolo.punto(e!, f!, p).carreggiata > 0; });
    yield; for (const q of g.marciapiedi) if (suolo.punto((q[0]! + q[2]! + q[4]! + q[6]!) / 4, (q[1]! + q[3]! + q[5]! + q[7]!) / 4, p).carreggiata > 0.25) o.marciapiedi.push([0, 1, 2, 3].flatMap((i) => [q[i * 2]!, h(q[i * 2]!, q[i * 2 + 1]!), q[i * 2 + 1]!]));
    yield; for (const q of g.parapetti) { const [ax, az] = suolo.fuori(q[0]!, q[1]!, 0.3), [bx, bz] = suolo.fuori(q[2]!, q[3]!, 0.3); if (Math.hypot(ax - bx, az - bz) < 8 && Math.hypot(ax - q[0]!, az - q[1]!) < 1.2 && suolo.punto((ax + bx) / 2, (az + bz) / 2, p).bordo > 0.15) o.parapetti.push([ax, h(ax, az), az, bx, h(bx, bz), bz]); }
    yield; for (const { tipo, punti: [a, b, e, f] } of g.barriere as (Barriera & { punti: [number, number, number, number] })[]) if (suolo.punto((a + e) / 2, (b + f) / 2, p).carreggiata > (tipo === 'guardrail' ? 0.05 : -0.25) && p.prova > 0) o.barriere.push({ tipo, punti: [a, h(a, b), b, e, h(e, f), f] });
    o.ponti = g.ponti; for (const q of g.ponti) if (q.tipo === 'ponte_confine') { const [a, b, e, f] = q.punti as [number, number, number, number], l = Math.hypot(e - a, f - b), nx = (b - f) / l, nz = (e - a) / l, s = nx * 0.64 - nz * 0.77 > 0 ? 1 : -1; let y = -Infinity; for (let i = 0; i <= 12; i++) y = Math.max(y, suolo.quota(a + ((e - a) * i) / 12, b + ((f - b) * i) / 12)); o.insegne.push({ x: (a + e) / 2 + nx * s * 1.12, z: (b + f) / 2 + nz * s * 1.12, y: y + 5.5, ax: nx * s, az: nz * s, nome: "BENVENUTI NELL'ANTICA TERRA DELLA LIBERTÀ", tipo: 'ponte', largo: l * 0.8 }); }
    yield; for (const f of g.fili) { const [a, b, e, d] = f.punti as [number, number, number, number], A = f.tipo === 'cavi' ? 20 : f.tipo === 'funivia' ? 9 : 7.6; o.fili.push({ tipo: f.tipo, punti: [a, h(a, b) + A, b, e, h(e, d) + A, d] }); }
    return o;
  }
  /** Le quattro ruote toccano terra: quota e inclinazione dal suolo sotto di loro. Nullo se il suolo entrerebbe nella carrozzeria o supera il 20%: lì il rilievo a 10 m confonde un muro con un pendio. */
  private appoggia(t: Sosta): Sosta | null {
    const L = t.lungo * 0.315, W = 0.75, h = (u: number, v: number): number => this.suolo.punto(t.x + t.ax * u - t.az * v, t.z + t.az * u + t.ax * v, this.p).h, a = h(L, W), b = h(L, -W), c = h(-L, W), d = h(-L, -W), y = (a + b + c + d) / 4, m = (a + b - c - d) / (4 * L), n = (a + c - b - d) / (4 * W);
    if (Math.hypot(m, n) > 0.2) return null; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const u = (i * t.lungo) / 4, v = j * 0.9; if (h(u, v) - y - m * u - n * v > 0.2) return null; }
    return { ...t, y, beccheggio: m, rollio: n };
  }
  private readonly pieni = new Map<string, Set<number>>();
  /** Niente erba su marciapiedi, rotonde e isole: celle da mezzo metro. */
  occupato(x: number, z: number): boolean {
    const L = this.lato, k = `${Math.floor(x / L)},${Math.floor(z / L)}`; let s = this.pieni.get(k);
    if (!s) { s = new Set(); this.pieni.set(k, s); const [c, r] = k.split(',').map(Number) as [number, number], segna = (u: number, v: number): void => { s!.add(Math.floor((u - c * L) * 2) * 1000 + Math.floor((v - r * L) * 2)); };
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const g = this.m.get(`${c + i},${r + j}`); if (!g) continue;
        for (const q of g.marciapiedi) for (let a = 0; a <= 8; a++) for (let b = 0; b <= 5; b++) { const t = a / 8, w = b / 5; segna((q[0]! * (1 - t) + q[2]! * t) * (1 - w) + (q[6]! * (1 - t) + q[4]! * t) * w, (q[1]! * (1 - t) + q[3]! * t) * (1 - w) + (q[7]! * (1 - t) + q[5]! * t) * w); }
        for (const t of g.rotonde) { const R = Math.max(t.isola, t.sormonto) + 0.4; for (let u = -R; u <= R; u += 0.45) for (let v = -R; v <= R; v += 0.45) if (u * u + v * v < R * R) segna(t.x + t.cx + u, -(t.y + t.cy) + v); }
        for (const [, ...q] of g.isole as [string, ...number[]][]) { const X = q.filter((_, i) => !(i & 1)).map((v) => v / 10), Z = q.filter((_, i) => i & 1).map((v) => -v / 10); for (let u = Math.min(...X); u < Math.max(...X); u += 0.45) for (let v = Math.min(...Z); v < Math.max(...Z); v += 0.45) segna(u, v); } } }
    return s.has(Math.floor((x - Math.floor(x / L) * L) * 2) * 1000 + Math.floor((z - Math.floor(z / L) * L) * 2));
  }
  ostacoli(s: Settore, o: Ostacoli): void {
    for (const c of s.campi) ostacoliCampo(c, this.suolo, this.campi, o); for (const d of s.distributori) ostacoliDistributore(d, this.suolo, o);
    const muro = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number): void => o.aggiungi({ tipo: 'parete', ax, az, bx, bz, y0, y1 }), scatola = (t: Posto, l: number, w: number, alto: number): void => { // rettangolo orientato
      const c = [[l, w], [l, -w], [-l, -w], [-l, w]].map(([u, v]) => [t.x + t.ax * u! - t.az * v!, t.z + t.az * u! + t.ax * v!]); for (let i = 0; i < 4; i++) { const a = c[i]!, b = c[(i + 1) % 4]!; muro(a[0]!, a[1]!, b[0]!, b[1]!, t.y - 0.3, t.y + alto); } };
    for (const t of s.auto) scatola(t, t.lungo / 2, 0.86, 1.4);
    for (const t of s.cose) if (t.tipo === 'vagone') scatola(t, t.nome ? 5.7 : 3.2, 1.2, 3.4); else if (t.tipo === 'cassonetti') scatola(t, 0.6, 2.7, 1.4); else if (t.tipo === 'fermata_tetto') scatola({ ...t, x: t.x - t.ax * 0.7, z: t.z - t.az * 0.7 }, 0.1, 1.6, 2.4); else if (ALTI[t.tipo]) o.aggiungi({ tipo: 'tronco', x: t.x, z: t.z, r: RAGGI[t.tipo] ?? 0.12, y0: t.y, y1: t.y + ALTI[t.tipo]! });
    for (const { punti: q } of s.barriere) muro(q[0]!, q[2]!, q[3]!, q[5]!, Math.min(q[1]!, q[4]!) - 0.5, Math.max(q[1]!, q[4]!) + 0.95);
    for (const { punti: q } of s.ponti) for (const [x, z] of [[q[0]!, q[1]!], [q[2]!, q[3]!]] as const) o.aggiungi({ tipo: 'tronco', x, z, r: 0.9, y0: -1e3, y1: 1e4 });
    for (const q of s.parapetti) muro(q[0]!, q[2]!, q[3]!, q[5]!, Math.min(q[1]!, q[4]!) - 0.5, Math.max(q[1]!, q[4]!) + 1);
  }
}
/** Nome sulla fascia della pensilina, sul lato rivolto alla strada: carattere neutro, nessun marchio. */
function insegnaPensilina(e: Distributore, suolo: Suolo): Insegna | null {
  const p = e.pianta!, n = p.length / 2, q = nuovoPunto(); let m = Infinity, o: Insegna | null = null, area = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += p[i * 2]! * p[j * 2 + 1]! - p[j * 2]! * p[i * 2 + 1]!; }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, dx = p[j * 2]! - p[i * 2]!, dz = p[j * 2 + 1]! - p[i * 2 + 1]!, l = Math.hypot(dx, dz); if (l < 3.5) continue; const s = area > 0 ? 1 : -1, ax = (s * dz) / l, az = (-s * dx) / l, x = (p[i * 2]! + p[j * 2]!) / 2, z = (p[i * 2 + 1]! + p[j * 2 + 1]!) / 2, d = suolo.punto(x + ax * 3, z + az * 3, q).carreggiata - l * 0.15; if (d < m) { m = d; const c = parseInt(e.f.colori[0], 16), chiaro = (c >> 16) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 150; o = { x: x + ax * 0.02, z: z + az * 0.02, y: e.y + PENSILINA.luce + 0.21, ax, az, nome: e.f.nome, tipo: 'negozio', largo: Math.min(l, 6), tinte: [`#${e.f.colori[0]}`, chiaro ? '#3a3d48' : '#fbf7ee'] }; } }
  return o;
}
/** Ostacoli di una rotonda: solo opere, torri faro e alberi, non l'aiuola. */
export function ostacoliRotonda(r: Rotonda, suolo: Suolo, o: Ostacoli): void {
  for (const f of r.forme) { const q = f[0] === 'torre' || f[0] === 'latifoglia' || f[0] === 'cipresso' ? [f[1], f[2], 0.3, f[3]] : f[0] === 'opera' ? [f[2], f[3], f[1] === 'matita' || f[1] === 'pergola' ? 0.8 : 1.5, 3] : null; if (!q) continue; const x = r.x + q[0]!, z = -(r.y + q[1]!), y = suolo.quota(x, z); o.aggiungi({ tipo: 'tronco', x, z, r: q[2]!, y0: y, y1: y + q[3]! }); }
}
