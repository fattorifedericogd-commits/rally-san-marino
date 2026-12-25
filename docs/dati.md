# Dati: fonti, scelte, limiti

Aggiornato alla fase 1. I numeri vengono dagli script in `strumenti/`, eseguiti sui dati scaricati il 25/12/2026.

## Fonti

| Dato | Fonte | Licenza | Esito |
|---|---|---|---|
| Strade, edifici, suolo, confine | OpenStreetMap, Overpass API | ODbL, attribuzione obbligatoria | `overpass-api.de` interrompe la connessione da questo ambiente: usati server Overpass alternativi, con gli stessi dati OSM |
| Quote | TINITALY 1.1, INGV, tessera `w48575_s10`, 10 m | CC BY 4.0 | **scelta** |
| Quote, confronto | Terrain Tiles AWS (Terrarium, zoom 14) | varie, vedi AWS | scartata |
| Salite di riferimento | climbfinder.com | solo confronto, nessun tracciato ridistribuito | valori, punti di inizio e fine |

## Perché TINITALY

- Dentro San Marino non ha celle vuote (613.664 celle controllate).
- Vetta del Titano: 735 m contro i 739 reali. Terrarium si ferma a 710 m.
- Rispetto a TINITALY, Terrarium ha differenza media −0,5 m, ma deviazione standard 8,2 m: smussa creste e valli.

## Strade

- Proiezione UTM 33N, origine locale al centro dell'area, unità metri. Il nord della griglia è ruotato di circa 1,8° rispetto al nord geografico.
- Curve Catmull-Rom sui vertici OSM, regolarizzate su tutta la rete e campionate ogni 3 m circa.
- Scostamento della curva dal tracciato OSM: massimo 1,27 m. Nel verso opposto, i vertici OSM distano dalla curva al massimo 1,82 m (99° percentile 0,70 m): il limite di 1,5 m è superato solo su spigoli vivi, dove OSM disegna un angolo che nessuna strada può avere.
- Esclusi vialetti privati e corsie dei parcheggi (`service_esclusi` in `config.json`).

### Dati mancanti in OSM, colmati con stime dichiarate

- **Larghezza**: presente solo sullo 0,6% dei km in San Marino. Il resto usa i valori per classe di `config.json`. Ogni arco riporta `larghezza_osm` (0/1).
- **Fondo**: presente sul 63,6% dei km in San Marino, altrimenti dedotto dalla classe. Ogni arco riporta `fondo_osm` (0/1).
- **Altezza degli edifici**: manca per 13.195 edifici su 13.678. In `edifici.json` vale 0 = sconosciuta: andrà stimata nella fase 3/4.

## Profilo altimetrico

La quota letta dal modello a 10 m è sbagliata di metri a mezza costa. `grafo.py` calcola il profilo più probabile su tutta la rete in un solo sistema:

- l'incertezza di ogni quota cresce con la pendenza del versante *di traverso* alla strada;
- la pendenza stradale ha una variabilità tipica (8%, correlata su 80 m);
- i valori anomali pesano meno (Huber), ponti e gallerie non leggono il terreno;
- gli incroci sono incognite condivise, quindi le quote coincidono.

I parametri sono gli stessi per tutta la rete e sono **valori di giudizio**, non misure. Sono state provate 18 combinazioni e due formulazioni guardando anche le salite di riferimento. Lunghezza, media e dislivello rientrano con quasi tutte; il tratto più ripido delle tre salite verso Città con nessuna.
Rispetto al terreno la strada si scosta in media (dev. std) di 1,5 m, con massimo 17 m in pochi vicoli e sterrate sotto la rupe: scarpate, trincee e muri della fase 2 dovranno assorbirlo.

## Verifica delle pendenze

| Salita | Lunghezza (rif.) | Media (rif.) | 100 m più ripidi (rif.) | Dislivello (rif.) | Esito |
|---|---|---|---|---|---|
| Dogana → Città | 11.80 km (11.9) | 5.3% (5.2) | 23.0% (11.4) | 624 m (617) | fuori: max100 |
| Gualdicciolo → Città | 10.01 km (10.1) | 5.6% (5.5) | 23.0% (11.3) | 557 m (553) | fuori: max100 |
| Faetano → Città, via Corianino | 10.30 km (10.4) | 5.3% (5.1) | 23.0% (11.1) | 545 m (536) | fuori: max100 |
| Montemaggio, via Strada del Lavoro | 3.55 km (3.5) | 8.6% (8.9) | 18.8% (17.4) | 306 m (317) | rientra |

