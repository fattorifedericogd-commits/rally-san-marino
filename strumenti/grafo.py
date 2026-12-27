"""Costruisce il grafo stradale: curve regolari, profili altimetrici, larghezze, fondo.

Planimetria e quote si risolvono con due sistemi ai minimi quadrati sull'INTERA rete: i campioni
agli incroci sono incognite condivise, quindi quote e posizioni coincidono per costruzione.
"""
import collections, hashlib, json, math, re
from pathlib import Path
import numpy as np
import scipy.sparse as sp
from scipy.spatial import cKDTree
from scipy.sparse.linalg import LinearOperator, cg, splu, spsolve
from shapely import LineString, STRtree, points, distance, line_locate_point, line_interpolate_point, get_x, get_y
from comune import CFG, GREZZI, ORIGINE, USCITA, osm, proietta, quota, quota_glo30, progressiva
from tracce import TRATTO, coppie

_f = Path(__file__).parent / "misure.json"; MISURE = json.loads(_f.read_text()) if _f.exists() else None
PASSO = CFG["passo_campioni_m"]; MAXD = CFG["scostamento_max_m"]; SEGNO = 6.0

def ammessa(t):
    c = t.get("highway")
    if c not in CFG["classi"] or t.get("area") == "yes": return False
    return not (c == "service" and t.get("service") in CFG["service_esclusi"])

def metri(v):
    m = re.match(r"\s*(\d+(?:[.,]\d+)?)\s*(m)?\s*$", v or "")
    return float(m[1].replace(",", ".")) if m else None

def attributi(t):
    c = t["highway"]; k = CFG["classi"][c]
    w = metri(t.get("width")); fondo = None
    for f, vals in CFG["fondi"].items():
        if t.get("surface") in vals: fondo = f
    senso = {"yes": 1, "true": 1, "1": 1, "-1": -1}.get(t.get("oneway"), 0)
    if t.get("junction") in ("roundabout", "circular") and "oneway" not in t: senso = 1
    n = lambda v: v not in (None, "no")
    return dict(classe=c, larghezza=w or k["larghezza"], larghezza_osm=w is not None, banchina=k["banchina"],
                fondo=fondo or k["fondo"], fondo_osm=fondo is not None, senso=senso,
                anello=t.get("junction") in ("roundabout", "circular"), corsie=int(t["lanes"]) if t.get("lanes", "").isdigit() else 0,
                ponte=n(t.get("bridge")), galleria=n(t.get("tunnel")),
                livello=int(t["layer"]) if re.fullmatch(r"-?\d+", t.get("layer", "")) else 0)

def spezza(strade):
    """Divide le way agli incroci. Ritorna archi = (nodo iniziale, finale, coordinate, way)."""
    uso = collections.Counter()
    for w in strade:
        n = w["nodes"]; uso.update(n); uso[n[0]] += 1; uso[n[-1]] += 1
    archi = []
    for w in strade:
        n, xy = w["nodes"], w["xy"]; i = 0
        for j in range(1, len(n)):
            if uso[n[j]] > 1 or j == len(n) - 1:
                if n[i] == n[j] and j - i > 2:      # anello: un nodo intermedio evita l'arco su se stesso
                    m = (i + j) // 2; pezzi = [(i, m), (m, j)]
                else: pezzi = [(i, j)]
                for a, b in pezzi:
                    p = xy[a:b + 1]
                    if np.hypot(*np.diff(p, axis=0).T).sum() > .05: archi.append((n[a], n[b], p, w))
                i = j
    return archi

def catmull(p):
    """Catmull-Rom centripeta attraverso i vertici OSM: ricostruisce l'arco fuori dalle corde."""
    if len(p) < 3: return p
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]]); out = [p[:1]]
    for a, b, c, d in zip(q, q[1:], q[2:], q[3:]):
        t1 = max(np.hypot(*(b - a)) ** .5, 1e-3); t2 = t1 + max(np.hypot(*(c - b)) ** .5, 1e-3); t3 = t2 + max(np.hypot(*(d - c)) ** .5, 1e-3)
        t = np.linspace(t1, t2, max(2, int(np.hypot(*(c - b)))) + 1)[1:, None]
        A1 = (t1 - t) / t1 * a + t / t1 * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; A3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
        B1 = (t2 - t) / t2 * A1 + t / t2 * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3
        out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    return np.vstack(out)

