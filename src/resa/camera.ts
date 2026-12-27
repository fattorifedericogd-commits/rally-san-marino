/** Camera alta e arretrata: segue la strada, non solo l'auto, così le curve si leggono in anticipo. */
import * as THREE from 'three';
import { insegui, limita } from '../nucleo/mate';
import type { Suolo } from '../nucleo/suolo';
import { comuni } from './materiali';

export interface Vista { nome: string; fov: number; /** elevazione della camera sull'auto, in gradi */ inclinazione: number; /** quanto l'auto sta sotto il centro, in frazione del campo visivo: più è alto, più si vede l'orizzonte */ sguardo: number; distanza: number; anticipo: number }
export const VISTE: Vista[] = [
  { nome: 'dall\'alto', fov: 34, inclinazione: 48, sguardo: 0.06, distanza: 42, anticipo: 0.6 }, { nome: 'classica', fov: 47, inclinazione: 25, sguardo: 0.3, distanza: 20, anticipo: 0.5 },
  { nome: 'bassa', fov: 52, inclinazione: 15, sguardo: 0.2, distanza: 12, anticipo: 0.35 }, { nome: 'ravvicinata', fov: 58, inclinazione: 12, sguardo: 0.17, distanza: 7, anticipo: 0.2 },
];
export class Ripresa {
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.5, 14000); vista = 1; private giro = 0; private meta = new THREE.Vector3(); private dist = 32; private incl = 41; private sguardo = 0.3; private alza = 0; private sotto = 0; private pronta = false; private readonly t = new THREE.Vector3();
  constructor(private readonly suolo: Suolo) {}
  azzera(): void { this.pronta = false; }
  /** auto = posizione interpolata; avanti = punto della strada davanti all'auto (o null in guida libera). */
  aggiorna(dt: number, auto: THREE.Vector3, direzione: number, velocita: number, avanti: { x: number; z: number } | null): void {
    const v = VISTE[this.vista]!, c = this.camera; let voluta = direzione;
    if (avanti) { const dx = avanti.x - auto.x, dz = avanti.z - auto.z; if (dx * dx + dz * dz > 9) { const s = Math.atan2(-dx, -dz), d = Math.atan2(Math.sin(s - direzione), Math.cos(s - direzione)); voluta = direzione + d * (Math.abs(d) < 1.9 ? 0.65 : 0); } }
    const ant = limita(velocita, 0, 45) * v.anticipo * 0.4, mx = auto.x - Math.sin(voluta) * ant, mz = auto.z - Math.cos(voluta) * ant;
    if (!this.pronta) { this.giro = voluta; this.meta.set(mx, auto.y, mz); this.dist = v.distanza; this.incl = v.inclinazione; this.sguardo = v.sguardo; c.fov = v.fov; this.alza = 0; this.sotto = 0; this.pronta = true; }
    const d = Math.atan2(Math.sin(voluta - this.giro), Math.cos(voluta - this.giro)); this.giro += d * (1 - Math.exp(-2.6 * dt));
    this.meta.x = insegui(this.meta.x, mx, 7, dt); this.meta.z = insegui(this.meta.z, mz, 7, dt); this.meta.y = insegui(this.meta.y, auto.y, 6, dt);
    this.dist = insegui(this.dist, v.distanza * (1 + limita(velocita / 45, 0, 1) * 0.16), 2.5, dt); this.incl = insegui(this.incl, v.inclinazione, 3, dt); this.sguardo = insegui(this.sguardo, v.sguardo, 3, dt); c.fov = insegui(c.fov, v.fov, 3, dt);
    const i = (this.incl * Math.PI) / 180, px = this.meta.x + Math.sin(this.giro) * Math.cos(i) * this.dist, pz = this.meta.z + Math.cos(this.giro) * Math.cos(i) * this.dist, py = this.meta.y + Math.sin(i) * this.dist;
    let su = 0; for (let k = 1; k <= 8; k++) { const f = k / 8, h = this.suolo.quota(auto.x + (px - auto.x) * f, auto.z + (pz - auto.z) * f, auto.y + 1) + 1.2 * f; su = Math.max(su, (h - (auto.y + 0.8 + (py - auto.y - 0.8) * f)) / f); } // un rilievo che copre l'auto alza la camera
    this.alza = insegui(this.alza, su, su > this.alza ? 6 : 1.5, dt); // in galleria e sotto un ponte la camera resta sotto il soffitto
    let tetto = Infinity; for (let k = 0; k <= 6; k++) tetto = Math.min(tetto, this.suolo.soffitto(auto.x + ((px - auto.x) * k) / 6, auto.z + ((pz - auto.z) * k) / 6, auto.y + 0.5)); this.sotto = insegui(this.sotto, Math.min(0, tetto - 0.7 - (py + this.alza)), tetto < 1e3 ? 9 : 2.5, dt); const cima = py + this.alza + this.sotto; c.position.set(px, cima, pz); const giu = Math.tan(Math.atan2(cima - this.meta.y, Math.cos(i) * this.dist) - (this.sguardo * c.fov * Math.PI) / 180); c.lookAt(px - Math.sin(this.giro), cima - giu, pz - Math.cos(this.giro)); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** Inquadratura del menu: auto in primo piano a destra, strada e orizzonte dietro. */
  presenta(auto: THREE.Vector3, direzione: number, t: number): void {
    const c = this.camera, a = direzione + 2.55 + Math.sin(t * 0.12) * 0.16, d = 9.2, x = auto.x - Math.sin(a) * d, z = auto.z - Math.cos(a) * d, y = Math.max(auto.y + 1.35, this.suolo.quota(x, z, auto.y + 2) + 0.8), g = Math.atan2(-(auto.x - x), -(auto.z - z)); this.pronta = false;
    c.fov = 44; c.position.set(x, y, z); const lx = Math.cos(g) * 2.5, lz = -Math.sin(g) * 2.5; c.lookAt(auto.x - lx, auto.y + 1.75, auto.z - lz); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** Comunica ai materiali dove si trova l'auto sullo schermo. */
  aggiornaVelo(auto: THREE.Vector3, w: number, h: number): void { const p = this.t.copy(auto).applyMatrix4(this.camera.matrixWorldInverse), z = -p.z; p.applyMatrix4(this.camera.projectionMatrix); comuni.uVelo.value.set((p.x * 0.5 + 0.5) * w, (p.y * 0.5 + 0.5) * h, z, (h / (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / z) * 4.2); }
}
