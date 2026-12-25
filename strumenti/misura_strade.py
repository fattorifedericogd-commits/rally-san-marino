"""Misura larghezza e asse delle strade sulle ortofoto a 20 cm.

Per ogni stazione (ogni 2 m) si leva una sezione di ±16 m. La probabilità "asfalto" di ogni colore si impara dai dati stessi:
istogramma dei colori a meno di 1,2 m dall'asse contro quelli tra 7 e 15 m. Poi un programma dinamico cerca lungo la strada
la coppia (asse, larghezza) che separa meglio dentro e fuori, con variazioni graduali. Dove alberi od ombre coprono
la strada la misura non è attendibile: si interpola dai tratti vicini, e se mancano anche quelli resta la mediana della classe.
Seconda passata: la larghezza tipica della via (mediana delle stazioni con entrambi i bordi netti) guida quelle dubbie, dove
piazzali e marciapiedi si confondono con la strada. Le strisce si leggono come cresta di luminosità lungo asse e bordi.
Uso: python3 misura_strade.py [anno] -> dati-grezzi/misure<anno>.npz e, per il 2023, strumenti/misure.json
"""
import json, sys, time
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from scipy.ndimage import gaussian_filter, gaussian_filter1d, uniform_filter1d
from shapely import Polygon, contains, points, prepare
from comune import GREZZI, USCITA, progressiva
from ortofoto import colore, riquadro, LATO
import grafo

ANNO = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 2023
PS, SEMI, DS = .2, 16.0, 2.0
U = np.arange(-SEMI, SEMI + 1e-6, PS); SPOST = np.arange(-4, 4.01, .4); LARG = np.arange(2.4, 14.01, .2)
MISURABILI = {"motorway", "trunk", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified", "residential", "living_street", "service"}

def rete():
    """Geometria di partenza: rete OSM regolarizzata, senza correzioni."""
    _, W = grafo.carica(); archi = grafo.spezza(W); nodi, p, idx, arco, T = grafo.geometria(archi, misure=False)
    return archi, [p[v] for v in idx]

def confine():
    c = json.loads((USCITA / "territorio.json").read_text())["confine"]; b = Polygon(np.array(c if not isinstance(c[0], list) else c[0]).reshape(-1, 2) / 10).buffer(120); prepare(b); return b

def sezioni(p):
    s = progressiva(p); q = np.arange(DS / 2, s[-1], DS) if s[-1] > DS else np.array([s[-1] / 2])
    fine = np.arange(0, s[-1] + .5, .5); x, y = np.interp(fine, s, p[:, 0]), np.interp(fine, s, p[:, 1]); k = 9
    tx, ty = np.gradient(x), np.gradient(y)
    if len(tx) > k: tx, ty = uniform_filter1d(tx, k), uniform_filter1d(ty, k)
    tx, ty = np.interp(q, fine, tx), np.interp(q, fine, ty); n = np.hypot(tx, ty) + 1e-9; tx, ty = tx / n, ty / n
    x, y = np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1]); R = []
    for d in (-.67, 0, .67): R.append(colore(x[:, None] - ty[:, None] * U + tx[:, None] * d, y[:, None] + tx[:, None] * U + ty[:, None] * d, ANNO))
    return q, np.median(np.stack(R), 0).astype(np.uint8)

def esiste(p): return all((GREZZI / f"orto{'' if ANNO == 2023 else ANNO}" / f"{int(x // LATO)}_{int(y // LATO)}.jpg").exists() for x, y in p[::4, :2])

B = 32
def cella(c): c = c.astype(int) // 8; return (c[..., 0] * B + c[..., 1]) * B + c[..., 2]

