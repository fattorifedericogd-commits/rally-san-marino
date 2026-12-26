/** Trame ritagliate per foglie, aghi ed erba, disegnate dal codice: r = luminosità, a = copertura. */
import * as THREE from 'three';
import { casuale } from '../nucleo/mate';

function trama(w: number, h: number, segna: (metti: (x: number, y: number, a: number, copre: number, luce: number) => void) => void): THREE.DataTexture {
  const luce = new Float32Array(w * h).fill(0.8), cop = new Float32Array(w * h); segna((x, y, _a, c, l) => { const i = (((y % h) + h) % h) * w + (((x % w) + w) % w); if (c <= 0) return; luce[i] = luce[i]! * (1 - c) + l * c; cop[i] = Math.max(cop[i]!, c); });
  const liv: { data: Uint8Array; width: number; height: number }[] = []; let L = luce, C = cop, a = w, b = h; const pieno = media(cop);
  for (;;) { // la copertura media resta la stessa a ogni riduzione: da lontano le chiome non si diradano
    let k = 1; for (let g = 0; g < 12; g++) { let n = 0; for (const v of C) if (v * k > 0.5) n++; if (n / C.length < pieno * 0.97 && k < 6) k *= 1.12; else break; } const d = new Uint8Array(a * b * 4); for (let i = 0; i < a * b; i++) { const l = Math.min(255, L[i]! * 200); d.set([l, l, l, Math.min(255, C[i]! * k * 255)], i * 4); } liv.push({ data: d, width: a, height: b }); if (a === 1 && b === 1) break;
    const a2 = Math.max(1, a >> 1), b2 = Math.max(1, b >> 1), L2 = new Float32Array(a2 * b2), C2 = new Float32Array(a2 * b2), fx = a / a2, fy = b / b2; for (let y = 0; y < b2; y++) for (let x = 0; x < a2; x++) { let s = 0, c = 0, n = 0; for (let j = 0; j < fy; j++) for (let i = 0; i < fx; i++) { const o = (y * fy + j) * a + x * fx + i; s += L[o]! * (C[o]! + 0.01); c += C[o]!; n++; } C2[y * a2 + x] = c / n; L2[y * a2 + x] = s / (c + 0.01 * n); } L = L2; C = C2; a = a2; b = b2; }
  const t = new THREE.DataTexture(liv[0]!.data, w, h, THREE.RGBAFormat); t.mipmaps = liv as unknown as THREE.DataTexture['mipmaps']; t.generateMipmaps = false; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 2; t.needsUpdate = true; return t;
}
const media = (v: Float32Array): number => { let n = 0; for (const x of v) if (x > 0.5) n++; return n / v.length; };
/** Metà sinistra: foglie tonde; metà destra: rametti di aghi. */
export function tramaFoglie(): THREE.DataTexture {
  const R = 256, rnd = casuale(91); return trama(R * 2, R, (metti) => {
    for (let i = 0; i < 300; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 112, cx = 128 + Math.cos(a) * d, cy = 128 + Math.sin(a) * d, g = rnd() * 3.14, lu = 6.4 + rnd() * 3.8, la = lu * (0.6 + rnd() * 0.22), l = 0.7 + rnd() * 0.6, ux = Math.cos(g), uy = Math.sin(g); for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) { const px = Math.round(cx) + x, py = Math.round(cy) + y; if (px < 1 || py < 1 || px > R - 2 || py > R - 2) continue; const u = x * ux + y * uy, v = -x * uy + y * ux, r = Math.hypot(u / lu, v / (la * (1 - 0.25 * (u / lu)))); metti(px, py, 0, Math.min(1, Math.max(0, (1 - r) * la)), l * (0.92 + 0.12 * (v / la))); } }
    for (let i = 0; i < 44; i++) { const x0 = R * 1.5 + (rnd() - 0.5) * 170, y0 = 26 + rnd() * 204, g = (rnd() - 0.5) * 0.7 + (rnd() < 0.5 ? 0 : 3.14), L = 30 + rnd() * 20, l = 0.7 + rnd() * 0.5; for (let t = 0; t < L; t += 1.4) for (const s of [-1, 1]) { const px = x0 + Math.cos(g) * t, py = y0 + Math.sin(g) * t - t * t * 0.005, e = g + s, la = (1 - t / L) * 10 + 3; for (let q = 0; q < la; q += 0.5) { const X = Math.round(px + Math.cos(e) * q), Y = Math.round(py + Math.sin(e) * q); if (X < R + 2 || X > R * 2 - 3 || Y < 2 || Y > R - 3) continue; metti(X, Y, 0, 1, l * (0.8 + 0.3 * (q / la))); } } } });
}
/** Ciuffo d'erba: lame sottili che si aprono verso l'alto, qualcuna con la spiga. */
export function tramaErba(): THREE.DataTexture {
  const W = 128, H = 64, rnd = casuale(17); return trama(W, H, (metti) => { for (let i = 0; i < 46; i++) { const x0 = 10 + rnd() * 108, alto = 26 + rnd() * 35, piega = (rnd() - 0.5) * 34, l = 0.75 + rnd() * 0.5, sp = 0.9 + rnd() * 1.1, spiga = rnd() < 0.3; for (let y = 0; y < alto; y += 0.5) { const t = y / alto, x = x0 + piega * t * t, r = spiga && t > 0.78 ? 1.9 * Math.sin(((t - 0.78) / 0.22) * 3.14) + 0.4 : sp * (1 - t * 0.85); for (let k = -3; k <= 3; k++) { const X = Math.round(x + k), c = Math.min(1, Math.max(0, r + 0.5 - Math.abs(X - x))); if (X > 0 && X < W - 1) metti(X, Math.min(H - 2, Math.round(y)), 0, c, l * (spiga && t > 0.78 ? 1.25 : 0.86 + 0.2 * t)); } } } });
}
