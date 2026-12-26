"""Tracce GPS pubbliche di OpenStreetMap: le quote registrate percorrendo le strade misurano la pendenza meglio dei modelli del terreno.

Da ogni traccia si ricavano solo dislivelli su tratti di circa 80 m, mai quote assolute: l'altimetro di chi registra può essere starato, ma le differenze restano buone.
"""
import re
import numpy as np
from scipy.spatial import cKDTree
from comune import GREZZI, proietta

TRATTO = 80.0

def leggi():
    """(numero, [ (xy, quota) per segmento ]) per ogni traccia con quota; le copie della stessa registrazione contano una volta."""
    viste = []
    for f in sorted((GREZZI / "tracce").glob("*.gpx"), key=lambda f: int(f.stem)):
        s = f.read_text(encoding="utf8", errors="replace"); seg = []
        for t in s.split("<trkseg>")[1:]:
            q = []
            for a, b in re.findall(r"<trkpt([^>]*)>(.*?)</trkpt>", t, flags=re.S):
                la, lo, e = re.search(r'lat="([-\d.]+)', a), re.search(r'lon="([-\d.]+)', a), re.search(r"<ele>\s*([-\d.eE+]+)", b)
                if la and lo and e: q.append((float(lo[1]), float(la[1]), float(e[1])))
            if len(q) >= 20 and np.ptp(np.array(q)[:, 2]) > 2: q = np.array(q); seg.append((proietta(q[:, 0], q[:, 1]), q[:, 2]))
        if not seg: continue
        firma = set(map(tuple, np.round(np.concatenate([np.column_stack(q) for q in seg]) / [5, 5, 1]).astype(int)))
        if any(len(firma & v) > .6 * min(len(firma), len(v)) for v in viste): continue
        viste.append(firma); yield int(f.stem), seg

def coppie(p, idx):
    """Righe (traccia, campione i, campione j, distanza percorsa, dislivello misurato) sulla rete di campioni p."""
    if not (GREZZI / "tracce").exists(): return np.zeros((0, 5))
    piano = np.concatenate(idx); D = np.concatenate([np.gradient(p[v], axis=0) for v in idx]); D /= np.maximum(np.hypot(*D.T), 1e-9)[:, None]; A = cKDTree(p[piano]); R = []
    for k, seg in leggi():
        for xy, e in seg:
            d = np.gradient(xy, axis=0); l = np.hypot(*d.T); d /= np.maximum(l, 1e-9)[:, None]
            dist, j = A.query(xy, k=24, distance_upper_bound=14); ok = np.isfinite(dist); j = np.where(ok, j, 0)
            costo = np.where(ok, dist + 9 * (1 - np.abs((D[j] * d[:, None]).sum(-1))) * (l > 1)[:, None], 1e9); m = costo.argmin(1); r = np.arange(len(xy))
            b = np.where(costo[r, m] < 13, piano[j[r, m]], -1); s = np.r_[0, np.cumsum(np.hypot(*np.diff(xy, axis=0).T))]; v = np.flatnonzero(b >= 0); ultimo = -1e9
            if len(v) < 10: continue
            for u, w in zip(v, np.searchsorted(s[v], s[v] + TRATTO)):
                if w >= len(v) or s[u] < ultimo + 20: continue
                w = v[w]; q = s[w] - s[u]
                if q > TRATTO * 1.6 or (b[u:w + 1] < 0).mean() > .2 or np.hypot(*(p[b[u]] - p[b[w]])) < 30: continue
                ultimo = s[u]; R.append((k, b[u], b[w], q, e[w] - e[u]))
    return np.array(R, float).reshape(-1, 5)