def accosta(p, linee, lim):
    """Riporta i punti entro lim metri dalla propria linea OSM."""
    P = points(p); q = line_interpolate_point(linee, line_locate_point(linee, P)); d = distance(P, q)
    q = np.stack([get_x(q), get_y(q)], -1); f = np.minimum(1, lim / np.maximum(d, 1e-9))[:, None]
    return q + (p - q) * f, d

def terne(archi, idx, pos):
    """Terne (i, j, k) consecutive, incluse quelle passanti agli incroci tra i due archi più allineati."""
    T = [np.stack([v[:-2], v[1:-1], v[2:]], 1) for v in idx if len(v) > 2]
    capi = collections.defaultdict(list)
    for v in idx:
        capi[v[0]].append(v[1]); capi[v[-1]].append(v[-2])
    extra = []
    for n, vic in capi.items():
        c = []
        for a in range(len(vic)):
            for b in range(a):
                u, w = pos[vic[a]] - pos[n], pos[vic[b]] - pos[n]
                c.append((float(u @ w / max(np.hypot(*u) * np.hypot(*w), 1e-9)), a, b))
        usati = set()
        for cs, a, b in sorted(c):
            if cs < -.7 and a not in usati and b not in usati:
                usati |= {a, b}; extra.append((vic[a], n, vic[b]))
    return np.vstack(T + [np.array(extra, int).reshape(-1, 3)])

def rigidita(T, s1, s2, n):
    """Matrice D della derivata seconda (passi disuguali), pesata con la lunghezza locale."""
    s1, s2 = np.maximum(s1, .5), np.maximum(s2, .5); m = (s1 + s2) / 2; r = np.arange(len(T)); w = np.sqrt(m)
    v = np.concatenate([w / (s1 * m), -w * (1 / s1 + 1 / s2) / m, w / (s2 * m)])
    return sp.csr_matrix((v, (np.tile(r, 3), T.T.ravel())), (len(T), n))

def risolvi(D, lam, w, b):
    A = (lam * (D.T @ D) + sp.diags(w)).tocsc()
    x = spsolve(A, (w[:, None] * b.reshape(len(w), -1)), permc_spec="MMD_AT_PLUS_A")
    return np.asarray(x).reshape(b.shape)

def campiona(archi):
    """Campioni globali: prima gli incroci, poi l'interno di ogni arco."""
    nodi = {n: i for i, n in enumerate(dict.fromkeys(x for a in archi for x in a[:2]))}
    pos = np.zeros((len(nodi), 2)); parti = [pos]; idx = []; arco = [np.full(len(nodi), -1)]; k = len(nodi)
    for i, (a, b, p, _) in enumerate(archi):
        pos[nodi[a]], pos[nodi[b]] = p[0], p[-1]
        c = LineString(catmull(p)); n = max(2, round(c.length / PASSO))
        q = line_interpolate_point(c, np.linspace(0, c.length, n + 1)[1:-1]); parti.append(np.stack([get_x(q), get_y(q)], -1))
        idx.append(np.concatenate([[nodi[a]], np.arange(k, k + n - 1), [nodi[b]]])); arco.append(np.full(n - 1, i)); k += n - 1
    return nodi, np.vstack(parti), idx, np.concatenate(arco)

