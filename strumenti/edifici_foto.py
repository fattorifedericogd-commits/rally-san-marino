"""Colore reale dei tetti dalle ortofoto -> public/dati/tetti.bin (r, g, b per edificio, nell'ordine di edifici.json; 0 0 0 = sconosciuto).

Provato e scartato: altezza dalla lunghezza delle ombre. Su 474 edifici con i piani noti la correlazione era 0,2, vedi docs/dati.md.
"""
import json, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from shapely import Polygon, contains_xy, prepare
from comune import GREZZI, USCITA
from ortofoto import LATO, colore

def misura(p):
    if not all((GREZZI / "orto" / f"{int(x // LATO)}_{int(y // LATO)}.jpg").exists() for x, y in p): return (0, 0, 0)
    P = Polygon(p).buffer(0)
    if P.is_empty: return (0, 0, 0)
    d = P.buffer(-1.2) if P.area > 60 else P.buffer(-.4); d = P if d.is_empty else d; prepare(d); x0, y0, x1, y1 = d.bounds
    X, Y = np.meshgrid(np.arange(x0, x1, .5), np.arange(y0, y1, .5)); m = contains_xy(d, X, Y)
    if m.sum() < 5: return (0, 0, 0)
    c = colore(X[m], Y[m]); l = c.mean(-1); verde = (c[:, 1] > c[:, 0] * 1.04) & (l < 110); c, l = (c[~verde], l[~verde]) if (~verde).sum() > 5 else (c, l)   # via le chiome sporgenti
    return tuple(np.clip(np.median(c[l >= np.median(l)], 0), 1, 255))                                                                                              # falda illuminata

if __name__ == "__main__":
    t = time.time(); pp = [np.array(e[2]).reshape(-1, 2) / 10 for e in json.loads((USCITA / "edifici.json").read_text())]
    with ProcessPoolExecutor(4) as ex: R = np.array(list(ex.map(misura, pp, chunksize=60))).round().astype("u1")
    R.tofile(USCITA / "tetti.bin"); n = R.any(1); r, g, b = R[n].T.astype(float); print(len(R), "edifici, con colore", n.sum(), "· coppi (rossi)", int((r > b * 1.22).sum()), f"{time.time() - t:.0f} s")
