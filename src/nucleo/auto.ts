/**
 * Fisica dell'auto a passo fisso (120 Hz), indipendente dalla grafica.
 * Corpo rigido, quattro ruote con sospensione a raggio, gomme a scorrimento combinato, trasmissione con differenziali.
 * Assi del corpo: x = destra, y = alto, -z = avanti. Sterzo e imbardata positivi a sinistra.
 */
import { AIUTI, FONDI, type ConfigAuto } from './configAuto';
import { limita, tabella } from './mate';
import type { Ostacoli, Paglia } from './ostacoli';
import { nuovoPunto, type Punto, type Superficie } from './suolo';

export const DT = 1 / 120;
const G = 9.81, GIRI = 60 / (2 * Math.PI), INERZIA_RUOTA = 1;
export interface Comandi { gas: number; freno: number; sterzo: number; mano: number; su?: boolean; giu?: boolean }
export interface Superficiale { /** `y`: quota da cui si guarda, per distinguere ponti e gallerie */ punto(x: number, z: number, out: Punto, y?: number): Punto }
type V = [number, number, number];
export interface Ruota {
  omega: number; angolo: number; corsa: number; carico: number; aTerra: boolean; superficie: Superficie; sterzo: number;
  /** scorrimento normalizzato: 1 = aderenza massima, oltre = scivola */ scorrimento: number; velScorr: number;
  x: number; y: number; z: number; nx: number; ny: number; nz: number;
}
const vec = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norma = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Curva di aderenza: sale fino al picco (rho = 1) e poi cala verso l'attrito in scivolata. */
export function curvaGomma(rho: number, picco: number, slitta: number): number {
  if (rho < 1) return picco * (1.5 * rho - 0.5 * rho * rho * rho);
  const e = (rho - 1) / 2.2; return slitta + (picco - slitta) / (1 + e * e);
}