def dinamico(P, attesa=0.0):
    """Coppia (asse, larghezza) per stazione. P = probabilità asfalto [stazioni, u]."""
    P = uniform_filter1d(P, 5, axis=0, mode="nearest") if len(P) > 5 else np.repeat(P.mean(0, keepdims=True), len(P), 0)
    C = np.concatenate([np.zeros((len(P), 1)), np.cumsum(P - .5, 1)], 1) * PS
    def integ(a, b): i = np.clip(((a + SEMI) / PS).round().astype(int), 0, len(U)); j = np.clip(((b + SEMI) / PS).round().astype(int), 0, len(U)); return C[:, j] - C[:, i]
    c, w = [a.ravel() for a in np.meshgrid(SPOST, LARG, indexing="ij")]; F = 1.4
    v = integ(c - w / 2, c + w / 2) - integ(c - w / 2 - F, c - w / 2) - integ(c + w / 2, c + w / 2 + F)       # dentro asfalto, fasce esterne no
    v = (v - .05 * np.abs(c) - .02 * w - (.2 * np.abs(w - attesa) if attesa else 0)).reshape(len(P), len(SPOST), len(LARG))
    passi = [(a, b) for a in (-1, 0, 1) for b in (-1, 0, 1)]; costo = np.array([.35 * abs(a + b / 2) + .35 * abs(a - b / 2) + .1 * abs(b) for a, b in passi]); D = v[0]; H = []
    for t in range(1, len(P)):
        E = np.pad(D, 1, constant_values=-1e9); Q = np.stack([E[1 + a:E.shape[0] - 1 + a, 1 + b:E.shape[1] - 1 + b] - k for (a, b), k in zip(passi, costo)]); h = Q.argmax(0); H.append(h); D = np.take_along_axis(Q, h[None], 0)[0] + v[t]
    i, j = np.unravel_index(D.argmax(), D.shape); R = [(i, j)]
    for h in H[::-1]: a, b = passi[h[i, j]]; i, j = i + a, j + b; R.append((i, j))
    R = np.array(R[::-1]); cs, ws = SPOST[R[:, 0]], LARG[R[:, 1]]
    sin, des = cs - ws / 2, cs + ws / 2; r = np.arange(len(P)); m = lambda a, b: (np.take_along_axis(C, np.clip(((b + SEMI) / PS).round().astype(int), 0, len(U))[:, None], 1) - np.take_along_axis(C, np.clip(((a + SEMI) / PS).round().astype(int), 0, len(U))[:, None], 1))[:, 0] / (b - a) + .5
    return cs, ws, m(sin, des), m(sin - F, sin), m(des, des + F)

def lavora(a):
    i, p = a; q, R = sezioni(p); return i, q, R

def cresta(R, u0, ampio=.8):
    """Luminosità in più di una riga chiara larga 1-2 pixel vicino a u0, mediata su 20 m di strada."""
    Y = R.astype(np.float32).mean(2); D = np.arange(-ampio, ampio + .01, PS); r = np.arange(len(Y))[:, None]
    I = lambda d: np.take_along_axis(Y, np.clip(np.round((u0[:, None] + D + d + SEMI) / PS).astype(int), 0, len(U) - 1), 1)
    V = np.minimum(I(0) - I(-.6), I(0) - I(.6)); V = np.clip(V, -25, 45); return uniform_filter1d(V, 9, axis=0, mode="nearest").max(1)

def valide(o, gradi, L):
    q, c, w, d, a, b = o[:6]; m = (d > .62) & (np.maximum(a, b) < .45) & (w < 13.5)
    for g, dist in ((gradi[0], q), (gradi[1], L - q)):
        if g > 2: m &= dist > w / 2 + 5                       # la bocca dell'incrocio non è la strada
    return m

