# Titano Rally

Gioco di rally 3D nel browser sulle strade reali di San Marino, scala 1:1. Titolo provvisorio. Testi e codice in italiano.

## Regole del progetto
- Mai inventare strade, rilievi o quote. Dato mancante o incerto: scriverlo in `docs/dati.md`.
- Stile ispirato ad art of rally, nessun contenuto copiato: modelli, livree, interfaccia, audio, nome e logo originali. Niente nomi o loghi di manifestazioni reali.
- Si procede per fasi. A fine fase: verifica dei criteri, commit, push, richiesta di unione, riepilogo, poi stop fino al via libera di Federico.
- Un criterio è superato solo se misurato.
- Titoli in italiano con la maiuscola solo sulla prima parola.

## Stato
- Fase 1 (dati): approvata. Fase 2 (guida su "I Laghi"): approvata. Fase 3 (stile su "I Laghi"): pubblicata; giro su dislivelli tra corsie, sottopassaggi e cavalcavia, righe della carreggiata, specie degli alberi, arredo stradale e fluidità consegnato, in attesa del suo giudizio. Fotogrammi al secondo da misurare sul suo computer. Uno contro uno online: dopo l'approvazione di questo giro, serve un servizio esterno per collegare i giocatori. Fase 4 (mappa completa): da iniziare solo dopo il via libera.

## Decisioni
- **Dispositivi**: solo computer, tastiera e gamepad. Su telefono un avviso.
- **Pubblicazione**: GitHub Pages da `main`, aggiornato quando Federico approva la richiesta di unione. Da configurare nella fase 2, quando esiste qualcosa di giocabile.
- **Logo e interfaccia**: progettati da Claude.
- **Atmosfera principale** (fase 3): autunno al tramonto.
- **Quote**: TINITALY 1.1 e Copernicus GLO-30, pendenze dalle tracce GPS pubbliche. Verifica in `docs/dati.md`. Il terreno segue le strade, mai il contrario.
- **Superstrada**: spartitraffico su tutto il tracciato a carreggiate separate, interrotto solo a incroci, rotatorie e attraversamenti (richiesta di Federico).
- **Facciate**: reali dove una foto le documenta (`strumenti/facciate.json`, 409 edifici da KartaView e Mapillary), altrimenti stimate dalla tavolozza dei colori rilevati.
- **Editor di tappe** (fase 5): specifiche in `docs/tappe.md`. Prove ufficiali e utente nello stesso formato, nessuna tappa nel codice.
- **Paesaggio riconoscibile** (fasi 3 e 4): regole, fonti, licenze e schede in `docs/luoghi.md`. Google Maps, Earth e Street View solo come riferimento visivo: nessuna immagine, quota o modello copiati nel gioco.
- **Una sola superficie**: `Suolo.punto()` serve sia la fisica sia la grafica, così ciò che si vede è ciò che si tocca.
- **Due livelli di strada**: `Suolo.punto(x, z, out, y)` dà la superficie vista da quota `y`, `Suolo.terra()` quella al suolo. Archi con `opera` 1 (impalcato) o -1 (galleria), da `opere.py`. Resa in `ponti.ts`.
- **Incroci**: comanda la strada che prosegue dritta, le laterali si adeguano fuori dal suo ciglio. Controllo con `dislivelli.mjs`.
- **Alberi**: specie e forma in `flora.ts`. Se il gioco pesa si riducono gli alberi, mai la qualità degli edifici (richiesta di Federico).
- **Sterzo da tastiera**: tasti trasformati in valori graduali (`COMANDI`), stessa fisica del gamepad.
- **Opzioni** (menu e pausa, salvate nel browser): sensibilità di guida, livello grafico, indicatore delle curve.
- **Uso non commerciale** (per ora): ammesse le fonti con licenza NC, vedi `docs/luoghi.md`.
- **Larghezze, segnaletica, edifici, alberi e piazzali** si misurano su ortofoto e mappa delle chiome. Le ortofoto non entrano mai nel gioco né nel deposito.
- **Lettura delle foto stradali**: mai attribuire una facciata da una sola foto se ne esistono altre; sagoma proiettata e almeno due punti di vista. La chiave Mapillary non entra mai nel deposito.
- **Auto in sosta**: solo dove la foto mostra asfalto o altre auto affiancate; il parcheggio è spianato (`spiazzi.bin`). Mai un'auto su erba o in pendenza oltre il 20%.
- **Campi e distributori**: posizioni, righe e colori dalle foto, elenco delle stime in `docs/dati.md`. Forme regolamentari, nessun logo.
- **Livelli grafici**: `GRAFICA` in `main.ts`. In gara la risoluzione può solo scendere, in un colpo e al massimo ogni 4 secondi, perché ogni cambio è uno scatto; la misura trovata si ricorda. Il livello cambia da solo solo in modalità automatica e solo fuori gara.
- **Ombre** (`ombre.ts`): la mappa del paesaggio si ridisegna ogni 8 m, a rate, quella dell'auto a ogni fotogramma. Chi fa ombra e si muove deve cambiare `versione`. Niente ombre automatiche di Three.js.
- **Peso**: ogni dettaglio nuovo si misura prima e dopo con `peso.mjs` e `corsa.mjs`. Alberi, ombre ed erba costano, righe e arredo quasi nulla.
- **Balle di paglia**: cedono e volano via, non fermano l'auto. Muri, alberi ed edifici sì.
- **Strumenti dati in Python**: rasterio, pyproj, shapely e scipy non hanno equivalenti maturi in TypeScript. Il gioco resta in TypeScript strict, Vite, Three.js.

