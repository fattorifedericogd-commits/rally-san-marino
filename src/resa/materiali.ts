import * as THREE from 'three';
import { UsoSuolo } from '../nucleo/paesaggio';
import { PALETTE } from './palette';

/** Valori condivisi da tutti i materiali, aggiornati una volta per fotogramma. */
export const comuni = {
  uTempo: { value: 0 }, /** posizione dell'auto nel mondo */ uAuto: { value: new THREE.Vector3(0, -1e3, 0) },
  /** auto sullo schermo (pixel), distanza dalla camera e raggio: chi la copre viene retinato */ uVelo: { value: new THREE.Vector4(0, 0, 0, 1) },
  uUso: { value: null as THREE.DataTexture | null }, uUsoR: { value: new THREE.Vector4() }, uTinte: { value: PALETTE.uso.flat().map((c) => new THREE.Color(c)) }, uBordo: { value: new THREE.Color(PALETTE.bordo) }, uPietra: { value: new THREE.Color(PALETTE.uso[8][0]) },
};
export function preparaUso(u: UsoSuolo): void {
  const t = new THREE.DataTexture(u.mappa, u.colonne, u.righe, THREE.RGFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.needsUpdate = true; comuni.uUso.value = t; comuni.uUsoR.value.set(u.x0, u.z0, u.colonne, u.righe);
}
type Pezzi = { vComune?: string; vInizio?: string; vFine?: string; fComune?: string; fTaglio?: string; fColore?: string; fNormale?: string };
/** Innesta frammenti GLSL in un materiale di Three.js. */
export function innesta<M extends THREE.Material>(m: M, p: Pezzi, uniformi: Record<string, THREE.IUniform> = {}): M {
  const prima = m.onBeforeCompile.bind(m), chiave = m.customProgramCacheKey(), firma = JSON.stringify(p);
  m.onBeforeCompile = (s, r) => {
    prima(s, r); Object.assign(s.uniforms, comuni, uniformi); const v = (a: string, b?: string): void => { if (b) s.vertexShader = s.vertexShader.replace(a, `${a}\n${b}`); }, f = (a: string, b?: string): void => { if (b) s.fragmentShader = s.fragmentShader.replace(a, `${a}\n${b}`); };
    v('#include <common>', p.vComune); v('#include <begin_vertex>', p.vInizio); v('#include <project_vertex>', p.vFine); f('#include <common>', p.fComune); f('#include <clipping_planes_fragment>', p.fTaglio); f('#include <color_fragment>', p.fColore); f('#include <normal_fragment_begin>', p.fNormale);
  };
  m.customProgramCacheKey = () => chiave + firma; return m;
}
export const retinato = <M extends THREE.Material>(m: M): M => innesta(m, {
  vComune: 'varying float vProf;', vFine: 'vProf = -mvPosition.z;',
  fComune: `uniform vec4 uVelo; varying float vProf;
float soglia4(vec2 p) { ivec2 i = ivec2(mod(p, 4.0)); int k = i.x + i.y * 4; float t[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (t[k] + .5) / 16.; }`,
  fTaglio: 'if (vProf < uVelo.z - 2.5) { float d = distance(gl_FragCoord.xy, uVelo.xy) / uVelo.w / (1. + 1.8 * (1. - smoothstep(.3, .7, vProf / uVelo.z))); if (soglia4(gl_FragCoord.xy) > smoothstep(.55, 1.25, d) + .05) discard; }',
});
export const RUMORE = `float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float rum(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;
/** Colore del suolo in un punto: confini netti tra gli appezzamenti, solchi, filari, macchie d'erba. */
const SUOLO = `${RUMORE}
uniform sampler2D uUso; uniform vec4 uUsoR; uniform vec3 uTinte[30]; uniform vec3 uBordo, uPietra;
vec3 suolo(vec2 p) {
  vec2 g = (p - uUsoR.xy) / ${UsoSuolo.CELLA}. - .5 + (vec2(rum(p * .5), rum(p * .5 + 91.)) - .5) * .22, b = floor(g), f = g - b; vec4 w = vec4((1. - f.x) * (1. - f.y), f.x * (1. - f.y), (1. - f.x) * f.y, f.x * f.y);
  ivec2 lim = ivec2(uUsoR.zw) - 1; vec2 t[4]; for (int i = 0; i < 4; i++) t[i] = floor(texelFetch(uUso, clamp(ivec2(b) + ivec2(i & 1, i >> 1), ivec2(0), lim), 0).rg * 255. + .5);
  float m = -1.; vec2 s = t[0]; for (int i = 0; i < 4; i++) { float q = 0.; for (int j = 0; j < 4; j++) if (t[j] == t[i]) q += w[j]; if (q > m) { m = q; s = t[i]; } }
  int c = int(s.x); float a = s.y / 255. * 3.14159265, passo = fwidth(p.x) + fwidth(p.y), fine = 1. - smoothstep(.25, 1.1, passo); vec2 u = vec2(cos(a), sin(a)); float tr = dot(p, vec2(-u.y, u.x)), lg = dot(p, u);
  vec3 k0 = uTinte[c * 3], k1 = uTinte[c * 3 + 1], k2 = uTinte[c * 3 + 2]; float n = rum(p * .045) * .65 + rum(p * .17) * .35, aa = max(passo * .12, .015);
  if (c == 1) { float h = h21(vec2(s.y, 3.)); vec3 k = h < .45 ? k0 : h < .72 ? k1 : k2; float sol = sin(tr * 3.6); k *= 1. + .075 * smoothstep(-.35, .35, sol) * fine - .03; k *= 1. + .1 * (smoothstep(.52, .56, n) - .5); return k; }
  if (c == 2) { float r = abs(fract(tr / 2.8 + .5) - .5) * 2.8; return mix(k2 * .9, mix(k0, k1, step(.5, n)), smoothstep(.45, .5 + aa, r) * fine + (1. - fine) * .7); }
  if (c == 9) return k0 * (1. + .07 * (smoothstep(.5, .53, rum(p * .12)) - .5)) * (1. - .06 * step(.62, rum(p * .5 + 20.)));
  if (c == 6) return mix(k0, k1, smoothstep(.55, .57, rum(p * .3)));
  float q1 = smoothstep(.54 - aa, .54 + aa, n), q2 = smoothstep(.6 - aa, .6 + aa, rum(p * .062 + 40.)); vec3 k = mix(mix(k0, k1, q1), k2, q2);
  if (c == 3) k = mix(k, vec3(.42, .16, .035), smoothstep(.7, .74, rum(p * 2.3)) * .55 * fine);
  return k;
}`;
/** Terreno e margini: attributo `bordo` = distanza dalla carreggiata più vicina. `lontano` colora anche la roccia nelle pareti. */
export function matSuolo(opz: THREE.MeshLambertMaterialParameters, lontano = false, uniformi: Record<string, THREE.IUniform> = {}, margine = false): THREE.MeshLambertMaterial {
  return suoloBase(opz, lontano, margine, uniformi);
}
function suoloBase(opz: THREE.MeshLambertMaterialParameters, lontano: boolean, margine: boolean, uniformi: Record<string, THREE.IUniform>): THREE.MeshLambertMaterial {
  return innesta(new THREE.MeshLambertMaterial(opz), {
    vComune: `${lontano ? '' : 'attribute float bordo; varying float vBordo;'} varying vec3 vMondo; varying vec3 vNm;`, vInizio: `vMondo = position; vNm = normal; ${lontano ? '' : 'vBordo = bordo;'}`,
    fComune: `${lontano ? 'uniform vec3 uForo;' : 'varying float vBordo;'} varying vec3 vMondo; varying vec3 vNm;\n${SUOLO}`, fTaglio: lontano ? 'if (max(abs(vMondo.x - uForo.x), abs(vMondo.z - uForo.y)) < uForo.z) discard;' : margine ? 'if (vBordo < -.3) discard;' : '',
    fColore: `diffuseColor.rgb = suolo(vMondo.xz); float ripido = 1. - normalize(vNm).y;
    ${lontano ? 'float tr = dot(vMondo.xz, vec2(.47, .88)), cr = rum(vec2(tr * .16, vMondo.y * .022)), fe = rum(vec2(tr * .42 + 9., vMondo.y * .05)), ve = rum(vec2(tr * .03, vMondo.y * .045) + 7.) * .62 + rum(vec2(tr * .11, vMondo.y * .13)) * .38; vec3 ro = uPietra * vec3(1.12, 1.03, .92) * (.8 + .34 * smoothstep(.42, .5, cr)) * (1. - .3 * smoothstep(.3, .24, fe)); ro = mix(ro, uPietra * vec3(1.04, .9, .72), .5 * smoothstep(.6, .66, rum(vec2(tr * .05, vMondo.y * .09)))); ro = mix(ro, vec3(.085, .115, .035) * (.8 + .5 * fe), smoothstep(.555, .585, ve + (rum(vec2(tr * .55, vMondo.y * .5)) - .5) * .13)); diffuseColor.rgb = mix(diffuseColor.rgb, ro, smoothstep(.34, .4, ripido + (rum(vMondo.xz * .05) - .5) * .16));' : `float gh = .38 + (rum(vMondo.xz * 1.7) - .5) * .5, ga = max(fwidth(vBordo), .02); diffuseColor.rgb = mix(uBordo * (.94 + .12 * step(.5, rum(vMondo.xz * 2.3))), diffuseColor.rgb, smoothstep(gh - ga, gh + ga, vBordo));`}`,
  }, uniformi);
}
/** Carreggiata: tinta piana, bordo netto, strisce solo dove esistono davvero. `corsia` = distanza dall'asse e progressiva, `dati` = semilarghezza, striscia a sinistra, striscia a destra, 1 sterrato / -1 mezzeria tratteggiata / -2 continua. */
export const matStrada = (livello: number): THREE.MeshLambertMaterial => innesta(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -livello * 1.5, polygonOffsetUnits: -livello * 60 }), {
  vComune: 'attribute vec2 corsia; attribute vec4 dati; varying float vCorsia; varying float vLungo; varying vec4 vDati; varying vec2 vPianta;', vInizio: 'vCorsia = corsia.x; vLungo = corsia.y; vDati = dati; vPianta = position.xz;',
  fComune: `varying float vCorsia; varying float vLungo; varying vec4 vDati; varying vec2 vPianta;\n${RUMORE}`,
  fTaglio: 'float orlo = vDati.x - abs(vCorsia); if (vDati.w > .5 && orlo < .1 + rum(vPianta * 1.6) * .4) discard;',
  fColore: `float ap = max(fwidth(vCorsia), .01), mac = rum(vPianta * .09) * .7 + rum(vPianta * .4) * .3; diffuseColor.rgb *= 1. + .05 * (smoothstep(.5, .53, mac) - .5);
  if (vDati.w > .5) { float r = abs(abs(vCorsia) - .72); diffuseColor.rgb *= mix(.9, 1.03, smoothstep(.24, .34, r + (rum(vPianta * 1.2) - .5) * .2)); }
  float lin = smoothstep(.2 - ap, .2 + ap, orlo) * (1. - smoothstep(.34 - ap, .34 + ap, orlo)) * step(.5, vCorsia < 0. ? vDati.y : vDati.z); if (vDati.w < -.5) { float tg = vDati.w < -1.5 ? 1. : step(mod(vLungo, 7.5), 3.); lin = max(lin, (1. - smoothstep(.07 - ap, .07 + ap, abs(vCorsia))) * tg); } diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${new THREE.Color(PALETTE.linea).toArray().map((v) => v.toFixed(3)).join(',')}), lin * .92);`,
});
/** Fogliame: normali sferiche valide da entrambi i lati, lieve movimento del vento. */
export const matFoglie = (): THREE.MeshLambertMaterial => { const m = retinato(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); return innesta(m, {
  vComune: 'uniform float uTempo;', vInizio: `#ifdef USE_INSTANCING
  if (abs(color.r - color.b) > .02) vColor.rgb = color; // il tronco non prende la tinta della chioma
  vec3 pi = instanceMatrix[3].xyz; float am = position.y * position.y; transformed.xz += vec2(sin(uTempo * 1.3 + pi.x * .25 + position.y * 2.), cos(uTempo * 1.1 + pi.z * .2)) * .018 * am;
  #endif`, fNormale: 'normal = normalize(vNormal);' }); };