/** massa di una balla di paglia, kg */ const PAGLIA = 60;
export class Auto {
  p: V = [0, 0, 0]; v: V = [0, 0, 0]; w: V = [0, 0, 0]; q: [number, number, number, number] = [0, 0, 0, 1];
  pPrec: V = [0, 0, 0]; qPrec: [number, number, number, number] = [0, 0, 0, 1];
  ruote: Ruota[] = []; marcia = 1; giri = 900; automatico = true; bagnato = 0; gas = 0; /** moltiplica l'angolo di sterzo massimo */ ampiezza = 1;
  /** velocità lungo l'asse dell'auto (m/s), angolo di deriva (rad), ultimo urto (m/s) */ vAvanti = 0; deriva = 0; urto = 0; aria = 0;
  destra: V = [1, 0, 0]; alto: V = [0, 1, 0]; dietro: V = [0, 0, 1];
  private cambio = 0; private attesaRetro = 0; private fuoriGiri = 0; private pre: { su: boolean; giu: boolean } = { su: false, giu: false };
  private t: Punto = nuovoPunto();
  readonly mozzo: number[]; readonly statico: number[]; readonly semiLung: number; readonly semiLarg: number;
  constructor(public cfg: ConfigAuto, private readonly suolo: Superficiale, private readonly ostacoli: Ostacoli | null = null) {
    const c = cfg; this.statico = [c.pesoAnt, c.pesoAnt, 1 - c.pesoAnt, 1 - c.pesoAnt].map((f) => (c.massa * G * f) / 2);
    this.mozzo = this.statico.map((n) => c.raggio - c.baricentro - n / c.molla);
    this.semiLung = c.passo / 2 + 0.62; this.semiLarg = c.carreggiata / 2 + 0.1;
    this.colloca(0, 0, 0);
  }
  /** Posizione locale del mozzo in tutta estensione: 0 ant. sin., 1 ant. des., 2 post. sin., 3 post. des. */
  attacco(i: number): V {
    const c = this.cfg; return [((i % 2 ? 1 : -1) * c.carreggiata) / 2, this.mozzo[i]!, i < 2 ? -c.passo * (1 - c.pesoAnt) : c.passo * c.pesoAnt];
  }
  private normale(x: number, z: number, y: number): V {
    const e = 0.35, s = this.suolo, t = this.t, a = s.punto(x - e, z, t, y).h, b = s.punto(x + e, z, t, y).h, c = s.punto(x, z - e, t, y).h, d = s.punto(x, z + e, t, y).h;
    return norma([(a - b) / (2 * e), 1, (c - d) / (2 * e)]);
  }
  /** `quota`: del piano stradale, quando sotto o sopra ce n'è un altro. */
  colloca(x: number, z: number, direzione: number, quota = Infinity): void {
    const n = this.normale(x, z, quota + 0.8), h = this.suolo.punto(x, z, this.t, quota + 0.8).h, av: V = [-Math.sin(direzione), 0, -Math.cos(direzione)];
    const d = norma(vec(av, n)), f = vec(n, d); // d = destra, f = avanti sul piano del terreno
    this.daAssi(d, n, [-f[0], -f[1], -f[2]]);
    this.p = [x + n[0] * this.cfg.baricentro, h + n[1] * this.cfg.baricentro, z + n[2] * this.cfg.baricentro]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.pPrec = [...this.p]; this.qPrec = [...this.q]; this.marcia = 1; this.giri = 900; this.cambio = 0; this.urto = 0; this.gas = 0; this.vAvanti = 0; this.deriva = 0;
    this.ruote = [0, 1, 2, 3].map((i) => ({ omega: 0, angolo: 0, corsa: this.statico[i]! / this.cfg.molla, carico: this.statico[i]!, aTerra: true, superficie: 'asfalto', sterzo: 0, scorrimento: 0, velScorr: 0, x, y: h, z, nx: n[0], ny: n[1], nz: n[2] }));
  }
  private daAssi(r: V, u: V, b: V): void {
    this.destra = r; this.alto = u; this.dietro = b; const t = r[0] + u[1] + b[2]; let x, y, z, w;
    if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); w = 0.25 / s; x = (u[2] - b[1]) * s; y = (b[0] - r[2]) * s; z = (r[1] - u[0]) * s; }
    else if (r[0] > u[1] && r[0] > b[2]) { const s = 2 * Math.sqrt(1 + r[0] - u[1] - b[2]); w = (u[2] - b[1]) / s; x = 0.25 * s; y = (u[0] + r[1]) / s; z = (b[0] + r[2]) / s; }
    else if (u[1] > b[2]) { const s = 2 * Math.sqrt(1 + u[1] - r[0] - b[2]); w = (b[0] - r[2]) / s; x = (u[0] + r[1]) / s; y = 0.25 * s; z = (b[1] + u[2]) / s; }
    else { const s = 2 * Math.sqrt(1 + b[2] - r[0] - u[1]); w = (r[1] - u[0]) / s; x = (b[0] + r[2]) / s; y = (b[1] + u[2]) / s; z = 0.25 * s; }
    this.q = [x, y, z, w];
  }
  private assi(): void {
    const [x, y, z, w] = this.q;
    this.destra = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)];
    this.alto = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)];
    this.dietro = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
  }
  private mondo(l: V): V { const r = this.destra, u = this.alto, b = this.dietro; return [r[0] * l[0] + u[0] * l[1] + b[0] * l[2], r[1] * l[0] + u[1] * l[1] + b[1] * l[2], r[2] * l[0] + u[2] * l[1] + b[2] * l[2]]; }
  get velocita(): number { return Math.hypot(this.v[0], this.v[1], this.v[2]); }
  get direzione(): number { return Math.atan2(this.dietro[0], this.dietro[2]); }
  get capovolta(): boolean { return this.alto[1] < 0.25; }

  passo(k: Comandi): void {
    const c = this.cfg; this.pPrec = [...this.p]; this.qPrec = [...this.q]; this.urto = 0;
    const u = this.alto, av: V = [-this.dietro[0], -this.dietro[1], -this.dietro[2]], F: V = [0, -G * c.massa, 0], T: V = [0, 0, 0];
    const spingi = (f: V, r: V): void => { F[0] += f[0]; F[1] += f[1]; F[2] += f[2]; const t = vec(r, f); T[0] += t[0]; T[1] += t[1]; T[2] += t[2]; };
    const vl = dot(this.v, av), vt = dot(this.v, this.destra), vel = this.velocita; this.vAvanti = vl;
    this.deriva = vel > 2 ? Math.atan2(-vt, Math.abs(vl)) : 0; // positiva = la velocità punta a sinistra del muso

    // --- retromarcia: freno tenuto da fermi
    let gas = limita(k.gas, 0, 1), freno = limita(k.freno, 0, 1);
    if (this.marcia >= 0) { this.attesaRetro = freno > 0.5 && gas < 0.1 && Math.abs(vl) < 0.6 ? this.attesaRetro + DT : 0; if (this.attesaRetro > 0.25) { this.marcia = -1; this.attesaRetro = 0; } }
    else if (gas > 0.1 && vl > -1) this.marcia = 1;
    if (this.marcia < 0) [gas, freno] = [freno, gas];
    this.gas = gas;

    // --- contatti e sospensioni
    const at: V[] = [], contatti: { r: V; n: V; vp: V }[] = []; let aTerra = 0;
    for (let i = 0; i < 4; i++) {
      const l = this.attacco(i), r = this.mondo([l[0], l[1] - c.raggio, l[2]]), b: V = [this.p[0] + r[0], this.p[1] + r[1], this.p[2] + r[2]], ru = this.ruote[i]!;
      this.suolo.punto(b[0], b[2], this.t, b[1] + 0.3); const h = this.t.h; ru.superficie = this.t.superficie; const n = h - b[1] > -0.6 ? this.normale(b[0], b[2], b[1] + 0.3) : ([0, 1, 0] as V), nu = Math.max(dot(n, u), 0.2);
      const corsa = limita(((h - b[1]) * n[1]) / nu, 0, 0.6); ru.corsa = corsa; ru.aTerra = corsa > 0; at.push(r);
      const rc: V = [r[0] + u[0] * corsa, r[1] + u[1] * corsa, r[2] + u[2] * corsa], a = vec(this.w, rc);
      contatti.push({ r: rc, n, vp: [this.v[0] + a[0], this.v[1] + a[1], this.v[2] + a[2]] });
      ru.x = this.p[0] + rc[0]; ru.y = this.p[1] + rc[1]; ru.z = this.p[2] + rc[2]; ru.nx = n[0]; ru.ny = n[1]; ru.nz = n[2]; if (ru.aTerra) aTerra++;
    }
    for (let i = 0; i < 4; i++) {
      const ru = this.ruote[i]!, k_ = contatti[i]!; if (!ru.aTerra) { ru.carico = 0; continue; }
      const altra = this.ruote[i ^ 1]!, vc = -dot(k_.vp, k_.n) / Math.max(dot(k_.n, u), 0.2), fine = Math.max(0, ru.corsa - c.escursione);
      let N = c.molla * ru.corsa + c.ammortizzatore * vc * (vc > 0 ? 0.8 : 1.15) + c.antirollio[i < 2 ? 0 : 1] * (ru.corsa - altra.corsa) + fine * c.molla * 7;
      N = limita(N, 0, c.massa * G * 4); ru.carico = N; spingi([k_.n[0] * N, k_.n[1] * N, k_.n[2] * N], k_.r);
    }
    this.aria = aTerra ? 0 : this.aria + DT;

    // --- sterzo: il fermo scende con la velocità, così la tastiera resta usabile; poi il controsterzo assistito
    const sup = FONDI[this.ruote[0]!.superficie], utile = (c.passo * G * 1.05) / Math.max(vl * vl, 1) + sup.deriva * 1.25, fermo = Math.min(c.sterzoMax, utile);
    const segue = vl > 4 ? limita(this.deriva, -0.7, 0.7) * AIUTI.controsterzo * limita((vl - 4) / 6, 0, 1) : 0, sterzo = limita(limita(k.sterzo, -1, 1) * this.ampiezza * fermo + segue, -c.sterzoMax, c.sterzoMax);

    // --- motore e cambio
    const motrici = c.trazione === 'anteriore' ? [0.5, 0.5, 0, 0] : c.trazione === 'posteriore' ? [0, 0, 0.5, 0.5] : [c.ripartizione / 2, c.ripartizione / 2, (1 - c.ripartizione) / 2, (1 - c.ripartizione) / 2];
    const media = motrici.reduce((s, f, i) => s + f * this.ruote[i]!.omega, 0), rap = (m: number): number => (m < 0 ? -c.rapporti[0]! : c.rapporti[m - 1]!) * c.finale;
    if (this.marcia > 0) {
      const su = !!k.su, giu = !!k.giu, giriStrada = (m: number): number => (Math.max(vl, 0) / c.raggio) * rap(m) * GIRI; this.cambio = Math.max(0, this.cambio - DT);
      if (this.cambio === 0) {
        if (this.automatico) {
          this.fuoriGiri = this.giri > c.giriMax * 0.97 ? this.fuoriGiri + DT : 0;
          if (this.marcia < c.rapporti.length && (giriStrada(this.marcia) > c.giriMax * 0.93 || (this.fuoriGiri > 0.45 && giriStrada(this.marcia + 1) > c.giriMax * 0.4))) { this.marcia++; this.cambio = 0.16; this.fuoriGiri = 0; }
          else if (this.marcia > 1 && giriStrada(this.marcia - 1) < c.giriMax * (gas > 0.5 ? 0.74 : 0.6)) { this.marcia--; this.cambio = 0.12; }
        } else {
          if (su && !this.pre.su && this.marcia < c.rapporti.length) { this.marcia++; this.cambio = 0.14; }
          if (giu && !this.pre.giu && this.marcia > 1 && giriStrada(this.marcia - 1) < c.giriMax * 1.08) { this.marcia--; this.cambio = 0.12; }
        }
      }
      this.pre = { su, giu };
    }
    const R = rap(this.marcia), giriRuote = media * R * GIRI, spunto = 1000 + gas * c.giriMax * 0.42, frizione = giriRuote < spunto, folle = this.cambio > 0 || k.mano > 0.3;
    this.giri += ((frizione || folle ? Math.max(spunto, Math.min(giriRuote, c.giriMax)) : giriRuote) - this.giri) * 0.25;
    let coppia = 0;
    if (!folle) { const g = Math.max(giriRuote, frizione ? spunto : 0); coppia = g > c.giriMax ? 0 : tabella(c.coppia, g) * gas; if (!frizione || giriRuote > 1100) coppia -= c.frenoMotore * (0.3 + g / c.giriMax) * (1 - gas); }
    const alleRuote = coppia * R * 0.9, Td = motrici.map((f) => f * alleRuote), attive = motrici.filter((f) => f > 0).length;
    const blocca = (a: number[], b: number[], n: number): void => { // differenziale autobloccante: sposta coppia dalla ruota veloce a quella lenta
      if (!n) return; const m = (l: number[]): number => l.reduce((s, i) => s + this.ruote[i]!.omega, 0) / l.length, d = m(a) - m(b), t = Math.sign(d) * Math.min(Math.abs(d) * n, (Math.abs(d) * INERZIA_RUOTA * a.length) / (2 * DT) * 0.8);
      a.forEach((i) => (Td[i]! -= t / a.length)); b.forEach((i) => (Td[i]! += t / b.length));
    };
    blocca([0], [1], c.bloccaggioAnt); blocca([2], [3], c.bloccaggioPost); if (c.trazione === 'integrale' && k.mano < 0.3) blocca([0, 1], [2, 3], c.bloccaggioCentro);
    // aiuto alla trazione: sull'erba, da quasi fermi, la coppia non supera ciò che la gomma può scaricare
    const lento = limita(1.6 - vel / 9, 0, 1);
    for (let i = 0; i < 4; i++) { const ru = this.ruote[i]!; if (ru.superficie !== 'erba' || !AIUTI.trazione) continue; const m = c.aderenza * FONDI.erba.picco * ru.carico * c.raggio * 1.02; Td[i] = Td[i]! + (limita(Td[i]!, -m, m) - Td[i]!) * lento * AIUTI.trazione; }
    const inerzia = INERZIA_RUOTA + (frizione || folle ? 0 : (c.inerziaMotore * R * R) / attive);

    // --- gomme
    for (let i = 0; i < 4; i++) {
      const ru = this.ruote[i]!, { r, n, vp } = contatti[i]!, N = ru.carico; ru.sterzo = i < 2 ? sterzo : 0;
      const cs = Math.cos(ru.sterzo), sn = Math.sin(ru.sterzo), d0: V = [av[0] * cs - this.destra[0] * sn, av[1] * cs - this.destra[1] * sn, av[2] * cs - this.destra[2] * sn];
      const dn = dot(d0, n), f = norma([d0[0] - n[0] * dn, d0[1] - n[1] * dn, d0[2] - n[2] * dn]), lat = vec(f, n), vx = dot(vp, f), vy = dot(vp, lat), sc = FONDI[ru.superficie];
      const umido = 1 - this.bagnato * (1 - sc.bagnato), sens = limita(1 - 0.1 * (N / this.statico[i]! - 1), 0.72, 1.12), mu = c.aderenza * umido * sens, vr = Math.max(Math.abs(vx), 2.5);
      const ry = Math.atan(vy / vr) / sc.deriva, I = motrici[i]! > 0 ? inerzia : INERZIA_RUOTA;
      const spinta = (om: number): number => { const rx = (om * c.raggio - vx) / vr / sc.scorrimento, rho = Math.hypot(rx, ry); return rho < 1e-6 ? 0 : (mu * N * curvaGomma(rho, sc.picco, sc.slitta) * rx) / rho; };
      // omega risolta in modo implicito: stabile anche a bassa velocità
      const risolvi = (coppiaR: number): number => { const raggio = (DT / I) * (Math.abs(coppiaR) + c.raggio * mu * N * 1.05) + 1e-4; let a = ru.omega - raggio, b = ru.omega + raggio; for (let j = 0; j < 14; j++) { const m = (a + b) / 2; if ((I * (m - ru.omega)) / DT + c.raggio * spinta(m) - coppiaR > 0) b = m; else a = m; } return (a + b) / 2; };
      let fr = freno * c.freno * (i < 2 ? c.frenoAnt : 1 - c.frenoAnt) * 0.5; if (AIUTI.antibloccaggio && fr > 0 && Math.abs(vx) > 3) { const kap = (ru.omega * c.raggio - vx) / vr; if (kap * Math.sign(vx) < -sc.scorrimento * 1.15) fr *= 0.25; }
      if (i > 1) fr += k.mano * c.frenoMano * 0.5;
      let om = risolvi(Td[i]!); if (fr > 0) om = om > 0 ? Math.max(0, risolvi(Td[i]! - fr)) : Math.min(0, risolvi(Td[i]! + fr));
      ru.omega = om; ru.angolo += om * DT;
      if (!N) { ru.scorrimento = 0; ru.velScorr = 0; continue; }
      const rx = (om * c.raggio - vx) / vr / sc.scorrimento, rho = Math.hypot(rx, ry), m = rho < 1e-6 ? 0 : (mu * N * curvaGomma(rho, sc.picco, sc.slitta)) / rho; let fx = m * rx, fy = -m * ry;
      const lim = (c.massa * 0.25 * 0.5) / DT; fy = limita(fy, -Math.abs(vy) * lim, Math.abs(vy) * lim); if (om === 0) fx = limita(fx, -Math.abs(vx) * lim * 2, Math.abs(vx) * lim * 2);
      if (vel < 1) { const max = mu * N * sc.picco; fy = -limita(vy * lim, -max, max); if (om === 0) fx = -limita(vx * lim * 1.5, -max, max); } // attrito statico: da ferma non striscia
      fx -= limita(vx * 4, -1, 1) * sc.rotolamento * N; ru.scorrimento = rho; ru.velScorr = Math.hypot(om * c.raggio - vx, vy);
      spingi([f[0] * fx + lat[0] * fy, f[1] * fx + lat[1] * fy, f[2] * fx + lat[2] * fy], r);
    }

    // --- aria, stabilità, carrozzeria
    const inErba = this.ruote.filter((q) => q.aTerra && q.superficie === 'erba').length / 4;
    if (inErba && gas > 0.1) { // risalita delle scarpate: annulla parte del peso lungo il pendio
      let nx = 0, nz = 0, ny = 0; for (const q of this.ruote) { nx += q.nx; ny += q.ny; nz += q.nz; } const l = Math.hypot(nx, ny, nz), q = c.massa * G * (ny / l) * AIUTI.rientro * inErba * lento * gas; F[0] -= (nx / l) * q; F[2] -= (nz / l) * q; F[1] += (Math.hypot(nx, nz) ** 2 / (l * ny)) * q;
    }
    for (let i = 0; i < 3; i++) F[i]! -= c.resistenzaAria * vel * this.v[i]!;
    const imb = dot(this.w, u), cresce = imb * this.deriva < 0, troppa = Math.abs(this.deriva) - (sup.deriva + 0.17);
    if (aTerra && vl > 4) { const m = -c.inerzia[1] * imb * AIUTI.stabilita * (0.5 + (cresce && troppa > 0 ? 9 * Math.min(1, troppa / 0.3) : 0)); T[0] += u[0] * m; T[1] += u[1] * m; T[2] += u[2] * m; }
    if (!aTerra) for (let i = 0; i < 3; i++) T[i]! -= this.w[i]! * c.inerzia[0] * 0.6;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [-0.2, 0.75]) {
      const r = this.mondo([sx * this.semiLarg * (y > 0 ? 0.75 : 1), y, sz * this.semiLung * (y > 0 ? 0.45 : 1)]), x = this.p[0] + r[0], z = this.p[2] + r[2], pen = this.suolo.punto(x, z, this.t, this.p[1]).h - this.p[1] - r[1]; if (pen <= 0) continue;
      const a = vec(this.w, r), vp: V = [this.v[0] + a[0], this.v[1] + a[1], this.v[2] + a[2]], N = Math.max(0, pen * 60000 - vp[1] * 4000), vo = Math.hypot(vp[0], vp[2]) || 1, at_ = Math.min((inErba ? 0.12 : 0.35) * N, vo * c.massa * 0.1 / DT);
      spingi([(-vp[0] / vo) * at_, N, (-vp[2] / vo) * at_], r);
    }

    // --- integrazione
    for (let i = 0; i < 3; i++) this.v[i]! += (F[i]! / c.massa) * DT;
    const [ix, iy, iz] = c.inerzia, L: V = [dot(T, this.destra), dot(T, u), dot(T, this.dietro)], wl: V = [dot(this.w, this.destra), imb, dot(this.w, this.dietro)];
    wl[0] += ((L[0] - (iz - iy) * wl[1] * wl[2]) / ix) * DT; wl[1] += ((L[1] - (ix - iz) * wl[2] * wl[0]) / iy) * DT; wl[2] += ((L[2] - (iy - ix) * wl[0] * wl[1]) / iz) * DT;
    this.w = this.mondo(wl); this.urti();
    for (let i = 0; i < 3; i++) this.p[i]! += this.v[i]! * DT;
    const [x, y, z, w] = this.q, [a, b, d] = this.w, e = DT / 2, q: [number, number, number, number] = [x + e * (a * w + b * z - d * y), y + e * (b * w + d * x - a * z), z + e * (d * w + a * y - b * x), w - e * (a * x + b * y + d * z)], l = Math.hypot(...q);
    this.q = [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; this.assi();
  }

  /** Urti con tronchi e pareti, in pianta. */
  private urti(): void {
    if (!this.ostacoli) return; const c = this.cfg, f = norma([-this.dietro[0], 0, -this.dietro[2]]), d: V = [-f[2], 0, f[0]], A = this.semiLung, B = this.semiLarg;
    // nx, nz: dal punto di contatto verso l'auto
    const colpisci = (px: number, pz: number, nx: number, nz: number, pen: number, paglia?: Paglia): void => {
      if (paglia) { // 60 kg che partono: l'auto rallenta un poco, non si ferma
        const vx = this.v[0], vz = this.v[2], j = (Math.max(0, -(vx * nx + vz * nz)) * 1.2) / (1 / c.massa + 1 / PAGLIA); this.v[0] += (nx * j) / c.massa; this.v[2] += (nz * j) / c.massa; this.w[1] += (((pz - this.p[2]) * nx - (px - this.p[0]) * nz) * j) / c.inerzia[1]; paglia.via = true; paglia.vx = vx * 0.5 - (nx * j) / PAGLIA * 0.6; paglia.vz = vz * 0.5 - (nz * j) / PAGLIA * 0.6; return;
      }
      this.p[0] += nx * pen; this.p[2] += nz * pen; const rx = px - this.p[0], rz = pz - this.p[2], wy = this.w[1], vx = this.v[0] + wy * rz, vz = this.v[2] - wy * rx, vn = vx * nx + vz * nz; if (vn >= 0) return;
      const K = (ax: number, az: number): number => 1 / c.massa + (rz * ax - rx * az) ** 2 / c.inerzia[1], j = (-1.25 * vn) / K(nx, nz), tx = -nz, tz = nx, vt = vx * tx + vz * tz, jt = limita(-vt / K(tx, tz), -0.3 * j, 0.3 * j), ix = nx * j + tx * jt, iz = nz * j + tz * jt;
      this.v[0] += ix / c.massa; this.v[2] += iz / c.massa; this.w[1] += (rz * ix - rx * iz) / c.inerzia[1]; this.urto = Math.max(this.urto, -vn);
    };
    this.ostacoli.attorno(this.p[0], this.p[2], A + 1, (o) => {
      if (this.p[1] > o.y1 + 0.5 || this.p[1] < o.y0 - 1.5) return;
      const cerchio = (x: number, z: number, r: number, paglia?: Paglia): void => {
        const dx = x - this.p[0], dz = z - this.p[2], a = dx * f[0] + dz * f[2], b = dx * d[0] + dz * d[2], ca = limita(a, -A, A), cb = limita(b, -B, B); let ea = ca - a, eb = cb - b, l = Math.hypot(ea, eb);
        if (l >= r) return; let pen = r - l, qa = ca, qb = cb;
        if (l < 1e-6) { const sa = A - Math.abs(a), sb = B - Math.abs(b); if (sa < sb) { ea = -Math.sign(a) || -1; eb = 0; pen = sa + r; qa = Math.sign(a) * A; } else { ea = 0; eb = -Math.sign(b) || -1; pen = sb + r; qb = Math.sign(b) * B; } l = 1; }
        ea /= l; eb /= l; colpisci(this.p[0] + f[0] * qa + d[0] * qb, this.p[2] + f[2] * qa + d[2] * qb, f[0] * ea + d[0] * eb, f[2] * ea + d[2] * eb, pen, paglia);
      };
      if (o.tipo === 'tronco') { if (!o.paglia?.via) cerchio(o.x, o.z, o.r, o.paglia); return; }
      const ux = o.bx - o.ax, uz = o.bz - o.az, l = Math.hypot(ux, uz) || 1; let nx = -uz / l, nz = ux / l; if ((this.p[0] - o.ax) * nx + (this.p[2] - o.az) * nz < 0) { nx = -nx; nz = -nz; }
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const x = this.p[0] + f[0] * A * s + d[0] * B * t, z = this.p[2] + f[2] * A * s + d[2] * B * t, dist = (x - o.ax) * nx + (z - o.az) * nz, u = ((x - o.ax) * ux + (z - o.az) * uz) / l;
        if (dist < 0 && dist > -A && u >= 0 && u <= l) colpisci(x, z, nx, nz, -dist);
      }
      cerchio(o.ax, o.az, 0.04); cerchio(o.bx, o.bz, 0.04);
    });
  }
}
