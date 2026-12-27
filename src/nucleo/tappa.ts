/** Formato comune delle tappe, ufficiali e create dall'utente: vedi docs/tappe.md. */
import { limita, morbido } from './mate';
import type { Arco, Fondo, Grafo } from './dati';

export interface Tappa {
  formato: 1; id: string; nome: string; origine: 'ufficiale' | 'utente'; tipo: 'tratta' | 'anello'; giri: number;
  punti: [number, number][]; percorso: [string, 1 | -1][];
  ambiente: { ora: string; meteo: string; stagione: string };
}
export interface Passo { arco: number; verso: 1 | -1 }

/** Elenco dei motivi per cui la tappa non è valida (vuoto = valida). */
export function validaTappa(g: Grafo, t: Tappa): string[] {
  const m: string[] = [];
  if (t.formato !== 1) return [`Formato ${String(t.formato)} non riconosciuto.`];
  if (!t.percorso.length) return ['Il percorso è vuoto: servono almeno una partenza e un arrivo.'];
  if (!Number.isInteger(t.giri) || t.giri < 1) m.push('Il numero di giri deve essere almeno 1.');
  if (t.tipo === 'tratta' && t.giri > 1) m.push('Solo un anello può avere più giri.');
  const capi = (id: string, v: number): [number, number] | null => { const i = g.perId.get(id); if (i === undefined) return null; const a = g.archi[i]!; return v === 1 ? [a.da, a.a] : [a.a, a.da]; };
  let fine: number | null = null;
  t.percorso.forEach(([id, v], i) => {
    const c = capi(id, v);
    if (!c) { m.push(`Il tratto ${i + 1} (${id}) non esiste più nel grafo stradale.`); fine = null; return; }
    if (fine !== null && c[0] !== fine) m.push(`Il percorso si interrompe tra il tratto ${i} e il ${i + 1}.`);
    const p = t.percorso[i - 1]; if (p && p[0] === id && p[1] !== v) m.push(`Inversione a U sul tratto ${i + 1}.`);
    fine = c[1];
  });
  const inizio = capi(...t.percorso[0]!);
  if (t.tipo === 'anello' && inizio && fine !== null && fine !== inizio[0]) m.push("L'anello non si chiude: l'arrivo non coincide con la partenza.");
  return m;
}

export function passiTappa(g: Grafo, t: Tappa): Passo[] {
  const errori = validaTappa(g, t); if (errori.length) throw new Error(`${t.nome}: ${errori.join(' ')}`);
  const giro = t.percorso.map(([id, verso]) => ({ arco: g.perId.get(id)!, verso }));
  return Array.from({ length: t.giri }, () => giro).flat();
}

