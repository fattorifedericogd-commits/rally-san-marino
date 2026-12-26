"""Superstrada a carreggiate separate: larghezza ricavata dalla distanza tra i due assi, corsie, spartitraffico e lampioni centrali.

Le foto stradali del 2022 (docs/luoghi.md) mostrano due corsie per senso con mezzeria tratteggiata, strisce ai bordi e barriera centrale, in cemento
a nord del ponte di confine e in acciaio altrove. Aggiorna larghezze.bin e grafo.json sul posto (ripetibile) e scrive spartitraffico.json per dettagli.py.
`fonti_foto.json` = punti di ripresa: servono a contare i tratti documentati. La barriera c'è su tutta la superstrada (confermato da Federico), interrotta solo a incroci e attraversamenti. Passo dei lampioni stimato in 33 m."""
import json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from comune import USCITA, Grafo

QUI = Path(__file__).parent; BARRIERA = .9; MAX, MIN = 8.2, 5.2; CONFINE = np.array([2671.9, 4708.0])

def main():
    G = Grafo(); f = USCITA / "larghezze.bin"; W = np.fromfile(f, "u1"); K = np.r_[0, np.cumsum([a["n"] + 1 for a in G.archi])]; grezzo = json.loads((USCITA / "grafo.json").read_text())
    su = [i for i, a in enumerate(G.archi) if a["classe"] == "primary" and a["senso"] == 1]; foto = cKDTree(np.array(json.loads((QUI / "fonti_foto.json").read_text()), float))
    P = [G.punti[i][:, :2] for i in su]; D = [np.gradient(p, axis=0) for p in P]; D = [d / (np.hypot(*d.T)[:, None] + 1e-9) for d in D]; A, B = np.concatenate(P), np.concatenate(D); T = cKDTree(A)
    altre = [(G.punti[i][:, :2], a["classe"]) for i, a in enumerate(G.archi) if not (a["classe"] == "primary" and a["senso"] == 1) and not a["ponte"] and not a["galleria"]]
    vie = cKDTree(np.concatenate([p for p, _ in altre])); piedi = cKDTree(np.array([s[:2] for s in json.loads((USCITA / "dettagli.json").read_text())["strisce"]]) / 10)
    rot = [(r["x"] + r["cx"], r["y"] + r["cy"], max(r["isola"], r["sormonto"]) + 5) for r in json.loads((USCITA / "dettagli.json").read_text())["rotonde"]]; tondo = lambda m: np.any([np.hypot(*(m - [x, y]).T) < r for x, y, r in rot], axis=0)
    linee, lampioni, n = [], [], 0; coperti = cKDTree(np.zeros((1, 2)) + 1e6); gia = []
    for i, p, d in zip(su, P, D):
        dist = np.full(len(p), np.nan); meta = np.full((len(p), 2), np.nan)
        for k in range(len(p)):
            for j in T.query_ball_point(p[k], 16):
                v = A[j] - p[k]
                if B[j] @ d[k] < -.9 and abs(v @ d[k]) < 2.2:
                    x = abs(v @ np.array([-d[k][1], d[k][0]]))
                    if not dist[k] <= x: dist[k] = x; meta[k] = p[k] + v / 2
        w = np.full(len(p), MAX); ok = np.isfinite(dist)
        if ok.any(): w = np.clip(np.interp(np.arange(len(p)), np.flatnonzero(ok), dist[ok]) - BARRIERA, MIN, MAX)
        W[K[i]:K[i + 1]] = np.round(np.convolve(np.pad(w, 3, "edge"), np.ones(7) / 7, "valid") * 10); documentata = np.median(foto.query(p)[0]) < 25; n += documentata
        grezzo["archi"][i].update(larghezza=round(float(np.median(w)), 1), mezzeria=int(documentata or G.archi[i]["corsie"] >= 2), strisce=1, misurata=0)
        buono = ok & (dist < 16) & (vie.query(meta if ok.all() else np.nan_to_num(meta, nan=1e6))[0] > 5.5) & (piedi.query(np.nan_to_num(meta, nan=1e6))[0] > 3.2)
        buono &= ~tondo(np.nan_to_num(meta, nan=1e6))
        if len(gia): buono &= coperti.query(np.nan_to_num(meta, nan=1e6))[0] > 1.6   # già tracciata dall'altra carreggiata
        s = 0
        while s < len(p):
            if not buono[s]: s += 1; continue
            e = s
            while e + 1 < len(p) and buono[e + 1]: e += 1
            q = meta[s:e + 1]
            if e - s >= 1:
                nord = (q.mean(0) - CONFINE) @ np.array([.64, .77]) > 0; linee.append(["newjersey" if nord else "spartitraffico", *q.round(1).ravel().tolist()]); passi = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
                for t in np.arange(12, passi[-1] - 4, 33.) if not nord else []: k = int(np.searchsorted(passi, t)); g = q[min(k + 1, len(q) - 1)] - q[max(k - 1, 0)]; lampioni.append([*q[k].round(1).tolist(), round(float(np.degrees(np.arctan2(g[1], g[0]))))])
            s = e + 1
        gia.append(meta[buono]); tutti = np.concatenate(gia); coperti = cKDTree(tutti) if len(tutti) else coperti
    bar = cKDTree(np.concatenate([np.reshape(l[1:], (-1, 2)) for l in linee])); tot = cop = inc = 0
    for p, d in zip(P, D):
        for k in range(len(p)):
            v = [A[j] - p[k] for j in T.query_ball_point(p[k], 16) if B[j] @ d[k] < -.9 and abs((A[j] - p[k]) @ d[k]) < 2.2]
            if not v: continue
            m = p[k] + min(v, key=lambda q: np.hypot(*q)) / 2; tot += 1; c = bar.query(m)[0] < 3; cop += c; inc += not c and (vie.query(m)[0] <= 7 or piedi.query(m)[0] <= 5 or bool(tondo(m[None])[0]))
    print(f"tratti a carreggiate separate: {cop / tot:.1%} con barriera, {inc / tot:.1%} incroci e attraversamenti, {(tot - cop - inc) / tot:.1%} scoperti")
    W.tofile(f); (USCITA / "grafo.json").write_text(json.dumps(grezzo, ensure_ascii=False, separators=(",", ":"))); (QUI / "spartitraffico.json").write_text(json.dumps(dict(linee=linee, lampioni=lampioni), separators=(",", ":")))
    print("archi", len(su), "documentati", n, "barriera m", round(sum(np.hypot(*np.diff(np.reshape(l[1:], (-1, 2)), axis=0).T).sum() for l in linee)), "lampioni", len(lampioni), "larghezza mediana", np.median(np.concatenate([W[K[i]:K[i + 1]] for i in su])) / 10)

if __name__ == "__main__": main()
