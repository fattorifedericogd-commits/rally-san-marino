/** Interfaccia in HTML: minuscola, essenziale, molto spazio vuoto. */
import type { ConfigAuto } from '../nucleo/configAuto';
export const tempo = (s: number): string => `${Math.floor(s / 60)}:${(Math.floor(s * 100) / 100 % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const el = <K extends keyof HTMLElementTagNameMap>(t: K, c = '', x = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
export class Interfaccia {
  private readonly hud = el('div', 'hud'); private readonly t = el('div', 'tempo'); private readonly v = el('div', 'velocita'); private readonly k = el('div', 'marcia'); private readonly barra = el('i'); private readonly grande = el('div', 'grande'); private readonly avviso = el('div', 'avviso'); private readonly menu = el('main', 'menu'); private readonly mis = el('pre', 'misure'); private fine = 0;
  constructor(radice: HTMLElement) {
    const a = el('div', 'avanzamento'); a.append(this.barra); const b = el('div', 'basso'); const u = el('div', 'unita', 'km/h'); const n = el('div', 'numeri'); n.append(this.v, u); b.append(this.k, n); this.hud.append(this.t, b, a); this.hud.hidden = true; this.mis.hidden = true; this.grande.setAttribute('aria-live', 'polite');
    radice.append(this.hud, this.grande, this.avviso, this.mis, this.menu);
  }
  gara(attiva: boolean): void { this.hud.hidden = !attiva; }
  aggiorna(t: number, kmh: number, marcia: number, av: number): void { this.t.textContent = tempo(t); this.v.textContent = String(Math.round(Math.abs(kmh))); this.k.textContent = marcia < 0 ? 'r' : String(marcia); this.barra.style.transform = `scaleX(${av})`; }
  centro(x: string): void { if (this.grande.textContent !== x) this.grande.textContent = x; }
  messaggio(x: string, ms = 1600): void { this.avviso.textContent = x; this.avviso.classList.add('su'); clearTimeout(this.fine); this.fine = window.setTimeout(() => this.avviso.classList.remove('su'), ms); }
  misure(x: string | null): void { this.mis.hidden = x === null; if (x) this.mis.textContent = x; }
  nascondi(): void { this.menu.replaceChildren(); this.menu.hidden = true; }
  caricamento(x: string): void { this.menu.hidden = false; this.menu.replaceChildren(el('h1', '', 'titano rally'), el('p', 'nota', x)); }
  avvio(tappa: string, km: number, auto: ConfigAuto[], scelta: number, record: (i: number) => number | null, via: (i: number) => void): void {
    const lista = el('div', 'auto'); lista.setAttribute('role', 'radiogroup'); lista.setAttribute('aria-label', 'auto'); let s = scelta; const rec = el('p', 'nota'); const agg = (): void => { [...lista.children].forEach((c, i) => c.setAttribute('aria-checked', String(i === s))); const r = record(s); rec.textContent = r === null ? 'nessun tempo registrato' : `miglior tempo ${tempo(r)}`; };
    auto.forEach((a, i) => { const b = el('button', 'scelta'); b.type = 'button'; b.setAttribute('role', 'radio'); const c = el('span', 'tinta'); c.style.background = `#${a.colore.toString(16).padStart(6, '0')}`; b.append(c, el('b', '', a.nome.toLowerCase()), el('small', '', `${a.epoca}, trazione ${a.trazione}`)); b.onclick = () => { s = i; agg(); }; lista.append(b); }); agg();
    const go = el('button', 'via', 'parti'); go.type = 'button'; go.onclick = () => via(s);
    const c = el('dl', 'comandi'); for (const [a, b] of [['frecce o wasd', 'guida'], ['spazio', 'freno a mano'], ['r', 'torna in strada, +5 secondi'], ['c', 'cambia inquadratura'], ['t', 'cambio automatico o manuale (q, e)'], ['p', 'misure'], ['esc', 'pausa']]) c.append(el('dt', '', a), el('dd', '', b));
    const cr = el('p', 'crediti', '© OpenStreetMap contributors (ODbL). Quote: TINITALY 1.1, INGV (CC BY 4.0), rielaborate. Grafica provvisoria.');
    this.menu.hidden = false; this.menu.replaceChildren(el('h1', '', 'titano rally'), el('p', 'tappa', `${tappa.toLowerCase()}, ${km.toFixed(2).replace('.', ',')} km`), lista, rec, go, c, cr); go.focus();
  }
  finestra(titolo: string, righe: string[], azioni: [string, () => void][]): void { const b = azioni.map(([n, f]) => { const e = el('button', 'via', n); e.type = 'button'; e.onclick = f; return e; }), r = el('div', 'azioni'); r.append(...b); this.menu.hidden = false; this.menu.replaceChildren(el('h1', '', titolo), ...righe.map((x) => el('p', 'tappa', x)), r); b[0]?.focus(); }
}
