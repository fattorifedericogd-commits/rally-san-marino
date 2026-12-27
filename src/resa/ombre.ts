/**
 * Ombre del sole. Il paesaggio non si muove: la sua mappa si ridisegna solo quando l'auto avanza di qualche metro, un po' per fotogramma,
 * e si scambia quando è completa. A ogni fotogramma si ridisegna soltanto l'ombra dell'auto.
 */
import * as THREE from 'three';

const MEZZO = 73, PASSO = 8, RATE = 8, LUCE = 200, LUNGO = 420, AUTO = 5;
const lato = (m: THREE.Material): THREE.Side => m.shadowSide ?? (m.side === THREE.FrontSide ? THREE.BackSide : m.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide);

export class Ombre {
  /** Mostrata, con l'auto; stessa senza auto; in costruzione. */
  private fronte!: THREE.WebGLRenderTarget; private pulita!: THREE.WebGLRenderTarget; private retro!: THREE.WebGLRenderTarget; private n = 0;
  private readonly camera = new THREE.OrthographicCamera(-MEZZO, MEZZO, MEZZO, -MEZZO, 1, LUNGO); private readonly u = new THREE.Vector3(); private readonly v = new THREE.Vector3(); private readonly w = new THREE.Vector3();
  private readonly centro = new THREE.Vector3(Infinity, 0, 0); private readonly nuovo = new THREE.Vector3(); private coda: THREE.Mesh[] = []; private rata = 0; private inCorso = false; private da = -1; private readonly lotto = new THREE.Object3D(); private readonly materiali = new Map<string, THREE.Material>();
  private readonly tronco = new THREE.Frustum(); private readonly m = new THREE.Matrix4(); private readonly t = new THREE.Vector3(); private readonly zona = new THREE.Box2(); private readonly angolo = new THREE.Vector3(); private sporca = false;

