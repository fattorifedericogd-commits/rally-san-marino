"""Specie di ogni albero rilevato -> public/dati/specie.bin (4 bit per pianta, nell'ordine di alberi.bin; la prima nella metà bassa del byte). Dopo vegetazione.py.

Rilevato: conifere e sempreverdi dal colore della chioma nell'ortofoto 2023 (tarato sugli alberi OSM con leaf_type), chiome strette dalla mappa delle altezze.
Stimato: la specie della singola latifoglia. Ambienti, accompagnatrici e proporzioni vengono dall'inventario forestale del rapporto "Stato dell'ambiente
della Repubblica di San Marino, natura e biodiversità" (Università di Urbino, coord. R. Santolini, sm-nr-misc-p1): igrofile lungo i corsi d'acqua, roverella
nei boschi di versante, carpino nero a est del Titano, leccio sulla rupe, castagno a Monte Cerreto e Murata. In paese le alberature sono tonde, come nelle foto."""
import json
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from shapely import STRtree, points
from shapely.geometry import LineString, Polygon
from comune import GREZZI, USCITA, proietta
from ortofoto import LATO, colore

NOMI = "roverella castagno carpino orniello olmo acero robinia pioppo salice leccio viale pino abete cedro cipresso cespuglio".split(); N = {n: i for i, n in enumerate(NOMI)}
CONIFERE = .05  # quota dei boschi: tipologie 14 e 15 dell'inventario, 55 ettari su circa 1.030
MISTI = {  # pesi delle latifoglie per ambiente
    "bosco": dict(roverella=.52, robinia=.13, orniello=.13, carpino=.09, acero=.06, olmo=.05, castagno=.02), "acqua": dict(pioppo=.45, salice=.22, olmo=.15, robinia=.18), "rupe": dict(leccio=.55, orniello=.25, roverella=.20),
    "titano": dict(carpino=.55, orniello=.15, acero=.10, roverella=.12, olmo=.08), "castagni": dict(castagno=.55, roverella=.2, carpino=.1, acero=.08, robinia=.07), "campi": dict(roverella=.36, olmo=.24, acero=.16, robinia=.16, pioppo=.08), "paese": dict(viale=.46, acero=.2, robinia=.08, olmo=.08, salice=.04, roverella=.14)}

def tratti(P):
    """Colore medio in 3,2 m attorno alla cima: luminosità, G/R, B/G, R/B, grana, eccesso di verde."""
    o = np.array([(a, b) for a in np.linspace(-1.6, 1.6, 5) for b in np.linspace(-1.6, 1.6, 5)]); f = colore(P[:, None, 0] + o[:, 0], P[:, None, 1] + o[:, 1]); R, G, B = np.moveaxis(f, -1, 0); l = f.mean(-1)
    return np.stack([l.mean(1), (G / (R + 1)).mean(1), (B / (G + 1)).mean(1), (R / (B + 1)).mean(1), l.std(1), (2 * G - R - B).mean(1)], 1).astype(np.float32)

def taratura(P):
    e = [x for x in json.loads((GREZZI / "osm" / "suolo.json").read_text())["elements"] if x.get("tags", {}).get("natural") == "tree" and x["tags"].get("leaf_type") in ("broadleaved", "needleleaved") and "lat" in x]
    Q = np.array(proietta(np.array([x["lon"] for x in e]), np.array([x["lat"] for x in e]))); Q = Q if Q.shape[1] == 2 else Q.T; L = np.array([x["tags"]["leaf_type"] == "needleleaved" for x in e]); d, k = cKDTree(P).query(Q); Q = np.where((d < 3)[:, None], P[k], Q)
    F = tratti(Q); m, s = F.mean(0), F.std(0); X = np.c_[(F - m) / s, np.ones(len(F))]; peso = np.where(L, (~L).sum() / L.sum(), 1.0); parte = np.random.default_rng(1).integers(0, 5, len(L))
    def stima(q):
        w = np.zeros(X.shape[1])
        for _ in range(3000): w -= .05 * (X[q].T @ ((1 / (1 + np.exp(-X[q] @ w)) - L[q]) * peso[q]) / peso[q].sum() + 1e-3 * w)
        return w
    prova = np.zeros(len(L))
    for c in range(5): prova[parte == c] = X[parte == c] @ stima(parte != c)
    print(f"controprova su {L.sum()} conifere e {(~L).sum()} latifoglie OSM, soglia 1: riconosciute {(prova[L] > 1).mean():.0%}, latifoglie scambiate {(prova[~L] > 1).mean():.0%}")
    return m, s, stima(np.ones(len(L), bool))

def macchie(x, y, passo, seme, quanti):
    """Rumore a macchie: ogni specie domina un gruppo di piante vicine, come nei boschi veri."""
    i, j = ((x - x.min()) / 10).astype(int), ((y - y.min()) / 10).astype(int); r = np.random.default_rng(seme); o = []
    for _ in range(quanti): f = gaussian_filter(r.random((i.max() + 2, j.max() + 2)).astype(np.float32), passo / 10); o.append(((f - f.mean()) / f.std())[i, j])
    return np.stack(o, 1)