- **Giro libero** (`?tappa=giro-libero&luogo=<nome>`): tutte le strade, nessun cronometro. Serve a guardare i luoghi. Punti di partenza in `strumenti/luoghi.json`.
- **Nomi delle attività**: reali, in carattere neutro, mai marchi. Quelle lette nelle foto in `strumenti/insegne_foto.json` prevalgono su OSM. Da ricontrollare prima di un uso commerciale.
- **Dettagli dei luoghi**: rilevati o verificati a occhio, tutti in `dettagli.json`. Monumenti modellati a mano in `monumenti.ts`. Fonti e incertezze in `docs/dati.md` e `docs/luoghi.md`.

- **Segnaletica verticale**: cartelli veri da Mapillary (`strumenti/cartelli.json`), disegni originali in `src/resa/cartelli.ts`. Mai aggiungerne a mano senza una foto. Google Maps Platform non si usa come fonte: le condizioni lo vietano (`docs/luoghi.md`).
- **Versioni**: `versione.json` si crea a ogni costruzione; il gioco lo rilegge all'apertura e si riapre da solo se il browser ha una copia vecchia (`src/versione.ts`). La data è nel menu, in fondo.

## Architettura
- `src/nucleo/`: dati, tappe, suolo, fisica (120 Hz), ostacoli, campi e distributori, gara, pilota automatico. Nessuna dipendenza da grafica o browser.
- `src/resa/`: Three.js. `mondo.ts` carica settori di 96 m attorno all'auto; `camera.ts` ha le quattro inquadrature; `palette.ts` i colori; `strade.ts`, `case.ts`, `vegetazione.ts`, `allestimento.ts` i generatori; `trame.ts` foglie ed erba; `lontano.ts` lo sfondo; `titano.ts` rupe, bosco e tre rocche; `ponti.ts` cavalcavia e gallerie; `ombre.ts` le ombre; `segnali.ts`, `cartelli.ts`, `arredo.ts`, `passerelle.ts`, `soste.ts`, `monumenti.ts`, `campi.ts` i dettagli dei luoghi, da `src/nucleo/dettagli.ts`. I settori si costruiscono a tempo limitato per fotogramma, le risorse si caricano prima della partenza.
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
node strumenti/peso.mjs i-laghi 1505                           # triangoli e chiamate per livello
node strumenti/dallalto.mjs schermate i-laghi 620,2250         # veduta dall'alto, da confrontare con l'ortofoto
node strumenti/corsa.mjs medio 1500 24                         # tempo dei fotogrammi in corsa, solo per confrontare due versioni
node strumenti/dislivelli.mjs                                  # sezioni di strada storte
node strumenti/scatti.mjs medio                                # lavoro per fotogramma e dati nuovi al cambio di camera

