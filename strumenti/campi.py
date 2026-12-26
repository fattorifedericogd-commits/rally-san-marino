"""Campi sportivi -> strumenti/campi.json, che dettagli.py porta nel gioco. Posizione da OSM, righe agganciate a quelle visibili nell'ortofoto, colori letti dalla foto; stile, porte e fari da campi_osservati.json.

Uscita per campo: tipo, centro x y (dm), direzione dell'asse lungo (gradi da est), lunghezza e larghezza delle righe (dm), lunghezza e larghezza della superficie (dm), scarto della superficie dal centro (dm), colore interno ed esterno, porte (0 nessuna, 11 o 5 = misura), fari, erba naturale, pista, contorno se irregolare.
Uso: python3 campi.py [foglio.jpg]  (con il foglio disegna le righe trovate sopra la foto, per il controllo a occhio; non va nel deposito)
"""
import json, math, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, osmium
from shapely import Polygon
from comune import GREZZI, RADICE, proietta
from ortofoto import colore
OSS = json.loads((RADICE / "strumenti/campi_osservati.json").read_text())

def seg(a, b): n = max(2, int(math.dist(a, b) / .4)); t = np.linspace(.02, .98, n)[:, None]; a, b = np.array(a, float), np.array(b, float); d = (b - a) / math.dist(a, b); return np.c_[a + (b - a) * t, np.full(n, -d[1]), np.full(n, d[0])]
def rett(l, w, cx=0): return np.vstack([seg((cx - l / 2, -w / 2), (cx + l / 2, -w / 2)), seg((cx - l / 2, w / 2), (cx + l / 2, w / 2)), seg((cx - l / 2, -w / 2), (cx - l / 2, w / 2)), seg((cx + l / 2, -w / 2), (cx + l / 2, w / 2))])
def cerchio(r, cx=0, da=0, a=2 * math.pi): a = np.linspace(da, a, int(r * 14)); return np.c_[cx + np.cos(a) * r, np.sin(a) * r, np.cos(a), np.sin(a)]
def linee(stile, L, W, r=9.15, k=1):
    """Punti lungo le righe, in metri dal centro, con la normale: u lungo l'asse, v di traverso."""
    if stile == "tennis": return np.vstack([rett(23.77, 10.97), seg((-11.885, 4.115), (11.885, 4.115)), seg((-11.885, -4.115), (11.885, -4.115)), seg((6.4, -4.115), (6.4, 4.115)), seg((-6.4, -4.115), (-6.4, 4.115)), seg((-6.4, 0), (6.4, 0))])
    o = [rett(L, W), seg((0, -W / 2), (0, W / 2)), cerchio(r)]
    if stile == "11": o += [rett(16.5 * k, 40.32 * k, s * (L / 2 - 8.25 * k)) for s in (-1, 1)]
    else: o += [cerchio(6 * k, L / 2, math.pi / 2, math.pi * 1.5), cerchio(6 * k, -L / 2, -math.pi / 2, math.pi / 2)]
    return np.vstack(o)

class Toppa:
    """Luminosità attorno al campo letta una volta sola, 20 cm per punto."""
    def __init__(s, c, r): s.o = c - r; s.n = int(r * 10); a = np.arange(s.n) * .2; X, Y = np.meshgrid(c[0] - r + a, c[1] - r + a); s.m = colore(X, Y).mean(-1)
    def __call__(s, x, y): return s.m[np.clip(((y - s.o[1]) * 5 + .5).astype(int), 0, s.n - 1), np.clip(((x - s.o[0]) * 5 + .5).astype(int), 0, s.n - 1)]

def chiarezza(f, c, t, q):
    """Quanto i punti q stanno su una riga: più chiari del suolo da entrambi i lati, così un bordo o una recinzione non contano."""
    u, v, a, b = q.T; C, S = math.cos(t), math.sin(t); d = .6
    def lum(d): U, V = u + a * d, v + b * d; return f(c[0] + U * C - V * S, c[1] + U * S + V * C)
    m = lum(0); return float(np.clip(m - np.maximum(lum(-d), lum(d)), -6, 18).mean())