def geometria(archi, misure=True):
    nodi, p0, idx, arco = campiona(archi); N = len(nodi)
    linee = np.array([LineString(a[2]) for a in archi], object)
    sonda = np.arange(N, len(p0)); L = linee[arco[sonda]]
    p0[sonda], _ = accosta(p0[sonda], L, 1.0)
    T = terne(archi, idx, p0); d = lambda a, b: np.hypot(*(p0[a] - p0[b]).T)
    D = rigidita(T, d(T[:, 0], T[:, 1]), d(T[:, 1], T[:, 2]), len(p0))
    lam = (CFG["planimetria"]["onda_taglio_m"] / (2 * math.pi)) ** 4 / 1.0
    w = np.full(len(p0), PASSO); w[:N] *= 4      # gli incroci restano vicini alla posizione OSM
    for giro in range(8):
        p = risolvi(D, lam, w, p0)
        _, s = accosta(p[sonda], L, 9); sn = np.hypot(*(p[:N] - p0[:N]).T); s = np.concatenate([sn, s])
        fuori = s > MAXD * .85
        if not fuori.any(): break
        w[fuori] *= 4
    p[sonda], _ = accosta(p[sonda], L, MAXD); f = np.minimum(1, MAXD / np.maximum(sn, 1e-9))[:, None]; p[:N] = p0[:N] + (p[:N] - p0[:N]) * f
    return nodi, (allinea(archi, p, idx, T) if misure and MISURE else p), idx, arco, T

def allinea(archi, p, idx, T):
    """Porta l'asse sulla strada misurata nelle ortofoto. Agli incroci lo spostamento è quello che accontenta tutti i rami."""
    N = np.zeros_like(p); peso = np.full(len(p), .05); A = collections.defaultdict(lambda: [np.eye(2) * .05, np.zeros(2)]); righe = []
    for (a, b, _, w), v in zip(archi, idx):
        m = MISURE["archi"].get(identificativo(w["id"], a, b)); q = p[v]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
        t = np.gradient(q, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; n = np.stack([-t[:, 1], t[:, 0]], -1)
        o = np.interp(s, np.linspace(0, s[-1], len(m["a"])), np.array(m["a"]) / 10) if m and m["q"] > .1 else None
        righe.append((v, s, n, o))
        if o is None: continue
        for e in (0, -1): M = A[v[e]]; M[0] += np.outer(n[e], n[e]); M[1] += n[e] * o[e]
    d = {k: np.linalg.solve(*M) for k, M in A.items()}; z = p.copy(); zero = np.zeros(2)
    for k, x in d.items(): z[k] = p[k] + x
    for v, s, n, o in righe:
        L = s[-1]; B = min(18, L / 2); h = lambda x: (lambda u: u * u * (3 - 2 * u))(np.clip(1 - x / B, 0, 1))[:, None]; ha, hb = h(s), h(L - s); D = n * o[:, None] if o is not None else np.zeros_like(n)
        z[v[1:-1]] = (p[v] + D * (1 - np.maximum(ha, hb)) + ha * d.get(v[0], zero) + hb * d.get(v[-1], zero))[1:-1]
    c = lambda a, b: np.hypot(*(z[a] - z[b]).T); R = rigidita(T, c(T[:, 0], T[:, 1]), c(T[:, 1], T[:, 2]), len(z)); w = np.full(len(z), PASSO)
    return risolvi(R, (9 / (2 * math.pi)) ** 4, w, z)

def carreggiata(ident, att, n):
    """Larghezza in decimetri per campione: misura, poi width di OSM, poi tipica della classe misurata, poi configurazione."""
    m = MISURE["archi"].get(ident) if MISURE else None
    if m and m["q"] > 0: return np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(m["l"])), m["l"]).round().astype(int), 1
    if att["classe"] == "service" and not att["larghezza_osm"]: return np.full(n, 32), 0    # accesso privato nascosto dagli alberi: quelli visibili sono i più larghi, la loro mediana non vale qui
    w = att["larghezza"] if att["larghezza_osm"] else (MISURE or {"classi": {}})["classi"].get(att["classe"], att["larghezza"])
    return np.full(n, round(w * 10)), 0

def traverso(p, idx, dem):
    """|pendenza| del terreno perpendicolare alla strada, su una base di 20 m."""
    t = np.zeros_like(p)
    for v in idx:
        d = np.diff(p[v], axis=0); d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]
        t[v[1:-1]] = d[:-1] + d[1:]; t[v[0]] = d[0]; t[v[-1]] = d[-1]
    t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; n = np.stack([-t[:, 1], t[:, 0]], -1)
    return np.abs(dem(p + 10 * n) - dem(p - 10 * n)) / 20

