/** Polvere stilizzata e segni persistenti degli pneumatici. */
import * as THREE from 'three';
import type { Auto } from '../nucleo/auto';
import { PALETTE } from './palette';

const N = 500, SEGNI = 5000;
export class Effetti {
  readonly radice = new THREE.Group(); private readonly pos = new Float32Array(N * 3); private readonly col = new Float32Array(N * 3); private readonly dim = new Float32Array(N * 2); private readonly vel = new Float32Array(N * 3); private readonly vita = new Float32Array(N); private i = 0; private g = new THREE.BufferGeometry();
  private readonly sp = new Float32Array(SEGNI * 12); private readonly sa = new Float32Array(SEGNI * 4); private sg = new THREE.BufferGeometry(); private s = 0; private ultimi: (number[] | null)[] = [null, null, null, null]; private residuo = 0; private readonly livello = [0, 0, 0, 0]; private readonly mat: THREE.ShaderMaterial; private readonly tinta = new THREE.Color();
  constructor() {
    this.g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); this.g.setAttribute('dim', new THREE.BufferAttribute(this.dim, 2));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uScala: { value: 800 } }, vertexShader: 'attribute vec3 color; attribute vec2 dim; varying vec3 vC; varying float vA; uniform float uScala; void main(){ vC=color; vA=dim.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_PointSize=dim.x*uScala/-m.z; m.z+=dim.x*.8; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 vC; varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; vec3 c=vC*(1.06-.22*(p.y*.5+.5)); gl_FragColor=vec4(c,vA*smoothstep(1.,.55,r)); \n#include <colorspace_fragment>\n }' });
    const p = new THREE.Points(this.g, this.mat); p.frustumCulled = false; p.renderOrder = 3;
    const ix = new Uint32Array(SEGNI * 6); for (let i = 0; i < SEGNI; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2], i * 6);
    this.sg.setIndex(new THREE.BufferAttribute(ix, 1)); this.sg.setAttribute('position', new THREE.BufferAttribute(this.sp, 3)); this.sg.setAttribute('alfa', new THREE.BufferAttribute(this.sa, 1));
    const m = new THREE.Mesh(this.sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -200, side: THREE.DoubleSide, vertexShader: 'attribute float alfa; varying float vA; void main(){ vA=alfa; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vA; void main(){ gl_FragColor=vec4(.16,.13,.15,vA); }' })); m.frustumCulled = false; m.renderOrder = 1; this.radice.add(m, p);
  }
  azzera(): void { this.vita.fill(0); this.dim.fill(0); this.sa.fill(0); this.sp.fill(0); this.s = 0; this.ultimi = [null, null, null, null]; this.sg.getAttribute('position').needsUpdate = true; this.sg.getAttribute('alfa').needsUpdate = true; }
  aggiorna(a: Auto, dt: number, altezza: number, fov: number): void {
    this.mat.uniforms['uScala']!.value = altezza / (2 * Math.tan((fov * Math.PI) / 360)); this.residuo += dt; const emetti = this.residuo > 1 / 60; if (emetti) this.residuo = 0;
    a.ruote.forEach((r, i) => {
      const sciolto = r.superficie !== 'asfalto' && r.superficie !== 'pave', scivola = r.aTerra && r.scorrimento > (sciolto ? 0.55 : 1.05) && r.velScorr > 1.2;
      if (emetti && r.aTerra && ((sciolto && a.velocita > 5 && (i > 1 || scivola)) || (scivola && r.velScorr > 4))) {
        const k = this.i = (this.i + 1) % N, f = sciolto ? 1 : 0.55; this.pos.set([r.x + (Math.random() - 0.5) * 0.3, r.y + 0.15, r.z + (Math.random() - 0.5) * 0.3], k * 3); this.vel.set([a.v[0] * 0.18 + (Math.random() - 0.5) * 1.2, 0.7 + Math.random() * 0.9, a.v[2] * 0.18 + (Math.random() - 0.5) * 1.2], k * 3); this.vita[k] = f;
        this.tinta.set(r.superficie === 'erba' ? 0xc9a96a : sciolto ? PALETTE.fondi[r.superficie as 'ghiaia'] : 0xe8ddd6).multiplyScalar(1.05).toArray(this.col, k * 3);
      }
      const l = 0.09, d = a.destra, q = [r.x - d[0] * l, r.y + 0.045, r.z - d[2] * l, r.x + d[0] * l, r.y + 0.045, r.z + d[2] * l], u = this.ultimi[i]; this.livello[i]! += ((scivola ? Math.min(1, (r.scorrimento - 0.5) * 0.7) : 0) - this.livello[i]!) * (1 - Math.exp(-dt / 0.09)); const al = this.livello[i]! * 0.42; if (!r.aTerra || al < 0.03) { this.ultimi[i] = null; return; }
      if (u) { if (Math.hypot(q[0]! - u[0]!, q[2]! - u[2]!) < 0.25) return; const k = this.s = (this.s + 1) % SEGNI, pa = u[6]!; this.sp.set([...u.slice(0, 6), ...q], k * 12); this.sa.set([pa, pa, al, al], k * 4); q.push(al); this.sg.getAttribute('position').needsUpdate = true; this.sg.getAttribute('alfa').needsUpdate = true; } else q.push(0);
      this.ultimi[i] = q;
    });
    for (let k = 0; k < N; k++) { if (this.vita[k]! <= 0) { this.dim[k * 2] = 0; continue; } this.vita[k]! -= dt * 0.65; const v = Math.max(0, this.vita[k]!); for (let j = 0; j < 3; j++) { this.pos[k * 3 + j]! += this.vel[k * 3 + j]! * dt; this.vel[k * 3 + j]! *= Math.exp(-1.6 * dt); } this.dim[k * 2] = 0.45 + (1 - v) * 1.7; this.dim[k * 2 + 1] = Math.min(1, v * 1.4) * 0.5; }
    for (const n of ['position', 'color', 'dim']) this.g.getAttribute(n).needsUpdate = true;
  }
}
