"""Scostamento tra le sagome degli edifici in OSM e i tetti nell'ortofoto 2023 -> strumenti/spostamenti.json {id: [dx, dy] in dm}.

Il colore dei tetti è imparato dai dati, come l'asfalto in misura_strade.py: quota di pixel di ogni tinta dentro le sagome contro l'anello esterno.
Per ogni edificio si cerca lo spostamento (entro 9 m) che separa meglio dentro e fuori, sommando il punteggio a quello dei vicini: chi disegna
su un'immagine fuori registro sposta interi gruppi di case. Le ortofoto inclinano i tetti alti di 1-2 m: sotto 1,5 m non si corregge nulla.
"""
import json, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.signal import fftconvolve
from scipy.spatial import cKDTree
from shapely import STRtree, contains_xy, prepare
from shapely.affinity import translate
from comune import GREZZI, RADICE
from ortofoto import LATO, colore

PASSO, RAGGIO = .5, 9.0; N = int(RAGGIO / PASSO); FILE = RADICE / "strumenti/spostamenti.json"; PROB = None

def disponibile(b): return all((GREZZI / "orto" / f"{int(x // LATO)}_{int(y // LATO)}.jpg").exists() for x in (b[0], b[2]) for y in (b[1], b[3]))
def finestra(p):
    """Colori in un riquadro attorno alla sagoma, maschera interna e anello."""
    x0, y0, x1, y1 = p.bounds; m = RAGGIO + 4; X, Y = np.meshgrid(np.arange(x0 - m, x1 + m, PASSO), np.arange(y0 - m, y1 + m, PASSO)); a = p.buffer(3); b = p.buffer(.4); [prepare(q) for q in (p, a, b)]
    k = colore(X, Y).astype(int) // 16; return (k[..., 0] * 16 + k[..., 1]) * 16 + k[..., 2], contains_xy(p, X, Y), contains_xy(a, X, Y) & ~contains_xy(b, X, Y)
def impara(l):
    D, F = np.zeros(4096), np.zeros(4096)
    for p in l: k, d, f = finestra(p); D += np.bincount(k[d], minlength=4096); F += np.bincount(k[f], minlength=4096)
    return D, F
def cerca(l):
    o = []
    for p in l:
        k, d, f = finestra(p); P = PROB[k]; nucleo = d / max(d.sum(), 1) - f / max(f.sum(), 1); t = np.pad(P, N, mode="edge"); s = fftconvolve(t, nucleo[::-1, ::-1], mode="valid")   # righe = dy, colonne = dx, centro = nessuno spostamento
        o.append(s.astype(np.float32))
    return o
def misura(case):
    """case: [(id, poligono)] -> {id: (dx, dy)} in metri, più le statistiche."""
    global PROB
    buone = [(i, p) for i, p in case if p.area > 25 and disponibile(p.buffer(RAGGIO + 4).bounds)]; pp = [p for _, p in buone]; B = [pp[i:i + 60] for i in range(0, len(pp), 60)]
    with ProcessPoolExecutor(4) as ex: r = list(ex.map(impara, B[::4])); D, F = sum(a for a, _ in r), sum(b for _, b in r)
    PROB = (D / D.sum() + 2e-6) / (D / D.sum() + F / F.sum() + 4e-6)
    with ProcessPoolExecutor(4) as ex: R = np.array([v for l in ex.map(cerca, B) for v in l])
    c = np.array([(p.centroid.x, p.centroid.y) for p in pp]); dv, iv = cKDTree(c).query(c, k=12); w = np.exp(-(dv / 45) ** 2) * (dv < 120); w[:, 0] = 0; tot = w.sum(1)
    yy, xx = np.mgrid[-N:N + 1, -N:N + 1] * PASSO; modulo = np.hypot(xx, yy); out = {}; soli = 0; resti = []
    for n, (i, p) in enumerate(buone):
        gruppo = np.tensordot(w[n], R[iv[n]], 1) / max(tot[n], 1e-6) if tot[n] > .8 else 0 * R[n]; q = R[n] + gruppo * min(tot[n], 2) * .6 - .004 * modulo; a, b = np.unravel_index(q.argmax(), q.shape); d = (xx[a, b], yy[a, b])
        soli += tot[n] <= .8
        if max(map(abs, d)) > RAGGIO - .6 or q[a, b] - q[N, N] < (.09 if tot[n] > .8 else .2) or R[n][a, b] < (.05 if tot[n] > .8 else .25) or R[n][a, b] < R[n][N, N] + .02: continue
        if np.hypot(*d) >= 1.5: out[i] = [round(d[0] * 10), round(d[1] * 10)]; resti.append(R[n][a, b] - R[n][N, N])
    # nessuna sovrapposizione nuova: chi finirebbe sopra un altro edificio torna dov'era
    D = dict(case); chiavi = list(D); prima = [D[k].buffer(0) for k in chiavi]; annullati = 0
    for _ in range(4):
        ora = [translate(p, out[k][0] / 10, out[k][1] / 10) if k in out else p for k, p in zip(chiavi, prima)]; T = STRtree(ora); a, b = T.query(ora, predicate="intersects"); via = set()
        for i, j in zip(a, b):
            if i < j and (chiavi[i] in out or chiavi[j] in out):
                m = min(ora[i].area, ora[j].area); v = ora[i].intersection(ora[j]).area
                if v > .12 * m and v > prima[i].intersection(prima[j]).area + .08 * m: via.add(max((k for k in (chiavi[i], chiavi[j]) if k in out), key=lambda k: np.hypot(*out[k])))
        for k in via: del out[k]
        annullati += len(via)
        if not via: break
    return out, dict(annullati=annullati, misurabili=len(buone), isolati=int(soli), spostati=len(out), guadagno=round(float(np.median(resti)), 2))

if __name__ == "__main__":
    from territorio import edifici
    t = time.time(); case = [(i, p) for i, p, *_ in edifici()]; o, st = misura(case); FILE.write_text(json.dumps(o, separators=(",", ":"), sort_keys=True)); m = np.hypot(*np.array(list(o.values())).T) / 10
    print(st, f"· spostamento mediano {np.median(m):.1f} m, p90 {np.percentile(m, 90):.1f} · {time.time() - t:.0f} s")