def aggancia(stile, c, t, L, W, largo):
    """Ricerca esaustiva del centro e della direzione, poi affinata; nel calcio prima cerchio e metà campo, poi bordi e aree."""
    f = Toppa(c, math.hypot(L, W) / 2 + 8); raggi = [0] if stile == "tennis" else [7, 8, 9.15] if stile == "11" else [2.5, 3, 3.5, 4, 5, 6]; best = (-99,)
    base = lambda r: linee("tennis", 0, 0) if stile == "tennis" else np.vstack([cerchio(r), cerchio(r), seg((0, -W * .42), (0, W * .42))])
    for r in raggi:
        q = base(r)
        for dt in np.radians([-2, -1, 0, 1, 2]):
            for dx in np.arange(-largo, largo + .1, .4):
                for dy in np.arange(-largo, largo + .1, .4): best = max(best, (chiarezza(f, (c[0] + dx, c[1] + dy), t + dt, q), c[0] + dx, c[1] + dy, t + dt, r))
    for p, a in ((.2, .5), (.1, .25)):
        _, x, y, tt, r = best; q = base(r)
        for dt in np.radians([-a, 0, a]):
            for dx in (-2 * p, -p, 0, p, 2 * p):
                for dy in (-2 * p, -p, 0, p, 2 * p): best = max(best, (chiarezza(f, (x + dx, y + dy), tt + dt, q), x + dx, y + dy, tt + dt, r))
    v, x, y, tt, r = best
    if stile == "tennis": return (x, y), tt, 23.77, 10.97, 0, 1, v
    l = max(np.arange(L * .84, L * 1.06, .2), key=lambda l: chiarezza(f, (x, y), tt, np.vstack([seg((s * l / 2, -W * .42), (s * l / 2, W * .42)) for s in (-1, 1)]))); w = max(np.arange(W * .8, W * 1.06, .2), key=lambda w: chiarezza(f, (x, y), tt, np.vstack([seg((-l * .45, s * w / 2), (l * .45, s * w / 2)) for s in (-1, 1)])))
    k = max(np.arange(.5, 1.11, .05), key=lambda k: chiarezza(f, (x, y), tt, linee(stile, l, w, r, k)[len(rett(l, w)) + len(seg((0, -w / 2), (0, w / 2))) + len(cerchio(r)):])); return (x, y), tt, float(l), float(w), r, float(k), v

def tinta(c, t, u, v):
    U, V = np.meshgrid(u, v); f = colore(c[0] + U * math.cos(t) - V * math.sin(t), c[1] + U * math.sin(t) + V * math.cos(t)).reshape(-1, 3); h = f.mean(1); f = f[(h > np.percentile(h, 35))]; return [int(x) for x in np.median(f, 0)]
esa = lambda f: "%02x%02x%02x" % tuple(f)

class Lettore(osmium.SimpleHandler):
    P = {}
    def way(s, w):
        if str(w.id) in OSS: s.P[str(w.id)] = proietta([n.lon for n in w.nodes], [n.lat for n in w.nodes])