LUCE = 5.7    # metri tra i due piani stradali: 4,8 m di passaggio più l'impalcato (la segnaletica comincia sotto i 4,5 m)
LUCE_BASSA = 4.0

def livelli(archi, p, idx, z=None):
    """Vincoli sui dislivelli: (campione alto, campione basso, dislivello, sigma).

    - Dove due strade si scavalcano senza incontrarsi il dislivello è almeno quello che serve a passarci sotto: i modelli del terreno
      non lo vedono (15-30 m di passo), e senza vincolo cavalcavia e sottopasso finiscono alla stessa quota.
    - Le due carreggiate della superstrada, divise solo dalla barriera, e gli altri sensi unici affiancati stanno alla stessa quota (fotografie stradali, docs/dati.md).
    """
    L = [LineString(p[v]) for v in idx]; A = STRtree(L); o = []; alto = lambda a: a[3]["att"]["livello"] + a[3]["att"]["ponte"] - a[3]["att"]["galleria"]
    for i, a in enumerate(archi):
        for j in A.query(L[i], predicate="crosses"):
            b = archi[j]; su, giu = i, int(j)
            if j <= i or alto(a) == alto(b) or {a[0], a[1]} & {b[0], b[1]}: continue
            if alto(a) < alto(b): su, giu = giu, su
            if archi[giu][3]["att"]["classe"] == "pedestrian": continue    # passaggi a piedi sotto le mura: pochi metri, con scale che la rete non descrive
            q = L[i].intersection(L[j]); q = getattr(q, "geoms", [q])[0].centroid; u, g = (idx[k][np.argmin(np.hypot(*(p[idx[k]] - [q.x, q.y]).T))] for k in (su, giu)); basso = archi[giu][3]["att"]["classe"] in ("track", "service")
            luce = LUCE_BASSA if basso else LUCE
            if z is None or z[u] - z[g] < luce: o.append((u, g, luce + .1, .1))
    for classe in CFG["classi"]:    # sensi unici affiancati e opposti: è la stessa strada, divisa da una barriera o da una riga
        su = [k for k, a in enumerate(archi) if a[3]["att"]["classe"] == classe and a[3]["att"]["senso"] and not a[3]["att"]["anello"]]; vicino = 13 if classe == "primary" else 8
        if not su or classe in ("service", "track", "pedestrian"): continue
        V = np.concatenate([idx[k] for k in su]); D = np.concatenate([np.gradient(p[idx[k]], axis=0) * archi[k][3]["att"]["senso"] for k in su]); D /= np.maximum(np.hypot(*D.T), 1e-9)[:, None]; K = cKDTree(p[V])
        for n, v in enumerate(V):
            m = [(np.hypot(*(p[V[j]] - p[v])), V[j]) for j in K.query_ball_point(p[v], vicino) if D[j] @ D[n] < -.9 and abs((p[V[j]] - p[v]) @ D[n]) < 1.6]
            if m: o.append((v, min(m)[1], 0., .15))
    return np.array(o, float).reshape(-1, 4)

