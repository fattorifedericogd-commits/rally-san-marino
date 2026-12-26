"""Verifica indipendente delle pendenze: ricalcola l'altimetria senza una traccia GPS precisa e la usa come metro. Uso: verifica_tracce.py [numero traccia]."""
import json, sys
import numpy as np
from shapely import Polygon, contains_xy
import grafo
from comune import Grafo, USCITA
from tracce import coppie

PRECISE = (891394, 1852718, 1262062)       # altimetri che fuori confine sbagliano circa 1 punto contro il modello regionale a 5 m

def main(quali):
    archi = grafo.spezza(grafo.carica()[1]); _, p, idx, arco, T = grafo.geometria(archi); m = coppie(p, idx)
    c = Polygon(np.array(json.loads((USCITA / "territorio.json").read_text())["confine"]).reshape(-1, 2) / 10); dentro = contains_xy(c, p[:, 0], p[:, 1])
    for t in quali:
        z, h, _, _ = grafo.altimetria(archi, p, idx, arco, T, misure=m[m[:, 0] != t]); q = m[m[:, 0] == t]; i, j = q[:, 1].astype(int), q[:, 2].astype(int); ok = dentro[i] & dentro[j]
        e = lambda z: np.abs((z[j] - z[i] - q[:, 4]) / q[:, 3] * 100)[ok]; f = lambda v: f"tipico {1.48 * np.median(v):.2f}, 90° percentile {np.percentile(v, 90):.1f}"
        print(f"traccia {t}, {ok.sum()} tratti da 80 m in San Marino, errore di pendenza in punti: TINITALY {f(e(h))} | altimetria senza la traccia {f(e(z))}", flush=True)

if __name__ == "__main__": main([int(x) for x in sys.argv[1:]] or PRECISE)