Tratti di 100 m oltre la tolleranza:
- Dogana → Città, km 11.69, Via Francesco Maccioni: 23.0%. 10 m di spostamento laterale cambiano la quota DEM di 6.9 m
- Dogana → Città, km 9.14, Via Piana: 15.5%. 10 m di spostamento laterale cambiano la quota DEM di 2.2 m
- Gualdicciolo → Città, km 9.89, Via Francesco Maccioni: 23.0%. 10 m di spostamento laterale cambiano la quota DEM di 6.9 m
- Gualdicciolo → Città, km 7.35, Via Piana: 15.5%. 10 m di spostamento laterale cambiano la quota DEM di 2.2 m
- Faetano → Città, via Corianino, km 10.18, Via Francesco Maccioni: 23.0%. 10 m di spostamento laterale cambiano la quota DEM di 6.9 m
- Faetano → Città, via Corianino, km 1.16, Strada dei Seralli: 16.0%. 10 m di spostamento laterale cambiano la quota DEM di 2.8 m
- Faetano → Città, via Corianino, km 7.64, Via Piana: 15.5%. 10 m di spostamento laterale cambiano la quota DEM di 2.2 m
- Faetano → Città, via Corianino, km 5.71, Strada Quinta Gualdaria: 14.5%. 10 m di spostamento laterale cambiano la quota DEM di 0.9 m

**Tre salite su quattro non rientrano nella tolleranza sui 100 m più ripidi.** Le altre misure rientrano tutte. Causa:

- **Via Francesco Maccioni (23%)**: ultimi metri delle tre salite verso Città. Viale Onofri e Via Maccioni corrono quasi parallele su un versante del 50–60%, probabilmente sostenute da muri. La griglia a 10 m non li distingue e 10 m di errore laterale spostano la quota di circa 7 m. Il dato qui è inaffidabile.
- **Via Piana, Strada dei Seralli, Strada Quinta Gualdaria (14–16%)**: superano di poco la soglia. Ondulazioni del modello più estese della regolarizzazione. Non è dimostrato quale delle due fonti abbia ragione.

Nessuna quota è stata corretta a mano. Un rilievo locale (traccia GPS barometrica o cartografia ufficiale sammarinese) risolverebbe il punto.

Il percorso Dogana → Città richiede anche Via Venticinque Marzo, assente nell'elenco iniziale ma presente nella traccia di riferimento.

## Prove speciali

Verso, partenza e arrivo sono **ricostruiti**: gli estremi sono scelti tra gli incroci reali, anche in base alla lunghezza di riferimento. Vicinanza alla lunghezza non significa quindi conferma del percorso.

| Prova | Lunghezza | Rif. | Scarto | Salita / discesa | 100 m più ripidi | Sterrato | Fuori elenco |
|---|---|---|---|---|---|---|---|
| I Laghi | 3.87 km | 3.9 | -1% | 174 / 217 m | 18% / -17% | 0 m | 20 m |
| Chiesanuova | 7.61 km | — | — | 408 / 256 m | 22% / -15% | 0 m | 385 m |
| La Casa | 13.03 km | 9.58 | +36% | 505 / 511 m | 18% / -19% | 0 m | 53 m |
| Piandavello | 6.34 km | 6.33 | +0% | 384 / 152 m | 23% / -15% | 477 m | 813 m |
| Le Tane | 7.46 km | 7.36 | +1% | 269 / 206 m | 13% / -21% | 0 m | 0 m |
| The Legend | 5.37 km | 5.87 | -9% | 265 / 162 m | 20% / -15% | 221 m | 7 m |

