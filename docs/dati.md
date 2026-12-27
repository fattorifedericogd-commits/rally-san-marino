# Dati: fonti, scelte, limiti

Aggiornato alla fase 1. I numeri vengono dagli script in `strumenti/`, eseguiti sui dati scaricati il 25/12/2026.

## Fonti

| Dato | Fonte | Licenza | Esito |
|---|---|---|---|
| Strade, edifici, suolo, confine | OpenStreetMap, Overpass API | ODbL, attribuzione obbligatoria | `overpass-api.de` interrompe la connessione da questo ambiente: usati server Overpass alternativi, con gli stessi dati OSM |
| Quote, forma del rilievo | TINITALY 1.1, INGV, tessera `w48575_s10`, 10 m | CC BY 4.0 | in uso |
| Quote delle strade | Copernicus DEM GLO-30, 30 m, [catalogo aperto AWS](https://registry.opendata.aws/copernicus-dem/) | uso libero con dicitura, riportata in `grafo.json` e nel menu | in uso insieme a TINITALY |
| Pendenze delle strade | tracce GPS pubbliche con quota caricate su [OpenStreetMap](https://www.openstreetmap.org/traces) | dati OSM. Le tracce non sono nel deposito, si usano solo i dislivelli | 84 utili, 41 abbastanza precise |
| Quote, sola verifica | modello regionale a 5 m, Regione Emilia-Romagna, servizio WCS `dtm5x5` | nessun vincolo dichiarato nel servizio | preciso solo **fuori** confine: dentro San Marino è riempito con dati grossolani. Mai usato nel calcolo |
| Facciate fuori dalla superstrada | foto stradali [Mapillary](https://www.mapillary.com), 2017–2026, lette tramite l'interfaccia pubblica | CC BY-SA 4.0 | solo per guardare e misurare: nessuna immagine nel gioco né nel deposito |
| Facciate, superstrada, passerelle | foto stradali [KartaView](https://kartaview.org), sequenze 6411865 e 6411929, dicembre 2022 | CC BY-SA 4.0 secondo la [pagina OSM](https://wiki.openstreetmap.org/wiki/KartaView), termini originali non raggiunti | solo per guardare e misurare: nessuna immagine nel gioco né nel deposito |
| Quote, confronto | Terrain Tiles AWS (Terrarium, zoom 14) | varie, vedi AWS | scartata |
| Larghezza e asse delle strade, segnaletica, colore dei tetti, posizione degli edifici, piazzali, arbusti | Ortofoto AGEA 2023 e 2020, 20 cm, servizio WMS della Regione Emilia-Romagna | **condizioni d'uso da verificare**: non ho trovato una licenza aperta esplicita | usate solo per misurare: nessuna immagine è nel gioco né nel deposito |
| Alberi | CHMv2, altezza delle chiome a 1 m, Meta e World Resources Institute | CC BY 4.0 | in uso |
| Salite di riferimento | climbfinder.com | solo confronto, nessun tracciato ridistribuito | valori, punti di inizio e fine |

## Perché TINITALY

- Dentro San Marino non ha celle vuote (613.664 celle controllate).
- Vetta del Titano: 735 m contro i 739 reali. Terrarium si ferma a 710 m.
- Rispetto a TINITALY, Terrarium ha differenza media −0,5 m, ma deviazione standard 8,2 m: smussa creste e valli.

## Strade

- Proiezione UTM 33N, origine locale al centro dell'area, unità metri. Il nord della griglia è ruotato di circa 1,8° rispetto al nord geografico.
- Curve Catmull-Rom sui vertici OSM, regolarizzate su tutta la rete e campionate ogni 3 m circa.
- L'asse segue l'asfalto misurato nelle ortofoto, OSM è la guida. Scostamento da OSM: 99° percentile 2,12 m, massimo 5,85 m.
- Esclusi vialetti privati e corsie dei parcheggi (`service_esclusi` in `config.json`).

### Dati mancanti in OSM, colmati con stime dichiarate

- **Larghezza**: OSM la riporta sullo 0,6% dei km. Ora è misurata, vedi sotto. Dove gli alberi coprono la strada vale la mediana delle strade misurate della stessa classe; per gli accessi privati nascosti 3,2 m, stima. Ogni arco riporta `misurata` e `larghezza_osm` (0/1).

### Larghezze misurate

- **Metodo** (`misura_strade.py`): ogni 2 m una sezione di ±16 m sull'ortofoto 2023; il colore dell'asfalto è imparato dai dati; si cerca la coppia di bordi più coerente lungo tutta la strada. La larghezza è quella dell'asfalto, eventuali marciapiedi dello stesso colore possono allargarla nei centri abitati.
- **Copertura**: 68% dei 389 km entro il confine, sterrate escluse.
- **Controprova** (`verifica_larghezze.py`): stesse strade rimisurate sul volo 2020. Su 59 km confrontabili lo scarto mediano è 0,37 m, l'88% sta entro 1 m, nessun errore sistematico.
- **Mediane**: principali 10,4 m, secondarie 9,8, terziarie 9,0, residenziali 6,6, locali 6,0.

| Prova | Larghezza mediana | Tratto misurato | Con mezzeria reale |
|---|---|---|---|
| I Laghi | 5,8 m | 78% | 0% |
| Chiesanuova | 7,1 m | 94% | 56% |
| La Casa | 6,6 m | 96% | 66% |
| Piandavello | 5,8 m | 83% | 4% |
| Le Tane | 6,1 m | 91% | 31% |
| The Legend | 6,4 m | 82% | 7% |

- **Righe della carreggiata** (`righe.py`): l'ortofoto le vede solo dove sono fresche e scoperte, quindi ne mancavano molte. Ora valgono, in quest'ordine: foto stradale (248 tratti, 279 foto Mapillary lette a occhio, `strumenti/righe_foto.json`), stessa strada entro 900 m da una foto, ortofoto, regola per classe e larghezza. Su 311 km di strade dentro il confine la mezzeria passa da 89 a 186 km, le strisce di bordo da 76 a 290 km. **Stima**: le righe messe dalla regola. Mezzeria continua nelle curve con raggio sotto 90 m e tratteggiata nei rettilinei, dove la foto o la regola non distinguono; il tratteggio (3 m ogni 7,5) è una convenzione.
- **Livelli** (`opere.py`): 56 impalcati, 17 gallerie o sottopassaggi da OSM. Quote e luce libera non sono pubblicate: la strada sotto passa a 5,7–6 m dall'altra, con rampe entro le pendenze ammesse. **Stima**. Parapetti, spalle e imbocchi sono modelli originali semplificati.
- **Dislivelli tra le corsie** (`dislivelli.mjs`): sezioni di strada inclinate oltre il 10%, 5,9% prima e 1,1% ora; oltre il 25%, 2,1% prima e 0,4% ora. Il resto sono innesti di vie laterali su strade ripide.
- **Fondo**: presente sul 63,6% dei km in San Marino, altrimenti dedotto dalla classe. Ogni arco riporta `fondo_osm` (0/1).
- **Altezza degli edifici**: manca per 13.195 edifici su 13.678. In `edifici.json` vale 0 = sconosciuta ed è stimata dalla superficie. Provata la misura dalle ombre: su 474 edifici con i piani noti la correlazione è 0,2, quindi scartata.

### Edifici, alberi, piazzali

- **Posizione degli edifici** (`allinea_edifici.py`): molte sagome OSM sono spostate rispetto ai tetti. 4.602 edifici corretti, spostamento mediano 3,2 m. Verifica visiva a campione su 11 edifici: un errore, poi escluso con il controllo delle sovrapposizioni. Le ortofoto inclinano i tetti alti di 1–2 m: sotto 1,5 m non si corregge.
- **Colore dei tetti** (`edifici_foto.py`): misurato su 9.334 edifici, avvicinato alla tavolozza del gioco. Forma delle falde generata.
- **Alberi** (`vegetazione.py`): 527 mila dalla mappa delle chiome, posizione e altezza. Nei boschi fitti le cime non si distinguono e il riempimento è a passo di 7 m.
- **Piante basse**: 344 mila riconosciute dal colore nell'ortofoto, solo vicino alle strade. L'altezza (3–5 m) è stimata.
- **Piazzali** (`piazzali.py`): 285 ettari riconosciuti dal colore e dalle auto in sosta, celle da 6 m, compreso l'accesso dalla strada. Asfalto, ghiaia e cemento non sono distinti.
- **Spianate** (`spiazzi.mjs`, `spiazzi.bin`): il rilievo a 10 m passa sopra parcheggi e campi con la pendenza del versante. Sotto le auto la superficie torna quasi piana (5% al massimo, o la pendenza della strada accanto), sul resto del piazzale 10%, i campi sportivi sono orizzontali alla quota mediana del rilievo, attorno c'è una scarpata. Le strade non si muovono. Scarto dal rilievo sotto i parcheggi: mediana 0,24 m, 95% entro 2,7 m. Un parcheggio con almeno sei auto in fila può scostarsi fino a 12 m, un campo anche di più dove il rilievo include una parete o un muro (massimo 23,7 m, campo sotto la rupe a −668, −530): che siano piani lo dimostra la foto, la quota esatta resta una stima.

## Profilo altimetrico

Dentro San Marino nessun modello pubblico del terreno è preciso quanto serve a una strada. `grafo.py` calcola il profilo più probabile su tutta la rete in un solo sistema, con tre fonti:

- **TINITALY e Copernicus GLO-30** danno la quota generale. L'incertezza cresce con la pendenza del versante *di traverso* alla strada;
- **le tracce GPS** (`tracce.py`) danno la pendenza: da ognuna si prendono i dislivelli su tratti di circa 80 m, mai la quota assoluta. Il peso dipende da quanto la traccia è coerente con i modelli, quelle oltre 3,2 punti di errore tipico sono escluse;
- la pendenza stradale ha una variabilità tipica (8%, correlata su 100 m), i valori anomali pesano meno (Huber), ponti e gallerie non leggono il terreno, gli incroci sono incognite condivise.

I pesi sono unici per tutta la rete, in `config.json`, scelti tra otto combinazioni guardando le tre tracce più precise e il modello regionale fuori confine. Le salite di riferimento non sono state usate per sceglierli. Nessuna quota è corretta a mano.

`territorio.py` porta poi il terreno sulle quote delle strade: la correzione svanisce entro 60 m e non tocca la rupe del Titano. Scarto mediano tra strada e terreno: da 0,61 a circa 0,2 m.

## Verifica delle pendenze

La prima versione usava solo TINITALY e sbagliava molte pendenze: Federico se n'è accorto giocando.

**Prova indipendente** (`verifica_tracce.py`): si ricalcola tutto senza una traccia precisa e poi la si usa come metro. Errore di pendenza su tratti di 80 m dentro San Marino, in punti percentuali, valore tipico:

| Traccia esclusa | Tratti | Prima versione | Ora |
|---|---|---|---|
| 891394 | 676 | 3,5 | 1,5 |
| 1852718 | 734 | 3,6 | 1,6 |
| 1262062 | 239 | 3,1 | 1,4 |

Le tre tracce concordano tra loro entro 1–1,7 punti, quindi una parte dell'errore residuo è loro. Fuori confine, contro il modello regionale a 5 m, l'errore tipico passa da 1,9 a circa 1,0 punti.

**Salite di riferimento:**

| Salita | Lunghezza (rif.) | Media (rif.) | 100 m più ripidi (rif.) | Dislivello (rif.) | Esito |
|---|---|---|---|---|---|
| Dogana → Città | 11.80 km (11.9) | 5.1% (5.2) | 11.5% (11.4) | 606 m (617) | rientra |
| Gualdicciolo → Città | 10.01 km (10.1) | 5.4% (5.5) | 11.5% (11.3) | 545 m (553) | rientra |
| Faetano → Città, via Corianino | 10.30 km (10.4) | 5.1% (5.1) | 11.6% (11.1) | 525 m (536) | rientra |
| Montemaggio, via Strada del Lavoro | 3.55 km (3.5) | 8.8% (8.9) | 16.2% (17.4) | 314 m (317) | rientra |

Tutte e quattro rientrano. Il percorso Dogana → Città richiede anche Via Venticinque Marzo, assente nell'elenco iniziale ma presente nella traccia di riferimento.

**Limiti**: le strade secondarie dove non passa nessuna traccia precisa si basano solo sui due modelli, con errore tipico stimato di circa 1,8 punti, di più sui tratti brevi e sotto la rupe. I vicoli pedonali di Città restano i meno affidabili.

## Prove speciali

Verso, partenza e arrivo sono **ricostruiti**: gli estremi sono scelti tra gli incroci reali, anche in base alla lunghezza di riferimento. Vicinanza alla lunghezza non significa quindi conferma del percorso.

| Prova | Lunghezza | Rif. | Scarto | Salita / discesa | 100 m più ripidi | Sterrato | Fuori elenco |
|---|---|---|---|---|---|---|---|
| I Laghi | 3.86 km | 3.9 | -1% | 167 / 210 m | 19% / -18% | 0 m | 20 m |
| Chiesanuova | 7.61 km | — | — | 388 / 244 m | 20% / -16% | 0 m | 385 m |
| La Casa | 13.00 km | 9.58 | +36% | 491 / 497 m | 20% / -20% | 0 m | 53 m |
| Piandavello | 6.33 km | 6.33 | -0% | 383 / 149 m | 24% / -14% | 477 m | 811 m |
| Le Tane | 7.46 km | 7.36 | +1% | 270 / 203 m | 14% / -17% | 0 m | 0 m |
| The Legend | 5.37 km | 5.87 | -9% | 244 / 140 m | 18% / -11% | 220 m | 7 m |

- **I Laghi**: Strada Ca' Barigone 988 m → Strada dei Laghi 469 m → Strada dei Bugari 613 m → Strada di Casampino 748 m → Strada Nona Gualdaria 20 m → Strada di San Michele 1027 m. Assenti in OSM: nessuna. In elenco ma non percorse: nessuna. Tutte le strade nell'ordine dell'ordinanza.
- **Chiesanuova**: Costa del Santo 639 m → Strada Prima Gualdaria 2551 m → Strada del Lavoro 122 m → Ponte dei Mulini 26 m → Strada la Venezia 1826 m → (unclassified senza nome) 161 m → Via Solaiolo 224 m → Strada dell'Olmeda 859 m → Strada del Pero Rosso 242 m → Via dei Faggi 965 m. Assenti in OSM: ['Piazza Salvatore Conti']. In elenco ma non percorse: [['Via A. Barbieri', 'Via Andrea Barbieri']]. Via A. Barbieri è laterale rispetto a Strada dell'Olmeda: includerla richiede oltre 600 m in più fuori elenco. Piazza Salvatore Conti non è in OSM.
- **La Casa**: Strada Monte Diodato 107 m → Strada di Canepa 2876 m → Strada Prima Gualdaria 3067 m → Strada del Lavoro 122 m → Ponte dei Mulini 26 m → Strada la Venezia 1696 m → Strada Ca' Balducci 953 m → Strada del Ponte 3867 m → Via Ventun Settembre 72 m → (unclassified senza nome) 53 m → Via Pier Fornaccio 188 m. Assenti in OSM: ['Piazza Dodici Ottobre']. In elenco ma non percorse: nessuna. L'elenco 2025 completo è più lungo del riferimento 2022. Piazza Dodici Ottobre non è in OSM.
- **Piandavello**: Strada del Fosso 1722 m → Strada Ca' Tonelli 965 m → (track senza nome) 477 m → (service senza nome) 336 m → Strada Agnellino da Piandavello 1440 m → Strada Sesta Gualdaria 294 m → Strada Greppa del Cerreto 1101 m. Assenti in OSM: nessuna. In elenco ma non percorse: nessuna. Il collegamento sterrato tra Ca' Tonelli e Agnellino è in OSM (track e service senza nome).
- **Le Tane**: Strada Ca' Morri 593 m → Strada Fondo Rio 1265 m → Via Nicolo' Tommaseo 223 m → Via dei Dativi 522 m → Strada di Valgiurata 1728 m → Strada di Paderna 1320 m → Strada delle Serrate 482 m → Strada Paradiso 386 m → Via Francesco Flora 377 m → Strada di Monte Olivo 562 m. Assenti in OSM: nessuna. In elenco ma non percorse: nessuna. Tutte le strade nell'ordine dell'ordinanza.
- **The Legend**: Strada La Ciarulla 2205 m → (tertiary senza nome) 7 m → Strada dell'Assenzio 840 m → Via dei Cerri 594 m → Via dei Giacinti 701 m → Strada Acquasalata 1020 m. Assenti in OSM: nessuna. In elenco ma non percorse: ['Strada Bulumina', 'Strada Borrana']. Ingresso da La Ciarulla, tre giri dell'anello, uscita su Acquasalata. Bulumina e Borrana restano laterali.

Nomi non trovati in OSM: Piazza Salvatore Conti, Piazza Dodici Ottobre. Abbreviazioni risolte: Via A. Barbieri, Via N. Tommaseo, Via F. Flora, Strada Moricce (delle Moricce), Strada Seralli (dei Seralli), Via Maccioni Francesco (Francesco Maccioni), Via IV Giugno (Quattro Giugno).

## Scelte e stime della fase 2

- **Svolte agli incroci**: gli angoli OSM (raggio 3–5 m) sono raccordati. Sulla prova la strada si allarga fino a 2,4 m per lato nelle svolte strette: è una stima, OSM non riporta l'ampiezza degli incroci.
- **Raccordi verticali**: dove la prova svolta a un incrocio, la pendenza cambia in modo graduale. Gradino massimo misurato su "I Laghi": 3,0 cm ogni 25 cm. Nelle svolte la traiettoria taglia la bocca dell'incrocio, fino a 2,6 m dall'asse.
- **Fondo**: asfalto dichiarato in OSM su gran parte di "I Laghi"; dedotto dalla classe su Strada dei Laghi, Strada dei Bugari e sull'inizio di Strada Ca' Barigone.
- **Scarpate**: il terreno si raccorda alla strada in 5–28 m.
- **Edifici sulla strada**: alcune piante OSM toccano la carreggiata stimata (cinque entro 3,5 m dall'asse su "I Laghi"). Il muro arretra fino a 40 cm oltre il bordo. Dopo l'allineamento nessun edificio invade le sei prove.
- **Altezze degli edifici**: se OSM non le riporta, sono stimate dalla superficie (2,8–8 m).
- **Vegetazione**: boschi, vigne e campi stanno dove li mette OSM. La direzione dei filari è generata. Gli alberi ora sono rilevati, vedi sopra.
- **Ponti e gallerie**: la quota è interpolata. I ponti hanno parapetti, le gallerie non hanno ancora un modello proprio.

## Dettagli dei luoghi

File `public/dati/dettagli.json`, prodotto da `strumenti/dettagli.py`. Elementi e posizioni vengono da OSM, dall'ortofoto 2023 o da un rilievo a occhio sull'ortofoto. Nessuna immagine entra nel gioco.

| Elemento | Come è ottenuto | Limiti |
|---|---|---|
| Attraversamenti (359) | posizione OSM, direzione e fondo colorato letti dall'ortofoto | il fondo blu risulta solo dalle foto, nessuna fonte scritta trovata. Strisce da 50 cm come da Decreto Delegato 81/2008, art. 8 |
| Arresti e precedenze | OSM | linee a terra dedotte dal cartello |
| Isole spartitraffico (260) | vuoti chiusi fra le carreggiate misurate | colore ridotto a tre tinte: chiaro, verde, asfalto |
| Rotatorie (32) | raggi, corona e contenuto letti a occhio | tre sculture viste solo dall'alto, forma incerta: Borgo Maggiore, Murata, Fiorentino |
| Marciapiedi (177) | OSM | gli altri mancano |
| Spartitraffico della superstrada (14,1 km) | `superstrada.py`: presenza su tutte le carreggiate separate confermata da Federico, tipo letto dalle foto | copre il 92,2% dei tratti a carreggiate separate, 7,7% sono incroci, rotatorie e attraversamenti, 0,1% è scoperto. Cemento solo a nord del ponte di confine |
| Larghezza della superstrada | distanza misurata tra gli assi meno 0,9 m di spartitraffico | sostituisce il valore generico di 10,4 m, che sovrapponeva le carreggiate. Mediana 7,7 m, due corsie per senso |
| Lampioni doppi (227) | presenza dalle foto | passo di 33 m stimato |
| Ponte di confine e passerella a traliccio di Serravalle | estremi OSM, forma dalle foto | altezza della torre (27 m) e luce libera stimate |
| Guardrail laterali (27 tratti, 1,5 km) | verificati a occhio uno per uno lungo le prove e su alcuni tratti principali | il resto del territorio non è rilevato. Il riconoscimento automatico è stato scartato: troppi errori |
| Campi sportivi (57) | posizione OSM, righe agganciate a quelle visibili nell'ortofoto (`campi.py`), tipo, porte e fari letti a occhio (`campi_osservati.json`), colori mediani della foto | vedi sotto |
| Distributori (18) | posizione OSM, pensiline da OSM o dall'ortofoto, colori dalle foto stradali (`distributori.json`) | vedi sotto |
| Cestini (34), cassonetti (18), campane (4), armadietti (15), pali delle linee (47) | rilevati da Mapillary, classificati a occhio uno per uno sui ritagli (`strumenti/oggetti.json`) | posizione entro 2–3 m, spostati fuori dalla carreggiata; alcuni coincidono con quelli OSM e non si ripetono. Dove non ci sono foto mancano |
| Semafori, fermate, pali, tralicci, funivia | OSM | modelli semplificati |
| Insegne (319) | 275 da nomi e posizioni OSM, 44 lette nelle foto di Mapillary | solo nome in carattere neutro, nessun marchio. Le prime stanno sulla facciata più vicina alla strada; le seconde sulla parete su cui le proietta la foto, con larghezza, quota e colori (`strumenti/insegne_foto.json`) |
| Auto in sosta (9.423) | riconosciute sull'ortofoto da una rete addestrata su questo territorio, `auto_foto.py`, poi tenute solo se attorno c'è asfalto, un'altra auto affiancata o un parcheggio OSM | nel gioco ne compaiono 8.990: 433 stanno dove il rilievo confonde un muro con un pendio, soprattutto sotto Città, e non si disegnano. Fronte e retro non si distinguono, la tinta è ridotta a poche classi |
| Righe dei parcheggi (2.644) | dedotte dalle auto affiancate | dove non ci sono auto non c'è riga. Sotto quattro o più auto vicine il suolo è considerato pavimentato |

### Segnaletica verticale e lampioni
- **Fonte**: oggetti che Mapillary ha riconosciuto e posizionato nelle foto stradali (CC BY-SA 4.0), scaricati con `cartelli.py` in `cartelli.json`: 1168 tra cartelli e lampioni, foto dal 2017 al 2026.
- **Controllo**: 845 cartelli guardati uno per uno su un ritaglio di foto. Tolti 4 riconoscimenti sbagliati, corretto 1. Dove esisteva già uno stop o una precedenza da OSM entro 11 m, il tipo coincide sempre.
- **Nel gioco**: 677 cartelli su 615 pali. Alcuni non compaiono perché cadrebbero in mezzo all'asfalto. Doppioni dello stesso cartello in anni diversi uniti entro 9 m.
- **Incertezza**: posizione rilevata con un errore di 2-3 m. Il palo si porta sul ciglio, a destra di chi legge il cartello. Le frecce di passaggio obbligatorio stanno solo su un'isola o in testa allo spartitraffico: 61 senza isola vicina sono state scartate.
- **Esclusi**: frecce di direzione (i testi non sono letti), pannelli con distanze e orari, cartelli di cantiere, turistici e privati. Altezza dei pali e misure dei cartelli da norma, non rilevate.
- **Copertura**: solo le strade fotografate da Mapillary. Altrove restano gli stop e le precedenze di OSM.
- **Lampioni**: 188 aggiunti, il modello è generico. **Strisce**: 5 attraversamenti aggiunti, segnalati dai cartelli e confermati sull'ortofoto del 2023; i due a (−2233, 369) e (−2234, 381) sono molto sbiaditi.

### Campi sportivi e distributori
- **Campi**: 34 da calcio e calcetto (OSM ne segna un altro, 785686974, ma la foto mostra un piazzale), 17 da tennis, 3 da basket, uno da baseball, uno da bocce e un ovale pavimentato. Le righe coincidono con la foto su 33 campi, le misure del tennis sono regolamentari. Su due campi da tennis (OSM 725998206 e 817629180) e sul campo 110341836 le righe non si leggono abbastanza: resta la posizione di OSM.
- **Senza righe** perché la foto non ne mostra: Serravalle B, in cantiere nel 2023, OSM 362421698 e i campetti nei parchi. OSM 362426479 è segnato come tennis, ma la foto mostra un fondo chiaro senza righe né rete: nel gioco è solo la superficie.
- **Stimati, misure consuete**: altezza delle recinzioni, posizione del cancello, altezza e posizione dei fari (il numero viene dalla foto), righe interne dei campi da basket.
- **Tribune** (6, piante OSM): gradoni consueti, altezza stimata. Coperta solo quella est dello stadio, come nella foto.
- **Distributori senza foto**: via del Passetto 74 a Fiorentino, via del Serrone 69 a Murata (TotalErg in OSM) e strada Belmonte 7 a Faetano sono IP secondo prezzibenzina.it, con le stesse coordinate. Nome e colori vengono dal marchio, la forma dall'ortofoto. Restano grigio chiaro Amici a Rovereta e quello di Chiesanuova (−3894, −4274). I due IP a (2632, 4687) e (−1103, 37) non hanno pensilina nei dati: solo pompe e totem.
- **Stimati**: altezza della pensilina, disposizione delle pompe, posizione del totem. I prezzi sul totem sono segni, non cifre. Nessun logo, ma i colori della fascia sono quelli veri: da ricontrollare prima di un uso commerciale.

- **Statua della Libertà**: aspetto da fonte, altezza stimata. **Elettromotrice**: colori da fonte, lunghezza stimata 11,4 m da foto. **Cabina della funivia**: colore stimato.
- **Centro di Città**: strade ed edifici OSM sono scostati fino a 10 m dall'ortofoto, insieme. Le posizioni reciproche tengono, ma Piazza della Libertà risulta più stretta del vero di circa 5 m. Da correggere a mano nella fase 4.
- **Porta San Francesco**: `allinea_edifici.py` l'aveva spostata di circa 7 m. Nel gioco si usa la pianta originale, che coincide con le mura e con il passaggio pedonale.

### Proporzioni dell'auto

Larghezza media della carreggiata sulle sei prove: da 5,8 a 7,1 m. Larghezza delle auto del gioco: 1,41, 1,57, 1,72 e 1,84 m, lunghezza 3,4–4,3 m. Confronto: [Audi quattro](https://www.auto-data.net/en/audi-quattro-typ-85-generation-1144) 1,72 × 4,40 m, [Peugeot 205 T16](https://www.ultimatecarpage.com/spec/1953/Peugeot-205-T16.html) circa 1,70 × 3,83 m. Il rapporto con la strada è corretto. Era stretta solo la carrozzeria della Airone: allargata, senza toccare la fisica.

## Scelte e stime della fase 3

- **Allestimento della prova**: balle, nastri, cartelli, archi e pubblico sono di gioco, collocati fuori dalla carreggiata.
- **Specie degli alberi** (`flora.py`, `specie.bin`): sedici specie, tredici forme.
  - **Misurato**: sempreverdi dal colore della chioma nell'ortofoto 2023. Controprova su 1.066 alberi con tipo di foglia in OSM: riconosciute 64 conifere su 100, scambiate 7 latifoglie su 100. Nei boschi, dove l'ombra confonde, conta la graduatoria e la quota è fissata al 5% dell'inventario ufficiale.
  - **Stimato**: la specie della singola latifoglia. Ambienti e proporzioni vengono dai tipi forestali di [Stato dell'ambiente della Repubblica di San Marino](https://www.cbd.int/doc/world/sm/sm-nr-misc-p1-it.pdf), Università di Urbino: roverella dominante, carpino nero sul Titano, castagni a Monte Cerreto e Murata, pioppi e salici lungo i corsi d'acqua. Colori d'autunno interpretati.
- **Facciate rilevate** (`facciate.json`): 131 edifici lungo la superstrada, da Dogana a Città, con colore, piani, balconi, oscuranti e piano terra letti dalle foto. In 88 casi il colore è misurato anche sui pixel, con l'esposizione compensata.
- **Facciate rilevate da Mapillary** (`fonte: "mapillary"` in `strumenti/facciate.json`): altri 278 edifici, soprattutto tra Gualdicciolo, Città, Cailungo, Borgo Maggiore, Serravalle e Dogana. Il totale sale a 400 su 7.920.
  - **Copertura**: 9.995 foto dentro il confine. Strade con una foto entro 18 m: principali 51%, secondarie 47%, terziarie 27%, locali 7–10%. Per prova: La Casa 16%, Chiesanuova 9%, I Laghi 5%, The Legend 1%, Piandavello e Le Tane nessuna. Edifici visibili in almeno una foto: 789.
  - **Metodo**: sagoma dell'edificio proiettata sulla foto con la posa ricostruita da Mapillary, lettura a occhio, poi ricontrollo di ogni lettura su più punti di vista quando esistono (per 59 edifici la foto è una sola, quindi la lettura è meno sicura). Di 266 letture, 42 scartate perché l'attribuzione era ambigua e 15 corrette (primo passaggio).
  - **Precisione**: prima del ricontrollo, lettura alla cieca di 36 edifici già rilevati da KartaView. Colore concorde in 24 casi, differenza mediana ΔE 15 (tra edifici a caso 26). Piani uguali in 17 casi su 28, entro uno in 25. Il colore non è misurato sui pixel: è attendibile la tinta, non la sfumatura.
  - **Correzione**: un edificio di Serravalle pubblicato giallo era quello accanto. Sette dei 75 già pubblicati e visibili anche su Mapillary restano dubbi: indici 958, 966, 1319, 1321, 1924, 7967, 12380.
  - **Secondo passaggio**: 236 edifici con almeno due vedute leggibili, mostrati con tre punti di vista. 44 letti, compresi nei 268; gli altri 192 sono coperti da siepi, muri e alberi oppure ambigui. Sono esclusi mura, porte e monumenti modellati a mano.
- **Facciate da insegna**: 174 edifici hanno il tipo dedotto dall'attività (supermercato, scuola, albergo, negozio), il colore è stimato.
- **Tutte le altre facciate sono stime**: tinta estratta dai colori rilevati, piani dall'altezza. Ricavare il colore dei muri dalle ortofoto è stato provato e scartato: nessuna correlazione utile con i 132 rilevati lungo la superstrada.
- **Muri lungo la strada**: tracciato OSM, altezza stimata se manca.
- **Monte Titano**: cosa è dato e cosa è stima in `docs/luoghi.md`.

## Da risolvere

- Guardrail sul resto del territorio (fase 4).
- Pannelli solari sui tetti: provato il riconoscimento dall'ortofoto, scartato. Su 33 candidati a occhio solo una parte erano pannelli, gli altri ombre.
- Quote oltre l'area attuale per calanchi, costa di Rimini e mare (fase 4).
- Colori reali degli edifici fuori dalla superstrada: servono altre foto, per esempio Mapillary con una chiave gratuita.


## Insegne lette nelle foto

Lettura automatica del testo su circa 5.900 foto di Mapillary e 16 di KartaView, scritte proiettate sulle pareti, poi verifica a occhio di ogni candidata. Scartati cartelli stradali, manifesti, vetrine con elenchi di marche, furgoni, frecce verso altri luoghi.

- Quindici insegne compaiono in una sola foto, le altre in due o più. L'anno della foto più recente è in `insegne_foto.json`: diverse sono del 2017-2019, l'attività può aver chiuso o cambiato nome.
- `nota` segna i valori stimati: larghezza delle tabelle a bandiera, quota dove la strada è in pendenza (il rilievo ai piedi del muro non basta a ricavarla).
- Centro Atlante e Zurich iiHub: la posizione delle foto è sfasata di circa 20 m. Parete e ordine delle insegne sono giusti, il punto è stimato.
- Escluse perché incerte: Green chemistry salon (edificio non sicuro), Spac (sfocata), Tabacchi e Klepto accanto alla basilica (sotto un portico assente dai dati), l'elenco su palo del centro Tonelli.
- Gelateria e chiosco delle piade sotto le mura di Città: l'edificio nel gioco è coperto dal tratto di mura. Da risolvere nella fase 4.
- Dove l'insegna sta a monte, i piani dell'edificio si contano da quel lato: prima Quadrifoglio e I Castagni avevano il tetto all'altezza della strada.
- Nove edifici con insegna letta hanno avuto anche la facciata dalla stessa foto, colori a occhio.
- Strade senza foto: restano le insegne di OSM, con posizione meno precisa.