pip install -r strumenti/requirements.txt
cd strumenti
python3 scarica.py             # dati-grezzi/ (non versionati)
python3 misura_strade.py       # ortofoto -> misure.json (100 s); con 2020 e verifica_larghezze.py la controprova
python3 grafo.py               # grafo stradale e larghezze
python3 prove.py               # prove speciali
python3 allinea_edifici.py     # ortofoto -> spostamenti.json
python3 territorio.py          # terreno, edifici, suolo
python3 edifici_foto.py        # colore dei tetti
python3 piazzali.py            # aree pavimentate
python3 vegetazione.py         # alberi e arbusti
python3 flora.py               # specie di ogni albero -> specie.bin (35 s), sempre dopo vegetazione.py
python3 auto_foto.py 0 4       # auto in sosta, parte 0 di 4 (serve torch, circa 30 minuti in tutto); senza argomenti unisce in auto.json
python3 campi.py [foglio.jpg]  # righe dei campi agganciate all'ortofoto -> campi.json; il foglio serve al controllo, fuori dal deposito
python3 cartelli.py            # cartelli e lampioni da Mapillary -> cartelli.json (serve la chiave in MLY, circa 1 minuto); poi dettagli.py
python3 dettagli.py            # segnaletica, rotatorie, insegne, isole, auto, campi, distributori -> dettagli.json
node strumenti/spiazzi.mjs     # dalla radice, sempre per ultimo: spianate di parcheggi, campi e distributori -> spiazzi.bin (circa 40 s)
python3 superstrada.py         # dopo grafo.py e prove.py: larghezze, segnaletica e spartitraffico; poi dettagli.py
python3 righe.py               # dopo superstrada.py: mezzeria e strisce da foto, ortofoto e regola
python3 opere.py               # dopo righe.py: ponti e gallerie, quote e rampe
python3 facciate.py            # per ultimo, dopo territorio.py e dettagli.py -> facciate.json
python3 verifica_pendenze.py   # esce con 1 se una salita non rientra (oggi rientrano tutte)
python3 verifica_tracce.py     # pendenze contro una traccia GPS esclusa dal calcolo (circa 30 s a traccia)
python3 confronta_quote.py     # TINITALY contro Terrarium
python3 mappe.py               # docs/mappe/*.png
python3 -m pytest -q
```
Ogni nuova esecuzione di `grafo.py` rinumera gli archi: rieseguire sempre `superstrada.py`, `righe.py`, `opere.py`, `territorio.py`, `prove.py`, `dettagli.py`, `facciate.py`, `spiazzi.mjs`, in quest'ordine. Dopo `territorio.py` rieseguire i tre script che seguono e `flora.py`.

## Formato dei dati (`public/dati/`)
- Coordinate locali: x est, y nord, z quota, metri, EPSG:32633 meno `origine`.
- `grafo.json`: `nodi` [x,y,z] in cm; `archi` con da, a, n (numero di segmenti), nome (indice in `nomi`, -1 se assente), classe, larghezza, banchina, fondo, senso, ponte, galleria, livello.
- `grafo.bin`: int16 dx,dy,dz in cm rispetto al campione precedente, archi in sequenza a partire dal nodo `da`.
- `larghezze.bin`: uint8 in decimetri, n+1 campioni per arco, nell'ordine degli archi. Negli archi: `misurata`, `mezzeria` (0 assente, 1 tratteggiata, 2 continua, 3 continua nelle curve strette), `strisce`.
- `alberi.bin`: 5 byte per pianta, uint16 x e y in quarti di metro da x0, y0 del terreno, uint8 specie × 64 + altezza.
- `specie.bin`: 4 bit per pianta nell'ordine di `alberi.bin`, la prima nella metà bassa; codici in `CODICI` di `flora.ts`.
- `dettagli.json`: decimetri, tranne `rotonde` e `luoghi` in metri; tipi in `src/nucleo/dettagli.ts`. `auto` = [x, y, gradi, lunghezza, tinta], `stalli` = [x1, y1, x2, y2]. `insegne` = [x, y, gradi, largo, fila, tipo, nome] più, se letta in una foto, [quota sul suolo, altezza, colore fondo, colore testo].
- `dettagli.json`, `pali` = [x, y, gradi verso cui guarda, 1 se su un'isola, codici dall'alto in basso].
- `spiazzi.bin`: blocchi di 17×17 nodi a 2 m, scarti in unità di 4 cm e maschera delle zone piane, formato in `Spiazzi` di `dati.ts`.
- `facciate.json`: righe [indice edificio, colore (-1 ignoto), piani, balconi, oscuranti, terra, muro], codici in `src/nucleo/facciate.ts`.
- `tetti.bin`: r, g, b per edificio nell'ordine di `edifici.json`. `piazzali.bin`: lunghezze alternate vuoto/pieno sulle celle da 6 m di `UsoSuolo`.
- `prove.json`: per ogni prova `percorso` = [id, verso ±1].
- `terreno.bin`: uint16 in decimetri, griglia 10 m, righe da sud a nord; dimensioni in `territorio.json`.
- `territorio.json`: confine, suolo, linee, punti, in decimetri. `edifici.json`: [altezza dm (0 = sconosciuta), tipo, anello esterno, anelli interni…].