/** Erba: ciuffi che prendono il colore del suolo sotto di loro. */
export const matErba = (): THREE.MeshLambertMaterial => innesta(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
  vComune: 'uniform float uTempo; uniform vec3 uAuto; varying vec3 vBase; varying float vAlt;',
  vInizio: `vBase = instanceMatrix[3].xyz; vAlt = position.y; float vn = sin(uTempo * 2.1 + vBase.x * .5 + vBase.z * .35) + .4 * sin(uTempo * 5. + vBase.x); transformed.xz += vec2(vn, vn * .5) * .16 * position.y * position.y; vec2 da = vBase.xz - uAuto.xz; float pr = 1. - smoothstep(.8, 2.2, length(da)); transformed.y *= 1. - pr * .75;`,
  fComune: `varying vec3 vBase; varying float vAlt;\n${SUOLO}`, fColore: 'float hh = h21(floor(vBase.xz * 7.)); vec3 kk = suolo(vBase.xz); diffuseColor.rgb = kk * mix(.9, 1.22, vAlt) * (.93 + .14 * hh); if (hh > .98 && vAlt > .55) diffuseColor.rgb = mix(vec3(.95, .62, .12), vec3(.9, .84, .7), step(.992, hh));',
  fNormale: 'normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);',
});
/** Muri degli edifici: finestre, persiane e zoccolo ricavati dalle misure della facciata. `muro` = distanza lungo il muro, quota, lunghezza, altezza. */
export const matCase = (): THREE.MeshLambertMaterial => innesta(retinato(new THREE.MeshLambertMaterial({ vertexColors: true })), {
  vComune: 'attribute vec4 muro; attribute vec3 stile; varying vec4 vMuro; varying vec3 vStile;', vInizio: 'vMuro = muro; vStile = stile;',
  fComune: `varying vec4 vMuro; varying vec3 vStile;\n${RUMORE}`,
  fColore: `if (vMuro.w > 0.) { float na = floor(max(vMuro.z - 1., 0.) / 3.1), np = max(1., floor(vMuro.w / 2.9)), hp = vMuro.w / np; vec2 px = vec2(fwidth(vMuro.x), fwidth(vMuro.y)); float vis = 1. - smoothstep(.25, .7, max(px.x, px.y));
    if (vStile.y > .5) { float co = floor(vMuro.y / .34), lu = .55 + .5 * h21(vec2(co, 3.)), sx = vMuro.x / lu + h21(vec2(co, 7.)), cn = h21(vec2(floor(sx), co)), vf = 1. - smoothstep(.08, .3, max(px.x, px.y)); vec2 g = vec2(fract(sx) * lu, fract(vMuro.y / .34) * .34); float giunto = min(min(g.x, lu - g.x), min(g.y, .34 - g.y)); diffuseColor.rgb *= 1. + vf * ((cn - .5) * .26 - .2 * (1. - smoothstep(.0, .03, giunto))); }
    if (vMuro.y < .55) diffuseColor.rgb *= .82; else if (vMuro.y > vMuro.w - .22) diffuseColor.rgb *= 1.07;
    if (na > 0. && vMuro.w > 2.4) { float lc = vMuro.z / na, ci = floor(vMuro.x / lc), pi = floor(vMuro.y / hp); vec2 q = vec2(vMuro.x - (ci + .5) * lc, vMuro.y - pi * hp - 1.5); float es = h21(vec2(ci + vStile.z * 17., pi + floor(vMuro.z * 3.)));
      if (es > .16) { bool porta = pi < .5 && es > .84; vec2 m = porta ? vec2(.55, 1.1) : vec2(.46, .66); if (porta) q.y += .42; vec2 d = abs(q) - m, a = max(px, vec2(.004)); float fi = (1. - smoothstep(-a.x, a.x, d.x)) * (1. - smoothstep(-a.y, a.y, d.y));
        float pe = porta ? 0. : (1. - smoothstep(-a.x, a.x, abs(abs(q.x) - m.x - .24) - .2)) * (1. - smoothstep(-a.y, a.y, d.y)) * step(.3, vStile.z); vec3 kp = vStile.x < .5 ? vec3(.08, .147, .086) : vStile.x < 1.5 ? vec3(.195, .07, .034) : vec3(.25, .27, .235), kv = es > .72 && !porta ? vec3(1.5, .82, .33) : porta ? vec3(.12, .06, .035) : vec3(.075, .085, .115);
        diffuseColor.rgb = mix(diffuseColor.rgb, kp, pe * vis); diffuseColor.rgb = mix(diffuseColor.rgb, kv, fi * vis); } } }
  else if (vMuro.w < -.5) { float te = sin(vMuro.x * 9.); diffuseColor.rgb *= 1. + .07 * te * (1. - smoothstep(.1, .35, fwidth(vMuro.x))); }`,
});
