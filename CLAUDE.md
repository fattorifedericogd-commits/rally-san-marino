# Titano Rally

Gioco di rally 3D nel browser sulle strade reali di San Marino, scala 1:1. Titolo provvisorio. Testi e codice in italiano.

## Regole del progetto
- Mai inventare strade, rilievi o quote. Dato mancante o incerto: scriverlo in `docs/dati.md`.
- Stile ispirato ad art of rally, nessun contenuto copiato: modelli, livree, interfaccia, audio, nome e logo originali. Niente nomi o loghi di manifestazioni reali.
- Si procede per fasi. A fine fase: verifica dei criteri, commit, push, richiesta di unione, riepilogo, poi stop fino al via libera di Federico.
- Un criterio è superato solo se misurato.
- Titoli in italiano con la maiuscola solo sulla prima parola.

## Stato
- Fase 1 (dati): approvata. Fase 2 (guida su "I Laghi"): approvata. Fase 3 (stile su "I Laghi"): consegnata, in attesa del giudizio di Federico; fotogrammi al secondo da misurare sul suo computer. Fase 4 (mappa completa): da iniziare solo dopo il via libera.

## Decisioni
- **Dispositivi**: solo computer, tastiera e gamepad. Su telefono un avviso.
- **Pubblicazione**: GitHub Pages da `main`, aggiornato quando Federico approva la richiesta di unione. Da configurare nella fase 2, quando esiste qualcosa di giocabile.
- **Logo e interfaccia**: progettati da Claude.
- **Atmosfera principale** (fase 3): autunno al tramonto.
- **Quote**: TINITALY 1.1, motivazione in `docs/dati.md`.
- **Editor di tappe** (fase 5): specifiche in `docs/tappe.md`. Prove ufficiali e utente nello stesso formato, nessuna tappa nel codice.
- **Paesaggio riconoscibile** (fasi 3 e 4): regole, fonti, licenze e schede in `docs/luoghi.md`. Google Maps, Earth e Street View solo come riferimento visivo: nessuna immagine, quota o modello copiati nel gioco.
- **Una sola superficie**: `Suolo.punto()` serve sia la fisica sia la grafica, così ciò che si vede è ciò che si tocca.
- **Sterzo da tastiera**: tasti trasformati in valori graduali (`COMANDI`), stessa fisica del gamepad.
- **Opzioni** (menu e pausa, salvate nel browser): sensibilità di guida, livello grafico, indicatore delle curve.
- **Livelli grafici**: `GRAFICA` in `main.ts`. La risoluzione scende da sola se il gioco rallenta, poi scende il livello.
- **Balle di paglia**: cedono e volano via, non fermano l'auto. Muri, alberi ed edifici sì.
- **Strumenti dati in Python**: rasterio, pyproj, shapely e scipy non hanno equivalenti maturi in TypeScript. Il gioco resta in TypeScript strict, Vite, Three.js.

## Architettura
- `src/nucleo/`: dati, tappe, suolo, fisica (120 Hz), ostacoli, gara, pilota automatico. Nessuna dipendenza da grafica o browser.
- `src/resa/`: Three.js. `mondo.ts` carica settori di 96 m attorno all'auto; `camera.ts` ha le quattro inquadrature; `palette.ts` i colori; `strade.ts`, `case.ts`, `vegetazione.ts`, `allestimento.ts` i generatori; `lontano.ts` lo sfondo; `titano.ts` rupe, bosco e tre rocche. I settori si costruiscono a tempo limitato per fotogramma, le risorse si caricano prima della partenza.
- `src/ui/`: HTML e CSS. `src/ingressi.ts`: tastiera e gamepad. `src/main.ts`: ciclo di gioco.
- Riferimento: x est, y quota, z = −nord, metri. Direzione 0 verso nord, positiva a sinistra.
- `?sviluppo` nell'indirizzo mostra il pannello di regolazione, `?tappa=le-tane` sceglie la prova.

## Comandi
```
npm install
npm run dev
npm test                       # fisica, dati, gare complete su tutte le prove
npm run build && npm run schermate -- schermate 1 6,1505   # cartella, vista, metri (GRAFICA=basso|medio|alto, SCALA=2)
node strumenti/dettagli.mjs schermate menu,auto,titano,monte   # vedute ravvicinate
node strumenti/scatti.mjs medio                                # lavoro per fotogramma e dati nuovi al cambio di camera

pip install -r strumenti/requirements.txt
cd strumenti
python3 scarica.py             # dati-grezzi/ (non versionati)
python3 grafo.py               # grafo stradale
python3 prove.py               # prove speciali
python3 territorio.py          # terreno, edifici, suolo
python3 verifica_pendenze.py   # esce con 1 se una salita non rientra (oggi: 3 su 4)
python3 confronta_quote.py     # TINITALY contro Terrarium
python3 mappe.py               # docs/mappe/*.png
python3 -m pytest -q
```
Ogni nuova esecuzione di `grafo.py` rinumera gli archi: rieseguire sempre `prove.py`.

## Formato dei dati (`public/dati/`)
- Coordinate locali: x est, y nord, z quota, metri, EPSG:32633 meno `origine`.
- `grafo.json`: `nodi` [x,y,z] in cm; `archi` con da, a, n (numero di segmenti), nome (indice in `nomi`, -1 se assente), classe, larghezza, banchina, fondo, senso, ponte, galleria, livello.
- `grafo.bin`: int16 dx,dy,dz in cm rispetto al campione precedente, archi in sequenza a partire dal nodo `da`.
- `prove.json`: per ogni prova `archi` = [indice, verso ±1].
- `terreno.bin`: uint16 in decimetri, griglia 10 m, righe da sud a nord; dimensioni in `territorio.json`.
- `territorio.json`: confine, suolo, linee, punti, in decimetri. `edifici.json`: [altezza dm (0 = sconosciuta), tipo, anello esterno, anelli interni…].
