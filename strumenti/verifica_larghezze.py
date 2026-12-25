"""Controprova delle larghezze: stesse strade misurate su un secondo volo indipendente (2020). Uso: misura_strade.py 2020 e poi questo."""
import numpy as np
from comune import GREZZI
a, b = (np.load(GREZZI / f"misure{y}.npz") for y in (2023, 2020))
ka = {(i, round(float(s), 1)): j for j, (i, s) in enumerate(zip(a["arco"], a["s"]))}; P = [(ka[k], j) for j, k in enumerate(zip(b["arco"], np.round(b["s"].astype(float), 1))) if k in ka]; i, j = np.array(P).T
m = (a["ok"][i] > 0) & (b["ok"][j] > 0); d = a["larg_l"][i][m] - b["larg_l"][j][m]; s = a["asse_l"][i][m] - b["asse_l"][j][m]
print(f"stazioni confrontate {m.sum()} ({m.sum() * 2 / 1000:.0f} km): larghezza 2023 meno 2020 mediana {np.median(d):+.2f} m, scarto assoluto mediano {np.median(np.abs(d)):.2f}, entro 1 m {np.mean(np.abs(d) < 1):.0%}; asse mediana {np.median(s):+.2f}, scarto assoluto mediano {np.median(np.abs(s)):.2f}")