  constructor(private readonly r: THREE.WebGLRenderer, private readonly sole: THREE.DirectionalLight, private readonly verso: THREE.Vector3, private readonly fermi: THREE.Object3D[]) {
    r.shadowMap.autoUpdate = false; sole.shadow.autoUpdate = false; const c = sole.shadow.camera; c.left = c.bottom = -MEZZO; c.right = c.top = MEZZO; c.near = 1; c.far = LUNGO; c.updateProjectionMatrix(); this.lotto.matrixAutoUpdate = false;
    this.camera.position.copy(verso); this.camera.lookAt(0, 0, 0); this.camera.updateMatrixWorld(); this.camera.matrixWorld.extractBasis(this.u, this.v, this.w);
  }
  risoluzione(n: number): void {
    if (n === this.n) return; this.n = n; for (const q of [this.fronte, this.pulita, this.retro]) if (q) { q.depthTexture?.dispose(); q.dispose(); }
    const nuova = (): THREE.WebGLRenderTarget => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: d }); };
    this.fronte = nuova(); this.pulita = nuova(); this.retro = nuova(); for (const q of [this.fronte, this.pulita, this.retro]) this.r.initRenderTarget(q); this.sole.shadow.mapSize.set(n, n); this.sole.shadow.map = this.fronte; this.centro.x = Infinity; this.inCorso = this.sporca = false;
  }
  /** Punto agganciato ai punti della mappa: ridisegnandola, le ombre ferme restano identiche. */
  private aggancia(p: THREE.Vector3): void { const e = (2 * MEZZO) / this.n, a = Math.round(p.dot(this.u) / e) * e, b = Math.round(p.dot(this.v) / e) * e, c = Math.round(p.dot(this.w) / 4) * 4; this.nuovo.copy(this.u).multiplyScalar(a).addScaledVector(this.v, b).addScaledVector(this.w, c); }
  private inizia(): void {
    const c = this.camera; c.position.copy(this.nuovo).addScaledVector(this.verso, LUCE); c.updateMatrixWorld(); this.tronco.setFromProjectionMatrix(this.m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); this.coda = []; let tot = 0;
    const cerca = (o: THREE.Object3D): void => { if (!o.visible) return; if (o instanceof THREE.Mesh && o.castShadow && (o.frustumCulled ? this.tronco.intersectsObject(o) : true)) { this.coda.push(o); tot += this.peso(o); } for (const f of o.children) cerca(f); }; for (const o of this.fermi) cerca(o);
    this.rata = tot / RATE; this.inCorso = true; const r = this.r; r.setRenderTarget(this.retro); r.clear(true, true, false);
  }
  private peso(o: THREE.Mesh): number { const g = o.geometry as THREE.BufferGeometry; return 600 + (g.index ? g.index.count : g.getAttribute('position').count) * (o instanceof THREE.InstancedMesh ? o.count : 1); }
  private profondita(o: THREE.Mesh): THREE.Material { if (o.customDepthMaterial) return o.customDepthMaterial; const q = lato(Array.isArray(o.material) ? o.material[0]! : (o.material as THREE.Material)), k = `${q}${o instanceof THREE.InstancedMesh}`; let m = this.materiali.get(k); if (!m) { m = new THREE.MeshDepthMaterial({ side: q }); this.materiali.set(k, m); } return m; }
  private disegna(l: THREE.Mesh[], c: THREE.Camera): void { if (!l.length) return; const prima = l.map((o) => o.material); for (const o of l) o.material = this.profondita(o); this.lotto.children = l; this.r.render(this.lotto, c); this.lotto.children = []; l.forEach((o, i) => { o.material = prima[i]!; }); }
  private avanza(tutto: boolean): boolean { const l: THREE.Mesh[] = []; let q = 0; while (this.coda.length && (tutto || q < this.rata)) { const o = this.coda.pop()!; if (!o.parent) continue; q += this.peso(o); l.push(o); } this.r.setRenderTarget(this.retro); this.disegna(l, this.camera); return !this.coda.length; }
  private scambia(): void {
    const s = this.sole; s.target.position.copy(this.camera.position).addScaledVector(this.verso, -LUCE); s.position.copy(this.camera.position); s.updateMatrixWorld(); s.target.updateMatrixWorld(); s.shadow.updateMatrices(s); this.centro.copy(s.target.position);
    const v = this.pulita; this.pulita = this.retro; this.retro = v; this.r.copyTextureToTexture(this.pulita.depthTexture!, this.fronte.depthTexture!); this.zona.makeEmpty(); this.inCorso = false;
  }
  /** `versione` cambia quando nel paesaggio vicino compare o si muove qualcosa. */
  aggiorna(p: THREE.Vector3, auto: THREE.Object3D, versione: number): void {
    const r = this.r, chiaro = r.autoClear; r.autoClear = false; if (versione !== this.da) { this.da = versione; this.sporca = true; }
    this.aggancia(p); const d = this.nuovo.distanceTo(this.centro), subito = !(d < 45);
    if (subito || (!this.inCorso && (d > PASSO || this.sporca))) { this.sporca = false; this.inizia(); this.avanza(subito); if (subito) this.scambia(); } else if (this.inCorso && this.avanza(false)) this.scambia();
    if (!this.zona.isEmpty()) r.copyTextureToTexture(this.pulita.depthTexture!, this.fronte.depthTexture!, this.zona, this.angolo);
    const c = this.sole.shadow.camera, n = this.n, l: THREE.Mesh[] = []; this.t.copy(auto.position).project(c); const x = (this.t.x * 0.5 + 0.5) * n, y = (this.t.y * 0.5 + 0.5) * n, k = (AUTO / (2 * MEZZO)) * n; this.zona.min.set(Math.max(0, Math.floor(x - k)), Math.max(0, Math.floor(y - k))); this.zona.max.set(Math.min(n, Math.ceil(x + k)), Math.min(n, Math.ceil(y + k)));
    if (this.zona.isEmpty()) this.zona.makeEmpty(); else { this.angolo.set(this.zona.min.x, this.zona.min.y, 0); auto.updateMatrixWorld(); auto.traverseVisible((o) => { if (o instanceof THREE.Mesh && o.castShadow) l.push(o); }); r.setRenderTarget(this.fronte); this.disegna(l, c); }
    r.setRenderTarget(null); r.autoClear = chiaro;
  }
}
