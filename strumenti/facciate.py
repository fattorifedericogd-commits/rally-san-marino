"""Facciate degli edifici: rilievo da foto stradali (facciate.json, in coordinate locali) e insegne -> public/dati/facciate.json.

Ogni riga: [indice in edifici.json, colore (-1 se ignoto), piani (0 se ignoti), balconi, oscuranti, piano terra, muro].
balconi: 0 nessuno, 1 pochi, 2 diversi, 3 continui. oscuranti: 0 nessuno, 1 persiane, 2 tapparelle.
piano terra: 0 abitazione, 1 garage, 2 negozi, 3 vetrata, 4 arcate, 5 cieco. muro: 0 intonaco, 1 pietra, 2 mattone, 3 pannelli, 4 vetro, 5 cemento.
Le foto servono solo a misurare: nessuna immagine entra nel gioco o nel deposito. Fonte e licenza in docs/luoghi.md."""
import json, re
from pathlib import Path
import numpy as np
from shapely import Point, Polygon, STRtree
from comune import USCITA

OSC = ["", "persiane", "tapparelle"]; TERRA = ["", "garage", "negozi", "vetrata", "arcate", "cieco"]; MURO = ["intonaco", "pietra", "mattone", "pannelli", "vetro", "cemento"]

def main():
    ed = json.loads((USCITA / "edifici.json").read_text()); P = [Polygon(np.reshape(e[2], (-1, 2)) / 10).buffer(0) for e in ed]; T = STRtree(P); o = {}; persi = 0
    for r in json.loads((Path(__file__).parent / "facciate.json").read_text()):
        p = Point(r["x"], r["y"]); k = [int(i) for i in T.query(p, "intersects")]
        if not k: persi += 1; continue
        o[k[0]] = [int(r["colore"], 16), r["piani"], r["balconi"], OSC.index(r["oscuranti"]), TERRA.index(r["terra"]), MURO.index(r["muro"])]
    n = len(o)
    for x, y, _, _, _, tipo, nome, *_ in json.loads((USCITA / "dettagli.json").read_text())["insegne"]:
        p = Point(x / 10, y / 10); k = int(T.nearest(p)); a = P[k].area
        if k in o or P[k].distance(p) > 1 or ed[k][1] in ("roof", "church"): continue
        if re.search(r"scuola|università|ospedale|asil|gendarm|polizia|casa di|tribunale|museo|palazzo", nome, re.I): o[k] = [-1, 0, 0, 2, 0, 0]
        elif re.search(r"hotel|hostel|regent|palace", nome, re.I): o[k] = [-1, 4 if a > 400 else 3, 3, 0, 2, 0]
        elif a > 600 or a > 300 and re.search(r"super|coop|conad|coal|market|brico|centro", nome, re.I): o[k] = [-1, 0, 0, 0, 2, 3]
        else: o[k] = [-1, 0, 2, 2, 2, 0]
    (USCITA / "facciate.json").write_text(json.dumps([[k, *o[k]] for k in sorted(o)], separators=(",", ":"))); print("rilevate", n, "senza edificio", persi, "con insegna", len(o) - n)

if __name__ == "__main__": main()