def altimetria(archi, p, idx, arco, T, misure=None):
    """Profilo più probabile su tutta la rete (stima a posteriori, un solo sistema lineare).

    Dati: due modelli del terreno, ognuno con errore sigma = rumore verticale + errore orizzontale x pendenza
    trasversale del versante, correlato lungo la strada, e i dislivelli misurati dalle tracce GPS.
    Conoscenza a priori: la pendenza stradale è un processo con deviazione `sigma_pendenza` e
    lunghezza di correlazione `correlazione_pendenza_m`. Parametri unici per tutta la rete.
    Restituisce (quote, quote TINITALY, campioni su ponti e gallerie, errore tipico di ogni traccia in punti di pendenza).
    """
    c = CFG["altimetria"]; n = len(p); s = lambda a, b: np.hypot(*(p[a] - p[b]).T)
    D = rigidita(T, s(T[:, 0], T[:, 1]), s(T[:, 1], T[:, 2]), n)
    U = np.concatenate([v[:-1] for v in idx]); V = np.concatenate([v[1:] for v in idx]); ds = np.maximum(s(U, V), .1)
    r = np.arange(len(U)); q = 1 / np.sqrt(ds)
    E = sp.csr_matrix((np.concatenate([-q, q]), (np.tile(r, 2), np.concatenate([U, V]))), (len(U), n))
    L, sp2 = c["correlazione_pendenza_m"], c["sigma_pendenza"] ** 2
    R = (E.T @ E + L ** 2 * (D.T @ D)) / (2 * sp2 * L)
    peso = np.bincount(U, ds / 2, n) + np.bincount(V, ds / 2, n); cieco = np.zeros(n, bool)
    for a, v in zip(archi, idx):
        if a[3]["att"]["ponte"] or a[3]["att"]["galleria"]: cieco[v] = True
    # anche i primi metri oltre la spalla leggono la valle (o il colle) e non la strada
    rampa = np.zeros(n, bool)
    for v in idx:
        if not (cieco[v[0]] or cieco[v[-1]]): continue
        g = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p[v], axis=0).T))])
        for capo, dist in ((v[0], g), (v[-1], g[-1] - g)):
            if cieco[capo]: rampa[v] |= dist < c["rampa_ponte_m"]
    fonti = []
    for nome, dem in (("tinitaly", quota), ("glo30", quota_glo30)):
        k = c[nome]; h = dem(p); ok = np.isfinite(h); tr = np.nan_to_num(traverso(p, idx, dem), nan=.3)
        sigma = np.hypot(k["sigma_m"], k["sigma_orizzontale_m"] * tr); w = ok * peso / (2 * k["correlazione_errore_m"] * sigma ** 2); w[rampa] *= .05; w[cieco] = 1e-9
        fonti.append((np.where(ok, h, 0), sigma, w))
    huber = lambda e, sg: np.minimum(1, c["huber_sigma"] * sg / np.maximum(np.abs(e), 1e-9)); m = coppie(p, idx) if misure is None else misure
    vincoli = livelli(archi, p, idx); vincoli = vincoli[vincoli[:, 2] == 0]
    for _ in range(4):                                   # gli scavalcamenti troppo bassi si scoprono dal profilo: si aggiungono finché non ce ne sono più
        z, errori = _stima(m, fonti, R, vincoli, huber, c, n); nuovi = livelli(archi, p, idx, z); nuovi = nuovi[nuovi[:, 2] > 0]
        if not len(nuovi): break
        vincoli = np.vstack([vincoli, nuovi])
    return z, fonti[0][0], cieco, errori

def _stima(m, fonti, R, vincoli, huber, c, n):
    """Soluzione del sistema: modelli del terreno, tracce, vincoli sui dislivelli (riga: alto, basso, metri, sigma)."""
    W = [w for _, _, w in fonti]; noto = lambda: sum(w * h for w, (h, _, _) in zip(W, fonti)) + cost
    k = np.arange(len(vincoli)); C = sp.csr_matrix((np.r_[np.ones(len(k)), -np.ones(len(k))], (np.tile(k, 2), vincoli[:, :2].T.ravel().astype(int))), (len(k), n)); g = 1 / vincoli[:, 3] ** 2; cost = C.T @ (g * vincoli[:, 2]); R = R + C.T @ sp.diags(g) @ C
    for _ in range(3):                               # Huber: i valori anomali oltre k sigma contano meno
        LU = splu((R + sp.diags(sum(W))).tocsc(), permc_spec="MMD_AT_PLUS_A", diag_pivot_thresh=0, options=dict(SymmetricMode=True)); z = LU.solve(noto()); W = [w * huber(z - h, sg) for h, sg, w in fonti]
    errori = {}
    if len(m):
        k, i, j = m[:, 0].astype(int), m[:, 1].astype(int), m[:, 2].astype(int); d, dz = m[:, 3], m[:, 4]; t = c["tracce"]; e = np.abs((z[j] - z[i] - dz) / d * 100)
        errori = {x: 1.48 * float(np.median(e[k == x])) for x in np.unique(k)}; sg = np.array([errori[x] for x in k]); usa = (sg < t["errore_max_punti"]) & (e < t["scarto_max_punti"]) & (i != j)
        i, j, d, dz = i[usa], j[usa], d[usa], dz[usa]; sg = np.maximum(sg[usa], t["errore_min_punti"]) / 100 * TRATTO * np.sqrt(np.clip(d / TRATTO, .5, 2)); r = np.arange(len(i))
        M = sp.csr_matrix((np.r_[-np.ones(len(i)), np.ones(len(i))], (np.tile(r, 2), np.r_[i, j])), (len(i), n)); G = 1 / sg ** 2; g = G
        for _ in range(3):
            K = (R + sp.diags(sum(W)) + M.T @ sp.diags(g) @ M).tocsr(); z, esito = cg(K, noto() + M.T @ (g * dz), x0=z, rtol=1e-8, maxiter=400, M=LinearOperator((n, n), LU.solve)); assert esito == 0, "altimetria non convergente"
            W = [w * huber(z - h, s_) for h, s_, w in fonti]; g = G * huber(M @ z - dz, sg)
    return z, errori

