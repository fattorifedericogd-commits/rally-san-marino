"""Auto in sosta dalle ortofoto 2023 -> strumenti/auto.json (centro, direzione, lunghezza, tinta; righe degli stalli), che dettagli.py porta nel gioco.

Due piccole reti convoluzionali (auto_rete.npz) addestrate su auto vere delle stesse foto incollate su sfondi veri: esempi raccolti con YOLO11-obb.
Restano fuori le auto sulla carreggiata, che nella foto erano in marcia, e ciò che cade sui tetti. Richiede torch: pip install torch --index-url https://download.pytorch.org/whl/cpu
Uso: python3 auto_foto.py [parte parti]; senza argomenti unisce le parti già calcolate.
"""
import json, math, sys, time
import numpy as np
from scipy.ndimage import maximum_filter
from scipy.spatial import cKDTree
from shapely import Polygon, STRtree, points
from comune import GREZZI, RADICE, USCITA, Grafo
from ortofoto import LATO, colore

G, L, PASSO, SOGLIA = .2, 80, 74, .17
TINTE = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in "f1f1ee b9bdc2 7d8288 3b3e44 23252a b03a30 35588f 6f9cc4 4d6b50 c9b48e d9a63a 6d4a3a".split()], float)   # stesso ordine di TINTE in src/resa/soste.ts

def reti():
    import torch, torch.nn as nn, torch.nn.functional as F
    class Blocco(nn.Sequential):
        def __init__(s, a, b, d=1): super().__init__(nn.Conv2d(a, b, 3, 1, d, d, bias=False), nn.BatchNorm2d(b), nn.ReLU(True), nn.Conv2d(b, b, 3, 1, d, d, bias=False), nn.BatchNorm2d(b), nn.ReLU(True))
    class Rete(nn.Module):   # uscita a metà risoluzione: centro, cos 2a, sin 2a, lunghezza / 5
        def __init__(s): super().__init__(); s.a = Blocco(3, 24); s.b = Blocco(24, 48); s.c = Blocco(48, 96); s.d = Blocco(96, 96, 2); s.e = Blocco(144, 64); s.o = nn.Conv2d(64, 4, 1)
        def forward(s, x): b = s.b(F.max_pool2d(s.a(x), 2)); c = s.d(s.c(F.max_pool2d(b, 2))); return s.o(s.e(torch.cat([F.interpolate(c, scale_factor=2, mode="bilinear"), b], 1)))
    z = np.load(RADICE / "strumenti/auto_rete.npz"); M = []
    for i in "01": m = Rete(); m.load_state_dict({k[2:]: torch.from_numpy(z[k].astype("f4")) for k in z.files if k[0] == i}, strict=False); M.append(m.eval())
    def media(im):   # due reti, due specchiature
        x = torch.from_numpy((im / 255 - .45) / .25).permute(2, 0, 1)[None].float(); o = 0
        with torch.no_grad():
            if M[1](x)[:, 0].sigmoid().max() < .1: return None   # quasi tutti i riquadri sono vuoti
            for m in M: a = m(x); b = m(x.flip(3)).flip(3); b = b * torch.tensor([1., 1, -1, 1])[None, :, None, None]; o = o + torch.cat([a[:, :1].sigmoid() + b[:, :1].sigmoid(), a[:, 1:] + b[:, 1:]], 1)
        return (o / 4)[0].numpy()
    return media

def tinta(x, y, t):
    u, v = np.meshgrid(np.linspace(-1, .7, 9), np.linspace(-.5, .5, 5)); c = colore(x + u * math.cos(t) - v * math.sin(t), y + u * math.sin(t) + v * math.cos(t)).reshape(-1, 3); m = np.median(c, 0)
    d = TINTE - m; return int(np.argmin((d ** 2).sum(1) + 6 * ((d - d.mean(1, keepdims=True)) ** 2).sum(1)))