def campo(i, o, p):
    q = np.array(Polygon(p).minimum_rotated_rectangle.exterior.coords); a, b = q[1] - q[0], q[2] - q[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, a
    L, W = float(np.hypot(*a)), float(np.hypot(*b)); t = math.atan2(a[1], a[0]) % math.pi; c = q[:4].mean(0); st = o["stile"]; v = None; c0 = c
    if st in ("11", "5", "tennis"):
        c1, t1 = c, t
        c, t, l, w, cr, ar, v = aggancia(st, c, t, L, W, 4.4); c = np.array(c)
        if v < 2.05: c, t, l, w = c1, t1, *((23.77, 10.97) if st == "tennis" else (L - 2.5, W - 2.5))   # righe illeggibili: resta la posizione di OSM
    else: l, w = L - 1.5, W - 1.5
    if st == "tennis":
        if "est" in o: L, W = o["est"]
        L, W = max(L, 32), max(W, 15); s = np.linspace(-1, 1, 24); int_ = tinta(c, t, s * 9, s * 3.6); est = tinta(c, t, np.r_[np.linspace(-L / 2 + 1, -13, 8), np.linspace(13, L / 2 - 1, 8)], s * 5)
    else: s = np.linspace(-1, 1, 40); int_ = est = tinta(c, t, s * l * .42, s * w * .42)
    d = c0 - c if st == "tennis" else np.zeros(2); d = (d[0] * math.cos(t) + d[1] * math.sin(t), -d[0] * math.sin(t) + d[1] * math.cos(t)); po = o.get("porte", 0); po = 0 if not po else 11 if o.get("misura", st) == "11" else 5
    if st in ("11", "5"): L, W = max(L, l + 2), max(W, w + 2)
    dm = lambda *x: [round(float(k) * 10) for k in x]
    k = dict(tipo=st, x=dm(c[0])[0], y=dm(c[1])[0], dir=round(math.degrees(t), 1), righe=dm(l, w), fondo=dm(L, W), scarto=dm(*d), colori=[esa(int_), esa(est)], porte=po, fari=o.get("fari", 0))
    if st in ("11", "5"): k["cerchio"] = dm(cr)[0]; k["area"] = round(ar, 2)
    for z in ("erba", "pista"):
        if o.get(z): k[z] = 1
    if st == "baseball": k["casa"] = [*dm(*o["casa"][:2]), o["casa"][2]]   # casa base e direzione del diamante, dall'ortofoto
    if o.get("forma"): k["forma"] = dm(*(p[:-1] if np.allclose(p[0], p[-1]) else p).ravel())
    print(i, st, "nitidezza" if v is not None else "", "" if v is None else f"{v:.1f}", f"{l:.1f}x{w:.1f}", "spostato", f"{np.hypot(*(c - c0)):.1f} m", k["colori"], flush=True)
    return k, (i, v)

def main():
    r = Lettore(); r.apply_file(str(GREZZI / "osm/san_marino.osm.pbf"), locations=True); R = []; T = []
    with ProcessPoolExecutor(4) as ex:
        for k, t in ex.map(campo, *zip(*[(i, o, r.P[i]) for i, o in OSS.items() if i in r.P])): R.append(k); T.append(t)
    (RADICE / "strumenti/campi.json").write_text(json.dumps(R, separators=(",", ":"))); print(len(R), "campi")
    if len(sys.argv) > 1:
        from PIL import Image, ImageDraw
        Q = [(k, i, v) for k, (i, v) in zip(R, T) if v is not None]; n = 330; im = Image.new("RGB", (7 * n, -(-len(Q) // 7) * n))
        for j, (k, i, v) in enumerate(Q):
            c = np.array([k["x"], k["y"]]) / 10; H = max(k["fondo"]) / 20 + 4; a = np.linspace(-H, H, n); a, b = np.meshgrid(a, a); f = Image.fromarray(np.clip(colore(c[0] + a, c[1] - b), 0, 255).astype("u1")); d = ImageDraw.Draw(f); t = math.radians(k["dir"]); q = linee(k["tipo"], *(x / 10 for x in k["righe"]), k.get("cerchio", 0) / 10, k.get("area", 1))
            U = q[:, 0] * math.cos(t) - q[:, 1] * math.sin(t); V = q[:, 0] * math.sin(t) + q[:, 1] * math.cos(t); s = n / 2 / H; d.point([((H + x) * s, (H - y) * s) for x, y in zip(U, V)], fill=(255, 0, 255)); d.rectangle((0, 0, 120, 12), fill=(0, 0, 0)); d.text((2, 0), f"{i} {v:.1f}", fill=(255, 255, 0)); im.paste(f, (j % 7 * n, j // 7 * n))
        im.save(sys.argv[1], quality=88)

if __name__ == "__main__": main()