def senza_sovrapporsi(p, z, idx, ea, larg):
    """Dove due strade affiancate a quote diverse si sovrappongono in pianta, la larghezza stimata è di troppo: si dividono lo spazio tra gli assi."""
    q = np.concatenate([np.full(len(v), k) for k, v in enumerate(idx)]); V = np.concatenate(idx); P = p[V]; W = np.concatenate(larg) / 20.; B = np.array([ea[k]["banchina"] for k in q]); sopra = np.array([a["livello"] + a["ponte"] - a["galleria"] for a in ea])[q]
    D = np.concatenate([np.gradient(p[v], axis=0) for v in idx]); D /= np.maximum(np.hypot(*D.T), 1e-9)[:, None]; N = W.copy(); toccati = set()
    for i, j in cKDTree(P).query_pairs(11, output_type="ndarray"):
        d = np.hypot(*(P[i] - P[j])); dz = abs(z[V[i]] - z[V[j]])
        if q[i] == q[j] or dz < .6 or dz > 14 or dz / max(d, .5) < .3 or sopra[i] != sopra[j] or abs(D[i] @ D[j]) < .8 or d >= W[i] + W[j] + B[i] + B[j] + .4 or abs((P[j] - P[i]) @ D[i]) > 1.6: continue
        s = max(d - B[i] - B[j] - .4, 2.4)
        for k in (i, j): N[k] = min(N[k], max(1.2, s * W[k] / (W[i] + W[j]))); toccati.add(int(q[k]))
    N = np.minimum(W, N); o = np.split(np.round(N * 20).astype(int), np.cumsum([len(v) for v in idx])[:-1])
    for k in toccati: o[k] = np.minimum(o[k], np.round(np.convolve(np.pad(o[k], 3, "edge"), np.ones(7) / 7, "valid")).astype(int))
    print(f"strade affiancate a quote diverse: {len(toccati)} tratti ristretti, {(N < W - .05).sum()} campioni"); return o

def curvatura(p):
    a, b, c = p[:-2], p[1:-1], p[2:]
    u, v, w = b - a, c - b, c - a
    k = 2 * (u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0]) / np.maximum(np.hypot(*u.T) * np.hypot(*v.T) * np.hypot(*w.T), 1e-9)
    return np.concatenate([[k[0]], k, [k[-1]]]) if len(k) else np.zeros(len(p))

def carica():
    d = osm("strade"); W = []
    for e in d["elements"]:
        if e["type"] == "way" and ammessa(e.get("tags", {})):
            e["xy"] = proietta([q["lon"] for q in e["geometry"]], [q["lat"] for q in e["geometry"]]); e["att"] = attributi(e["tags"]); W.append(e)
    return d, W

def identificativo(way, a, b):
    """Id stabile del tratto: dipende solo dagli id OSM di way e incroci, non dall'ordine nel file."""
    return np.base_repr(int(hashlib.sha1(f"{way}:{a}:{b}".encode()).hexdigest()[:10], 16), 36).lower().zfill(8)

