"""Test sui dati elaborati (non richiedono dati-grezzi, salvo dove indicato)."""
import json
import numpy as np, pytest
from scipy.spatial import cKDTree
from comune import GREZZI, Grafo, RADICE, USCITA, normalizza, progressiva, terrarium_rgb

@pytest.fixture(scope="module")
def g(): return Grafo()

def test_decodifica_terrarium():
    assert terrarium_rgb(128, 0, 0) == 0
    assert terrarium_rgb(130, 227, 0) == 739
    assert terrarium_rgb(127, 255, 128) == -0.5

def test_nomi():
    assert normalizza("Strada Ca' Barigone") == normalizza("strada ca’ barigone") and normalizza("Nicolò") == "nicolo"

def test_continuita_archi_e_quote_agli_incroci(g):
    """Ogni arco finisce esattamente (1 cm) nel suo incrocio, anche in quota."""
    e = [np.abs(p[-1] - g.nodi[a["a"]]).max() for p, a in zip(g.punti, g.archi)]
    assert max(e) < .011

def test_passo_e_valori(g):
    for p in g.punti:
        assert np.isfinite(p).all() and np.hypot(*np.diff(p[:, :2], axis=0).T).max() < 6.5       # passo 3 m; vicino agli incroci spostati sull'asfalto misurato un tratto può allungarsi

def test_rete_connessa(g):
    visti, pila = {0}, [g.archi[int(g.lung.argmax())]["da"]]; visti = set(pila)
    while pila:
        for _, m, _ in g.adj[pila.pop()]:
            if m not in visti: visti.add(m); pila.append(m)
    assert sum(l for l, a in zip(g.lung, g.archi) if a["da"] in visti) / g.lung.sum() > .95

def test_prove_continue(g):
    P = json.loads((USCITA / "prove.json").read_text()); assert len(P) == 6
    for s in P:
        n = None; passi = g.passi(s)
        for k, v in passi:
            a = g.archi[k]; i, f = (a["da"], a["a"]) if v == 1 else (a["a"], a["da"]); assert n in (None, i), s["nome"]; n = f
        l = g.linea(passi); d = np.diff(l, axis=0); assert np.hypot(d[:, 0], d[:, 1]).max() < 6.5       # passo 3 m; vicino agli incroci spostati sull'asfalto misurato un tratto può allungarsi
        x = np.arange(0, progressiva(l)[-1], 20); assert np.abs(np.diff(np.interp(x, progressiva(l), l[:, 2]))).max() / 20 < .30, s["nome"]

def test_id_stabili(g):
    """Gli id non dipendono dalla numerazione: ricalcolabili da way e incroci OSM."""
    from grafo import identificativo
    assert len(g.per_id) == len(g.archi) and identificativo(1, 2, 3) == identificativo(1, 2, 3) != identificativo(1, 3, 2)

def test_vetta_titano():
    m = json.loads((USCITA / "territorio.json").read_text())["terreno"]
    z = np.fromfile(USCITA / "terreno.bin", "<u2").reshape(m["righe"], m["colonne"]) / 10
    x, y = -720, -880                                 # cresta del Titano, riferimento locale
    j, i = (x - m["x0"]) // 10, (y - m["y0"]) // 10
    assert abs(z[i - 90:i + 90, j - 90:j + 90].max() - 739) < 8

@pytest.mark.skipif(not (GREZZI / "osm/strade.json").exists(), reason="servono i dati grezzi")
def test_scostamento_da_osm(g):
    from shapely import LineString, STRtree, points, distance
    from grafo import carica
    way = {w["id"]: LineString(w["xy"]) for w in carica()[1]}
    s = np.concatenate([distance(points(p[:, :2]), way[a["way"]]) for p, a in zip(g.punti, g.archi)])
    assert np.percentile(s, 50) < 0.5 and np.percentile(s, 99) < 2.5 and s.max() < 6        # l'asse segue l'asfalto misurato nelle ortofoto, OSM resta la guida

def test_larghezze(g):
    w = np.fromfile(USCITA / "larghezze.bin", "u1") / 10; n = [a["n"] + 1 for a in g.archi]; assert len(w) == sum(n) and w.min() >= 2.2 and w.max() <= 16
    k = np.r_[0, np.cumsum(n)]; med = lambda c: np.median(np.concatenate([w[k[i]:k[i + 1]] for i, a in enumerate(g.archi) if a["misurata"] and a["classe"] == c]))
    assert 7 < med("tertiary") < 10 and 5 < med("unclassified") < 7       # due corsie vere sulle strade principali

def test_superstrada(g):
    """Due corsie per senso, e le due carreggiate non si toccano: in mezzo c'è lo spartitraffico."""
    w = np.fromfile(USCITA / "larghezze.bin", "u1") / 10; k = np.r_[0, np.cumsum([a["n"] + 1 for a in g.archi])]; su = [i for i, a in enumerate(g.archi) if a["classe"] == "primary" and a["senso"] == 1]
    P = np.concatenate([g.punti[i][:, :2] for i in su]); W = np.concatenate([w[k[i]:k[i + 1]] for i in su]); assert 7 < np.median(W) < 8.3 and W.min() >= 5.1
    sp = json.loads((RADICE / "strumenti/spartitraffico.json").read_text())["linee"]; m = np.concatenate([np.reshape(l[1:], (-1, 2)) for l in sp]); d, j = cKDTree(P).query(m); assert len(m) > 1500 and (d - W[j] / 2 < 0).mean() < .03

def test_file_paralleli():
    e = json.loads((USCITA / "edifici.json").read_text()); assert (USCITA / "tetti.bin").stat().st_size == 3 * len(e) and (USCITA / "alberi.bin").stat().st_size % 5 == 0

def test_salite_di_riferimento(g):
    """Lunghezza, pendenza media, 100 m più ripidi e dislivello delle quattro salite note entro le tolleranze di salite.json."""
    from verifica_pendenze import misura
    d = json.loads((RADICE / "strumenti/salite.json").read_text()); T = d["tolleranze"]
    for s in d["salite"]:
        m = misura(g, s); assert abs(m["max100"] - s["max100"]) <= T["max100_punti"] and abs(m["media"] - s["media"]) <= T["media_punti"] and abs(m["dislivello"] / s["dislivello"] - 1) <= T["dislivello"], s["nome"]

def test_facciate():
    """Ogni facciata rilevata finisce su un edificio diverso ed esistente."""
    r = json.loads((USCITA / "facciate.json").read_text()); r = r if isinstance(r, list) else r["righe"]; n = len(json.loads((USCITA / "edifici.json").read_text())); i = [x[0] for x in r]
    assert len(set(i)) == len(i) and min(i) >= 0 and max(i) < n and sum(x[1] >= 0 for x in r) >= 130