def main():
    t = np.fromfile(USCITA / "alberi.bin", np.dtype([("x", "<u2"), ("y", "<u2"), ("t", "u1")])); terr = json.loads((USCITA / "territorio.json").read_text()); g = terr["terreno"]; P = np.stack([t["x"] / 4 + g["x0"], t["y"] / 4 + g["y0"]], 1); alto, cod = t["t"] & 63, t["t"] >> 6; vere = np.nonzero(cod < 2)[0]
    m, s, w = taratura(P[vere]); cella = np.floor(P[vere] / LATO).astype(int); ordine = np.lexsort(cella.T); tagli = np.nonzero(np.any(np.diff(cella[ordine], axis=0), 1))[0] + 1; gruppi = np.split(vere[ordine], tagli)
    with ProcessPoolExecutor(4) as ex: F = np.concatenate(list(ex.map(tratti, [P[q] for q in gruppi], chunksize=4)))
    v = np.full(len(P), -9.0); v[vere[ordine]] = np.c_[(F - m) / s, np.ones(len(F))] @ w
    # una chioma sola può ingannare: nei gruppi conta anche il colore dei vicini
    T = cKDTree(P[vere]); d, k = T.query(P[vere], 9, distance_upper_bound=14); vv = np.where(np.isfinite(d), np.r_[v[vere], 0][np.minimum(k, len(vere))], np.nan); medio = np.nanmean(vv, 1); quanti = np.isfinite(d).sum(1); scura = np.zeros(len(P), bool); scura[vere] = np.where(quanti >= 4, .4 * v[vere] + .6 * medio > .9, v[vere] > 1.3)
    linee = lambda f: [LineString(np.reshape(p, (-1, 2)) / 10) for q, _, p in terr["linee"] if f(q) and len(p) >= 4]
    def lontano(geom, S): i, dd = STRtree(geom).query_nearest(points(S), return_distance=True, all_matches=False); return i[1], dd
    S = P[vere]; acqua = lontano(linee(lambda q: q in ("waterway=stream", "waterway=river", "waterway=canal")), S)[1]; rocce = linee(lambda q: q == "natural=cliff"); qr, rupe = lontano(rocce, S); xr = np.array([r.centroid.x for r in rocce])[qr]
    case = lontano([Polygon(np.reshape(e[2], (-1, 2)) / 10) for e in json.loads((USCITA / "edifici.json").read_text()) if len(e[2]) >= 8], S)[1]; q = np.isfinite(d[:, 1:5]).sum(1); bosco = (quanti >= 8) & (d[:, 7] < 13)
    castagni = np.min([np.hypot(*(S - np.array(c)).T) for c in [(p[2] / 10, p[3] / 10) for p in terr["punti"] if p[1] in ("Monte Cerreto", "Murata")]] or [np.full(len(S), 1e9)], 0) < 450
    amb = np.where(rupe < 40, "rupe", np.where(acqua < 18, "acqua", np.where((case < 22) & ~bosco, "paese", np.where(bosco & castagni, "castagni", np.where(bosco & (rupe < 380) & (S[:, 0] > xr), "titano", np.where(bosco, "bosco", "campi"))))))
    sp = np.zeros(len(P), np.uint8); sp[cod == 2] = N["cespuglio"]; rn = np.random.default_rng(5); z = macchie(S[:, 0], S[:, 1], 28, 9, 11); G = -np.log(-np.log(rn.random((len(S), 11)))) * .55 + z * 1.0; s0 = np.zeros(len(S), np.uint8)
    for a, pesi in MISTI.items(): # scelta casuale ripetibile, con le proporzioni dell'ambiente e le macchie a fare la dominanza
        h = amb == a; L = np.full(11, -99.0)
        for n, p in pesi.items(): L[N[n]] = np.log(p) * 1.15
        s0[h] = np.argmax(G[h] + L, 1)
    c = rn.random(len(S)); al, stretta = alto[vere], cod[vere] == 1; largo = np.nanmean(np.where(np.isfinite(d), np.r_[medio, 0][np.minimum(k, len(vere))], np.nan), 1); pineta = bosco & (largo > np.quantile(largo[bosco], 1 - CONIFERE)); sc = scura[vere] | pineta   # nel bosco l'ombra scurisce tutto: vale la graduatoria
    s0 = np.where(pineta, np.where(z[:, 0] + (c - .5) > .1, N["pino"], np.where(c < .55, N["abete"], np.where(c < .8, N["cipresso"], N["cedro"]))), np.where(sc & (rupe >= 40), np.where(c < .34, N["cedro"], np.where(c < .62, N["pino"], np.where(c < .84, N["abete"], N["cipresso"]))), s0))
    s0 = np.where(stretta, np.where(v[vere] > 0, N["cipresso"], np.where(al >= 12, N["pioppo"], np.where(c < .5, N["cipresso"], s0))), s0); s0 = np.where((s0 == N["pino"]) & (al < 6), N["cedro"], s0); sp[vere] = s0
    q = np.r_[sp, np.zeros(len(sp) % 2, np.uint8)]; (q[::2] | q[1::2] << 4).astype(np.uint8).tofile(USCITA / "specie.bin")
    print("specie:", ", ".join(f"{n} {(sp == i).sum()}" for i, n in enumerate(NOMI))); print("ambienti:", ", ".join(f"{a} {(amb == a).sum()}" for a in MISTI), "· chiome di conifera", int(sc.sum()), "di cui in bosco", int(pineta.sum()))

if __name__ == "__main__": main()
