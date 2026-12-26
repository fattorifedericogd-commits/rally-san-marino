"""Scarica i dati grezzi in dati-grezzi/ (OSM, TINITALY, Terrarium). Salta ciò che è già presente."""
import io, json, math, time, urllib.parse, urllib.request, zipfile
from concurrent.futures import ThreadPoolExecutor
from comune import CFG, GREZZI

SERVER = ["https://overpass-api.de/api/interpreter",
          "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
          "https://overpass.private.coffee/api/interpreter",
          "https://overpass.kumi.systems/api/interpreter"]
RICHIESTE = {
    "strade": 'way["highway"];',
    "edifici": 'way["building"];relation["building"];',
    "suolo": 'way["landuse"];way["natural"];way["waterway"];way["leisure"];way["barrier"];'
             'relation["landuse"];relation["natural"];node["natural"];node["historic"];way["historic"];node["place"];',
}
TINITALY = "https://tinitaly.pi.ingv.it/data_1.1/w48575_s10/w48575_s10.zip"
GLO30 = "https://copernicus-dem-30m.s3.amazonaws.com/{t}/{t}.tif"
TERRARIUM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

def leggi(url, dati=None, attesa=50):
    r = urllib.request.Request(url, dati, {"User-Agent": "rally-game-dev/1.0"})
    with urllib.request.urlopen(r, timeout=attesa) as f:
        return f.read()

def overpass(corpo, riquadro=None):
    bb = f"[bbox:{','.join(f'{v:.5f}' for v in riquadro)}]" if riquadro else ""
    q = f"[out:json][timeout:40]{bb};({corpo});out body geom;"
    for s in SERVER:
        try:
            d = json.loads(leggi(s, urllib.parse.urlencode({"data": q}).encode()))
            if "remark" not in d:           # remark = risposta troncata
                return d
        except Exception as e:
            print("  ", s.split("/")[2], type(e).__name__, str(e)[:60], flush=True)
    return None

def quadranti(corpo, r, liv=0):
    """Interroga per riquadri, dividendo in quattro quelli che i server rifiutano."""
    if liv:
        time.sleep(1); d = overpass(corpo, r)
        if d: return [d]
    if liv > 5: raise SystemExit(f"Overpass non risponde per {r}")
    s, o, n, e = r; ms, me = (s + n) / 2, (o + e) / 2
    out = []
    for q in ((s, o, ms, me), (s, me, ms, e), (ms, o, n, me), (ms, me, n, e)):
        out += quadranti(corpo, q, liv + 1)
    return out

def osm():
    a = CFG["area"]; r = (a["sud"], a["ovest"], a["nord"], a["est"])
    for nome, corpo in RICHIESTE.items():
        f = GREZZI / "osm" / f"{nome}.json"
        if f.exists(): continue
        parti = quadranti(corpo, r)
        el = {(e["type"], e["id"]): e for p in parti for e in p["elements"]}
        f.write_text(json.dumps({"data": min(p["osm3s"]["timestamp_osm_base"] for p in parti), "elements": list(el.values())}))
        print(nome, len(el), flush=True)
    f = GREZZI / "osm" / "confine.json"
    if not f.exists():
        d = overpass('relation["ISO3166-1"="SM"]["boundary"="administrative"];')
        if not d or not d["elements"]: raise SystemExit("confine non scaricato")
        f.write_text(json.dumps(d)); print("confine ok")

def dettagli():
    """Estratto OSM completo di San Marino: elementi puntuali (strisce, semafori, attività, statue...) letti da dettagli.py."""
    f = GREZZI / "osm" / "san_marino.osm.pbf"
    if not f.exists(): f.write_bytes(leggi("https://download.openstreetmap.fr/extracts/europe/san_marino-latest.osm.pbf", attesa=120)); print("dettagli ok")

def altimetria():
    if not list((GREZZI / "tinitaly").rglob("*.tif")):
        zipfile.ZipFile(io.BytesIO(leggi(TINITALY, attesa=300))).extractall(GREZZI / "tinitaly"); print("tinitaly ok")
    z, a = 14, CFG["area"]; n = 2 ** z
    X = lambda lo: int((lo + 180) / 360 * n)
    Y = lambda la: int((1 - math.asinh(math.tan(math.radians(la))) / math.pi) / 2 * n)
    def uno(k):
        f = GREZZI / "terrarium" / f"{z}_{k[0]}_{k[1]}.png"
        if not f.exists(): f.write_bytes(leggi(TERRARIUM.format(z=z, x=k[0], y=k[1])))
    with ThreadPoolExecutor(8) as p:
        list(p.map(uno, [(x, y) for x in range(X(a["ovest"]), X(a["est"]) + 1) for y in range(Y(a["nord"]), Y(a["sud"]) + 1)]))

def copernicus():
    """Modello satellitare Copernicus GLO-30, seconda fonte delle quote."""
    for n in range(int(CFG["area"]["sud"]), int(CFG["area"]["nord"]) + 1):
        t = f"Copernicus_DSM_COG_10_N{n}_00_E012_00_DEM"; f = GREZZI / "glo30" / f"{t}.tif"
        if not f.exists(): f.parent.mkdir(exist_ok=True); f.write_bytes(leggi(GLO30.format(t=t), attesa=300)); print(t, "ok", flush=True)

def tracce():
    """Tracce GPS pubbliche di OpenStreetMap che attraversano l'area, nel file originale (quello con le quote)."""
    import bz2, gzip, re
    a = CFG["area"]; D = GREZZI / "tracce"; ids = set()
    if D.exists(): return
    for i in range(4):
        for j in range(4):
            o, s = a["ovest"] + i * .04, a["sud"] + j * .035
            for g in range(60):
                t = leggi(f"https://api.openstreetmap.org/api/0.6/trackpoints?bbox={o:.4f},{s:.4f},{o + .04:.4f},{s + .035:.4f}&page={g}").decode("utf8", "replace")
                ids |= set(re.findall(r"traces/(\d+)", t))
                if t.count("<trkpt") < 5000: break
    D.mkdir()
    for k in sorted(ids, key=int):
        try:
            d = leggi(f"https://www.openstreetmap.org/traces/{k}/data"); d = gzip.decompress(d) if d[:2] == b"\x1f\x8b" else bz2.decompress(d) if d[:3] == b"BZh" else d
            if d[:2] == b"PK": z = zipfile.ZipFile(io.BytesIO(d)); d = b"".join(z.read(n) for n in z.namelist() if n.endswith(".gpx"))
            (D / f"{k}.gpx").write_bytes(d)
        except Exception as e: print("  traccia", k, type(e).__name__)
    print("tracce", len(list(D.iterdir())))

if __name__ == "__main__":
    for d in ("osm", "tinitaly", "terrarium"): (GREZZI / d).mkdir(parents=True, exist_ok=True)
    osm(); altimetria(); copernicus(); tracce(); dettagli()
