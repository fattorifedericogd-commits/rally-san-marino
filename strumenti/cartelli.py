"""Segnaletica verticale e lampioni riconosciuti da Mapillary nelle foto stradali.
Senza argomenti scarica gli oggetti (serve la chiave nella variabile MLY, mai nel deposito) -> cartelli.json. `disponi` li mette a bordo strada, la chiama dettagli.py.
Le foto servono solo a riconoscere tipo, posizione e verso: nel gioco i cartelli sono disegnati da zero secondo il codice della strada."""
import json, os, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from shapely import Point, Polygon, STRtree
from comune import RADICE, USCITA, proietta

CODICI = {"regulatory--yield--g1": "precedenza", "regulatory--stop--g1": "stop", "regulatory--no-entry--g1": "vietato", "regulatory--no-parking--g1": "sosta", "regulatory--no-stopping--g1": "fermata", "regulatory--priority-road--g1": "diritto", "regulatory--end-of-priority-road--g1": "fine_diritto",
    "regulatory--roundabout--g1": "rotatoria", "regulatory--go-straight--g1": "avanti", "regulatory--turn-right--g1": "destra", "regulatory--turn-left--g1": "sinistra", "regulatory--go-straight-or-turn-right--g1": "avanti_destra", "regulatory--go-straight-or-turn-left--g1": "avanti_sinistra",
    "regulatory--keep-right--g1": "passa_destra", "regulatory--keep-left--g1": "passa_sinistra", "regulatory--pass-on-either-side--g1": "passa_lati", "regulatory--maximum-speed-limit-10--g1": "limite_10", "regulatory--maximum-speed-limit-30--g1": "limite_30", "regulatory--maximum-speed-limit-40--g1": "limite_40",
    "regulatory--maximum-speed-limit-50--g1": "limite_50", "regulatory--maximum-speed-limit-70--g1": "limite_70", "regulatory--no-overtaking--g1": "sorpasso", "regulatory--no-heavy-goods-vehicles--g1": "camion", "regulatory--road-closed-to-vehicles--g3": "divieto", "regulatory--pedestrians-only--g2": "pedoni",
    "information--pedestrians-crossing--g1": "strisce", "information--parking--g1": "parcheggio", "information--parking--g5": "parcheggio", "information--parking--g2": "parcheggio", "information--dead-end--g1": "cieca", "regulatory--one-way-straight--g1": "unico",
    "warning--crossroads--g1": "p_incrocio", "warning--junction-with-a-side-road-perpendicular-right--g1": "p_destra", "warning--junction-with-a-side-road-perpendicular-left--g1": "p_sinistra", "warning--curve-left--g1": "p_curva_sx", "warning--curve-right--g1": "p_curva_dx", "warning--double-curve-first-left--g1": "p_curve_sx",
    "warning--double-curve-first-right--g1": "p_curve_dx", "warning--pedestrians-crossing--g1": "p_strisce", "warning--uneven-road--g1": "p_dissestata", "warning--road-bump--g1": "p_dosso", "warning--wild-animals--g1": "p_animali", "warning--roundabout--g1": "p_rotatoria", "warning--traffic-signals--g1": "p_semaforo",
    "warning--slippery-road-surface--g1": "p_scivolosa", "warning--road-narrows--g1": "p_strettoia", "warning--steep-descent--g1": "p_discesa", "warning--children--g1": "p_bambini", "complementary--chevron-right--g1": "curva_dx", "complementary--chevron-left--g1": "curva_sx", "object--street-light": "lampione"}
# errori visti nei ritagli: insegne "T" di tabaccheria, targa del limite dei mezzi pesanti, cartello privato giallo
ERRORI = {"1870147307300986", "2923603927967966", "3360503894052530", "685150236216492"}; CORRETTI = {"1481275763300043": "passa_lati"}

def scarica():
    def cella(b):
        q = urllib.parse.urlencode(dict(access_token=os.environ["MLY"], fields="id,object_value,geometry,aligned_direction,last_seen_at", bbox=",".join(f"{v:.5f}" for v in b), limit=2000))
        for t in range(3):
            try: d = json.load(urllib.request.urlopen(urllib.request.Request("https://graph.mapillary.com/map_features?" + q, headers={"User-Agent": "rally-game-dev/1.0"}), timeout=20))["data"]; break
            except OSError:
                if t == 2: raise SystemExit("Mapillary non risponde: nessun file modificato")
        if len(d) >= 2000: raise SystemExit("cella troppo piena: ridurre il passo")
        return d
    conf = Polygon(np.array(json.loads((USCITA / "territorio.json").read_text())["confine"]).reshape(-1, 2) / 10); n = 12; X = np.linspace(12.40, 12.52, n + 1); Y = np.linspace(43.89, 43.995, n + 1); o = {}
    with ThreadPoolExecutor(6) as ex:
        for l in ex.map(cella, [(X[i], Y[j], X[i + 1], Y[j + 1]) for i in range(n) for j in range(n)]):
            for f in l:
                if f["object_value"] not in CODICI or f["id"] in ERRORI: continue
                x, y = proietta(*f["geometry"]["coordinates"][:2])
                if conf.contains(Point(x, y)): o[f["id"]] = [CORRETTI.get(f["id"], CODICI[f["object_value"]]), round(float(x), 1), round(float(y), 1), round(90 - (f.get("aligned_direction") or 0)) % 360, int(f["last_seen_at"][:4])]
    (RADICE / "strumenti/cartelli.json").write_text("[\n" + ",\n".join(json.dumps(v, ensure_ascii=False) for v in sorted(o.values())) + "\n]\n"); print("cartelli e lampioni", len(o))

