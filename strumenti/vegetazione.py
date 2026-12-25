"""Alberi reali dalla mappa delle chiome a 1 m (Meta e World Resources Institute, CHMv2, CC BY 4.0) -> public/dati/alberi.bin.

Ogni albero è un massimo locale dell'altezza. La distanza minima cresce con l'altezza e nel bosco fitto si allarga: le cime
visibili dall'alto sono lì, il sottobosco no. Le chiome sopra gli edifici sono scartate.
Formato: 5 byte per albero, uint16 x e uint16 y in quarti di metro da (x0, y0) del terreno, uint8 = specie * 64 + altezza (m).
Specie: 0 latifoglia, 1 cipresso (chioma stretta e alta, interpretata dalla forma), 2 cespuglio o siepe.
"""
import json, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np, rasterio
from pyproj import Transformer
from rasterio.warp import transform_bounds
from scipy.ndimage import gaussian_filter, map_coordinates, maximum_filter, uniform_filter
from scipy.spatial import cKDTree
from shapely import Polygon, STRtree, contains, points, prepare
from comune import CFG, GREZZI, ORIGINE, USCITA

URL = "/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/1202320211.tif"
FILE = GREZZI / "chiome" / "chm_v2.tif"; MARGINE = 700      # metri oltre il confine

def scarica():
    os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"); FILE.parent.mkdir(parents=True, exist_ok=True)
    b = transform_bounds(CFG["crs_locale"], 4326, ORIGINE[0] - 6000, ORIGINE[1] - 7400, ORIGINE[0] + 6000, ORIGINE[1] + 7400)
    with rasterio.open(URL) as s:
        w = s.window(*transform_bounds(4326, s.crs, *b)).round_offsets().round_lengths().intersection(rasterio.windows.Window(0, 0, s.width, s.height)); a = s.read(1, window=w)
        with rasterio.open(FILE, "w", driver="GTiff", height=a.shape[0], width=a.shape[1], count=1, dtype=a.dtype, crs=s.crs, transform=s.window_transform(w), compress="deflate") as o: o.write(a, 1)

def griglia(xs, ys):
    """Altezze ricampionate a 1 m reale nel riferimento locale."""
    with rasterio.open(FILE) as s: a, t = s.read(1), ~s.transform; T = Transformer.from_crs(CFG["crs_locale"], s.crs, always_xy=True)
    H = np.zeros((len(ys), len(xs)), np.uint8)
    for i in range(0, len(ys), 1000):
        X, Y = np.meshgrid(xs + ORIGINE[0], ys[i:i + 1000] + ORIGINE[1]); c, r = t * T.transform(X, Y); H[i:i + 1000] = map_coordinates(a, [r - .5, c - .5], order=0)
    return H

def legnosa(c):
    """Piante basse che la mappa delle chiome non vede: verde scuro e granuloso nell'ortofoto 2023 (un campo coltivato è liscio). Punti ogni 5 m e quota di verde attorno."""
    from ortofoto import LATO, colore
    n = 800; s = LATO / n; X, Y = np.meshgrid(c[0] * LATO + s * (np.arange(n) + .5), c[1] * LATO + s * (np.arange(n) + .5)); f = colore(X, Y); R, G, B = np.moveaxis(f, -1, 0); l = f.mean(-1)
    grana = np.sqrt(np.maximum(uniform_filter(l * l, 9) - uniform_filter(l, 9) ** 2, 0)); m = ((G > R * 1.05) & (G > B * 1.08) & (uniform_filter(l, 5) < 105)).astype(np.float32); q = uniform_filter(m, 9) * (uniform_filter(grana, 21) > 8); largo = uniform_filter(m, 25)
    r = np.random.default_rng(abs(c[0] * 1009 + c[1])); i, j = np.meshgrid(np.arange(0, n, 10), np.arange(0, n, 10), indexing="ij"); i = (i + r.integers(1, 9, i.shape)).ravel(); j = (j + r.integers(1, 9, j.shape)).ravel(); k = q[i, j] > .6
    return np.stack([X[i[k], j[k]], Y[i[k], j[k]], largo[i[k], j[k]]], 1)

