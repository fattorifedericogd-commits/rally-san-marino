"""Ricerca di percorsi continui sul grafo seguendo un elenco ordinato di strade."""
import heapq
import numpy as np
from comune import Grafo, normalizza, proietta, progressiva

def sagoma(z, s, finestra=100.0):
    """Pendenza media (con segno) massima e minima su una finestra mobile."""
    g = np.arange(0, s[-1] + 1e-6, 5.0); h = np.interp(g, s, z); k = max(1, int(finestra // 5))
    p = (h[k:] - h[:-k]) / (k * 5); return p.max(), p.min()

def nodo_vicino(g, lon, lat):
    d = np.hypot(*(g.nodi[:, :2] - proietta(lon, lat)).T)
    # solo nodi raggiungibili da strade con nome, per evitare stradine private
    ok = np.array([any(g.archi[k]["classe"] not in ("service", "track", "pedestrian") for k, _, _ in a) for a in g.adj]); d[~ok] = 1e9
    i = int(d.argmin()); return i, float(d[i])

def ricerca(g, strade, inizio=None, fuori=4.0, versi=True, vietati=(), ripeti=3.0, area=None):
    """Dijkstra su stati (arco, verso, indice strada, percorsa): tocca le strade nell'ordine dato, senza inversioni a U.

    Gli archi fuori elenco costano `fuori` volte la lunghezza. Restituisce (arrivi, prec) dove arrivi
    associa a ogni nodo il miglior stato finale valido.
    """
    S = [set(map(normalizza, s if isinstance(s, (list, tuple)) else [s])) for s in strade]; K = len(S)
    dist, prec, H, arrivi = {}, {}, [], {}
    def metti(st, c, da):
        if c < dist.get(st, 1e18): dist[st] = c; prec[st] = da; heapq.heappush(H, (c, st))
    def espandi(n, i, u, c, da, ultimo):
        for k, m, v in g.adj[n]:
            if k == ultimo or k in vietati or (versi and g.archi[k]["senso"] == -v) or (area is not None and not area[m]): continue
            nome = g.nomi[k]
            if u and i < K - 1 and nome in S[i + 1]: metti((k, v, i + 1, 1), c + g.lung[k], da)
            if nome in S[i]: metti((k, v, i, 1), c + g.lung[k], da)
            else: metti((k, v, i, u), c + g.lung[k] * fuori, da)
    for n in ([inizio] if inizio is not None else range(len(g.nodi))): espandi(n, 0, 0, 0.0, None, -1)
    while H:
        c, st = heapq.heappop(H)
        if c > dist[st]: continue
        k, v, i, u = st; n = g.archi[k]["a" if v == 1 else "da"]
        if i == K - 1 and u and n not in arrivi: arrivi[n] = (c, st)
        espandi(n, i, u, c, st, k)
    return arrivi, prec

def ricostruisci(prec, st):
    out = []
    while st: out.append(st[:2]); st = prec[st]
    return out[::-1]

def trova(g, strade, inizio, fine, **par):
    arrivi, prec = ricerca(g, strade, inizio, **par)
    if fine not in arrivi: raise ValueError(f"nessun percorso continuo per {strade}")
    return ricostruisci(prec, arrivi[fine][1])

def sintesi(g, passi):
    import collections
    q = collections.OrderedDict()
    for k, _ in passi:
        a = g.archi[k]; n = g.meta["nomi"][a["nome"]] if a["nome"] >= 0 else f"({a['classe']} senza nome)"; q[n] = q.get(n, 0) + g.lung[k]
    return q
