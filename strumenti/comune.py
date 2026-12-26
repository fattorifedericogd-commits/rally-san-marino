"""Proiezione, quote, nomi, lettura del grafo elaborato."""
import json, math, re, unicodedata
from functools import lru_cache
from pathlib import Path
import numpy as np
from pyproj import Transformer
from scipy.ndimage import map_coordinates

RADICE = Path(__file__).resolve().parent.parent
GREZZI, USCITA, MAPPE = RADICE / "dati-grezzi", RADICE / "public" / "dati", RADICE / "docs" / "mappe"
CFG = json.loads((Path(__file__).parent / "config.json").read_text())
_wgs = Transformer.from_crs(4326, CFG["crs_locale"], always_xy=True)
_a = CFG["area"]
ORIGINE = tuple(round(v) for v in _wgs.transform((_a["ovest"] + _a["est"]) / 2, (_a["sud"] + _a["nord"]) / 2))
_tin = Transformer.from_crs(CFG["crs_locale"], 32632, always_xy=True)

def proietta(lon, lat):
    x, y = _wgs.transform(np.asarray(lon, float), np.asarray(lat, float))
    return np.stack([x - ORIGINE[0], y - ORIGINE[1]], -1)

def geografiche(p):
    p = np.asarray(p, float)
    return _wgs.transform(p[..., 0] + ORIGINE[0], p[..., 1] + ORIGINE[1], direction="INVERSE")

@lru_cache
def _raster():
    import rasterio
    s = rasterio.open(next((GREZZI / "tinitaly").rglob("*.tif")))
    return s.read(1), s.transform

def quota(p):
    """Quota TINITALY (bilineare tra centri di cella) nei punti locali p[...,2]."""
    p = np.asarray(p, float); a, t = _raster()
    e, n = _tin.transform(p[..., 0] + ORIGINE[0], p[..., 1] + ORIGINE[1])
    h = map_coordinates(a, [((n - t.f) / t.e - .5).ravel(), ((e - t.c) / t.a - .5).ravel()], order=1, prefilter=False)
    if (h < -100).any(): raise ValueError("celle vuote nel DEM")
    return h.reshape(p.shape[:-1]).astype(float)

@lru_cache
def _glo():
    import rasterio
    out = []
    for f in sorted((GREZZI / "glo30").glob("*.tif")):
        with rasterio.open(f) as d: out.append((d.read(1), d.transform))
    return out

def quota_glo30(p):
    """Quota Copernicus GLO-30 (superficie, 30 m). NaN dove manca."""
    lo, la = geografiche(p); r = np.full(np.shape(lo), np.nan)
    for a, t in _glo():
        v = map_coordinates(a, [((la - t.f) / t.e - .5).ravel(), ((lo - t.c) / t.a - .5).ravel()], order=1, cval=np.nan).reshape(np.shape(lo)); r = np.where(np.isfinite(v), v, r)
    return r

def terrarium_rgb(r, g, b):
    return r * 256.0 + g + b / 256.0 - 32768.0

@lru_cache
def _terr():
    from PIL import Image
    f = {tuple(map(int, q.stem.split("_"))): q for q in (GREZZI / "terrarium").glob("*.png")}
    z = next(iter(f))[0]; xs = [k[1] for k in f]; ys = [k[2] for k in f]
    M = np.zeros(((max(ys) - min(ys) + 1) * 256, (max(xs) - min(xs) + 1) * 256))
    for (_, x, y), q in f.items():
        c = np.asarray(Image.open(q).convert("RGB")).astype(float)
        i, j = (y - min(ys)) * 256, (x - min(xs)) * 256
        M[i:i + 256, j:j + 256] = terrarium_rgb(c[..., 0], c[..., 1], c[..., 2])
    return M, z, min(xs), min(ys)

def quota_terrarium(p):
    M, z, x0, y0 = _terr(); lo, la = geografiche(p); n = 2 ** z
    x = ((lo + 180) / 360 * n - x0) * 256 - .5
    y = ((1 - np.arcsinh(np.tan(np.radians(la))) / math.pi) / 2 * n - y0) * 256 - .5
    return map_coordinates(M, [y.ravel(), x.ravel()], order=1).reshape(np.shape(lo))

def normalizza(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if not unicodedata.combining(c))
    return " ".join(re.sub(r"[^a-z0-9]+", " ", s).split())

def osm(nome):
    return json.loads((GREZZI / "osm" / f"{nome}.json").read_text())

def progressiva(p):
    return np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p[:, :2], axis=0).T))])

class Grafo:
    """Legge grafo.json + grafo.bin (int16 dx,dy,dz in cm rispetto al campione precedente)."""
    def __init__(self):
        g = json.loads((USCITA / "grafo.json").read_text())
        self.meta = g; self.nodi = np.array(g["nodi"], float) / 100; self.archi = g["archi"]
        d = np.fromfile(USCITA / "grafo.bin", "<i2").reshape(-1, 3)
        self.punti = []; i = 0
        for a in self.archi:
            n = a["n"]; p0 = self.nodi[a["da"]]
            self.punti.append(np.vstack([p0[None], p0 + np.cumsum(d[i:i + n].astype(int), 0) / 100])); i += n
        self.lung = np.array([progressiva(p)[-1] for p in self.punti])
        self.adj = [[] for _ in self.nodi]
        for k, a in enumerate(self.archi):
            self.adj[a["da"]].append((k, a["a"], 1)); self.adj[a["a"]].append((k, a["da"], -1))
        self.per_id = {a["id"]: k for k, a in enumerate(self.archi)}
        self.nomi = [normalizza(g["nomi"][a["nome"]]) if a["nome"] >= 0 else "" for a in self.archi]

    def passi(self, tappa):
        """Da tappa (id stabili) a [(indice arco, verso)], ripetendo gli anelli."""
        return [(self.per_id[i], v) for i, v in tappa["percorso"]] * tappa["giri"]

    def linea(self, passi):
        """Concatena [(arco, verso)] in un'unica polilinea 3D."""
        q = [self.punti[k][::v] for k, v in passi]
        return np.vstack([q[0]] + [x[1:] for x in q[1:]])
