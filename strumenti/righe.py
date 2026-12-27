"""Segnaletica orizzontale di ogni strada: scrive `mezzeria` e `strisce` in grafo.json. Dopo superstrada.py e prima di opere.py, ripetibile.

Fonti, in ordine: 1) foto stradali lette a occhio (righe_foto.json: mezzeria, bordi, foto), estese ai tratti vicini della stessa strada;
2) ortofoto (misure.json), che vede solo le righe non coperte da alberi o ombre; 3) regola per classe e larghezza, ricavata dalle foto lette
(docs/dati.md): è una stima. Mezzeria: 0 assente, 1 tratteggiata, 2 continua, 3 continua in curva e tratteggiata in rettilineo.
Dove la foto mostra le righe ai bordi ma non la mezzeria, una strada a doppio senso è più stretta di 5,5 m: la larghezza non misurata si riduce."""
import collections, json
from pathlib import Path
import numpy as np
from shapely import Point, Polygon
from comune import USCITA, Grafo
from grafo import MISURE, SEGNO

QUI = Path(__file__).parent; STRETTA = 5.5; VICINO = 900

def main():
    G = Grafo(); g = json.loads((USCITA / "grafo.json").read_text()); W = np.fromfile(USCITA / "larghezze.bin", "u1"); K = np.r_[0, np.cumsum([a["n"] + 1 for a in G.archi])]; foto = json.loads((QUI / "righe_foto.json").read_text())
    confine = Polygon(np.reshape(json.loads((USCITA / "territorio.json").read_text())["confine"], (-1, 2)) / 10); meta = np.array([p[len(p) // 2, :2] for p in G.punti]); lungo = [float(np.hypot(*np.diff(p[:, :2], axis=0).T).sum()) for p in G.punti]
    lette = {i: (max(v)[0] if len({r[0] for r in v}) == 1 else 3 if min(r[0] for r in v) else max(v)[0], max(r[1] for r in v)) for i, a in enumerate(g["archi"]) if (v := foto.get(a["id"]))}
    vie = collections.defaultdict(list); [vie[(g["archi"][i]["nome"], g["archi"][i]["classe"])].append(i) for i in lette if g["archi"][i]["nome"] >= 0]; km = collections.Counter(); ristrette = 0
    via = collections.Counter(); [via.update({a["nome"]: lungo[i]}) for i, a in enumerate(g["archi"])]
    for i, a in enumerate(g["archi"]):
        c = a["classe"]; w = float(np.median(W[K[i]:K[i + 1]])) / 10; tipo = "regola"
        if c == "primary" and a["senso"] == 1 and not a["anello"]: continue        # superstrada: superstrada.py
        m = MISURE["archi"].get(a["id"]) if a["misurata"] else None; orto = (int(m["m"][0] > SEGNO) + int(m["m"][0] > 20), int(max(m["m"][1:]) > 10 and min(m["m"][1:]) > 1)) if m else (0, 0)
        vicine = [j for j in vie.get((a["nome"], c), []) if np.hypot(*(meta[j] - meta[i])) < VICINO] if a["nome"] >= 0 else []
        if c in ("service", "track", "pedestrian", "living_street") or a["fondo"] != "asfalto": r = (0, 0); tipo = "nessuna"
        elif i in lette: r = lette[i]; tipo = "foto"
        elif vicine and not a["anello"]: r = lette[min(vicine, key=lambda j: np.hypot(*(meta[j] - meta[i])))]; tipo = "stessa strada"
        elif c in ("primary", "secondary"): r = (3, 1)
        elif c == "tertiary": r = (3, 1) if confine.contains(Point(meta[i])) or a["misurata"] and w >= 6.5 else (0, 1)
        elif c == "unclassified": r = (3, 1) if w >= 6 and confine.contains(Point(meta[i])) else (0, int(w >= 4.5))
        elif c == "residential": r = (0, 0) if a["nome"] < 0 or w < 5 else (3, 1) if w >= 6 and via[a["nome"]] > 400 and confine.contains(Point(meta[i])) else (0, 1)
        else: r = (0, 1)
        if a["fondo"] == "asfalto" and tipo in ("regola", "nessuna") and max(orto): r = (max(orto[0], r[0]), max(orto[1], r[1])); tipo = "ortofoto"
        if a["anello"] or a["senso"] and w < 6.5: r = (0, r[1])
        if r[0] in (1, 2) and lungo[i] > 200: r = (3, r[1])     # una foto sola non dice dove cambia: si segue la curvatura
        if tipo in ("foto", "stessa strada") and r == (0, 1) and not a["senso"] and not a["misurata"] and w > STRETTA + .1: W[K[i]:K[i + 1]] = np.minimum(W[K[i]:K[i + 1]], round(STRETTA * 10)); a["larghezza"] = STRETTA; ristrette += 1
        a["mezzeria"], a["strisce"] = int(r[0]), int(r[1]); km[(c, tipo, "mezzeria" if r[0] else "bordi" if r[1] else "niente")] += lungo[i] / 1000
    W.tofile(USCITA / "larghezze.bin"); (USCITA / "grafo.json").write_text(json.dumps(g, ensure_ascii=False, separators=(",", ":")))
    for k, v in sorted(km.items()): print(*k, f"{v:.1f} km")
    print("ristrette a 5,5 m:", ristrette)

if __name__ == "__main__": main()
