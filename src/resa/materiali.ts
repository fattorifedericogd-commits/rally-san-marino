import * as THREE from 'three';
import { UsoSuolo } from '../nucleo/paesaggio';
import { PALETTE } from './palette';
import { tramaErba, tramaFoglie } from './trame';

/** Valori condivisi da tutti i materiali, aggiornati una volta per fotogramma. */
export const comuni = {
  uTempo: { value: 0 }, /** posizione dell'auto nel mondo */ uAuto: { value: new THREE.Vector3(0, -1e3, 0) },
  /** auto sullo schermo (pixel), distanza dalla camera e raggio: chi la copre viene retinato */ uVelo: { value: new THREE.Vector4(0, 0, 0, 1) },
  uUso: { value: null as THREE.DataTexture | null }, uUsoR: { value: new THREE.Vector4() }, uTinte: { value: PALETTE.uso.flat().map((c) => new THREE.Color(c)) }, uBordo: { value: new THREE.Color(PALETTE.bordo) }, uPietra: { value: new THREE.Color(PALETTE.uso[8][0]) },
};
export function preparaUso(u: UsoSuolo): void {
  const t = new THREE.DataTexture(u.mappa, u.colonne, u.righe, THREE.RGFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.needsUpdate = true; comuni.uUso.value = t; comuni.uUsoR.value.set(u.x0, u.z0, u.colonne, u.righe);
}
const FOGLIE = tramaFoglie(), ERBA = tramaErba();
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
const VENTO = `#ifdef USE_INSTANCING
  vec3 pi = instanceMatrix[3].xyz; float am = position.y * position.y; transformed.xz += vec2(sin(uTempo * 1.3 + pi.x * .25 + position.y * 2.), cos(uTempo * 1.1 + pi.z * .2)) * .018 * am;
  #endif`, RITAGLIO = 'vec4 fo = vec4(1.); if (vFoglia.x > -.5) { fo = texture2D(uFoglie, vFoglia); if (fo.a < .5) discard; }';
/** Fogliame: normali sferiche valide da entrambi i lati, foglie ritagliate, controluce caldo, lieve movimento del vento. */
export const matFoglie = (): THREE.MeshLambertMaterial => { const m = retinato(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); return innesta(m, {
  vComune: 'uniform float uTempo; attribute vec2 foglia; varying vec2 vFoglia; varying float vToni;', vInizio: `vFoglia = foglia; vToni = 0.;\n#ifdef USE_INSTANCING
  if (foglia.x < -1.5) vColor.rgb = color; else vToni = fract(sin(dot(floor(position.xyz * 9.) + instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 43758.5) - .5;
  #endif\n${VENTO}`, fComune: 'uniform sampler2D uFoglie; varying vec2 vFoglia; varying float vToni;', fTaglio: RITAGLIO, fColore: 'if (vFoglia.x > -1.5) { float lu = fo.r / .784; diffuseColor.rgb *= vFoglia.x > -.5 ? lu * 1.14 : .86; diffuseColor.r *= 1. + vToni * .16; diffuseColor.g *= 1. + vToni * .34 + (lu - 1.) * .25; }', fNormale: 'normal = normalize(vNormal);' }, { uFoglie: { value: FOGLIE } }); };
/** Ombre delle chiome con le foglie ritagliate, senza vento: la loro mappa si ridisegna solo ogni pochi metri. */
export const matFoglieOmbra = (): THREE.MeshDepthMaterial => innesta(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), { vComune: 'attribute vec2 foglia; varying vec2 vFoglia;', vInizio: 'vFoglia = foglia;', fComune: 'uniform sampler2D uFoglie; varying vec2 vFoglia;', fTaglio: RITAGLIO }, { uFoglie: { value: FOGLIE } });
/** Erba: ciuffi che prendono il colore del suolo sotto di loro. */
export const matErba = (): THREE.MeshLambertMaterial => innesta(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
  vComune: 'uniform float uTempo; uniform vec3 uAuto; attribute vec2 foglia; varying vec2 vFoglia; varying vec3 vBase; varying float vAlt;',
  vInizio: `vFoglia = foglia; vBase = instanceMatrix[3].xyz; vAlt = position.y; float vn = sin(uTempo * 2.1 + vBase.x * .5 + vBase.z * .35) + .4 * sin(uTempo * 5. + vBase.x); transformed.xz += vec2(vn, vn * .5) * .16 * position.y * position.y; vec2 da = vBase.xz - uAuto.xz; float pr = 1. - smoothstep(.8, 2.2, length(da)); transformed.y *= 1. - pr * .75; transformed *= 1. - smoothstep(48., 78., length(da));`,
  fComune: `uniform sampler2D uErba; varying vec2 vFoglia; varying vec3 vBase; varying float vAlt;\n${SUOLO}`, fTaglio: 'vec4 fo = texture2D(uErba, vFoglia); if (fo.a < .5) discard;',
  fColore: `float hh = h21(floor(vBase.xz * 7.)), ma = rum(vBase.xz * .11 + 13.); vec3 kk = suolo(vBase.xz), secca = vec3(.62, .43, .13); kk = mix(kk, secca, smoothstep(.45, .62, ma) * .7 * vAlt); diffuseColor.rgb = kk * mix(.98, 1.36, vAlt) * (fo.r / .784) * (.9 + .2 * hh);
  float fi = h21(floor(vBase.xz * 3.) + floor(vFoglia.x * 9.)); if (vAlt > .62 && fo.r > .86 && fi > .93 && ma < .5) diffuseColor.rgb = fi > .98 ? vec3(.80, .10, .05) : fi > .955 ? vec3(.95, .87, .72) : vec3(.95, .62, .12);`,
  fNormale: 'normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);',
}, { uErba: { value: ERBA } });
/** Muri di sostegno e mura: pietrame irregolare a corsi, `sasso` = 1 dove serve. */
export const matMuri = (): THREE.MeshLambertMaterial => innesta(retinato(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })), {
  vComune: 'attribute float sasso; varying float vSasso; varying vec3 vPos; varying vec3 vNm;', vInizio: 'vSasso = sasso; vPos = position; vNm = normal;', fComune: `varying float vSasso; varying vec3 vPos; varying vec3 vNm;\n${RUMORE}`,
  fColore: `if (vSasso > .5) { vec3 n = normalize(vNm); vec2 u = abs(n.y) > .7 ? vPos.xz : vec2(dot(vPos.xz, normalize(vec2(-n.z, n.x) + 1e-5)), vPos.y); u += (vec2(rum(u * 2.3), rum(u * 2.3 + 40.)) - .5) * .12; float r = floor(u.y / .27), lu = .3 + .45 * h21(vec2(r, 5.)), sx = u.x / lu + h21(vec2(r, 9.)) * 7., cn = h21(vec2(floor(sx), r)), pm = max(fwidth(u.x), fwidth(u.y)), f = 1. - smoothstep(.05, .2, pm); vec2 g = vec2(fract(sx) * lu, fract(u.y / .27) * .27); float gi = min(min(g.x, lu - g.x), min(g.y, .27 - g.y));
    diffuseColor.rgb *= 1. + f * ((cn - .5) * .5 - .42 * (1. - smoothstep(.0, .035, gi))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .19, .07), .5 * smoothstep(.55, .8, rum(u * vec2(.7, .35)))); }`,
});
/** Facciate. `muro` = distanza lungo il muro, quota dal piano terra, distanza dal centro della cella, larghezza della cella (negativa: -1 tegole, -2 ringhiera, -3 tenda).
 * `stile` = aperture per piano (una cifra in base 8 ciascuno), altezza di piano, altezza del muro, oscuranti + 4 × serramenti + 32 × muro + 256 se ad arcate, con il seme nei decimali. */
