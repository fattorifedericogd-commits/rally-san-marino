import * as THREE from 'three';
/** Posizione dell'auto sullo schermo (pixel) e distanza dalla camera: chi la copre viene retinato. */
export const velo = { uAutoSchermo: { value: new THREE.Vector4(0, 0, 0, 1) } };
export function retinato<M extends THREE.Material>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.uniforms['uAutoSchermo'] = velo.uAutoSchermo;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vProf;').replace('#include <project_vertex>', '#include <project_vertex>\nvProf = -mvPosition.z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec4 uAutoSchermo; varying float vProf;
float soglia4(vec2 p) { ivec2 i = ivec2(mod(p, 4.0)); int k = i.x + i.y * 4; float t[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.); return (t[k] + .5) / 16.; }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (vProf < uAutoSchermo.z - 2.5) { float d = distance(gl_FragCoord.xy, uAutoSchermo.xy) / uAutoSchermo.w; if (soglia4(gl_FragCoord.xy) > smoothstep(.55, 1.25, d) + .12) discard; }`);
  };
  return m;
}