/** Impronta del percorso: tempi e fantasmi restano validi se cambiano solo nome o ambiente. */
export function impronta(t: Tappa): string {
  let h = 0x811c9dc5; for (const c of JSON.stringify([t.percorso, t.giri])) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
/** Livello di ogni campione del tratto: 0 al suolo, 1 su un ponte, -1 in galleria. */
export function strati(a: Arco): Int8Array { const o = new Int8Array(a.n + 1).fill(a.opera ?? 0), [i, f] = a.capi ?? [0, 0]; if (i) o.fill(Math.sign(i), 0, Math.abs(i) + 1); if (f) o.fill(Math.sign(f), a.n - Math.abs(f)); return o; }
/** Pendenza trasversale: piena al 6% sotto 60 m di raggio, positiva = lato destro più alto (svolta a sinistra). */
export const trasversale = (curva: number): number => limita(curva * 60, -1, 1) * 0.06;

/** Asse della tappa a passo costante, regolarizzato. Tutto si ricava dalla sequenza di tratti. */
export class Percorso {
  static readonly PASSO = 2;
  readonly n: number; readonly lunghezza: number;
  readonly x: Float64Array; readonly y: Float64Array; readonly z: Float64Array;
  /** Curvatura con segno (positiva = svolta a sinistra), semilarghezza della carreggiata, arco di appartenenza. */
  readonly curva: Float64Array; readonly semi: Float64Array; readonly banchina: Float64Array; readonly arco: Int32Array; readonly fondo: Fondo[] = [];
  /** Segnaletica reale: bit 0–1 mezzeria (1 tratteggiata, 2 continua, 3 secondo la curva), bit 2 strisce laterali. */
  readonly segni: Uint8Array;
  /** Pendenza trasversale raccordata, quasi piatta dove la prova svolta in un'altra strada. */
  readonly traverso: Float64Array;
  /** false dove la strada è già stata generata da un passaggio precedente. */
  readonly nuovo: Uint8Array;
  /** 0 al suolo, 1 su un ponte, -1 in galleria. */
  readonly strato: Int8Array;
  constructor(readonly g: Grafo, readonly passi: Passo[]) {
    const px: number[] = [], py: number[] = [], pz: number[] = [], pa: number[] = [], pn: number[] = [], pl: number[] = [], ps: number[] = []; const visti = new Set<number>();
    passi.forEach(({ arco, verso }, i) => {
      const p = g.punti[arco]!, m = p.length / 3, st = strati(g.archi[arco]!), primo = visti.has(arco) ? 0 : 1; visti.add(arco);
      for (let j = i ? 1 : 0; j < m; j++) { const k = (verso === 1 ? j : m - 1 - j) * 3; px.push(p[k]!); py.push(p[k + 1]!); pz.push(p[k + 2]!); pa.push(arco); pn.push(primo); pl.push(g.larghezze[arco]![k / 3]! / 20); ps.push(st[k / 3]!); }
    });
    const s = [0]; for (let i = 1; i < px.length; i++) s.push(s[i - 1]! + Math.hypot(px[i]! - px[i - 1]!, pz[i]! - pz[i - 1]!));
    const L = s[s.length - 1]!, n = Math.max(3, Math.round(L / Percorso.PASSO) + 1); this.n = n; this.lunghezza = L;
    const X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), larg = new Float64Array(n); this.arco = new Int32Array(n); this.nuovo = new Uint8Array(n); this.segni = new Uint8Array(n); this.strato = new Int8Array(n); const banc = new Float64Array(n);
    for (let i = 0, j = 0; i < n; i++) {
      const q = (L * i) / (n - 1); while (j < s.length - 2 && s[j + 1]! < q) j++;
      const t = (q - s[j]!) / Math.max(s[j + 1]! - s[j]!, 1e-6);
      X[i] = px[j]! + (px[j + 1]! - px[j]!) * t; Y[i] = py[j]! + (py[j + 1]! - py[j]!) * t; Z[i] = pz[j]! + (pz[j + 1]! - pz[j]!) * t;
      const a = g.archi[pa[j + 1]!]!; this.arco[i] = pa[j + 1]!; this.nuovo[i] = pn[j + 1]!; this.fondo.push(a.fondo); larg[i] = pl[j]! + (pl[j + 1]! - pl[j]!) * t; this.segni[i] = segnaletica(a); this.strato[i] = ps[t < 0.5 ? j : j + 1]!; banc[i] = a.banchina;
    }
    // Pianta: spigoli degli incroci arrotondati, senza allontanarsi più di 1,4 m dall'asse dei dati.
    const sx = gauss(X, 1.6), sz = gauss(Z, 1.6), cambio = new Float64Array(n); for (let i = 1; i < n; i++) if (this.arco[i] !== this.arco[i - 1]) cambio[i] = 1;
    // Dove la prova svolta in un'altra strada si passa dalla bocca dell'incrocio, non dal vertice degli assi: raccordo più ampio, entro 2,6 m dall'asse.
    const wx = gauss(X, 3.4), wz = gauss(Z, 3.4), angolo = new Float64Array(n); for (let i = 5; i < n - 5; i++) if (cambio[i]) { const ax = X[i]! - X[i - 5]!, az = Z[i]! - Z[i - 5]!, bx = X[i + 5]! - X[i]!, bz = Z[i + 5]! - Z[i]!; angolo[i] = morbido((Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) - 0.7) / 0.5); }
    const ampio = gauss(massimo(angolo, 7), 2.5);
    for (let i = 0; i < n; i++) { const a = ampio[i]!; sx[i] = sx[i]! + (wx[i]! - sx[i]!) * a; sz[i] = sz[i]! + (wz[i]! - sz[i]!) * a; const dx = sx[i]! - X[i]!, dz = sz[i]! - Z[i]!, f = Math.min(1, (1.4 + 1.2 * a) / Math.max(Math.hypot(dx, dz), 1e-6)); sx[i] = X[i]! + dx * f; sz[i] = Z[i]! + dz * f; }
    this.x = sx; this.z = sz;
    // Profilo: raccordo verticale dove la prova svolta e la pendenza cambierebbe di colpo.
    this.y = gauss(Y, 4);
    const k = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const ax = sx[i]! - sx[i - 1]!, az = sz[i]! - sz[i - 1]!, bx = sx[i + 1]! - sx[i]!, bz = sz[i + 1]! - sz[i]!;
      k[i] = Math.atan2(-(ax * bz - az * bx), ax * bx + az * bz) / Math.max((Math.hypot(ax, az) + Math.hypot(bx, bz)) / 2, 0.1);
    }
    this.curva = gauss(k, 1.5);
    // Svolte agli incroci: la bocca reale è più larga della strada e la misura lì non arriva, quindi l'allargamento è una stima (vedi docs/dati.md).
    const vicino = massimo(cambio, 9);
    const extra = new Float64Array(n); for (let i = 0; i < n; i++) extra[i] = vicino[i]! * 2.4 * Math.min(1, Math.max(0, (Math.abs(this.curva[i]!) - 1 / 16) / (1 / 7 - 1 / 16)));
    const largo = gauss(massimo(extra, 3), 3); const base = gauss(larg, 4); this.semi = base.map((v, i) => v + largo[i]!); this.banchina = gauss(banc, 4);
    const piatto = gauss(massimo(cambio, 5), 3); this.traverso = gauss(this.curva.map(trasversale).map((v, i) => v * (1 - 0.7 * piatto[i]! * limita((Math.abs(this.curva[i]!) - 1 / 40) / (1 / 15 - 1 / 40), 0, 1))), 3);
  }
  /** Indice frazionario → punto interpolato. */
  punto(s: number): { x: number; y: number; z: number } {
    const u = Math.min(Math.max((s / this.lunghezza) * (this.n - 1), 0), this.n - 1.0001), i = Math.floor(u), t = u - i, f = (a: Float64Array): number => a[i]! + (a[i + 1]! - a[i]!) * t;
    return { x: f(this.x), y: f(this.y), z: f(this.z) };
  }
  indice(s: number): number { return Math.min(this.n - 1, Math.max(0, Math.round((s / this.lunghezza) * (this.n - 1)))); }
  /** Direzione di marcia (angolo attorno a y, 0 = verso -z, positivo a sinistra). */
  direzione(s: number): number { const a = this.punto(s - 2), b = this.punto(s + 2); return Math.atan2(-(b.x - a.x), -(b.z - a.z)); }
  /** Progressiva più vicina, cercata attorno a quella precedente: regge anelli e passaggi ripetuti. */
  proietta(x: number, z: number, vicino: number, raggio = 60): { s: number; lato: number } {
    const ds = this.lunghezza / (this.n - 1), i0 = Math.max(0, Math.floor((vicino - raggio) / ds)), i1 = Math.min(this.n - 2, Math.ceil((vicino + raggio) / ds));
    let m = Infinity, s = vicino, lato = 0;
    for (let i = i0; i <= i1; i++) {
      const ax = this.x[i]!, az = this.z[i]!, ux = this.x[i + 1]! - ax, uz = this.z[i + 1]! - az, l2 = ux * ux + uz * uz || 1e-9;
      const t = Math.min(1, Math.max(0, ((x - ax) * ux + (z - az) * uz) / l2)), dx = x - ax - ux * t, dz = z - az - uz * t, d = dx * dx + dz * dz;
      if (d < m) { m = d; s = (i + t) * ds; lato = Math.sign(ux * dz - uz * dx) * Math.sqrt(d); }
    }
    return { s, lato };
  }
}