export const matCase = (): THREE.MeshLambertMaterial => innesta(retinato(new THREE.MeshLambertMaterial({ vertexColors: true })), {
  vComune: 'attribute vec4 muro; attribute vec4 stile; varying vec4 vMuro; flat varying vec4 vStile; varying vec3 vPos; varying vec3 vNm;', vInizio: 'vMuro = muro; vStile = stile; vPos = position; vNm = normal;',
  fComune: `varying vec4 vMuro; flat varying vec4 vStile; varying vec3 vPos; varying vec3 vNm;\n${RUMORE}
float riq(vec2 q, vec2 c, vec2 m, vec2 a) { vec2 d = abs(q - c) - m; return clamp(.5 - d.x / a.x, 0., 1.) * clamp(.5 - d.y / a.y, 0., 1.); }
vec3 serramento(float i) { return i < .5 ? vec3(.055, .11, .06) : i < 1.5 ? vec3(.16, .07, .035) : i < 2.5 ? vec3(.42, .40, .35) : i < 3.5 ? vec3(.09, .15, .10) : i < 4.5 ? vec3(.24, .13, .075) : vec3(.62, .57, .47); }
vec3 vetro(float k, float y) { return mix(vec3(.028, .034, .045), vec3(.30, .27, .27), smoothstep(-.2, 1.1, y + (k - .5) * .7) * .75); }`,
  fColore: `if (vMuro.w > 0.) {
    float kk = floor(vStile.w), sm = fract(vStile.w), osc = mod(kk, 4.), ser = mod(floor(kk / 4.), 8.), mat = mod(floor(kk / 32.), 8.), hp = vStile.y, lc = vMuro.w; vec2 p = vMuro.xy; float xl = vMuro.z > 5e3 ? mod(p.x, lc) - lc * .5 : vMuro.z;
    vec2 a = vec2(fwidth(p.x), fwidth(p.y)) + 1e-4; float pm = max(a.x, a.y), fino = 1. - smoothstep(.012, .045, pm), medio = 1. - smoothstep(.05, .16, pm), vis = 1. - smoothstep(.35, .9, pm), pi = floor(p.y / hp); int cod = pi < 0. ? 0 : (int(vStile.x + .5) >> (3 * int(pi))) & 7; vec2 q = vec2(xl, p.y - pi * hp); vec3 m0 = diffuseColor.rgb, k = m0;
    if (mat == 1.) { float co = floor(p.y / .34), lu = .55 + .5 * h21(vec2(co, 3.)), sx = p.x / lu + h21(vec2(co, 7.)), cn = h21(vec2(floor(sx), co)); vec2 g = vec2(fract(sx) * lu, fract(p.y / .34) * .34); float gi = min(min(g.x, lu - g.x), min(g.y, .34 - g.y)); k *= 1. + (1. - smoothstep(.06, .25, pm)) * ((cn - .5) * .3 - .26 * (1. - smoothstep(.0, .03, gi))); }
    else if (mat == 2.) { float r = floor(p.y / .075), x = p.x / .26 + .5 * mod(r, 2.), cn = h21(vec2(floor(x), r)); vec2 g = vec2(fract(x) * .26, fract(p.y / .075) * .075); k *= 1. + fino * ((cn - .5) * .35); k = mix(k, vec3(.42, .36, .30), fino * .6 * (1. - smoothstep(.004, .012, min(g.x, g.y)))); k = mix(k, vec3(.60, .53, .42), step(0., p.y) * riq(vec2(0., p.y - hp * floor(p.y / hp + .5)), vec2(0.), vec2(1., .13), a) * medio * step(.4, sm)); }
    else if (mat == 3.) { float r = abs(fract(p.x / .5) - .5) * .5; k *= 1. - .10 * medio * smoothstep(.17, .25, r); k *= 1. - .22 * medio * (1. - smoothstep(.0, .04, abs(mod(p.x, 5.) - 2.5))); k *= .97 + .06 * step(.5, fract(p.y / 2.6)); }
    else if (mat == 5.) { k *= 1. - .16 * medio * (1. - smoothstep(0., .03, abs(mod(p.y, 1.2) - .6))); k *= .92 + .16 * rum(p * vec2(1.6, .25)); }
    else { k *= .955 + .09 * rum(p * .55 + sm * 40.); if (sm > .55) k = mix(k, k * 1.12 + .03, step(.5, pi) * riq(vec2(0., p.y - pi * hp), vec2(0.), vec2(1., .09), a) * medio); }
    k *= 1. - .10 * smoothstep(.5, .85, rum(vec2(p.x * 1.8 + sm * 9., p.y * .16))) * smoothstep(.2, 1., p.y / vStile.z); // colature
    if (mat != 3. && mat != 4.) { float zo = step(p.y, .55); k = mix(k, mat == 1. ? k * .86 : mix(k * .62, vec3(.33, .29, .25), .45), zo); if (kk > 511.) k = mix(k, vec3(.12, .075, .05), riq(p, vec2(.17, vStile.z * .5), vec2(.045, vStile.z), a) * medio); }
    float luce = mix(.74, 1., smoothstep(-.1, 1.3, p.y)) * mix(1., .74, smoothstep(.75, .05, vStile.z - p.y)); vec3 pietra = mat == 1. ? m0 * 1.12 : vec3(.56, .50, .41); float hv = h21(vec2(floor(p.x / lc) + sm * 17., pi + floor(sm * 97.)));
    if (cod == 1 || cod == 2 || cod == 6) {
      vec2 c = cod == 2 ? vec2(0., 1.2) : cod == 6 ? vec2(0., 1.95) : vec2(0., 1.68), m = cod == 2 ? vec2(.62, 1.14) : cod == 6 ? vec2(.3, .34) : vec2(.54, .68); vec2 d = q - c; float qui = riq(q, c, m, a);
      if (cod != 2 && (mat == 1. || sm > .38)) k = mix(k, sm > .7 && mat == 0. ? k * 1.13 + .04 : pietra, riq(q, c, m + .13, a) * vis);
      if (osc == 1. && cod != 6) { bool chiuse = hv < .22; vec3 kp = serramento(ser); vec2 z = chiuse ? vec2(0., c.y) : vec2(sign(q.x) * (m.x + .27), c.y); float at = riq(q, z, chiuse ? m : vec2(.26, m.y), a); k *= 1. - .3 * vis * riq(q, z + vec2(.05, -.07), chiuse ? m : vec2(.26, m.y), a + .05) * (1. - at); float st = 1. - .42 * fino * smoothstep(.25, .5, abs(fract(q.y / .085) - .5)) * step(abs(abs(q.x - z.x) - (chiuse ? .27 : 0.)), .2) * step(abs(d.y), m.y - .1); k = mix(k, kp * st * (1. - .5 * fino * step(abs(d.x), .015)), at * vis); if (chiuse) qui = 0.; }
      vec3 te = sm > .5 ? vec3(.68, .66, .60) : vec3(.20, .105, .055); k = mix(k, te, qui * vis); vec2 mz = vec2(m.x * .5, m.y); float gl = cod == 6 ? riq(q, c, m - .07, a) : riq(vec2(abs(q.x), q.y), vec2(mz.x, c.y), mz - vec2(.055, .075), a); vec3 kv = vetro(hv, d.y / m.y);
      kv = mix(kv, vec3(.50, .46, .40), .55 * step(.45, hv) * step(.12 + .2 * hv, abs(d.x) / m.x)); if (hv > .93) kv = mix(kv, vec3(1.3, .78, .34), .8); k = mix(k, kv, gl * qui * vis);
      if (osc == 2. && cod != 6) { float fr = hv < .3 ? 0. : hv < .55 ? .35 : hv < .8 ? .65 : 1., su = step(m.y - 2. * m.y * fr, d.y); vec3 kt = sm < .3 ? vec3(.23, .13, .075) : sm < .65 ? vec3(.55, .50, .40) : vec3(.30, .16, .13); k = mix(k, kt * (1. - .25 * fino * smoothstep(.2, .5, abs(fract(q.y / .055) - .5))), qui * su * vis); }
      k *= 1. - .5 * qui * vis * smoothstep(m.y - .24, m.y, d.y) - .28 * qui * vis * smoothstep(m.x - .12, m.x, -d.x);
      if (cod != 2) { k *= 1. - .3 * vis * riq(q, vec2(0., c.y - m.y - .2), vec2(m.x + .1, .09), a + .03); k = mix(k, pietra * 1.12, riq(q, vec2(0., c.y - m.y - .055), vec2(m.x + .13, .055), a) * vis); } }
    else if (cod == 3) { float al = min(hp, mat == 3. ? 4. : 3.4) - .7; vec2 c = vec2(0., al * .5), m = vec2(lc * .5 - .13, al * .5); float qui = riq(q, c, m, a); vec3 te = ser < 3. ? vec3(.05, .05, .055) : vec3(.52, .50, .46); k = mix(k, te, qui * vis); float gl = riq(vec2(abs(q.x), q.y), vec2(m.x * .5, c.y + .14), vec2(m.x * .5 - .045, m.y - .2), a), y = q.y / al, b = h21(vec2(floor(p.x / .55), sm * 31.)); vec3 kv = mix(vec3(.62, .43, .26), vec3(.10, .095, .10), smoothstep(.1, .95, y)); kv = mix(kv, vec3(.55 * b, .35, .75 - .6 * b) * .55 + .08, step(y, .28 + .3 * b) * medio * .8); kv = mix(kv, vec3(.34, .31, .32), .45 * smoothstep(.35, .38, fract((p.x + q.y * .6) / 3.7)) * step(fract((p.x + q.y * .6) / 3.7), .72)); k = mix(k, kv, gl * vis); k *= 1. - .45 * qui * smoothstep(al - .5, al, q.y); }
    else if (cod == 4) { float gr = mat == 3. ? 1.7 : min(lc * .5 - .2, 1.3), al = mat == 3. ? min(hp - .5, 4.) : 2.3; float qui = riq(q, vec2(0., al * .5), vec2(gr, al * .5), a); vec3 kg = ser < 2. ? vec3(.20, .11, .065) : ser < 4. ? vec3(.36, .36, .35) : vec3(.60, .57, .51); kg *= 1. - .3 * medio * (1. - smoothstep(.0, .03, abs(mod(q.y, .55) - .27))); k = mix(k, k * .8, riq(q, vec2(0., al * .5), vec2(gr + .12, al * .5 + .12), a) * vis); k = mix(k, kg, qui * vis); k *= 1. - .5 * qui * smoothstep(al - .35, al, q.y); }
    else if (cod == 5) { vec2 c = vec2(0., 1.12), m = vec2(.58, 1.12); k = mix(k, pietra, riq(q, c, m + .14, a) * vis); float qui = riq(q, c, m, a); vec3 kp = ser < 1. ? vec3(.06, .10, .07) : ser < 4. ? vec3(.17, .08, .04) : vec3(.10, .10, .11); kp *= 1. - .35 * fino * (1. - riq(vec2(abs(q.x), abs(q.y - 1.12)), vec2(.29, .54), vec2(.19, .4), a)); k = mix(k, kp, qui * vis); k *= 1. - .45 * qui * smoothstep(1.9, 2.24, q.y); }
    else if (cod == 7) {
      if (mod(floor(kk / 256.), 2.) > .5) { float r = lc * .5 - .42, sp = hp - r - .75, y = q.y - sp, ar = y > 0. ? r - length(vec2(q.x, y)) : min(r - abs(q.x), q.y); float d = clamp(ar / a.x + .5, 0., 1.), co = (clamp((ar + .42) / a.x, 0., 1.) - d) * step(0., y); k = mix(k, k * 1.12, co); k = mix(k, mix(vec3(.05, .035, .03), vec3(.30, .19, .10), smoothstep(2.6, .2, q.y)), d); }
      else if (mat == 4.) { vec2 g = vec2(abs(fract(p.x / 1.35) - .5) * 1.35, abs(fract(q.y / hp * 2.) - .5) * hp * .5); float mo = max(smoothstep(.675 - .05 - a.x, .675 - .03, g.x), smoothstep(hp * .25 - .06 - a.y, hp * .25 - .03, g.y)), c1 = h21(vec2(floor(p.x / 1.35), floor(p.y / hp * 2.))); vec3 kv = mix(vec3(.05, .075, .10), vec3(.34, .30, .31), clamp(p.y / vStile.z * .8 + (c1 - .5) * .35, 0., 1.)); k = mix(kv, m0 * .9, mo * medio); k = mix(k, m0, riq(vec2(0., p.y - hp * floor(p.y / hp + .5)), vec2(0.), vec2(1., .16), a)); }
      else { float y = mat == 3. ? hp - 1.15 : 1.75, hh = mat == 3. ? .48 : .72; float qui = riq(q, vec2(0., y), vec2(lc * .5 + .1, hh), a) * step(.3, p.x), mo = 1. - smoothstep(.03, .05 + a.x, abs(fract(p.x / lc * 2.) - .5) * lc * .5 * 0. + abs(abs(q.x) - lc * .25)); k = mix(k, vetro(hv, (q.y - y) / hh), qui * vis); k = mix(k, vec3(.22, .21, .21), qui * max(mo, 1. - smoothstep(.03, .06, abs(abs(q.y - y) - hh))) * medio); k = mix(k, pietra, riq(q, vec2(0., y - hh - .06), vec2(lc, .06), a) * vis); } }
    diffuseColor.rgb = k * luce; }
  else if (vMuro.w < -2.5) { float st = step(.5, fract(vMuro.x / .36)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .74, .66), st * .8 * (1. - smoothstep(.1, .3, fwidth(vMuro.x)))); }
  else if (vMuro.w < -1.5) { float ax = fwidth(vMuro.x), ay = fwidth(vMuro.y) + 1e-4; bool pieno = vMuro.y > .94 || abs(vMuro.y - .1) < .025; if (!pieno) { if (ax < .035) { if (abs(fract(vMuro.x / .13) - .5) > .11 + ax) discard; } else if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2., 4.) > .5) discard; } }
  else if (vMuro.w < -.5) { vec3 n = normalize(vNm); float s = max(length(n.xz), .05); vec2 u = vec2(dot(vPos.xz, vec2(-n.z, n.x)) / s, vPos.y / s); if (s < .06) u = vPos.xz; float pm = max(fwidth(u.x), fwidth(u.y)), f1 = 1. - smoothstep(.03, .09, pm), f2 = 1. - smoothstep(.12, .4, pm); float r = floor(u.y / .36), c = floor(u.x / .23), cn = h21(vec2(c, r));
    diffuseColor.rgb *= 1. + f1 * ((cn - .5) * .42 - .34 * smoothstep(.24, .5, abs(fract(u.x / .23) - .5)) + .1) - f1 * .28 * smoothstep(.72, 1., 1. - fract(u.y / .36)); diffuseColor.rgb *= 1. + (1. - f1) * f2 * .12 * (step(.5, fract(u.x / .46)) - .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .235, .15), .42 * smoothstep(.52, .8, rum(u * .55) * .7 + rum(u * 2.1) * .3)); }`,
});
