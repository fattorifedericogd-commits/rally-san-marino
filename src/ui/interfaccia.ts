/** Interfaccia in HTML: minuscola, essenziale, molto spazio vuoto. */
import { dataVersione, VERSIONE } from '../versione';
import type { ConfigAuto } from '../nucleo/configAuto';
import type { Curva } from '../nucleo/allestimento';
import type { Annuncio } from '../nucleo/indicatore';
export interface Scelta { nome: string; valori: string[]; attuale: string; cambia: (v: string) => void }
export interface Prova { nome: string; /** 0 = senza lunghezza */ km: number; attuale: boolean; apri: () => void }
export interface Partenze { nomi: string[]; attuale: string; cambia: (nome: string) => void }
export const tempo = (s: number): string => `${Math.floor(s / 60)}:${(Math.floor(s * 100) / 100 % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, c = '', x = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
/** Gambo dritto, arco con raggio proporzionato a quello vero e punta. */
function freccia(c: Curva, lato: number): string {
  const ang = Math.min(Math.abs(c.angolo), 3.05), v = c.angolo > 0 ? -1 : 1, r = Math.min(30, Math.max(11, c.raggio * 0.6)), y0 = 58, y1 = ang > 1.9 ? 34 : 40, x0 = 50 - v * (r * (1 - Math.cos(ang))) / 2, px = x0 + v * r * (1 - Math.cos(ang)), py = y1 - r * Math.sin(ang), dx = v * Math.sin(ang), dy = -Math.cos(ang), L = 9, e = [px + dx * L, py + dy * L], n = (q: number): string => q.toFixed(1), S = 12;
  const t = [e[0]! + dx * 9, e[1]! + dy * 9], a1 = [e[0]! - dy * S - dx * 4, e[1]! + dx * S - dy * 4], a2 = [e[0]! + dy * S - dx * 4, e[1]! - dx * S - dy * 4];
  return `<svg viewBox="12 -4 76 78" width="${lato}" height="${lato}"><path d="M${n(x0)} ${y0 + 12}V${y1}A${n(r)} ${n(r)} 0 0 ${v > 0 ? 1 : 0} ${n(px)} ${n(py)}L${n(e[0]!)} ${n(e[1]!)}" fill="none" stroke="currentColor" stroke-width="9"/><path d="M${n(t[0]!)} ${n(t[1]!)}L${n(a1[0]!)} ${n(a1[1]!)}L${n(a2[0]!)} ${n(a2[1]!)}Z" fill="currentColor"/></svg>`;
}
export class Interfaccia {
  private readonly hud = el('div', 'hud'); private readonly t = el('div', 'tempo'); private readonly v = el('div', 'velocita'); private readonly k = el('div', 'marcia'); private readonly barra = el('i'); private readonly grande = el('div', 'grande'); private readonly avviso = el('div', 'avviso'); private readonly menu = el('main', 'menu'); private readonly mis = el('pre', 'misure'); private readonly freccia = el('div', 'curva'); private firma = ''; private fine = 0;
  constructor(radice: HTMLElement) {
    const a = el('div', 'avanzamento'); a.append(this.barra); const b = el('div', 'basso'); const u = el('div', 'unita', 'km/h'); const n = el('div', 'numeri'); n.append(this.v, u); b.append(this.k, n); this.freccia.setAttribute('aria-hidden', 'true'); this.hud.append(this.t, this.freccia, b, a); this.hud.hidden = true; this.mis.hidden = true; this.grande.setAttribute('aria-live', 'polite');
    radice.append(this.hud, this.grande, this.avviso, this.mis, this.menu);
  }
  gara(attiva: boolean): void { this.hud.hidden = !attiva; }
  aggiorna(t: number, kmh: number, marcia: number, av: number): void { const testo = this.nome ?? tempo(t); if (this.t.textContent !== testo) this.t.textContent = testo; this.v.textContent = String(Math.round(Math.abs(kmh))); this.k.textContent = marcia < 0 ? 'r' : String(marcia); this.barra.style.transform = `scaleX(${av})`; }
  /** Freccia della prossima curva: forma = verso e ampiezza, colore = quanto è impegnativa. */
  curva(a: Annuncio | null): void {
    const f = a ? `${a.curva.da}|${a.poi?.da ?? ''}` : ''; if (f !== this.firma) { this.firma = f; if (a) { this.freccia.innerHTML = `${freccia(a.curva, 78)}<span></span>${a.poi ? freccia(a.poi, 38) : ''}`; this.freccia.dataset['grado'] = String(a.grado); } this.freccia.classList.toggle('su', !!a); }
    if (a) { const s = this.freccia.children[1]!, x = a.distanza > 5 ? `${Math.ceil(a.distanza / 10) * 10} m` : ''; if (s.textContent !== x) s.textContent = x; }
  }
  /** Giro libero: al posto del tempo, il nome della strada. */
  strada(x: string): void { this.nome = x.toLowerCase(); this.hud.classList.add('libero'); }
  private nome: string | null = null;
  centro(x: string): void { if (this.grande.textContent !== x) this.grande.textContent = x; }
  messaggio(x: string, ms = 1600): void { this.avviso.textContent = x; this.avviso.classList.add('su'); clearTimeout(this.fine); this.fine = window.setTimeout(() => this.avviso.classList.remove('su'), ms); }
  misure(x: string | null): void { this.mis.hidden = x === null; if (x) this.mis.textContent = x; }
  nascondi(): void { this.menu.replaceChildren(); this.menu.hidden = true; }
  caricamento(x: string): void { this.menu.hidden = false; this.menu.replaceChildren(el('h1', '', 'titano rally'), el('p', 'nota', x)); }
  avvio(prove: Prova[], partenze: Partenze | null, auto: ConfigAuto[], scelta: number, record: ((i: number) => number | null) | null, mostra: (i: number) => void, via: () => void, scelte: Scelta[]): void {
    const lista = el('div', 'auto'); lista.setAttribute('role', 'radiogroup'); lista.setAttribute('aria-label', 'auto'); let s = scelta; const rec = el('p', 'nota'); const agg = (): void => { [...lista.children].forEach((c, i) => c.setAttribute('aria-checked', String(i === s))); const r = record?.(s) ?? null; rec.textContent = !record ? 'tutte le strade di san marino, senza tempo' : r === null ? 'nessun tempo registrato' : `miglior tempo ${tempo(r)}`; };
    auto.forEach((a, i) => { const b = el('button', 'scelta'); b.type = 'button'; b.setAttribute('role', 'radio'); const c = el('span', 'tinta'); c.style.background = `#${a.colore.toString(16).padStart(6, '0')}`; b.append(c, el('b', '', a.nome.toLowerCase()), el('small', '', `${a.epoca}, trazione ${a.trazione}`)); b.onclick = () => { s = i; agg(); mostra(i); }; lista.append(b); }); agg();
    const go = el('button', 'via', 'parti'); go.type = 'button'; go.onclick = () => via();
    const c = el('dl', 'comandi'); for (const [a, b] of [['frecce o wasd', 'guida'], ['spazio', 'freno a mano'], ['r', record ? 'torna in strada, +5 secondi' : 'torna in strada'], ['c', 'cambia inquadratura'], ['t', 'cambio automatico o manuale (q, e)'], ['p', 'misure'], ['esc', 'pausa']]) c.append(el('dt', '', a), el('dd', '', b));
    const cr = el('p', 'crediti', (VERSIONE ? `Versione del ${dataVersione()}. ` : '') + '© OpenStreetMap contributors (ODbL). Quote: TINITALY 1.1, INGV (CC BY 4.0), e Copernicus GLO-30, © DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, forniti da COPERNICUS, Unione Europea ed ESA. Facciate e segnaletica rilevate da foto KartaView e Mapillary (CC BY-SA 4.0). Chiome degli alberi: Meta e World Resources Institute (CC BY 4.0). Dati rielaborati. Misure da ortofoto AGEA 2023, Regione Emilia-Romagna.');
    this.menu.hidden = false; this.menu.replaceChildren(el('h1', '', 'titano rally'), this.prove(prove), ...(partenze ? [this.partenze(partenze)] : []), lista, rec, go, this.scelte(scelte), c, cr); go.focus({ preventScroll: true }); this.menu.scrollTop = 0;
  }
  finestra(titolo: string, righe: string[], azioni: [string, () => void][], scelte: Scelta[] = []): void { const b = azioni.map(([n, f]) => { const e = el('button', 'via', n); e.type = 'button'; e.onclick = f; return e; }), r = el('div', 'azioni'); r.append(...b); this.menu.hidden = false; this.menu.replaceChildren(el('h1', '', titolo), ...righe.map((x) => el('p', 'tappa', x)), r, ...(scelte.length ? [this.scelte(scelte)] : [])); b[0]?.focus(); }
  private prove(l: Prova[]): HTMLElement {
    const d = el('div', 'prove'); d.setAttribute('role', 'radiogroup'); d.setAttribute('aria-label', 'prova'); for (const p of l) { const b = el('button', 'prova'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(p.attuale)); b.append(el('b', '', p.nome), el('small', '', p.km ? `${p.km.toFixed(2).replace('.', ',')} km` : 'senza tempo')); b.onclick = () => { if (!p.attuale) { this.caricamento(p.nome); p.apri(); } }; d.append(b); } return d;
  }
  private partenze(p: Partenze): HTMLElement { return this.scelte([{ nome: 'partenza da', valori: p.nomi, attuale: p.attuale, cambia: p.cambia }]); }
  private scelte(l: Scelta[]): HTMLElement { const d = el('div', 'opzioni'); for (const o of l) { const g = el('div', 'gruppo'); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', o.nome); for (const v of o.valori) { const b = el('button', 'valore', v); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(v === o.attuale)); b.onclick = () => { o.cambia(v); for (const c of g.children) c.setAttribute('aria-checked', String(c === b)); }; g.append(b); } d.append(el('span', '', o.nome), g); } return d; }
}
