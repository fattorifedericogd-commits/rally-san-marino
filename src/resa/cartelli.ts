/** Segnaletica verticale: cartelli veri riconosciuti nelle foto Mapillary (strumenti/cartelli.py), disegnati da zero nelle forme del codice della strada. Una sola immagine per tutto il gioco. */
import * as THREE from 'three';
import type { Palo } from '../nucleo/dettagli';
import type { Costruttore } from './costruttore';

type C = CanvasRenderingContext2D; type P = [number, number][];
const ROSSO = '#c4282c', BLU = '#1f5fae', BIANCO = '#f7f4ec', NERO = '#23242a', GIALLO = '#f0b323';
const forma = (c: C, p: P, col: string): void => { c.fillStyle = col; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
const tondo = (c: C, r: number, col: string, x = 64, y = 64): void => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
const linea = (c: C, p: P, w: number, col: string): void => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'miter'; c.lineCap = 'butt'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const testo = (c: C, s: string, h: number, x: number, y: number, col: string, max = 90): void => { c.font = `700 ${h}px "Helvetica Neue", Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, x, y, max); };
const divieto = (c: C, fondo = BIANCO): void => { tondo(c, 62, ROSSO); tondo(c, 47, fondo); }, obbligo = (c: C): void => { tondo(c, 62, BIANCO); tondo(c, 58, BLU); };
/** Freccia lunga `l`, centrata, che punta a `g` gradi (0 in alto, orario). */
const freccia = (c: C, g: number, col = BIANCO, x = 64, y = 64, l = 76, w = 15): void => { c.save(); c.translate(x, y); c.rotate((g * Math.PI) / 180); forma(c, [[-w / 2, l / 2], [-w / 2, -l / 2 + w * 1.5], [-w * 1.5, -l / 2 + w * 1.5], [0, -l / 2 - 3], [w * 1.5, -l / 2 + w * 1.5], [w / 2, -l / 2 + w * 1.5], [w / 2, l / 2]], col); c.restore(); };
const pericolo = (c: C, dentro: (c: C) => void, fondo = BIANCO): void => { forma(c, [[64, 6], [126, 116], [2, 116]], ROSSO); forma(c, [[64, 30], [106, 104], [22, 104]], fondo); dentro(c); };
const quadro = (c: C, col = BLU): void => { c.fillStyle = BIANCO; c.fillRect(3, 3, 122, 122); c.fillStyle = col; c.fillRect(8, 8, 112, 112); };
const rombo = (c: C): void => { forma(c, [[64, 2], [126, 64], [64, 126], [2, 64]], BIANCO); forma(c, [[64, 24], [104, 64], [64, 104], [24, 64]], GIALLO); };
/** Pedone che cammina, alto `h`, con i piedi in (x, y). */
const pedone = (c: C, x: number, y: number, h: number, col: string, verso = 1): void => { c.save(); c.translate(x, y); c.scale((h / 100) * verso, h / 100); tondo(c, 9, col, 2, -90); linea(c, [[0, -78], [-2, -42]], 17, col); linea(c, [[-2, -45], [12, -24], [18, 0]], 10, col); linea(c, [[-3, -45], [-9, -22], [-22, -2]], 10, col); linea(c, [[2, -74], [17, -56], [25, -48]], 7, col); linea(c, [[-3, -74], [-16, -58], [-18, -44]], 7, col); c.restore(); };
const auto = (c: C, x: number, y: number, s: number, col: string): void => { c.save(); c.translate(x, y); c.scale(s, s); forma(c, [[-15, 8], [-15, -2], [-11, -4], [-7, -13], [7, -13], [11, -4], [15, -2], [15, 8]], col); c.fillStyle = BIANCO; c.fillRect(-6, -10, 12, 6); tondo(c, 2.4, BIANCO, -10, 2); tondo(c, 2.4, BIANCO, 10, 2); c.fillStyle = col; c.fillRect(-13, 8, 6, 5); c.fillRect(7, 8, 6, 5); c.restore(); };
const giro = (c: C, col: string, x: number, y: number, r: number, w: number): void => { for (let i = 0; i < 3; i++) { const a = (i * 2 * Math.PI) / 3 - 0.3; c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, a, a - 1.25, true); c.stroke(); c.save(); c.translate(x + Math.cos(a - 1.25) * r, y + Math.sin(a - 1.25) * r); c.rotate(a - 1.25); forma(c, [[-w * 1.15, 2], [w * 1.15, 2], [0, -w * 1.7]], col); c.restore(); } };
const curva = (c: C, s: number): void => { const x = (v: number): number => 64 + v * s; linea(c, [[x(12), 100], [x(12), 78], [x(5), 66], [x(-7), 61]], 10, NERO); forma(c, [[x(-6), 51], [x(-6), 71], [x(-21), 60]], NERO); };
const curve = (c: C, s: number): void => { const x = (v: number): number => 64 + v * s; linea(c, [[x(10), 101], [x(10), 86], [x(-8), 76], [x(-8), 62]], 9, NERO); forma(c, [[x(-18), 64], [x(2), 64], [x(-8), 47]], NERO); };
const incrocio = (c: C, lati: number[]): void => { linea(c, [[64, 100], [64, 62]], 13, NERO); forma(c, [[53, 64], [75, 64], [64, 45]], NERO); for (const s of lati) linea(c, [[64, 82], [64 + s * 19, 82]], 6, NERO); };
const LIMITE = (n: number) => (c: C): void => { divieto(c); testo(c, String(n), 58, 64, 68, NERO, 74); }, CURVA = (s: number) => (c: C): void => { c.fillStyle = GIALLO; c.fillRect(2, 2, 124, 124); const x = (v: number): number => 64 + v * s; forma(c, [[x(-46), 6], [x(-6), 6], [x(46), 64], [x(-6), 122], [x(-46), 122], [x(6), 64]], '#b3262b'); };
export const DISEGNI: Record<string, (c: C) => void> = {
  precedenza: (c) => { forma(c, [[2, 12], [126, 12], [64, 120]], ROSSO); forma(c, [[26, 26], [102, 26], [64, 92]], BIANCO); },
  stop: (c) => { const o = (r: number): P => Array.from({ length: 8 }, (_, i) => [64 + Math.cos(0.3927 + (i * Math.PI) / 4) * r, 64 + Math.sin(0.3927 + (i * Math.PI) / 4) * r]); forma(c, o(66), BIANCO); forma(c, o(61), ROSSO); testo(c, 'STOP', 44, 64, 67, BIANCO, 100); },
  vietato: (c) => { tondo(c, 62, BIANCO); tondo(c, 59, ROSSO); c.fillStyle = BIANCO; c.fillRect(16, 53, 96, 22); }, sosta: (c) => { divieto(c, BLU); linea(c, [[30, 30], [98, 98]], 13, ROSSO); }, fermata: (c) => { divieto(c, BLU); linea(c, [[30, 30], [98, 98]], 12, ROSSO); linea(c, [[98, 30], [30, 98]], 12, ROSSO); },
  diritto: rombo, fine_diritto: (c) => { rombo(c); linea(c, [[36, 92], [92, 36]], 9, NERO); }, rotatoria: (c) => { obbligo(c); giro(c, BIANCO, 64, 64, 33, 12); },
  avanti: (c) => { obbligo(c); freccia(c, 0); }, destra: (c) => { obbligo(c); freccia(c, 90); }, sinistra: (c) => { obbligo(c); freccia(c, -90); }, passa_destra: (c) => { obbligo(c); freccia(c, 135); }, passa_sinistra: (c) => { obbligo(c); freccia(c, -135); },
  passa_lati: (c) => { obbligo(c); freccia(c, 142, BIANCO, 83, 70, 56, 13); freccia(c, -142, BIANCO, 45, 70, 56, 13); }, avanti_destra: (c) => { obbligo(c); freccia(c, 0, BIANCO, 48, 62, 78, 13); freccia(c, 90, BIANCO, 74, 72, 50, 13); }, avanti_sinistra: (c) => { obbligo(c); freccia(c, 0, BIANCO, 80, 62, 78, 13); freccia(c, -90, BIANCO, 54, 72, 50, 13); },
  limite_10: LIMITE(10), limite_30: LIMITE(30), limite_40: LIMITE(40), limite_50: LIMITE(50), limite_70: LIMITE(70), sorpasso: (c) => { divieto(c); auto(c, 45, 66, 1.05, ROSSO); auto(c, 83, 66, 1.05, NERO); }, divieto: (c) => divieto(c),
  camion: (c) => { divieto(c); c.fillStyle = NERO; c.fillRect(50, 46, 46, 28); forma(c, [[46, 74], [28, 74], [28, 62], [34, 52], [46, 52]], NERO); tondo(c, 6, NERO, 38, 78); tondo(c, 6, NERO, 78, 78); tondo(c, 6, NERO, 90, 78); }, pedoni: (c) => { obbligo(c); pedone(c, 64, 108, 88, BIANCO); },
  strisce: (c) => { quadro(c); forma(c, [[64, 18], [112, 110], [16, 110]], BIANCO); for (let i = 0; i < 4; i++) { const a = 30 + i * 19; forma(c, [[a, 106], [a + 11, 106], [a + 9 - i * 1.5, 92], [a + 3 - i * 1.5, 92]], NERO); } pedone(c, 62, 98, 60, NERO, -1); }, parcheggio: (c) => { quadro(c); testo(c, 'P', 104, 64, 70, BIANCO); }, cieca: (c) => { quadro(c); c.fillStyle = BIANCO; c.fillRect(55, 40, 18, 74); c.fillStyle = ROSSO; c.fillRect(30, 24, 68, 20); }, unico: (c) => { quadro(c); freccia(c, 0, BIANCO, 64, 66, 92, 20); },
  p_incrocio: (c) => pericolo(c, (q) => incrocio(q, [-1, 1])), p_destra: (c) => pericolo(c, (q) => incrocio(q, [1])), p_sinistra: (c) => pericolo(c, (q) => incrocio(q, [-1])), p_curva_sx: (c) => pericolo(c, (q) => curva(q, 1)), p_curva_dx: (c) => pericolo(c, (q) => curva(q, -1)), p_curve_sx: (c) => pericolo(c, (q) => curve(q, 1)), p_curve_dx: (c) => pericolo(c, (q) => curve(q, -1)),
  p_strisce: (c) => pericolo(c, (q) => { for (let i = 0; i < 4; i++) { q.fillStyle = NERO; q.fillRect(36 + i * 16, 92, 8, 10); } pedone(q, 63, 97, 52, NERO, -1); }), p_dissestata: (c) => pericolo(c, (q) => { q.fillStyle = NERO; q.fillRect(38, 92, 52, 7); tondo(q, 9, NERO, 52, 92); tondo(q, 9, NERO, 76, 92); }, GIALLO), p_dosso: (c) => pericolo(c, (q) => { forma(q, [[34, 98], [46, 95], [56, 84], [72, 84], [82, 95], [94, 98]], NERO); }),
  p_animali: (c) => pericolo(c, (q) => { linea(q, [[48, 72], [72, 84]], 11, NERO); linea(q, [[49, 72], [43, 60]], 6, NERO); linea(q, [[44, 60], [35, 63]], 6, NERO); linea(q, [[43, 60], [48, 48], [54, 46]], 2.5, NERO); linea(q, [[50, 76], [38, 82], [34, 90]], 4, NERO); linea(q, [[72, 84], [82, 92], [92, 100]], 4.5, NERO); linea(q, [[70, 84], [76, 98]], 4, NERO); }), p_rotatoria: (c) => pericolo(c, (q) => giro(q, NERO, 64, 80, 15, 6)), p_semaforo: (c) => pericolo(c, (q) => { tondo(q, 8, ROSSO, 64, 56); tondo(q, 8, GIALLO, 64, 75); tondo(q, 8, '#2f9a55', 64, 94); }),
  p_scivolosa: (c) => pericolo(c, (q) => { auto(q, 64, 66, 0.9, NERO); for (const s of [-9, 9]) linea(q, [[64 + s, 80], [68 + s, 86], [60 + s, 93], [65 + s, 101]], 4, NERO); }), p_strettoia: (c) => pericolo(c, (q) => { linea(q, [[46, 101], [46, 86], [56, 76], [56, 58]], 6, NERO); linea(q, [[82, 101], [82, 86], [72, 76], [72, 58]], 6, NERO); }), p_discesa: (c) => pericolo(c, (q) => forma(q, [[34, 82], [94, 100], [34, 100]], NERO)), p_bambini: (c) => pericolo(c, (q) => { pedone(q, 54, 101, 40, NERO, -1); pedone(q, 77, 101, 36, NERO, -1); }),
  curva_dx: CURVA(1), curva_sx: CURVA(-1),
};
const NOMI = Object.keys(DISEGNI), LATI = 8, CELLA = 128;
/** Tutti i cartelli in una griglia di 8 per 8. */
export function matCartelli(): THREE.MeshLambertMaterial {
  const im = document.createElement('canvas'); im.width = im.height = LATI * CELLA; const c = im.getContext('2d')!;
  NOMI.forEach((n, i) => { c.save(); c.translate((i % LATI) * CELLA, Math.floor(i / LATI) * CELLA); c.beginPath(); c.rect(0, 0, CELLA, CELLA); c.clip(); DISEGNI[n]!(c); c.restore(); });
  const t = new THREE.CanvasTexture(im); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide });
}
const LARGO = (c: string): number => (c.startsWith('p_') || c === 'precedenza' ? 0.9 : c === 'stop' ? 0.82 : c.startsWith('curva') || c === 'diritto' || c === 'fine_diritto' ? 0.66 : 0.6);
/** Pali nell'arredo, facce in una sola maglia per settore. Il retro è una lastra grigia appena più piccola. */
export function cartelli(pali: Palo[], o: Costruttore, mat: THREE.Material): THREE.Mesh | null {
  if (!pali.length) return null; const v: number[] = [], uv: number[] = [], nn: number[] = [];
  for (const p of pali) {
    const basso = p.codici.some((c) => c.startsWith('curva') || (p.isola && c.startsWith('passa'))), misure = p.codici.map(LARGO), alto = (basso ? 0.75 : 1.95) + misure.reduce((a, b) => a + b + 0.05, 0); let y = alto; o.posa(p.x, p.y, p.z, p.ax, p.az).cilindro(0, 0, 0, 0.03, alto - 0.05, 0x9a9ea6, 5);
    p.codici.forEach((c, k) => {
      const i = NOMI.indexOf(c), l = misure[k]!, m = l / 2, U = (i % LATI) / LATI, V = 1 - Math.floor(i / LATI) / LATI, d = 1 / LATI, e = 0.4 / (LATI * CELLA); if (i < 0) return; y -= l;
      const q = (a: number, b: number): number[] => o.punto(0.062, y + b * l, -a * m); // chi guarda il cartello ha la sua destra a -v
      const A = q(-1, 0), B = q(1, 0), D = q(1, 1), E = q(-1, 1); for (const [w, s, t] of [[A, 0, 0], [B, 1, 0], [D, 1, 1], [A, 0, 0], [D, 1, 1], [E, 0, 1]] as [number[], number, number][]) { v.push(...w); uv.push(U + (s ? d - e : e), V - (t ? e : d - e)); nn.push(p.ax, 0, p.az); }
      const f = y + m, R = m * 0.95, tri = c.startsWith('p_') ? [[-R, f - m * 0.78], [R, f - m * 0.78], [0, f + m * 0.88]] : c === 'precedenza' ? [[-R, f + m * 0.78], [0, f - m * 0.84], [R, f + m * 0.78]] : c.endsWith('diritto') ? [[0, f - R], [R, f], [0, f + R], [-R, f]] : c.startsWith('curva') || ['strisce', 'parcheggio', 'cieca', 'unico'].includes(c) ? [[-R, f - R], [R, f - R], [R, f + R], [-R, f + R]] : Array.from({ length: 8 }, (_, j) => [Math.cos(0.3927 + (j * Math.PI) / 4) * R, f + Math.sin(0.3927 + (j * Math.PI) / 4) * R]);
      o.lastra(tri as P, 0.036, 0xa4a7ab, 0.012); y -= 0.05;
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}