- **I Laghi**: Strada Ca' Barigone 988 m → Strada dei Laghi 469 m → Strada dei Bugari 613 m → Strada di Casampino 748 m → Strada Nona Gualdaria 20 m → Strada di San Michele 1027 m. Assenti in OSM: nessuna. In elenco ma non percorse: nessuna. Tutte le strade nell'ordine dell'ordinanza.
- **Chiesanuova**: Costa del Santo 639 m → Strada Prima Gualdaria 2551 m → Strada del Lavoro 122 m → Ponte dei Mulini 26 m → Strada la Venezia 1826 m → (unclassified senza nome) 161 m → Via Solaiolo 224 m → Strada dell'Olmeda 859 m → Strada del Pero Rosso 242 m → Via dei Faggi 965 m. Assenti in OSM: ['Piazza Salvatore Conti']. In elenco ma non percorse: [['Via A. Barbieri', 'Via Andrea Barbieri']]. Via A. Barbieri è laterale rispetto a Strada dell'Olmeda: includerla richiede oltre 600 m in più fuori elenco. Piazza Salvatore Conti non è in OSM.
- **La Casa**: Strada Monte Diodato 107 m → Strada di Canepa 2876 m → Strada Prima Gualdaria 3067 m → Strada del Lavoro 122 m → Ponte dei Mulini 26 m → Strada la Venezia 1696 m → Strada Ca' Balducci 953 m → Strada del Ponte 3867 m → Via Ventun Settembre 72 m → (unclassified senza nome) 53 m → Via Pier Fornaccio 188 m. Assenti in OSM: ['Piazza Dodici Ottobre']. In elenco ma non percorse: nessuna. L'elenco 2025 completo è più lungo del riferimento 2022. Piazza Dodici Ottobre non è in OSM.
- **Piandavello**: Strada del Fosso 1722 m → Strada Ca' Tonelli 965 m → (track senza nome) 477 m → (service senza nome) 336 m → Strada Agnellino da Piandavello 1440 m → Strada Sesta Gualdaria 294 m → Strada Greppa del Cerreto 1101 m. Assenti in OSM: nessuna. In elenco ma non percorse: nessuna. Il collegamento sterrato tra Ca' Tonelli e Agnellino è in OSM (track e service senza nome).
- **Le Tane**: Strada Ca' Morri 593 m → Strada Fondo Rio 1265 m → Via Nicolo' Tommaseo 223 m → Via dei Dativi 522 m → Strada di Valgiurata 1728 m → Strada di Paderna 1320 m → Strada delle Serrate 482 m → Strada Paradiso 386 m → Via Francesco Flora 377 m → Strada di Monte Olivo 562 m. Assenti in OSM: nessuna. In elenco ma non percorse: nessuna. Tutte le strade nell'ordine dell'ordinanza.
- **The Legend**: Strada La Ciarulla 2205 m → (tertiary senza nome) 7 m → Strada dell'Assenzio 840 m → Via dei Cerri 594 m → Via dei Giacinti 701 m → Strada Acquasalata 1020 m. Assenti in OSM: nessuna. In elenco ma non percorse: ['Strada Bulumina', 'Strada Borrana']. Ingresso da La Ciarulla, tre giri dell'anello, uscita su Acquasalata. Bulumina e Borrana restano laterali.

Nomi non trovati in OSM: Piazza Salvatore Conti, Piazza Dodici Ottobre. Abbreviazioni risolte: Via A. Barbieri, Via N. Tommaseo, Via F. Flora, Strada Moricce (delle Moricce), Strada Seralli (dei Seralli), Via Maccioni Francesco (Francesco Maccioni), Via IV Giugno (Quattro Giugno).

## Scelte e stime della fase 2

- **Svolte agli incroci**: gli angoli OSM (raggio 3–5 m) sono raccordati. Sulla prova la strada si allarga fino a 2,4 m per lato nelle svolte strette: è una stima, OSM non riporta l'ampiezza degli incroci.
- **Raccordi verticali**: dove la prova svolta a un incrocio, la pendenza cambia in modo graduale. Gradino massimo misurato su "I Laghi": 3,2 cm ogni 25 cm.
- **Larghezze**: su "I Laghi" sono tutte stimate dalla classe della strada (4,5–5,8 m). OSM non le riporta.
- **Fondo**: asfalto dichiarato in OSM su gran parte di "I Laghi"; dedotto dalla classe su Strada dei Laghi, Strada dei Bugari e sull'inizio di Strada Ca' Barigone.
- **Scarpate**: il terreno si raccorda alla strada in 5–28 m.
- **Edifici sulla strada**: alcune piante OSM toccano la carreggiata stimata (cinque entro 3,5 m dall'asse su "I Laghi"). Il muro arretra fino a 40 cm oltre il bordo: è la larghezza stimata, non l'edificio, il dato più debole.
- **Altezze degli edifici**: se OSM non le riporta, sono stimate dalla superficie (2,8–8 m).
- **Vegetazione**: boschi, vigne e campi stanno dove li mette OSM. La posizione dei singoli alberi e la direzione dei filari sono generate, non rilevate.
- **Ponti e gallerie**: la quota è interpolata, ma non hanno ancora un modello proprio.

## Scelte e stime della fase 3

- **Strisce bianche ai bordi**: scelta grafica per rendere netto il margine, non rilievo della segnaletica reale.
- **Allestimento della prova**: balle, nastri, cartelli, archi e pubblico sono di gioco, collocati fuori dalla carreggiata.
- **Vegetazione**: specie e colori autunnali sono interpretati, OSM non li riporta.
- **Facciate**: finestre, colori e tetti sono generati; pianta e posizione sono di OSM.
- **Muri lungo la strada**: tracciato OSM, altezza stimata se manca.
- **Monte Titano**: cosa è dato e cosa è stima in `docs/luoghi.md`.

## Da risolvere

- Ponti, gallerie, rotatorie e piazzole visibili (fase 4).
- Quote oltre l'area attuale per calanchi, costa di Rimini e mare (fase 4).
- Tratto finale delle salite verso Città, vedi sopra.
