"""Ponti e gallerie da costruire su un livello proprio: scrive `opera` in grafo.json (1 impalcato, -1 galleria). Dopo superstrada.py, ripetibile.

Impalcato: un tratto `bridge` di OSM che scavalca un'altra strada della rete, oppure con almeno 2,2 m di vuoto sotto secondo il rilievo.
Gli altri `bridge` (tombini, fossi) restano sul terrapieno, con i parapetti. Galleria: i tratti `tunnel`, esclusi i passaggi a piedi e quelli attraverso un edificio."""
import json
import numpy as np
from scipy.spatial import cKDTree
from shapely import LineString, STRtree
from comune import USCITA, Grafo, quota

VUOTO = 2.2

def estendi(g, G, alto):
    """In OSM ponti e gallerie finiscono spesso dentro la strada che scavalcano, disegnata senza larghezza. L'opera prosegue nei tratti vicini
    finché non ne è fuori: `capi` = campioni in più all'inizio e alla fine del tratto, con il segno dell'opera."""
    K = np.r_[0, np.cumsum([a["n"] + 1 for a in G.archi])]; W = np.fromfile(USCITA / "larghezze.bin", "u1") / 20; P = np.concatenate(G.punti); q = np.concatenate([np.full(a["n"] + 1, i) for i, a in enumerate(G.archi)]); R = W + np.array([a["banchina"] for a in G.archi])[q]; T = cKDTree(P[:, :2])
    di = {}; n = 0
    for i, a in enumerate(g["archi"]): a.pop("capi", None); di.setdefault(a["da"], []).append((i, 0)); di.setdefault(a["a"], []).append((i, 1))
    for i, a in enumerate(g["archi"]):
        if not a["opera"]: continue
        for nodo in (a["da"], a["a"]):
            for k, e in di[nodo]:
                b = g["archi"][k]
                if k == i or b["opera"]: continue
                p = G.punti[k][::-1] if e else G.punti[k]; r = (W[K[k]:K[k + 1]][::-1] if e else W[K[k]:K[k + 1]]) + b["banchina"]; m = 0
                for j in range(min(len(p), 14)):
                    v = [u for u in T.query_ball_point(p[j, :2], r[j] + 9) if q[u] != k and (P[u, 2] - p[j, 2]) * -a["opera"] > 2.8 and np.hypot(*(P[u, :2] - p[j, :2])) < r[j] + R[u] + .3]
                    if v: m = j + 1
                if m: b.setdefault("capi", [0, 0])[e] = a["opera"] * min(m, len(p) - 1); n += 1
    return n

def main():
    G = Grafo(); g = json.loads((USCITA / "grafo.json").read_text()); L = [LineString(p[:, :2]) for p in G.punti]; T = STRtree(L); alto = lambda a: a["livello"] + a["ponte"] - a["galleria"]; conta = [0, 0, 0]
    for i, (a, p) in enumerate(zip(g["archi"], G.punti)):
        incroci = [j for j in T.query(L[i], predicate="crosses") if alto(G.archi[j]) != alto(G.archi[i]) and not {a["da"], a["a"]} & {G.archi[j]["da"], G.archi[j]["a"]}]; o = 0
        if a["galleria"] and a["classe"] != "pedestrian" and a["livello"] < 0: o = -1
        elif a["ponte"] and (any(alto(G.archi[j]) < alto(G.archi[i]) for j in incroci) or np.max(p[:, 2] - quota(p[:, :2])) > VUOTO): o = 1
        a["opera"] = o; conta[o] += 1
    estese = estendi(g, G, alto)
    (USCITA / "grafo.json").write_text(json.dumps(g, ensure_ascii=False, separators=(",", ":"))); print(f"impalcati {conta[1]}, gallerie {conta[-1]}, tratti vicini compresi in parte {estese}")

if __name__ == "__main__": main()