def main():
    d, W = carica(); archi = spezza(W)
    nodi, p, idx, arco, T = geometria(archi)
    z, h, cieco, tracce = altimetria(archi, p, idx, arco, T)
    nomi = {}; ea = []; bin_ = []; larg = []; q = np.round(np.column_stack([p, z]) * 100).astype(int)
    for (a, b, _, w), v in zip(archi, idx):
        nome = w["tags"].get("name"); i = nomi.setdefault(nome, len(nomi)) if nome else -1
        bin_.append(np.diff(q[v], axis=0)); t = w["att"]
        ident = identificativo(w["id"], a, b); l, mis = carreggiata(ident, t, len(v)); larg.append(np.clip(l, 22, 160)); f = (MISURE["archi"][ident]["m"] if mis else [0, 0, 0])
        t = {**t, "larghezza": round(float(np.median(l)) / 10, 1), "misurata": mis, "mezzeria": int(f[0] > SEGNO) + int(f[0] > 20), "strisce": int(max(f[1:]) > 10 and min(f[1:]) > 1)}
        ea.append(dict(id=ident, da=nodi[a], a=nodi[b], n=len(v) - 1, way=w["id"], nome=i, **{k: (int(x) if isinstance(x, bool) else x) for k, x in t.items()}))
    larg = senza_sovrapporsi(p, z, idx, ea, [np.clip(l, 22, 160) for l in larg])
    assert len({a['id'] for a in ea}) == len(ea), 'id dei tratti non univoci'
    B = np.vstack(bin_); assert np.abs(B).max() < 32768
    USCITA.mkdir(parents=True, exist_ok=True); B.astype("<i2").tofile(USCITA / "grafo.bin"); np.concatenate(larg).astype("u1").tofile(USCITA / "larghezze.bin")
    (USCITA / "grafo.json").write_text(json.dumps(dict(crs=CFG["crs_locale"], origine=ORIGINE, osm=d.get("data") or d["osm3s"]["timestamp_osm_base"],
        licenza="© OpenStreetMap contributors, ODbL 1.0 · quote TINITALY 1.1, INGV, CC BY 4.0, e Copernicus GLO-30, © DLR e.V. 2010-2014 e © Airbus Defence and Space GmbH 2014-2018, forniti da COPERNICUS, Unione Europea ed ESA · pendenze dalle tracce GPS pubbliche di OpenStreetMap", nomi=list(nomi), nodi=q[:len(nodi)].tolist(), archi=ea), ensure_ascii=False, separators=(",", ":")))
    # misure per docs/dati.md
    lin = np.array([LineString(a[2]) for a in archi], object); s = np.concatenate([distance(points(p[v]), lin[i]) for i, v in enumerate(idx)])
    inv = np.concatenate([distance(points(a[2]), LineString(p[v])) for a, v in zip(archi, idx)])
    pend = np.concatenate([np.abs(np.diff(z[v])) / np.maximum(np.hypot(*np.diff(p[v], axis=0).T), .3) for v in idx])
    km = np.array([progressiva(p[v])[-1] for v in idx]) / 1000; res = (z - h)[~cieco]
    print(f"way {len(W)}  archi {len(archi)}  incroci {len(nodi)}  campioni {len(p)}  km {km.sum():.0f}")
    print(f"scostamento da OSM: max {s.max():.2f} m, p99 {np.percentile(s, 99):.2f}; vertici OSM dalla curva: max {inv.max():.2f}, p99 {np.percentile(inv, 99):.2f}")
    print(f"tracce {len(tracce)}, buone {sum(e < CFG['altimetria']['tracce']['errore_max_punti'] for e in tracce.values())}")
    print(f"quota strada - DEM: std {res.std():.2f} m, p99 {np.percentile(np.abs(res), 99):.2f}, max {np.abs(res).max():.1f}")
    print(f"pendenza: p50 {np.median(pend):.1%} p99 {np.percentile(pend, 99):.1%} max {pend.max():.1%}; oltre 30%: {(pend > .3).sum()} segmenti")
    for k in ("misurata", "mezzeria", "strisce", "larghezza_osm", "fondo_osm"): print(k, f"{sum(l for l, a in zip(km, ea) if a[k]) / km.sum():.1%} dei km")

if __name__ == "__main__": main()
