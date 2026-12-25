"""Confronta TINITALY e Terrarium dentro San Marino e misura i dati mancanti in OSM."""
import json
import numpy as np
from shapely import Polygon, contains_xy
from comune import CFG, Grafo, USCITA, geografiche, quota, quota_terrarium

t = json.loads((USCITA / "territorio.json").read_text()); c = Polygon(np.array(t["confine"]).reshape(-1, 2) / 10)
x0, y0, x1, y1 = c.bounds; X, Y = np.meshgrid(np.arange(x0, x1, 10), np.arange(y0, y1, 10)); p = np.stack([X, Y], -1)[contains_xy(c, X, Y)]
a, b = quota(p), quota_terrarium(p); i, d = a.argmax(), b - a; lo, la = geografiche(p[i])
print(f"celle {len(p)}; TINITALY {a.min():.1f}-{a.max():.1f} m, Terrarium {b.min():.1f}-{b.max():.1f} m; vetta TINITALY a {la:.5f}, {lo:.5f}")
print(f"differenza: media {d.mean():.2f}, dev. std {d.std():.2f}, p5 {np.percentile(d, 5):.1f}, p95 {np.percentile(d, 95):.1f}")
g = Grafo(); s = np.array([c.contains(__import__('shapely').Point(q[len(q) // 2, :2])) for q in g.punti])
print(f"rete in San Marino: {g.lung[s].sum() / 1000:.0f} km su {g.lung.sum() / 1000:.0f}")
for k in ("larghezza_osm", "fondo_osm"):
    m = np.array([bool(x[k]) for x in g.archi]); print(f"{k} in San Marino: {g.lung[s & m].sum() / g.lung[s].sum():.1%} dei km")
f = {}
for k, x in enumerate(g.archi):
    if s[k]: f[x["fondo"]] = f.get(x["fondo"], 0) + g.lung[k] / 1000
print("fondo, km:", {k: round(v) for k, v in f.items()})