ISOLE = {"passa_destra", "passa_sinistra", "passa_lati"}; LIBERI = ISOLE | {"vietato", "strisce", "parcheggio", "curva_dx", "curva_sx", "pedoni", "cieca"}
ORDINE = ["p_", "curva", "stop", "precedenza", "diritto", "fine_diritto", "vietato", "divieto", "rotatoria"]   # dall'alto in basso sullo stesso palo
rango = lambda c: next((i for i, k in enumerate(ORDINE) if c.startswith(k)), len(ORDINE))

def disponi(strada, isole, arresti, lampioni, barriere, edifici):
    """-> pali [x, y, dir, su isola, codice…] in dm e lampioni nuovi. Gli arresti con il cartello vero vicino perdono quello dedotto da OSM."""
    capi = np.array([e for l in barriere for e in (l[:2], l[-2:])]); case = STRtree(edifici); persi = 0
    P = [Polygon(np.array(q[1:]).reshape(-1, 2) / 10) for q in isole]; pronti = []; luci = []; ang = lambda a, b: abs((a - b + 180) % 360 - 180)
    for c, x, y, g, anno in sorted(json.loads((RADICE / "strumenti/cartelli.json").read_text()), key=lambda r: -r[4]):
        ds, a, q, t, w = strada(x, y); lato = np.array([-t[1], t[0]]); s = float((np.array([x, y]) - q) @ lato)
        if ds > w + 14: continue   # lontano da ogni strada del gioco
        if c == "lampione":
            if all(np.hypot(x - u, y - v) > 14 for u, v in lampioni + luci): luci.append((x, y))
            continue
        if any(k == c and ang(h, g) < 50 and np.hypot(x - u, y - v) < (2 if c.startswith("curva") else 9) for k, u, v, h, _ in pronti): continue   # stesso cartello visto in anni diversi
        u = np.array([np.cos(np.radians(g)), np.sin(np.radians(g))]); cos = float(u @ t); i = min(range(len(P)), key=lambda i: P[i].distance(Point(x, y))); su = 0
        if c in ISOLE:   # stanno sulla punta di un'isola o in testa allo spartitraffico, rivolti a chi arriva: altrove la posizione rilevata è sbagliata
            d = np.hypot(*(capi - (x, y)).T); k = int(d.argmin()); e = P[i].distance(Point(x, y))
            if e < 8: v = np.array(P[i].exterior.coords); m = v[(v @ u).argmax()]; z = np.array(P[i].representative_point().coords[0]); x, y = m + (z - m) * min(.5, .7 / (np.hypot(*(z - m)) + 1e-9))
            elif d[k] < 10: x, y = capi[k]
            else: persi += 1; continue
            su = 1
        elif P[i].distance(Point(x, y)) < 1:   # sull'isola spartitraffico
            if not P[i].contains(Point(x, y)): x, y = P[i].representative_point().coords[0]
            su = 1
        elif ds < w + .5 or c not in LIBERI and abs(cos) > .7 and ds < w + 2:   # l'errore di posizione è di 2-3 m: a destra di chi lo legge
            segno = (1 if cos > 0 else -1) if c not in LIBERI and abs(cos) > .7 else (1 if s >= 0 else -1); x, y = q + lato * segno * (w + .7)
        if abs(cos) > .85: g = round(np.degrees(np.arctan2(*(t * np.sign(cos))[::-1]))) % 360
        if not su and any(edifici[k].buffer(.2).contains(Point(x, y)) for k in case.query(Point(x, y).buffer(.3))): x, y = q + lato * (1 if s >= 0 else -1) * (w + .5)   # appeso a una facciata: davanti al muro
        pronti.append((c, float(x), float(y), g, su))
    pali = []
    for r in sorted(pronti, key=lambda r: rango(r[0])):
        k = next((p for p in pali if p[3] == r[4] and ang(p[2], r[3]) < 40 and np.hypot(p[0] - r[1], p[1] - r[2]) < 2.2 and len(p[4]) < 3 and r[0] not in p[4] and not r[0].startswith("curva")), None)
        if k: k[4].append(r[0])
        else: pali.append([r[1], r[2], r[3], r[4], [r[0]]])
    veri = 0
    for r in arresti:   # dir dell'arresto = marcia, il cartello guarda in senso opposto
        v = [(c, np.hypot(p[0] - r[0] / 10, p[1] - r[1] / 10)) for p in pali for c in p[4] if c in ("stop", "precedenza") and ang(p[2], r[2] + 180) < 60]; v = min((e for e in v if e[1] < 13), key=lambda e: e[1], default=None)
        if v: r[4] = v[0]; r.append(1); veri += 1
    print("pali", len(pali), "cartelli", sum(len(p[4]) for p in pali), "su isola", sum(p[3] for p in pali), "lampioni nuovi", len(luci), "senza isola, scartati", persi, "arresti con il cartello vero", veri)
    return [[round(p[0] * 10), round(p[1] * 10), int(p[2]), p[3], *p[4]] for p in pali], luci

if __name__ == "__main__": scarica()
