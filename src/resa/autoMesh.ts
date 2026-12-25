/** Modello provvisorio dell'auto, originale, costruito da un profilo laterale. */
import * as THREE from 'three';
import type { Auto } from '../nucleo/auto';

function solido(profilo: [number, number][], largo: number, smusso: number, colore: number): THREE.Mesh {
  const s = new THREE.Shape(profilo.map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(s, { depth: largo - smusso * 2, bevelEnabled: true, bevelThickness: smusso, bevelSize: smusso * 0.7, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -largo / 2 + smusso); g.rotateY(Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: colore })); m.castShadow = true; m.receiveShadow = true; return m; // profilo: ascissa = avanti
}
export class AutoMesh {
  readonly radice = new THREE.Group(); private readonly ruote: THREE.Group[] = []; private readonly stop = new THREE.MeshBasicMaterial({ color: 0x7a1512 });
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly r = new THREE.Quaternion();
  constructor(private readonly auto: Auto) {
    const c = auto.cfg, L = auto.semiLung, W = c.carreggiata + 0.16, y = -c.baricentro + 0.17, corpo = new THREE.Group(), scuro = 0x2a2c33;
    corpo.add(solido([[-L, y + 0.05], [L - 0.05, y], [L, y + 0.32], [L - 0.95, y + 0.52], [-L + 0.15, y + 0.56], [-L, y + 0.42]], W, 0.07, c.colore));
    corpo.add(solido([[0.62, y + 0.5], [0.08, y + 0.93], [-0.85, y + 0.93], [-L + 0.32, y + 0.54]], W - 0.3, 0.06, scuro)); corpo.add(solido([[0.06, y + 0.92], [-0.84, y + 0.92], [-0.88, y + 0.98], [0.02, y + 0.98]], W - 0.34, 0.03, c.colore));
    const banda = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.01, 0.9), new THREE.MeshLambertMaterial({ color: c.colore === 0xf2efe4 ? 0xc9402f : 0xf6f1e6 })); banda.position.set(0, y + 0.985, 0.4); corpo.add(banda);
    if (c.id === 'falco') { const ala = solido([[-L + 0.05, y + 0.92], [-L + 0.42, y + 0.98], [-L + 0.42, y + 1.02], [-L + 0.03, y + 0.97]], W - 0.1, 0.02, c.colore); corpo.add(ala); for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.25), new THREE.MeshLambertMaterial({ color: scuro })); m.position.set(s * (W / 2 - 0.18), y + 0.74, L - 0.25); corpo.add(m); } }
    const fari = new THREE.MeshBasicMaterial({ color: 0xfff0cc }); for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.13, 0.05), fari); f.position.set(s * (W / 2 - 0.27), y + 0.28, -L - 0.03); corpo.add(f); const d = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.05), this.stop); d.position.set(s * (W / 2 - 0.25), y + 0.36, L + 0.04); corpo.add(d); }
    this.radice.add(corpo);
    const gomma = new THREE.CylinderGeometry(c.raggio, c.raggio, 0.2, 18).rotateZ(Math.PI / 2), cerchio = new THREE.CylinderGeometry(c.raggio * 0.58, c.raggio * 0.58, 0.215, 7).rotateZ(Math.PI / 2), mg = new THREE.MeshLambertMaterial({ color: 0x24242a }), mc = new THREE.MeshLambertMaterial({ color: 0xe9e2d2, flatShading: true });
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(), w = new THREE.Mesh(gomma, mg); w.castShadow = true; g.add(w, new THREE.Mesh(cerchio, mc)); this.ruote.push(g); this.radice.add(g); }
  }
  /** t = frazione tra il passo di fisica precedente e l'attuale. */
  aggiorna(t: number, frena: boolean): void {
    const f = this.auto; this.radice.position.lerpVectors(this.a.fromArray(f.pPrec), this.b.fromArray(f.p), t); this.radice.quaternion.slerpQuaternions(this.q.fromArray(f.qPrec), this.r.fromArray(f.q), t);
    this.ruote.forEach((g, i) => { const [x, y, z] = f.attacco(i), r = f.ruote[i]!; g.position.set(x, y + Math.min(r.corsa, f.cfg.escursione), z); g.rotation.set(-r.angolo % (Math.PI * 2), r.sterzo, 0, 'YXZ'); }); this.stop.color.set(frena ? 0xff3b28 : 0x7a1512);
  }
}
