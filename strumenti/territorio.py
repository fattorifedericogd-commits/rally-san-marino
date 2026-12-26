"""Esporta terreno (griglia 10 m), edifici, uso del suolo, acqua, luoghi e confine in forma compatta."""
import json, re
import numpy as np
from shapely import LineString, Polygon, box
from shapely.affinity import translate
from shapely.ops import polygonize, unary_union
from comune import CFG, RADICE, USCITA, osm, proietta, quota

Q = lambda p: np.round(np.asarray(p)[:, :2] * 10).astype(int).ravel().tolist()      # decimetri
xy = lambda e: proietta([q["lon"] for q in e["geometry"]], [q["lat"] for q in e["geometry"]])

def poligoni(e):
    if e["type"] == "way":
        p = xy(e); L = [Polygon(p)] if len(p) > 3 and np.allclose(p[0], p[-1]) else []
    else:
        def anelli(ruolo): return unary_union([LineString(xy(m)) for m in e["members"] if m["type"] == "way" and len(m.get("geometry") or []) > 1 and None not in m["geometry"] and (m["role"] == "inner") == (ruolo == "inner")])
        est, inn = (list(polygonize(anelli(r))) if not anelli(r).is_empty else [] for r in ("outer", "inner")); L = [a.difference(unary_union(inn)) for a in est]
    out = []
    for p in L:
        if not p.is_valid: p = p.buffer(0)
        out += [q for q in getattr(p, "geoms", [p]) if q.geom_type == "Polygon" and q.area > 4]
    return out

def cornice():
    a = CFG["area"]; c = proietta([a["ovest"], a["est"], a["est"], a["ovest"]], [a["sud"], a["sud"], a["nord"], a["nord"]])
    x0, x1 = max(c[0, 0], c[3, 0]), min(c[1, 0], c[2, 0]); y0, y1 = max(c[0, 1], c[1, 1]), min(c[2, 1], c[3, 1])
    return [int(np.ceil(x0 / 10) * 10), int(np.ceil(y0 / 10) * 10), int(x1 // 10 * 10), int(y1 // 10 * 10)]

def edifici():
    """(identificativo, poligono, altezza o None, tipo) come in OSM, dentro la cornice."""
    num = lambda v: float(m[0]) if (m := re.match(r"\d+(\.\d+)?", v or "")) else None; x0, y0, x1, y1 = cornice(); R = box(x0, y0, x1, y1)
    for e in osm("edifici")["elements"]:
        t = e["tags"]
        if t.get("building") in ("no", "ruins"): continue
        h = num(t.get("height")) or (3.1 * num(t["building:levels"]) if num(t.get("building:levels")) else None)
        for n, p in enumerate(poligoni(e)):
            if R.contains(p.centroid): yield f"{e['type'][0]}{e['id']}/{n}", p.simplify(.3), h, t["building"]

def rilievo(X, Y):
    """TINITALY corretto con le quote delle strade (più precise, vedi grafo.py): la correzione è media locale e svanisce entro 60 m dalle strade."""
    from scipy.ndimage import gaussian_filter
    from comune import Grafo
    Z = quota(np.stack([X, Y], -1)); g = Grafo(); P = np.concatenate([p for p, a in zip(g.punti, g.archi) if not a["ponte"] and not a["galleria"]]); e = P[:, 2] - quota(P[:, :2])
    pedonale = np.concatenate([np.full(len(p), a["classe"] == "pedestrian") for p, a in zip(g.punti, g.archi) if not a["ponte"] and not a["galleria"]]); usa = ~pedonale | (np.abs(e) < 6)       # i sentieri sotto la cresta non abbassano la rupe
    b = [np.r_[Y[:, 0] - 5, Y[-1, 0] + 5], np.r_[X[0] - 5, X[0, -1] + 5]]; n, d = (gaussian_filter(np.histogram2d(P[usa, 1], P[usa, 0], b, weights=w)[0], 1.5) for w in (e[usa], None))
    return Z + n / (d + .005)

def main():
    x0, y0, x1, y1 = cornice(); X, Y = np.meshgrid(np.arange(x0, x1 + 1, 10), np.arange(y0, y1 + 1, 10)); Z = rilievo(X, Y)
    np.round(Z * 10).astype("<u2").tofile(USCITA / "terreno.bin"); R = box(x0, y0, x1, y1)
    spost = json.loads(f.read_text()) if (f := RADICE / "strumenti/spostamenti.json").exists() else {}; ed = []; stimati = 0       # da allinea_edifici.py
    for k, p, h, tipo in edifici():
        if k in spost: p = translate(p, spost[k][0] / 10, spost[k][1] / 10)
        stimati += h is None; ed.append([round((h or 0) * 10), tipo, Q(p.exterior.coords)] + [Q(i.coords) for i in p.interiors])
    su = []; punti = []; linee = []
    for e in osm("suolo")["elements"]:
        t = e["tags"]; tipo = next((f"{k}={t[k]}" for k in ("natural", "landuse", "leisure", "waterway", "barrier", "historic", "place") if k in t), None)
        if e["type"] == "node": punti.append([tipo, t.get("name", ""), *np.round(proietta(e["lon"], e["lat"]) * 10).astype(int).tolist()]); continue
        if tipo is None: continue
        pol = poligoni(e) if t.get("waterway") is None and t.get("barrier") is None else []
        for p in pol:
            if p.intersects(R): p = p.simplify(1); su.append([tipo, Q(p.exterior.coords)] + [Q(i.coords) for i in p.interiors])
        if not pol and e["type"] == "way" and len(e["geometry"]) > 1: linee.append([tipo, t.get("name", ""), Q(np.array(LineString(xy(e)).simplify(.5).coords))])
    conf = max(poligoni(next(e for e in osm("confine")["elements"] if e.get("tags", {}).get("ISO3166-1") == "SM")), key=lambda p: p.area)
    scrivi = lambda n, d: (USCITA / n).write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    scrivi("territorio.json", dict(unita="dm", terreno=dict(x0=x0, y0=y0, passo=10, colonne=X.shape[1], righe=X.shape[0], quota="uint16 dm"), confine=Q(conf.exterior.coords), suolo=su, linee=linee, punti=punti)); scrivi("edifici.json", ed)
    print(f"terreno {X.shape} quote {Z.min():.1f}-{Z.max():.1f}; edifici {len(ed)} ({stimati} senza altezza); suolo {len(su)} poligoni, linee {len(linee)}, punti {len(punti)}; confine {conf.area / 1e6:.2f} km²")

if __name__ == "__main__": main()