def main():
    if not FILE.exists(): scarica()
    terr = json.loads((USCITA / "territorio.json").read_text()); g = terr["terreno"]; c = terr["confine"]; conf = Polygon(np.array(c if not isinstance(c[0], list) else c[0]).reshape(-1, 2) / 10).buffer(MARGINE); prepare(conf)
    bx = conf.bounds; xs, ys = np.arange(max(bx[0], -5990), min(bx[2], 5990)), np.arange(max(bx[1], -7390), min(bx[3], 7390)); H = griglia(xs, ys)
    S = gaussian_filter(H.astype(np.float32), 1.1) + np.random.default_rng(7).random(H.shape, np.float32) * 1e-3; pieno = uniform_filter((H >= 3).astype(np.float32), 41); P = []
    # cime: raggio 2 m per chiome isolate, 3 o 4 dove il bosco è continuo
    for lo, hi, r in ((0, .35, 2), (.35, .75, 3), (.75, 1.01, 4)):
        i, j = np.nonzero((S == maximum_filter(S, 2 * r + 1)) & (S >= 2.2) & (pieno >= lo) & (pieno < hi)); P.append(np.stack([i, j], 1))
    # dove il bosco è continuo la mappa è sfumata e le cime sono poche: un albero ogni 7 m circa riempie le chiome rilevate rimaste vuote
    i, j = np.concatenate(P).T; C = 7; occ = np.zeros((H.shape[0] // C + 1, H.shape[1] // C + 1), bool); occ[i // C, j // C] = True; ci, cj = np.nonzero(~occ); rn = np.random.default_rng(11)
    fi, fj = ci * C + rn.integers(1, C - 1, len(ci)), cj * C + rn.integers(1, C - 1, len(cj)); k = (fi < H.shape[0]) & (fj < H.shape[1]); fi, fj = fi[k], fj[k]; k = (H[fi, fj] >= 4) & (pieno[fi, fj] > .45); P.append(np.stack([fi[k], fj[k]], 1))
    i, j = np.concatenate(P).T; h = maximum_filter(H, 3)[i, j].astype(int); area = uniform_filter((H >= 5).astype(np.float32), 9)[i, j] * 81
    specie = np.where((h >= 9) & (area < 26) & (pieno[i, j] < .3), 1, 0)
    # siepi e arbusti: chiome basse, a passo di 3 m, lontane dalle cime
    B = (H == 2) & (uniform_filter((H >= 2).astype(np.float32), 5) > .3) & (maximum_filter(H, 5) <= 3); R = np.random.default_rng(3).random(H.shape, np.float32) * B; bi, bj = np.nonzero(B & (R == maximum_filter(R, 5)))
    i, j = np.r_[i, bi], np.r_[j, bj]; h = np.r_[h, np.full(len(bi), 2)]; specie = np.r_[specie, np.full(len(bi), 2)]; x, y = xs[j], ys[i]
    with ProcessPoolExecutor(4) as ex: V = np.concatenate(list(ex.map(legnosa, [tuple(map(int, f.stem.split("_"))) for f in (GREZZI / "orto").glob("*.jpg")], chunksize=4)))
    lontano = cKDTree(np.stack([x, y], 1)).query(V[:, :2])[0] > 4.2; V = V[lontano]; colt = [Polygon(np.array(e[1 if not isinstance(e[1], str) else 2]).reshape(-1, 2) / 10).buffer(0) for e in terr["suolo"] if e[0] in ("landuse=vineyard", "landuse=orchard")]
    k = np.ones(len(V), bool); k[STRtree(colt).query(points(V[:, :2]), predicate="within")[0]] = False; k &= (V[:, 0] > g["x0"] + 5) & (V[:, 1] > g["y0"] + 5); V = V[k]; print("piante basse aggiunte dall'ortofoto", len(V))
    fitto = V[:, 2] > .75; x, y, h, specie = np.r_[x, V[:, 0]], np.r_[y, V[:, 1]], np.r_[h, np.where(fitto, 5, 3)], np.r_[specie, np.where(fitto, 0, 2)]      # altezza non misurata: valore tipico di arbusti e giovani alberi
    q = points(np.stack([x, y], -1)); m = contains(conf, q); case = [Polygon(np.array(e[2]).reshape(-1, 2) / 10).buffer(.4) for e in json.loads((USCITA / "edifici.json").read_text()) if len(e[2]) >= 8]
    k = STRtree(case).query(q, predicate="within")[0]; m[k] = False; x, y, h, specie = x[m], y[m], h[m], specie[m]
    o = np.empty(len(x), np.dtype([("x", "<u2"), ("y", "<u2"), ("t", "u1")])); o["x"] = np.round((x - g["x0"]) * 4); o["y"] = np.round((y - g["y0"]) * 4); o["t"] = specie * 64 + np.clip(h, 2, 45); o.tofile(USCITA / "alberi.bin")
    print(f"alberi {len(o)}: " + ", ".join(f"{n} {(specie == k).sum()}" for k, n in enumerate(("latifoglie", "cipressi", "cespugli"))), f"· altezza mediana {np.median(h[specie < 2]):.0f} m, p95 {np.percentile(h[specie < 2], 95):.0f} · {(USCITA / 'alberi.bin').stat().st_size / 1e6:.1f} MB")

if __name__ == "__main__": main()
