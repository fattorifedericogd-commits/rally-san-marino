/** Pannello di regolazione, solo in sviluppo (o con ?sviluppo nell'indirizzo). */
import GUI from 'three/examples/jsm/libs/lil-gui.module.min.js';
import type { AIUTI, AUTO, COMANDI, FONDI } from '../nucleo/configAuto';
import type { VISTE } from '../resa/camera';
export function pannello(o: { AUTO: typeof AUTO; FONDI: typeof FONDI; AIUTI: typeof AIUTI; COMANDI: typeof COMANDI; VISTE: typeof VISTE; scelta: () => number }): void {
  const g = new GUI({ title: 'regolazione' }); g.close(); g.domElement.style.top = '140px';
  const a = g.addFolder('aiuti'); a.add(o.AIUTI, 'stabilita', 0, 1); a.add(o.AIUTI, 'controsterzo', 0, 1); a.add(o.AIUTI, 'antibloccaggio'); const c = g.addFolder('comandi').close(); for (const k of ['sterzo', 'ritorno', 'gas', 'freno'] as const) c.add(o.COMANDI, k, 1, 15);
  o.AUTO.forEach((v) => { const f = g.addFolder(v.nome.toLowerCase()).close(); f.add(v, 'aderenza', 0.6, 1.5); f.add(v, 'massa', 500, 1600); f.add(v, 'molla', 12000, 80000); f.add(v, 'ammortizzatore', 800, 9000); f.add(v, 'freno', 2000, 9000); f.add(v, 'frenoMano', 500, 6000); f.add(v, 'sterzoMax', 0.3, 0.9); f.add(v, 'ripartizione', 0, 1); f.add(v, 'bloccaggioPost', 0, 400); f.add(v, 'bloccaggioCentro', 0, 400); });
  for (const [n, v] of Object.entries(o.FONDI)) { const f = g.addFolder(n).close(); f.add(v, 'picco', 0.2, 1.6); f.add(v, 'slitta', 0.2, 1.4); f.add(v, 'deriva', 0.05, 0.5); f.add(v, 'scorrimento', 0.04, 0.5); }
  o.VISTE.forEach((v) => { const f = g.addFolder(`vista ${v.nome}`).close(); f.add(v, 'fov', 20, 70); f.add(v, 'inclinazione', 8, 80); f.add(v, 'sguardo', 0, 0.45); f.add(v, 'distanza', 5, 70); f.add(v, 'anticipo', 0, 1.5); });
}