def cerca(parte, parti):
    import torch; torch.set_num_threads(1); media = reti(); g = Grafo(); e = [np.mean(np.reshape(e[2], (-1, 2)), 0) / 10 for e in json.loads((USCITA / "edifici.json").read_text())]
    A = np.vstack([p[::5, :2] for p, a in zip(g.punti, g.archi) if a["classe"] != "track"] + [np.array(e)]); celle = sorted({(int(x // PASSO), int(y // PASSO)) for x, y in A}, key=lambda c: (c[0] * PASSO // LATO, c[1] * PASSO // LATO))[parte::parti]
    c = np.arange(int(L / G)) * G - L / 2; o = []; t0 = time.time()
    for i, (a, b) in enumerate(celle):
        cx, cy = (a + .5) * PASSO, (b + .5) * PASSO
        if not all((GREZZI / "orto" / f"{int((cx + u) // LATO)}_{int((cy + v) // LATO)}.jpg").exists() for u in (-40, 40) for v in (-40, 40)): continue
        X, Y = np.meshgrid(cx + c, cy - c); q = media(colore(X, Y))
        if q is None: continue
        p = q[0]
        for r, k in zip(*np.nonzero((maximum_filter(p, 5) == p) & (p > SOGLIA))):
            x, y = cx + (k + .5) * 2 * G - L / 2 - .1, cy - (r + .5) * 2 * G + L / 2 + .1; t = math.atan2(q[2, r, k], q[1, r, k]) / 2
            if abs(x - cx) <= PASSO / 2 and abs(y - cy) <= PASSO / 2: o.append([x, y, t, q[3, r, k] * 5, p[r, k], tinta(x, y, t)])
        if i % 100 == 99: print(parte, i + 1, "/", len(celle), len(o), f"{time.time() - t0:.0f} s", flush=True)
    np.save(GREZZI / f"auto_{parte}.npy", np.array(o)); print(parte, "fatto", len(o), flush=True)

def parcheggiate(A):
    """Vero se sotto l'auto c'è davvero dove parcheggiare: superficie pavimentata attorno nella foto, fila di auto, o parcheggio di OSM. Scarta tettoie, pannelli, piscine, tombe e chiome scambiate per auto."""
    import osmium
    from comune import proietta
    x, y, t, l = A[:, 0], A[:, 1], A[:, 2], np.clip(A[:, 3], 3.4, 6.4); u, v = (a.ravel() for a in np.meshgrid(np.arange(-5, 5.01, .5), np.arange(-3.6, 3.61, .45)))
    X = x[:, None] + np.outer(np.cos(t), u) - np.outer(np.sin(t), v); Y = y[:, None] + np.outer(np.sin(t), u) + np.outer(np.cos(t), v); C = np.zeros(X.shape + (3,), "f4"); o = np.lexsort((y // LATO, x // LATO))
    for i in range(0, len(o), 200): C[o[i:i + 200]] = colore(X[o[i:i + 200]], Y[o[i:i + 200]])
    T = STRtree([Polygon(np.reshape(e[2], (-1, 2)) / 10).buffer(0) for e in json.loads((USCITA / "edifici.json").read_text())]); casa = np.zeros(X.size, bool); casa[T.query(points(X.ravel(), Y.ravel()), predicate="within")[0]] = True
    k = C.astype(int) // 8; h = C.mean(-1); prob = np.load(GREZZI / "misure2023.npz")["prob"][(k[..., 0] * 32 + k[..., 1]) * 32 + k[..., 2]]; pav = (prob > .55) | ((h > 170) & (C[..., 0] - C[..., 2] < .25 * h))
    m = ((np.abs(u) > l[:, None] / 2 + .3) | (np.abs(v) > 1.25)) & ~casa.reshape(X.shape) & (h >= 60); quota = (pav & m).sum(1) / np.maximum(m.sum(1), 1); vicine = np.array([len(q) - 1 for q in cKDTree(A[:, :2]).query_ball_point(A[:, :2], 7)])
    P = []
    class Lettore(osmium.SimpleHandler):
        def way(s, w):
            if w.tags.get("amenity") == "parking" and len(w.nodes) > 3: P.append(Polygon(proietta([n.lon for n in w.nodes], [n.lat for n in w.nodes])).buffer(0))
    Lettore().apply_file(str(GREZZI / "osm/san_marino.osm.pbf"), locations=True); q = points(x, y); osm = np.zeros(len(A), bool); osm[STRtree(P).query(q, predicate="within")[0]] = True
    N = [Polygon(np.reshape(s[1], (-1, 2)) / 10).buffer(0) for s in json.loads((USCITA / "territorio.json").read_text())["suolo"] if s[0] in ("natural=water", "leisure=swimming_pool", "landuse=cemetery", "leisure=pitch")]; no = np.zeros(len(A), bool); no[STRtree(N).query(q, predicate="within")[0]] = True
    return (osm | (quota >= .35) | ((quota >= .13) & (vicine >= 2))) & ~no

def unisci():
    A = np.vstack([np.load(f) for f in sorted(GREZZI.glob("auto_[0-9]*.npy"))]); n0 = len(A); A = A[np.argsort(-A[:, 4])]; K = cKDTree(A[:, :2]); via = np.zeros(len(A), bool)
    for i in range(len(A)):
        if not via[i]:
            for j in K.query_ball_point(A[i, :2], 1.7): via[j] |= j > i
    A = A[~via]; ed = [Polygon(np.reshape(e[2], (-1, 2)) / 10).buffer(-.3) for e in json.loads((USCITA / "edifici.json").read_text()) if e[1] != "roof"]; T = STRtree(ed)
    A = np.delete(A, np.unique(T.query(points(A[:, :2]), predicate="within")[0]), 0); g = Grafo(); W = np.fromfile(USCITA / "larghezze.bin", "u1") / 10
    cl = np.concatenate([np.full(a["n"] + 1, a["classe"] in ("service", "track", "pedestrian")) for a in g.archi]); V = np.vstack(g.punti)[:, :2]; d, k = cKDTree(V[~cl]).query(A[:, :2]); d1, _ = cKDTree(V[cl]).query(A[:, :2])
    marcia = d < W[~cl][k] / 2 + .2; A = A[~marcia & (d1 > 1.3)]; A[:, 3] = np.clip(A[:, 3], 3.4, 6.4)
    ok = parcheggiate(A); print("senza parcheggio sotto, tolte", int((~ok).sum())); A = A[ok]
    # righe degli stalli: dedotte, a metà tra due auto affiancate
    K = cKDTree(A[:, :2]); S = []
    for i, j in K.query_pairs(3.6):
        p, q = A[i], A[j]; t = p[2]; s = math.cos(2 * (p[2] - q[2])); dx, dy = q[0] - p[0], q[1] - p[1]; lu, la = dx * math.cos(t) + dy * math.sin(t), -dx * math.sin(t) + dy * math.cos(t)
        if s > .93 and abs(lu) < 1.6 and 2.1 < abs(la) < 3.5: mx, my = p[0] + dx / 2, p[1] + dy / 2; S.append([round(10 * v) for v in (mx - 2.4 * math.cos(t), my - 2.4 * math.sin(t), mx + 2.4 * math.cos(t), my + 2.4 * math.sin(t))])
    R = [[round(x * 10), round(y * 10), round(math.degrees(t)), round(l * 10), int(c)] for x, y, t, l, _, c in A]
    (RADICE / "strumenti/auto.json").write_text(json.dumps({"auto": R, "stalli": S}, separators=(",", ":"))); print("rilevate", n0, "in marcia", int(marcia.sum()), "in sosta", len(R), "righe", len(S), "tinte", np.bincount(A[:, 5].astype(int), minlength=12))

if __name__ == "__main__": cerca(int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else unisci()
