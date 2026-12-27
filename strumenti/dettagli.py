"""Dettagli dei luoghi: strisce pedonali, precedenze, arredo stradale, insegne, guardrail, marciapiedi, linee elettriche, rotonde -> public/dati/dettagli.json.
Le posizioni vengono da OSM e dalle ortofoto. `strisce.json` e `guardrail.json` sono verificati a vista sulle foto del 2023, `rotonde.json` ne ricalca i disegni."""
import json, math, re
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from scipy.ndimage import uniform_filter1d
from scipy.spatial import cKDTree
from collections import Counter
from shapely import LineString, MultiPolygon, Point, Polygon, STRtree, prepare, unary_union
from comune import GREZZI, RADICE, USCITA, Grafo, proietta
from ortofoto import colore
import cartelli

g = Grafo(); W = np.fromfile(USCITA / "larghezze.bin", "u1") / 10; K = np.r_[0, np.cumsum([a["n"] + 1 for a in g.archi])]
V = np.vstack([p[:, :2] for p in g.punti]); AV = np.concatenate([np.full(len(p), i) for i, p in enumerate(g.punti)]); DV = np.vstack([np.gradient(p[:, :2], axis=0) for p in g.punti])
CLASSI = {"primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "primary_link", "secondary_link", "tertiary_link", "service"}
strade = np.array([a["classe"] in CLASSI for a in g.archi])[AV]; albero_s = cKDTree(V[strade]); IS = np.flatnonzero(strade)
dm = lambda v: int(round(v * 10)); gradi = lambda v: int(round(math.degrees(math.atan2(v[1], v[0])))) % 360

def strada(x, y):
    """Distanza, arco, asse più vicino, direzione e semilarghezza della strada carrabile più vicina."""
    d, j = albero_s.query((x, y)); i = IS[j]; t = DV[i] / (np.hypot(*DV[i]) + 1e-9); q = V[i] + t * np.dot(np.array([x, y]) - V[i], t); return float(np.hypot(x - q[0], y - q[1])), AV[i], q, t, W[i] / 2

def misura_striscia(r):
    """Scostamento lungo la strada e obliquità della fascia: si cercano i valori che rendono più nitide le bande."""
    x, y, tipo = r; _, a, q, t, h = strada(x, y); n = np.array([-t[1], t[0]]); u = np.arange(-h + .2, h - .19, .2); s = np.arange(-7, 7.01, .25); P = q + s[:, None, None] * t + u[None, :, None] * n; L = colore(P[..., 0], P[..., 1]).mean(-1); E = np.exp(-2j * np.pi * u / 1.0); m = (0, 0, 0)
    for k in np.arange(-1, 1.01, .1):
        c = np.stack([np.interp(s + k * v, s, L[:, j]) for j, v in enumerate(u)], 1); c = uniform_filter1d(c, 11, axis=0); c -= uniform_filter1d(c, 5, axis=1); A = np.abs(c @ E) / len(u) * (1 - .08 * abs(k))
        A[np.abs(s) > 4] = 0; i = A.argmax()
        if A[i] > m[0]: m = (A[i], s[i], k)
    if m[0] < 4: m = (0, 0, 0)
    c = q + t * m[1]; return [dm(c[0]), dm(c[1]), gradi(t), dm(h), int(round(m[2] * 100)), tipo]

def insegna(nome, x, y, cat, muri, occupati):
    """Parete dell'edificio che guarda la strada: centro, direzione esterna, larghezza utile."""
    P, idx = muri; vic = idx.query(Point(x, y).buffer(22)); best = None
    for i in vic:
        d = P[i].distance(Point(x, y)); c = np.array(P[i].exterior.coords); segno = 1 if P[i].exterior.is_ccw else -1
        for a, b in zip(c[:-1], c[1:]):
            l = np.hypot(*(b - a))
            if l < 2.5: continue
            m = (a + b) / 2; n = np.array([b[1] - a[1], a[0] - b[0]]) / l * segno; ds, _, q, _, _ = strada(*m); verso = np.dot(q - m, n) / max(ds, .1)
            v = d * 1.5 + ds * .8 + np.hypot(*(m - (x, y))) * .6 - 6 * verso - min(l, 12) * .25 + 40 * (verso < .15)
            if best is None or v < best[0]: best = (v, tuple(m), n, l, (i, dm(m[0]), dm(m[1])))
    if best is None or best[0] > 45: return None
    k = occupati.get(best[4], 0); occupati[best[4]] = k + 1
    return [dm(best[1][0]), dm(best[1][1]), gradi(best[2]), dm(min(best[3] * .85, 14)), k, cat, nome] if k < 4 else None

def insegna_foto(r, muri):
    """Insegna letta in una foto: agganciata alla parete più vicina che guarda dalla parte giusta, con quota, altezza e colori suoi."""
    P, idx = muri; best = None; o = np.array([r["x"], r["y"]]); g = np.radians(r["dir"]); verso = np.array([np.cos(g), np.sin(g)])
    for i in idx.query(Point(o).buffer(6)):
        c = np.array(P[i].exterior.coords); segno = 1 if P[i].exterior.is_ccw else -1
        for a, b in zip(c[:-1], c[1:]):
            l = np.hypot(*(b - a))
            if l < 1.2: continue
            n = np.array([b[1] - a[1], a[0] - b[0]]) / l * segno; t = np.clip((o - a) @ (b - a) / l, min(r["largo"], l) / 2, l - min(r["largo"], l) / 2); q = a + (b - a) / l * t; v = np.hypot(*(q - o)) + 5 * (1 - n @ verso) + .8 * max(0, r["largo"] - l)
            if best is None or v < best[0]: best = (v, q, n, l)
    if best is None or best[0] > 7: return None
    largo = min(r["largo"], best[3] * .95); alta = np.clip(largo * 64 / (21 * len(r["nome"]) + 40), .4, 1.5)
    return [dm(best[1][0]), dm(best[1][1]), gradi(best[2]), max(12, dm(largo / .9)), 0, r["tipo"], r["nome"], max(dm(r["z"]), 26), dm(alta), r["fondo"], r["testo"]]

def accorcia(nome, n=42):
    """Nomi troppo lunghi per una tabella: solo la parte prima del trattino, mai una parola a metà né un articolo in coda."""
    if len(nome) <= n: return nome
    v = nome.split(" - ")[0]; v = (v if len(v) <= n else v[:n + 1].rsplit(" ", 1)[0]).split()
    while len(v) > 1 and v[-1].lower() in {"di", "della", "san", "per", "la", "il", "i", "e", "nostro", "scuola"}: v.pop()
    return " ".join(v).rstrip(" ,-(")

EDIF = json.loads((USCITA / "edifici.json").read_text())
DISTR = json.loads((RADICE / "strumenti/distributori.json").read_text())
def main():
    import osmium
    conf = Polygon(np.array(json.loads((USCITA / "territorio.json").read_text())["confine"]).reshape(-1, 2) / 10).buffer(60); prepare(conf); D = dict(unita="dm, gradi da est in senso antiorario")
    viste = json.loads((RADICE / "strumenti/strisce.json").read_text())
    with ProcessPoolExecutor(4) as ex: D["strisce"] = list(ex.map(misura_striscia, viste, chunksize=8))
    ed = [e for e in json.loads((USCITA / "edifici.json").read_text()) if e[1] != "roof"]; P = [Polygon(np.array(e[2]).reshape(-1, 2) / 10) for e in ed]; muri = (P, STRtree(P)); occ = {}
    punti, linee, insegne, visti = [], [], [], set(); FERMA = {"fuel", "place_of_worship", "parking_entrance", "bench", "charging_station", "caravan_site", "parking", "fountain", "drinking_water", "artwork", "viewpoint", "information", "attraction", "townhall", "vending_machine", "atm", "toilets"}
    ALTEZZA_OP = {"statue": "statua", "bust": "busto", "sculpture": "stele"}; rot = json.loads((RADICE / "strumenti/rotonde.json").read_text())
    def attivita(t, x, y):
        tipo = next((t[k] for k in ("shop", "amenity", "office", "craft", "tourism") if k in t), None) or ("edificio" if t.get("building") and t.get("name") else None); nome = re.sub(r"[^\w\s.,'&+•/()-]", "", t.get("name", "")).strip()
        if not tipo or not nome or tipo in FERMA or (nome, round(x / 40), round(y / 40)) in visti or not conf.contains(Point(x, y)): return
        if tipo == "edificio" and (t.get("historic") or t["building"] in ("church", "chapel", "cathedral", "tower", "basilica", "castle")): return
        visti.add((nome, round(x / 40), round(y / 40))); cat = "grande" if tipo in ("supermarket", "mall", "department_store", "doityourself", "hotel", "edificio", "electronics", "works") else "banca" if tipo in ("bank", "post_office") else "farmacia" if tipo == "pharmacy" else "bar" if tipo in ("bar", "cafe", "restaurant", "pub", "ice_cream", "fast_food") else "negozio"
        r = insegna(accorcia(nome), x, y, cat, muri, occ)
        if r: insegne.append(r)
    for o in osmium.FileProcessor(str(GREZZI / "osm/san_marino.osm.pbf")).with_locations():
        t = dict(o.tags)
        if not t: continue
        if o.is_node():
            x, y = proietta(o.location.lon, o.location.lat)
            if not conf.contains(Point(x, y)): continue
            h, am, mm = t.get("highway"), t.get("amenity"), t.get("man_made"); ds, a, q, v, w = strada(x, y); lato = np.array([x, y]) - q; lato = lato / np.hypot(*lato) if np.hypot(*lato) > .5 else np.array([v[1], -v[0]])
            def metti(tipo, su=False, extra=None):
                """su = l'elemento sta sulla strada in OSM: si porta sul ciglio destro."""
                p = np.array([x, y]) if not su else q + np.array([v[1], -v[0]]) * (w + .9); punti.append([tipo, dm(p[0]), dm(p[1]), gradi(-lato if not su else v), *([extra] if extra else [])])
            if h in ("stop", "give_way"):   # il segnale vale per chi va verso l'incrocio più vicino
                arco = g.archi[a]; c = g.punti[a][:, :2]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(c, axis=0).T))]; i = np.hypot(*(c - (x, y)).T).argmin(); avanti = {"forward": True, "backward": False}.get(t.get("direction"), s[i] > s[-1] / 2); f = v if avanti else -v
                D.setdefault("arresti", []).append([dm(q[0]), dm(q[1]), gradi(f), dm(w), "stop" if h == "stop" else "precedenza", int(arco["senso"] != 0)])
            elif h == "traffic_signals": metti("semaforo", True)
            elif h == "speed_camera": metti("autovelox", ds < w)
            elif h == "street_lamp": metti("lampione")
            elif h == "bus_stop": metti("fermata_tetto" if t.get("shelter") == "yes" else "fermata", ds < w + .3, t.get("name", ""))
            elif t.get("power") in ("tower", "pole") or mm == "utility_pole": metti("traliccio" if t.get("power") == "tower" else "palo")
            elif mm in ("mast", "tower", "communications_tower"): metti("antenna")
            elif am in ("bench", "waste_basket", "fountain", "drinking_water", "post_box", "telephone"): metti({"bench": "panchina", "waste_basket": "cestino", "fountain": "fontana", "drinking_water": "fontanella", "post_box": "posta", "telephone": "posta"}[am])
            elif am == "fuel" and (k := DISTR.get(str(o.id))):
                pianta = via = None; nome = k.get("nome") or t.get("name") or t.get("brand") or ""
                if "pianta" in k: dx, dy, l, m, r = k["pianta"]; r = math.radians(r); pianta = [(x + dx + u * l / 2 * math.cos(r) - z * m / 2 * math.sin(r), y + dy + u * l / 2 * math.sin(r) + z * m / 2 * math.cos(r)) for u, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                elif not k.get("senza"):   # la pensilina è l'edificio sotto il nodo o il più vicino
                    c = sorted((Polygon(np.reshape(e[2], (-1, 2)) / 10).distance(Point(x, y)) + (0 if e[1] == "roof" else 4), i) for i, e in enumerate(EDIF) if abs(e[2][0] / 10 - x) < 60 and abs(e[2][1] / 10 - y) < 60)[0]; pianta = np.reshape(EDIF[c[1]][2], (-1, 2))[:-1] / 10 + k.get("sposta", (0, 0)); via = EDIF[c[1]][2][:2]
                cx, cy = (x, y) if pianta is None else np.mean(pianta, 0); ds, a, q, v, w = strada(cx, cy); lato = np.array([cx, cy]) - q; lato = lato / (np.hypot(*lato) or 1); p = next(p for t in range(8, 40) if pianta is None or Polygon(pianta).distance(Point(p := q + lato * (w + 1.6) + v * t)) > 1.5) if pianta is not None else q + lato * (w + 1.6) + v * 8
                D.setdefault("distributori", []).append({"nome": nome, "x": dm(cx), "y": dm(cy), "dir": gradi(v), "pianta": None if pianta is None else [dm(c) for q_ in pianta for c in q_], "via": via, "colori": [k["fascia"], k["riga"], k["colonne"]], "totem": [dm(p[0]), dm(p[1]), gradi(v), k["totem"]]})
            elif t.get("historic") == "railway_car":   # orientamento letto sull'ortofoto
                punti.append(["vagone", 634, -1330, 104, "motrice"] if math.hypot(x - 65, y + 129) < 5 else ["vagone", dm(x), dm(y), 143 if math.hypot(x - 815, y - 1330) < 30 else gradi(v)])
            elif (t.get("tourism") == "artwork" or t.get("historic") in ("monument", "memorial")) and t.get("memorial") != "plaque":
                if any(math.hypot(x - r["x"], y - r["y"]) < 14 for r in rot): continue
                metti("liberta" if t.get("name") == "Statua della Libertà" else ALTEZZA_OP.get(t.get("artwork_type") or t.get("memorial"), "stele"))
            elif t.get("barrier") == "lift_gate": metti("sbarra")
            attivita(t, x, y)
        elif o.is_way():
            try: p = proietta([n.lon for n in o.nodes], [n.lat for n in o.nodes])
            except Exception: continue
            if len(p) < 2 or not conf.contains(Point(p.mean(0))): continue
            if t.get("power") in ("line", "minor_line"): linee.append(["cavi" if t["power"] == "line" else "cavi_bassi", *[dm(c) for q in p for c in q]])
            elif t.get("footway") == "sidewalk": linee.append(["marciapiede", *[dm(c) for q in LineString(p).simplify(.2).coords for c in q]])
            elif t.get("aerialway") in ("cable_car", "gondola"): linee.append(["funivia", *[dm(c) for q in p for c in q]])
            attivita(t, *p[:-1].mean(0) if len(p) > 2 else p.mean(0))
    # marciapiedi segnalati sulla strada: affiancati alla carreggiata misurata
    tag = {}
    for e in json.loads((GREZZI / "osm/strade.json").read_text())["elements"]: tag.setdefault(e["id"], {}).update(e.get("tags") or {})   # lo stesso tratto può comparire due volte
    D["marciapiedi"] = [[a["id"], {"both": 3, "left": 1, "right": 2}[s]] for a in g.archi if (s := tag.get(a["way"], {}).get("sidewalk")) in ("both", "left", "right")]
    linee += [["guardrail", *[dm(v) for v in q]] for q in json.loads((RADICE / "strumenti/guardrail.json").read_text())]
    sp = json.loads((RADICE / "strumenti/spartitraffico.json").read_text()); linee += [[l[0], *[dm(v) for v in l[1:]]] for l in sp["linee"]]; punti += [["lampione_doppio", dm(x), dm(y), g] for x, y, g in sp["lampioni"]]
    linee += [["ponte_confine", *[dm(v) for v in (2661.1, 4714.3, 2682.7, 4701.8)]], ["ponte_traliccio", *[dm(v) for v in (1633.2, 3266.1, 1594.5, 3281.0)]]]   # passerelle pedonali: estremi da OSM
    # isole spartitraffico: vuoti piccoli chiusi tra le carreggiate misurate; colore mediano nella foto, ridotto a prato, chiaro o rosato

    fasce = []
    for a, p, w in zip(g.archi, g.punti, np.split(W, K[1:-1])):
        if a["classe"] in ("primary", "secondary", "tertiary", "unclassified", "residential", "primary_link", "secondary_link", "tertiary_link") and not a["galleria"] and not a["ponte"] and a["fondo"] == "asfalto":
            for i in range(0, len(p) - 1, 6): q = p[i:i + 7, :2]; fasce.append(LineString(q).buffer(float(np.median(w[i:i + 7])) / 2, quad_segs=3)) if len(q) > 1 else None
    U = unary_union(fasce); isole = []
    for h in sorted((h for P in (U.geoms if isinstance(U, MultiPolygon) else [U]) for h in P.interiors if h.length < 200), key=lambda h: (h.bounds[0] // 400, h.bounds[1] // 400)):   # un riquadro di foto alla volta
            q = Polygon(h).buffer(-.15)
            if q.is_empty or q.geom_type != "Polygon" or not 0.4 < q.area < 260 or any(math.hypot(q.centroid.x - r["x"], q.centroid.y - r["y"]) < r["isola"] for r in rot): continue
            q = q.simplify(.15); u = np.array(q.representative_point().coords[0]); c = np.array([v for v in q.exterior.coords[:-1]]); X = np.concatenate([u + (c - u) * t for t in (.1, .35, .6)]); m = np.median(colore(X[:, 0], X[:, 1]), 0)
            tinta = "7a8a45" if m[1] >= m[0] else "c3aea2" if m[0] > m[2] * 1.13 else "bdb8b0"
            if Polygon(c).exterior.is_ccw is False: c = c[::-1]
            isole.append([tinta, *[dm(v) for xy in c for v in xy]])
    D["isole"] = isole; print("isole", len(isole), Counter(i[0] for i in isole))
    # cartelli e lampioni riconosciuti nelle foto Mapillary (cartelli.py)
    D["pali"], luci = cartelli.disponi(strada, isole, D["arresti"], [(p[1] / 10, p[2] / 10) for p in punti if p[0].startswith("lampione")], [[v / 10 for v in l[1:]] for l in linee if l[0] in ("spartitraffico", "newjersey")], [Polygon(np.reshape(e[2], (-1, 2)) / 10).buffer(0) for e in EDIF])
    for x, y in luci: q = strada(x, y)[2]; punti.append(["lampione", dm(x), dm(y), gradi(q - (x, y))])
    # cestini, cassonetti, campane, armadietti e pali delle linee aeree: rilevati da Mapillary, poi classificati a occhio sui ritagli (oggetti.json)
    case = [Polygon(np.reshape(e[2], (-1, 2)) / 10).buffer(0) for e in EDIF]; albero = STRtree(case); vicino = {"cestino": 3, "cassonetti": 14, "campana": 8, "armadietto": 5, "palo": 9}; ingombro = {"cassonetti": 1.1, "campana": 1, "armadietto": .5}
    for tipo, x, y, _ in json.loads((RADICE / "strumenti/oggetti.json").read_text()):
        ds, a, q, t, w = strada(x, y); lato = np.array([x, y]) - q; lato = lato / np.hypot(*lato) if np.hypot(*lato) > .3 else np.array([t[1], -t[0]]); m = w + .5 + ingombro.get(tipo, .3)
        if ds < m: x, y = q + lato * m   # errore di posizione di 2-3 m: mai sulla carreggiata
        if any(p[0] == tipo and np.hypot(p[1] / 10 - x, p[2] / 10 - y) < vicino[tipo] for p in punti) or any(case[i].contains(Point(x, y)) for i in albero.query(Point(x, y))): continue
        punti.append([tipo, dm(x), dm(y), gradi(-lato)])
    D["campi"] = json.loads((RADICE / "strumenti/campi.json").read_text())   # da campi.py
    vetture = RADICE / "strumenti/auto.json"
    if vetture.exists(): D.update(json.loads(vetture.read_text()))   # da auto_foto.py: auto in sosta e righe degli stalli
    # partenze del giro libero: sulla strada più vicina al luogo, a 50-90 m, rivolte verso il luogo
    def partenza(nome, x, y):
        m = None
        for a, p in zip(g.archi, g.punti):
            if a["classe"] not in ("primary", "secondary", "tertiary", "unclassified", "residential") or a["galleria"] or a["ponte"]: continue
            d = np.hypot(x - p[:, 0], y - p[:, 1])
            for i in np.flatnonzero((d > 50) & (d < 90)):
                v = p[min(i + 1, len(p) - 1), :2] - p[max(i - 1, 0), :2]; c = (v @ np.array([x - p[i, 0], y - p[i, 1]])) / (np.hypot(*v) * d[i] + 1e-9); verso = 1 if c > 0 else -1
                if a["senso"] and a["senso"] != verso: continue
                q = abs(c) + a["larghezza"] / 40
                if m is None or q > m[0]: m = (q, [nome, round(float(p[i, 0]), 1), round(float(p[i, 1]), 1), round(math.degrees(math.atan2(v[1] * verso, v[0] * verso)))])
        return m[1]
    D["luoghi"] = [partenza(*l) for l in json.loads((RADICE / "strumenti/luoghi.json").read_text())]
    for r in json.loads((RADICE / "strumenti/insegne_foto.json").read_text())["insegne"]:
        q = insegna_foto(r, muri)
        if q is None: print("insegna senza parete:", r["nome"]); continue
        if r.get("sostituisce"):
            v = [i for i in insegne if i[6] == r["sostituisce"] and np.hypot(i[0] - q[0], i[1] - q[1]) < 1600]; insegne[:] = [i for i in insegne if i not in v]; print("sostituita" if v else "DA SOSTITUIRE NON TROVATA:", r["sostituisce"])
        insegne.append(q)
    D.update(punti=punti, linee=linee, insegne=insegne, rotonde=rot); (USCITA / "dettagli.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")))
    
    print("strisce", Counter(s[5] for s in D["strisce"]), "oblique", sum(abs(s[4]) > 15 for s in D["strisce"])); print("arresti", len(D["arresti"]), "insegne", len(insegne), "marciapiedi", len(D["marciapiedi"])); print("punti", Counter(p[0] for p in punti)); print("linee", Counter(l[0] for l in linee), "guardrail m", round(sum(LineString(np.array(l[1:]).reshape(-1, 2) / 10).length for l in linee if l[0] == "guardrail")))

if __name__ == "__main__": main()
