"""Piazzali, parcheggi e cortili pavimentati letti nelle ortofoto -> public/dati/piazzali.bin.

Celle da 6 m allineate alla mappa dell'uso del suolo (da x0 verso est, da nord verso sud). Una cella è pavimentata se il colore è quello
dell'asfalto imparato da misura_strade.py o quello chiaro e poco saturo di ghiaia e cemento (la stoppia è più gialla), fuori da strade, edifici e chiome, in macchie di almeno 5 celle entro 45 m da un edificio.
Formato: lunghezze alternate vuoto/pieno in uint16 (65535 = continua con la stessa).
"""
import json, time
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.ndimage import binary_dilation, label
from shapely import LineString, Polygon, box, points, unary_union, STRtree, distance
from comune import GREZZI, Grafo, USCITA
from ortofoto import LATO, colore
C = 6; PROB = np.load(GREZZI / "misure2023.npz")["prob"]

def tessera(c):
    """Quota di pixel pavimentati per cella di 1 m nel riquadro."""
    s = np.arange(.25, LATO, .5); X, Y = np.meshgrid(c[0] * LATO + s, c[1] * LATO + s); f = colore(X, Y); k = f.astype(int) // 8; l = f.mean(-1); p = (PROB[(k[..., 0] * 32 + k[..., 1]) * 32 + k[..., 2]] > .55) | ((l > 170) & (f[..., 0] - f[..., 2] < .25 * l)); n = int(LATO); return c, (p.reshape(n, 2, n, 2).mean((1, 3)) * 255).astype("u1")

def main():
    t0 = time.time(); g = json.loads((USCITA / "territorio.json").read_text())["terreno"]; x0, z0 = g["x0"], -(g["y0"] + (g["righe"] - 1) * 10); w, h = -(-(g["colonne"] - 1) * 10 // C), -(-(g["righe"] - 1) * 10 // C)
    celle = [tuple(map(int, f.stem.split("_"))) for f in (GREZZI / "orto").glob("*.jpg")]
    with ProcessPoolExecutor(4) as ex: T = dict(ex.map(tessera, celle, chunksize=4))
    M = np.zeros((h, w)); N = np.zeros((h, w))
    s = np.arange(.5, LATO)
    for c, a in T.items(): i = np.floor((-(c[1] * LATO + s) - z0) / C).astype(int); j = np.floor((c[0] * LATO + s - x0) / C).astype(int); I, J = np.meshgrid(i, j, indexing="ij"); k = (I >= 0) & (J >= 0) & (I < h) & (J < w); np.add.at(M, (I[k], J[k]), a[k] / 255); np.add.at(N, (I[k], J[k]), 1)
    P = np.divide(M, N, where=N > 0, out=np.zeros_like(M)) > .5; i, j = np.nonzero(P); q = points(np.stack([x0 + (j + .5) * C, -(z0 + (i + .5) * C)], -1))
    ed = [Polygon(np.array(e[2]).reshape(-1, 2) / 10) for e in json.loads((USCITA / "edifici.json").read_text())]; ed = [e if e.is_valid else e.buffer(0) for e in ed]; r = Grafo(); st = [LineString(p[:, :2]) for p in r.punti]
    A = STRtree(ed); B = STRtree(st); de = np.full(len(q), 99.); k = A.query_nearest(q, max_distance=45, return_distance=True, all_matches=False); de[k[0][0]] = k[1]; ds = np.full(len(q), 99.); k = B.query_nearest(q, max_distance=12, return_distance=True, all_matches=False); la = np.array([a["larghezza"] / 2 for a in r.archi]); ds[k[0][0]] = k[1] - la[k[0][1]]
    ok = (de < 45) & (de > 1) & (ds > 1.5); P[:] = False; P[i[ok], j[ok]] = True; e, n = label(P); grande = np.bincount(e.ravel()) >= 5; grande[0] = False; P = grande[e]
    f = P.ravel(); t = np.flatnonzero(np.diff(f)) + 1; l = np.diff(np.r_[0, t, len(f)]).tolist(); l = ([0] if f[0] else []) + l; o = []
    for v in l:
        while v >= 65535: o += [65535]; v -= 65535
        o.append(v)
    np.array(o, "<u2").tofile(USCITA / "piazzali.bin"); print(f"piazzali {P.sum() * C * C / 1e4:.0f} ettari in {int(grande.sum())} aree, {len(o) * 2 / 1e3:.0f} kB, {time.time() - t0:.0f} s")

if __name__ == "__main__": main()
