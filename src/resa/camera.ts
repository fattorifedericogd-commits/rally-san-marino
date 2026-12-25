/** Camera alta e arretrata: segue la strada, non solo l'auto, così le curve si leggono in anticipo. */
import * as THREE from 'three';
import { insegui, limita } from '../nucleo/mate';
import type { Suolo } from '../nucleo/suolo';
import { velo } from './materiali';

export interface Vista { nome: string; fov: number; inclinazione: number; distanza: number; anticipo: number }
export const VISTE: Vista[] = [
  { nome: 'dall\'alto', fov: 32, inclinazione: 56, distanza: 44, anticipo: 0.6 }, { nome: 'classica', fov: 35, inclinazione: 37, distanza: 33, anticipo: 0.7 },
  { nome: 'bassa', fov: 40, inclinazione: 27, distanza: 20, anticipo: 0.45 }, { nome: 'ravvicinata', fov: 52, inclinazione: 17, distanza: 8.5, anticipo: 0.25 },
];
export class Ripresa {
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.5, 14000); vista = 1; private giro = 0; private meta = new THREE.Vector3(); private dist = 32; private incl = 41; private alza = 0; private pronta = false; private readonly t = new THREE.Vector3();
  constructor(private readonly suolo: Suolo) {}
  azzera(): void { this.pronta = false; }
  /** auto = posizione interpolata; avanti = punto della strada davanti all'auto (o null in guida libera). */
  aggiorna(dt: number, auto: THREE.Vector3, direzione: number, velocita: number, avanti: { x: number; z: number } | null): void {
    const v = VISTE[this.vista]!, c = this.camera; let voluta = direzione;
    if (avanti) { const dx = avanti.x - auto.x, dz = avanti.z - auto.z; if (dx * dx + dz * dz > 9) { const s = Math.atan2(-dx, -dz), d = Math.atan2(Math.sin(s - direzione), Math.cos(s - direzione)); voluta = direzione + d * (Math.abs(d) < 1.9 ? 0.65 : 0); } }
    const ant = limita(velocita, 0, 45) * v.anticipo * 0.4, mx = auto.x - Math.sin(voluta) * ant, mz = auto.z - Math.cos(voluta) * ant;
    if (!this.pronta) { this.giro = voluta; this.meta.set(mx, auto.y, mz); this.dist = v.distanza; this.incl = v.inclinazione; c.fov = v.fov; this.alza = 0; this.pronta = true; }
    const d = Math.atan2(Math.sin(voluta - this.giro), Math.cos(voluta - this.giro)); this.giro += d * (1 - Math.exp(-2.6 * dt));
    this.meta.x = insegui(this.meta.x, mx, 7, dt); this.meta.z = insegui(this.meta.z, mz, 7, dt); this.meta.y = insegui(this.meta.y, auto.y, 6, dt);
    this.dist = insegui(this.dist, v.distanza * (1 + limita(velocita / 45, 0, 1) * 0.16), 2.5, dt); this.incl = insegui(this.incl, v.inclinazione, 3, dt); c.fov = insegui(c.fov, v.fov, 3, dt);
    const i = (this.incl * Math.PI) / 180, px = this.meta.x + Math.sin(this.giro) * Math.cos(i) * this.dist, pz = this.meta.z + Math.cos(this.giro) * Math.cos(i) * this.dist, py = this.meta.y + Math.sin(i) * this.dist;
    let su = 0; for (let k = 1; k <= 8; k++) { const f = k / 8, h = this.suolo.quota(auto.x + (px - auto.x) * f, auto.z + (pz - auto.z) * f) + 1.2 * f; su = Math.max(su, (h - (auto.y + 0.8 + (py - auto.y - 0.8) * f)) / f); } // un rilievo che copre l'auto alza la camera
    this.alza = insegui(this.alza, su, su > this.alza ? 6 : 1.5, dt); c.position.set(px, py + this.alza, pz); c.lookAt(this.meta.x, this.meta.y + 0.6, this.meta.z); c.updateProjectionMatrix(); c.updateMatrixWorld();
  }
  /** Comunica ai materiali dove si trova l'auto sullo schermo. */
  aggiornaVelo(auto: THREE.Vector3, w: number, h: number): void { const p = this.t.copy(auto).applyMatrix4(this.camera.matrixWorldInverse), z = -p.z; p.applyMatrix4(this.camera.projectionMatrix); velo.uAutoSchermo.value.set((p.x * 0.5 + 0.5) * w, (p.y * 0.5 + 0.5) * h, z, (h / (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / z) * 4.2); }
}
