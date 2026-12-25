"""Ricostruisce le salite di riferimento sul grafo e confronta con climbfinder.com. Esce con 1 se una non rientra."""
import json, sys
import numpy as np
from comune import Grafo, RADICE, progressiva, quota
from percorso import nodo_vicino, sagoma, sintesi, trova

def misura(g, s):
    vietati = {k for k, a in enumerate(g.archi) if a["classe"] in ("service", "track", "pedestrian")}
    a, _ = nodo_vicino(g, *s["inizio"]); b, _ = nodo_vicino(g, *s["fine"])
    P = trova(g, s["strade"], a, b, fuori=8, vietati=vietati)
    l = g.linea(P); t = progressiva(l); d = l[-1, 2] - l[0, 2]
    return dict(passi=P, linea=l, prog=t, km=t[-1] / 1000, dislivello=d, media=d / t[-1] * 100, max100=sagoma(l[:, 2], t)[0] * 100)

def punti_ripidi(g, m, soglia):
    """Tratti di 100 m oltre soglia: (km, pendenza, via, incertezza della quota per 10 m di spostamento laterale)."""
    x = np.arange(0, m["prog"][-1], 5.0); h = np.interp(x, m["prog"], m["linea"][:, 2]); p = (h[20:] - h[:-20]) / 1.0
    vie = np.concatenate([[g.meta["nomi"][g.archi[k]["nome"]] if g.archi[k]["nome"] >= 0 else "senza nome"] * (len(g.punti[k]) - 1) for k, _ in m["passi"]])
    out = []
    for j in p.argsort()[::-1]:
        if p[j] < soglia: break
        if all(abs(x[j] - o[0]) > 150 for o in out):
            i = np.searchsorted(m["prog"], x[j] + 50); q = m["linea"][i, :2]; u = m["linea"][i + 1, :2] - m["linea"][i - 1, :2]; u /= np.hypot(*u); n = np.array([-u[1], u[0]])
            out.append((x[j], p[j], vie[i], abs(quota((q + 5 * n)[None])[0] - quota((q - 5 * n)[None])[0])))
    return out

def main():
    g = Grafo(); d = json.loads((RADICE / "strumenti/salite.json").read_text()); T = d["tolleranze"]; tutto = True
    print("| Salita | Lunghezza (rif.) | Media (rif.) | 100 m più ripidi (rif.) | Dislivello (rif.) | Esito |\n|---|---|---|---|---|---|"); note = []
    for s in d["salite"]:
        m = misura(g, s)
        ok = dict(lunghezza=abs(m["km"] / s["km"] - 1) <= T["lunghezza"], media=abs(m["media"] - s["media"]) <= T["media_punti"],
                  max100=abs(m["max100"] - s["max100"]) <= T["max100_punti"], dislivello=abs(m["dislivello"] / s["dislivello"] - 1) <= T["dislivello"])
        no = [k for k, v in ok.items() if not v]; tutto &= not no
        print(f"| {s['nome']} | {m['km']:.2f} km ({s['km']}) | {m['media']:.1f}% ({s['media']}) | {m['max100']:.1f}% ({s['max100']}) | {m['dislivello']:.0f} m ({s['dislivello']}) | {'rientra' if not no else 'fuori: ' + ', '.join(no)} |")
        for r in punti_ripidi(g, m, s["max100"] + T["max100_punti"]):
            note.append(f"- {s['nome']}, km {r[0] / 1000:.2f}, {r[2]}: {r[1]:.1f}%. 10 m di spostamento laterale cambiano la quota DEM di {r[3]:.1f} m")
        if "-v" in sys.argv: print({k: round(v) for k, v in sintesi(g, m["passi"]).items()})
    print("\nTratti di 100 m oltre la tolleranza:\n" + "\n".join(note)); return 0 if tutto else 1

if __name__ == "__main__": sys.exit(main())