def main():
    t0 = time.time(); archi, linee = rete(); b = confine()
    sel = [i for i, (a, p) in enumerate(zip(archi, linee)) if a[3]["tags"]["highway"] in MISURABILI and not (a[3]["att"]["galleria"] or a[3]["att"]["ponte"]) and contains(b, points(p[len(p) // 2])) and esiste(p)]
    sel.sort(key=lambda i: (linee[i][0, 0] // LATO, linee[i][0, 1] // LATO)); print(len(sel), "archi da misurare", f"{time.time() - t0:.0f} s", flush=True)
    with ProcessPoolExecutor(4) as ex: dati = list(ex.map(lavora, [(i, linee[i]) for i in sel], chunksize=40))
    print("sezioni", f"{time.time() - t0:.0f} s", flush=True)
    dentro, fuori = np.zeros(B ** 3), np.zeros(B ** 3); a, z = np.abs(U) < 1.2, (np.abs(U) > 7) & (np.abs(U) < 15)
    for i, _, R in dati:
        if archi[i][3]["att"]["fondo"] == "asfalto": dentro += np.bincount(cella(R[:, a]).ravel(), minlength=B ** 3); fuori += np.bincount(cella(R[:, z]).ravel(), minlength=B ** 3)
    s = lambda h: gaussian_filter(h.reshape(B, B, B), 1.0).ravel() / h.sum(); d, f = s(dentro) + 1e-9, s(fuori) + 1e-9; prob = d / (d + f)
    import collections; grado = collections.Counter(n for a in archi for n in a[:2]); lung = {i: progressiva(linee[i])[-1] for i in sel}
    via = lambda i: archi[i][3]["tags"].get("name") or f"w{archi[i][3]['id']}"; classe = lambda i: archi[i][3]["tags"]["highway"]
    P = {i: prob[cella(R)] for i, _, R in dati}; Q = {i: q for i, q, _ in dati}; F = {i: R for i, _, R in dati}; ok = lambda i, o: valide(o, [grado[n] for n in archi[i][:2]], lung[i])
    lotto = lambda e: dict(zip(P, ex.map(dinamico, P.values(), [e(i) for i in P], chunksize=60)))
    with ProcessPoolExecutor(4) as ex: uno = {i: (Q[i], *o) for i, o in lotto(lambda i: 0.0).items()}
    g = collections.defaultdict(list)
    for i, o in uno.items():
        m = ok(i, o) & (np.maximum(o[4], o[5]) < .33)
        for k in (via(i), classe(i)): g[k].append(o[2][m])
    med = {k: (float(np.median(v)), len(v)) for k, v in ((k, np.concatenate(v)) for k, v in g.items()) if len(v)}
    def attesa(i): return med[via(i)][0] if med.get(via(i), (0, 0))[1] >= 12 else med.get(classe(i), (4.6, 0))[0]
    with ProcessPoolExecutor(4) as ex: out = {i: (Q[i], *o) for i, o in lotto(attesa).items()}
    print("seconda passata", f"{time.time() - t0:.0f} s", flush=True)
    M, col = {}, []
    for i, o in out.items():
        q, c, w = o[:3]; m = ok(i, o); e = attesa(i); f = m.astype(float); k = 5.0
        pesa = lambda v, base, w0: gaussian_filter1d(np.r_[(f + w0) * 0 + f * v + w0 * base], k, mode="nearest") / gaussian_filter1d(f + w0, k, mode="nearest")
        cl, wl = pesa(c, 0.0, .03), pesa(w, e, .12); l = [cresta(F[i], cl + d) for d in (0, -wl / 2 + .3, wl / 2 - .3)]
        col.append((c, w, m, cl, wl, *l)); n = max(1, round(lung[i] / 10)); s = np.linspace(0, lung[i], n + 1); forti = [np.median(x[m]) if m.sum() > 4 else 0 for x in l]
        a, b, _, way = archi[i]; M[grafo.identificativo(way["id"], a, b)] = dict(l=np.round(np.interp(s, q, wl) * 10).astype(int).tolist(), a=np.round(np.interp(s, q, cl) * 10).astype(int).tolist(), q=round(float(m.mean()), 2), m=[round(float(x), 1) for x in forti])
    k = list(out); np.savez_compressed(GREZZI / f"misure{ANNO}.npz", arco=np.concatenate([np.full(len(Q[i]), i) for i in k]), s=np.concatenate([Q[i] for i in k]),
        **{n: np.concatenate([out[i][j] for i in k]).astype(np.float32) for j, n in ((3, "dentro"), (4, "sin"), (5, "des"))}, **{n: np.concatenate([x[j] for x in col]).astype(np.float32) for j, n in enumerate(("asse", "larg", "ok", "asse_l", "larg_l", "mezz", "rigas", "rigad"))}, prob=prob)
    if ANNO == 2023:
        cl = {c: round(v[0], 1) for c, v in med.items() if c in MISURABILI}
        (Path(__file__).parent / "misure.json").write_text(json.dumps(dict(fonte="misure su ortofoto AGEA 2023, Regione Emilia-Romagna; decimetri ogni 10 m circa: l = larghezza, a = spostamento dell'asse a sinistra, q = quota di stazioni leggibili, m = forza di mezzeria e strisce laterali", classi=cl, archi=M), separators=(",", ":"), ensure_ascii=False)); print(cl)
    print("fatto", f"{time.time() - t0:.0f} s")

if __name__ == "__main__": main()
