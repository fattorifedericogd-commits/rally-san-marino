"""Traccia le prove ufficiali sul grafo e le scrive in public/dati/prove.json nel formato comune delle tappe (docs/tappe.md)."""
import json
import numpy as np
from comune import Grafo, RADICE, USCITA, normalizza, progressiva
from percorso import nodo_vicino, ricerca, ricostruisci, sagoma, sintesi

def nodo(g, c, strada):
    """Nodo più vicino tra quelli toccati dalla strada indicata."""
    from comune import proietta
    q = {normalizza(x) for x in ([strada] if isinstance(strada, str) else strada)}
    n = sorted({e for k, v in enumerate(g.nomi) if v in q for e in (g.archi[k]["da"], g.archi[k]["a"])})
    d = np.hypot(*(g.nodi[n][:, :2] - proietta(*c)).T); return n[int(d.argmin())], d.min()

def traccia(g, s):
    via = s.get("percorso", s["strade"]); a, da = nodo(g, s["inizio"], via[0]); b, db = nodo(g, s["fine"], via[-1])
    assert max(da, db) < 5, f"{s['nome']}: partenza o arrivo lontani dal grafo"
    q = {normalizza(x) for y in via for x in ([y] if isinstance(y, str) else y)}
    xy = np.vstack([g.punti[k][:, :2] for k, n in enumerate(g.nomi) if n in q]); lo, hi = xy.min(0) - 300, xy.max(0) + 300
    area = ((g.nodi[:, :2] > lo) & (g.nodi[:, :2] < hi)).all(1)
    arrivi, prec = ricerca(g, via, a, versi=False, area=area)      # in prova le strade sono chiuse: i sensi unici non valgono
    return ricostruisci(prec, arrivi[b][1])

def main():
    g = Grafo(); d = json.loads((RADICE / "strumenti/prove.json").read_text()); out = []; noti = set(g.nomi)
    print("| Prova | Lunghezza | Rif. | Scarto | Salita / discesa | 100 m più ripidi | Sterrato | Fuori elenco |\n|---|---|---|---|---|---|---|---|"); note = []
    for s in d["prove"]:
        P = traccia(g, s); l = g.linea(P); t = progressiva(l); dz = np.diff(np.interp(np.arange(0, t[-1], 10), t, l[:, 2])); su, giu = sagoma(l[:, 2], t)
        nomi = {normalizza(x) for y in s["strade"] for x in ([y] if isinstance(y, str) else y)}
        fuori = sum(g.lung[k] for k, _ in P if g.nomi[k] not in nomi); st = sum(g.lung[k] for k, _ in P if g.archi[k]["fondo"] in ("sterrato", "ghiaia"))
        rif = s["km_rif"]; print(f"| {s['nome']} | {t[-1] / 1000:.2f} km | {rif or '—'} | {f'{(t[-1] / 1000 / rif - 1):+.0%}' if rif else '—'} | {dz[dz > 0].sum():.0f} / {-dz[dz < 0].sum():.0f} m | {su:.0%} / {giu:.0%} | {st:.0f} m | {fuori:.0f} m |")
        manca = [y for y in s["strade"] if not {normalizza(x) for x in ([y] if isinstance(y, str) else y)} & noti]
        perc = {g.nomi[k] for k, _ in P}; lat = [y for y in s["strade"] if y not in manca and not {normalizza(x) for x in ([y] if isinstance(y, str) else y)} & perc]
        note.append(f"- **{s['nome']}**: {' → '.join(f'{n} {v:.0f} m' for n, v in sintesi(g, P).items())}. Assenti in OSM: {manca or 'nessuna'}. In elenco ma non percorse: {lat or 'nessuna'}. {s['nota']}")
        out.append(dict(formato=1, id=s["id"], nome=s["nome"], origine="ufficiale", tipo="tratta", giri=1,
                        punti=[s["inizio"], s["fine"]], percorso=[[g.archi[k]["id"], int(v)] for k, v in P],
                        ambiente=dict(ora="tramonto", meteo="sereno", stagione="autunno")))
    print("\n" + "\n".join(note)); (USCITA / "prove.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))

if __name__ == "__main__": main()
