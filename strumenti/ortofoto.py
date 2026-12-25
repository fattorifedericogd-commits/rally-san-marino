"""Ortofoto AGEA 2023 della Regione Emilia-Romagna (20 cm): coprono anche San Marino. Servono solo a misurare, non entrano nel gioco né nel deposito."""
import io, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
from comune import GREZZI, ORIGINE

LATO, PX = 400.0, 2000
ANNI = {2023: "agea2023_rgb", 2020: "agea2020_rgb"}

def riquadro(c, anno=2023):
    f = GREZZI / f"orto{'' if anno == 2023 else anno}" / f"{c[0]}_{c[1]}.jpg"
    if f.exists(): return f
    f.parent.mkdir(parents=True, exist_ok=True); s = ANNI[anno]; x, y = ORIGINE[0] + c[0] * LATO, ORIGINE[1] + c[1] * LATO
    u = (f"https://servizigis.regione.emilia-romagna.it/wms/{s}?service=WMS&version=1.3.0&request=GetMap&layers={s.replace('agea', 'Agea').replace('rgb', 'RGB')}&styles="
         f"&crs=EPSG:7792&bbox={x},{y},{x + LATO},{y + LATO}&width={PX}&height={PX}&format=image/jpeg")
    for _ in range(3):
        try:
            d = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "rally-game-dev/1.0"}), timeout=60).read()
            Image.open(io.BytesIO(d)).verify(); f.write_bytes(d); return f
        except Exception as e: err = e
    print("manca", c, anno, err, flush=True)

def scarica(celle, anno=2023):
    with ThreadPoolExecutor(4) as ex: return list(ex.map(lambda c: riquadro(c, anno), sorted(celle)))

def celle(p, m=20):
    """Riquadri toccati dai punti p con margine m."""
    return {(int((x + dx) // LATO), int((y + dy) // LATO)) for x, y in np.asarray(p)[:, :2] for dx in (-m, m) for dy in (-m, m)}

@lru_cache(40)
def _img(c, anno):
    f = riquadro(c, anno); return np.asarray(Image.open(f).convert("RGB")) if f else np.zeros((PX, PX, 3), np.uint8)

def colore(x, y, anno=2023):
    """RGB nei punti locali (float32, bilineare)."""
    o = np.zeros(x.shape + (3,), np.float32); cx = np.floor(x / LATO).astype(int); cy = np.floor(y / LATO).astype(int)
    for c in set(zip(cx.ravel().tolist(), cy.ravel().tolist())):
        m = (cx == c[0]) & (cy == c[1]); a = _img(c, anno); j = (x[m] - c[0] * LATO) / LATO * PX - .5; i = (LATO - (y[m] - c[1] * LATO)) / LATO * PX - .5
        for k in range(3): o[m, k] = map_coordinates(a[..., k].astype(np.float32), [i, j], order=1, mode="nearest")
    return o
