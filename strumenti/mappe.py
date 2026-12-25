"""Mappe di controllo in docs/mappe: strade colorate per pendenza e prove speciali con profilo."""
import json, sys
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.collections import LineCollection
from matplotlib.colors import BoundaryNorm, LightSource, ListedColormap
from comune import Grafo, MAPPE, USCITA, progressiva

LIM = [0, 3, 6, 9, 12, 15, 20, 45]; COL = ListedColormap(["#2c7fb8", "#7fcdbb", "#c7e9b4", "#fed976", "#fd8d3c", "#e31a1c", "#67001f"]); NORMA = BoundaryNorm(LIM, COL.N)
CREDITI = "Strade © OpenStreetMap contributors (ODbL) · Quote TINITALY 1.1, INGV (CC BY 4.0)"

def base():
    t = json.loads((USCITA / "territorio.json").read_text()); m = t["terreno"]
    z = np.fromfile(USCITA / "terreno.bin", "<u2").reshape(m["righe"], m["colonne"]) / 10
    return t, z, LightSource(315, 45).hillshade(z, dx=10, dy=10, vert_exag=1), [m["x0"], m["x0"] + 10 * (m["colonne"] - 1), m["y0"], m["y0"] + 10 * (m["righe"] - 1)]

def pendenza(p):
    """Pendenza in % per segmento, mediata su 30 m."""
    s = progressiva(p); c = (s[1:] + s[:-1]) / 2; a, b = np.maximum(c - 15, 0), np.minimum(c + 15, s[-1])
    return np.abs(np.interp(b, s, p[:, 2]) - np.interp(a, s, p[:, 2])) / np.maximum(b - a, 1) * 100

def rete(ax, g, ks, lw):
    q = [g.punti[k] for k in ks]; seg = np.concatenate([np.stack([p[:-1, :2], p[1:, :2]], 1) for p in q])
    l = LineCollection(seg, cmap=COL, norm=NORMA, linewidths=np.concatenate([np.full(len(p) - 1, w) for p, w in zip(q, lw)]), capstyle="round"); l.set_array(np.concatenate([pendenza(p) for p in q])); ax.add_collection(l); return l

def mappa_pendenze(g, t, h, ext):
    f, ax = plt.subplots(figsize=(17, 20)); ax.imshow(h, cmap="gray", extent=ext, origin="lower", alpha=.35, vmin=0, vmax=1)
    w = dict(primary=2.6, trunk=2.6, secondary=2.2, tertiary=1.8, unclassified=1.2, residential=1, track=.6, service=.5); ks = sorted(range(len(g.archi)), key=lambda k: w.get(g.archi[k]["classe"], .5))
    l = rete(ax, g, ks, [w.get(g.archi[k]["classe"], .5) for k in ks]); c = np.array(t["confine"]).reshape(-1, 2) / 10; ax.plot(*c.T, "k--", lw=1.4)
    for tipo, n, x, y in t["punti"]:
        if tipo in ("place=town", "place=city", "place=village") and ext[0] < x / 10 < ext[1] and ext[2] < y / 10 < ext[3]: ax.text(x / 10, y / 10, n, fontsize=12, weight="bold", ha="center", bbox=dict(fc="white", alpha=.75, lw=0, pad=1.5))
    ax.set(xlim=ext[:2], ylim=ext[2:], aspect="equal", title="Pendenza delle strade (%), media su 30 m", xlabel="metri dall'origine locale (UTM 33N)"); ax.text(.01, .008, CREDITI, transform=ax.transAxes, fontsize=9)
    f.colorbar(l, shrink=.5, label="%"); f.savefig(MAPPE / "pendenze.png", dpi=110, bbox_inches="tight"); plt.close(f)

def mappe_prove(g, t, h, ext):
    P = json.loads((USCITA / "prove.json").read_text()); f, A = plt.subplots(4, 3, figsize=(27, 27), gridspec_kw=dict(height_ratios=[3, 1, 3, 1]))
    for i, s in enumerate(P):
        ax, ap = A[i // 3 * 2, i % 3], A[i // 3 * 2 + 1, i % 3]; passi = g.passi(s); ks = [k for k, _ in passi]; l = g.linea(passi); d = progressiva(l)
        c = (l.min(0) + l.max(0))[:2] / 2; r = max((l.max(0) - l.min(0))[:2].max() / 2 + 200, 700); ax.imshow(h, cmap="gray", extent=ext, origin="lower", alpha=.3, vmin=0, vmax=1)
        for k, p in enumerate(g.punti):
            if (np.abs(p[0, :2] - c) < r * 1.2).all(): ax.plot(p[:, 0], p[:, 1], color="#888", lw=.7)
        ax.plot(l[:, 0], l[:, 1], color="k", lw=6, solid_capstyle="round"); rete(ax, g, ks, [4] * len(ks)); fatti = set()
        for k in sorted(ks, key=lambda k: -g.lung[k]):
            n = g.archi[k]["nome"]; p = g.punti[k]
            if n >= 0 and n not in fatti: fatti.add(n); ax.annotate(g.meta["nomi"][n], p[len(p) // 2, :2], xytext=(9, 7), textcoords="offset points", fontsize=9, bbox=dict(fc="white", alpha=.8, lw=0, pad=1))
        for m in range(1000, int(d[-1]), 1000): q = l[np.searchsorted(d, m)]; ax.plot(*q[:2], "o", ms=13, mfc="w", mec="k"); ax.text(*q[:2], m // 1000, ha="center", va="center", fontsize=8)
        for a in np.arange(150, d[-1], 400): j = np.searchsorted(d, a); u = l[min(j + 4, len(l) - 1), :2] - l[j, :2]; ax.annotate("", l[j, :2] + u, l[j, :2], arrowprops=dict(arrowstyle="-|>", color="k", mutation_scale=17))
        ax.plot(*l[0, :2], "o", ms=17, mfc="#1a9850", mec="w", zorder=9); ax.plot(*l[-1, :2], "s", ms=15, mfc="#d73027", mec="w", zorder=9)
        ax.set(xlim=(c[0] - r, c[0] + r), ylim=(c[1] - r, c[1] + r), aspect="equal", xticks=[], yticks=[]); ax.set_title(f"{s['nome']} · {d[-1] / 1000:.2f} km", fontsize=17)
        ap.fill_between(d / 1000, l[:, 2].min() - 15, l[:, 2], color="#bbb"); ap.plot(d / 1000, l[:, 2], "k"); ap.set(xlabel="km", ylabel="quota (m)", xlim=(0, d[-1] / 1000)); ap.margins(y=0)
    f.suptitle("Prove speciali: percorsi ricostruiti (verde = partenza, rosso = arrivo, colore = pendenza)\n" + CREDITI, fontsize=17); f.tight_layout(rect=(0, 0, 1, .98)); f.savefig(MAPPE / "prove.png", dpi=75); plt.close(f)

if __name__ == "__main__":
    MAPPE.mkdir(parents=True, exist_ok=True); g = Grafo(); t, _, h, ext = base()
    if "prove" not in sys.argv: mappa_pendenze(g, t, h, ext)
    if "pendenze" not in sys.argv: mappe_prove(g, t, h, ext)