/** Mezzeria di tipo 3: continua dove il raggio di curvatura è sotto i 90 m, tratteggiata altrove. Lavora sul posto. */
export function mezzerie(x: Float64Array, z: Float64Array, segni: Uint8Array): void {
  const n = x.length, curva = new Uint8Array(n), K = 4;
  for (let i = 0; i < n; i++) { if ((segni[i]! & 3) !== 3) continue; const a = Math.max(0, i - K), b = Math.min(n - 1, i + K); if (i - a < 2 || b - i < 2) continue; const ux = x[i]! - x[a]!, uz = z[i]! - z[a]!, vx = x[b]! - x[i]!, vz = z[b]! - z[i]!, l = Math.hypot(ux, uz) + Math.hypot(vx, vz); if (Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) * 90 > l / 2) for (let j = Math.max(0, i - 5); j <= Math.min(n - 1, i + 5); j++) curva[j] = 1; }
  for (let i = 0; i < n; i++) if ((segni[i]! & 3) === 3) segni[i] = (segni[i]! & 4) | (curva[i] ? 2 : 1);
}
export const segnaletica = (a: { mezzeria: number; strisce: number }): number => a.mezzeria | (a.strisce << 2);
function gauss(v: Float64Array, sigma: number): Float64Array {
  const r = Math.ceil(sigma * 3), w: number[] = []; let tot = 0; for (let i = -r; i <= r; i++) { const g = Math.exp((-i * i) / (2 * sigma * sigma)); w.push(g); tot += g; }
  const n = v.length, o = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let a = 0; const m = Math.min(r, i, n - 1 - i); // ai bordi la finestra si restringe: gli estremi non si spostano
    if (m === r) { for (let j = -r; j <= r; j++) a += v[i + j]! * w[j + r]!; o[i] = a / tot; }
    else { let q = 0; for (let j = -m; j <= m; j++) { a += v[i + j]! * w[j + r]!; q += w[j + r]!; } o[i] = a / q; }
  }
  return o;
}
function massimo(v: Float64Array, r: number): Float64Array { return v.map((_, i) => { let m = 0; for (let j = Math.max(0, i - r); j <= Math.min(v.length - 1, i + r); j++) m = Math.max(m, v[j]!); return m; }); }
