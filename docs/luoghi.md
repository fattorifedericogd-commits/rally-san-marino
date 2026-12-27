# Paesaggio riconoscibile

Obiettivo delle fasi 3 e 4: chi vive a San Marino riconosce il posto da una schermata, senza nomi di strade. Si semplificano i dettagli, mai proporzioni, posizioni e profili.

## Regole
- **Street View e le interfacce di programmazione di Google Maps non si usano per rilevare strade, edifici o segnaletica**: le [condizioni di Google Maps Platform](https://cloud.google.com/maps-platform/terms), punto 3.2.3, vietano di scaricare in blocco le immagini e di creare contenuti a partire da esse. Fonte equivalente e aperta: Mapillary.
- Google Maps, Earth e Street View solo come riferimento visivo, su indicazione di Federico: si guarda e si ricostruisce a mano. Nessuna immagine, quota o modello copiati nel gioco.
- Se i riferimenti per un luogo non bastano, si chiede una foto a Federico. Non si inventa.
- Monte Titano: parete, creste e tre torri corrette da ogni lato e visibili da lontano. Dove la griglia a 10 m appiattisce la parete, si modella a mano.
- Lungo le strade: rotatorie, gallerie, ponti, muri di sostegno, filari e piazzole dove esistono davvero.
- Sfondo: colline, calanchi, costa di Rimini e Adriatico nella direzione giusta.
- Almeno tre elementi modellati a mano per castello.

## Verifica
Venti vedute note, confrontate con foto reali dallo stesso punto e corrette. Poi mostrate a Federico senza didascalie: se il luogo non si riconosce, si rifà.

## Fonti e licenze

| Fonte | Uso | Licenza | Stato |
|---|---|---|---|
| OpenStreetMap | edifici, boschi, campi, muri | ODbL 1.0, attribuzione | in uso |
| [KartaView](https://wiki.openstreetmap.org/wiki/KartaView) | facciate, superstrada, passerelle | CC BY-SA 4.0 | 1.435 foto della superstrada, usate solo per guardare e misurare |
| Copernicus DEM GLO-30 | quote delle strade | uso libero con dicitura | in uso |
| TINITALY 1.1, INGV | rilievo | CC BY 4.0, attribuzione | in uso |
| Copernicus Sentinel-2 | colori del territorio | accesso libero e gratuito; dicitura da citare da verificare | raggiungibile |
| Wikimedia Commons | aspetto dei luoghi | varia per ogni file, da annotare una per una | oggi rifiuta le richieste (429), da riprovare |
| [Mapillary](https://www.mapillary.com) | facciate fuori dalla superstrada | CC BY-SA 4.0 | 9.995 foto nel territorio, usate solo per guardare e misurare |
| [Stato dell'ambiente, natura e biodiversità](https://www.cbd.int/doc/world/sm/sm-nr-misc-p1-it.pdf) | tipi di bosco e superfici | documento pubblico, usati solo i dati citati | in uso |
| Meta e World Resources Institute, CHMv2 | alberi | CC BY 4.0, attribuzione | in uso |
| Ortofoto AGEA, Regione Emilia-Romagna | misure di strade, edifici, piazzali | da verificare, nessuna immagine ridistribuita | in uso solo per misurare |
| [Panoramax](https://api.panoramax.xyz) | 125 foto stradali, quasi tutte in Città | CC BY-SA 4.0 | da usare come riferimento per il centro |
| OpenHeritage3D, [Mount Titano](https://doi.org/10.26301/296p-dn53) | forma della rupe | **CC BY-NC-SA 4.0** | utilizzabile, serve lo scaricamento da parte di Federico |
| OpenHeritage3D, [The Cesta](https://doi.org/10.26301/2h6g-jz80) | seconda torre | **CC BY-NC-SA 4.0** | utilizzabile, serve lo scaricamento da parte di Federico |

**Decisione di Federico**: per ora il gioco non ha uso commerciale, quindi le fonti non commerciali sono ammesse. Se cambierà, rupe e torri andranno rimodellate da altre fonti.

**Vincolo di OpenHeritage3D**: un modello derivato da questi rilievi non può avere uso commerciale e va distribuito con la stessa licenza. Se il gioco potrà avere usi commerciali, sponsor compresi, rupe e torri vanno modellate da altre fonti. Per scaricare i dati il sito chiede nome ed email: lo può fare solo Federico. Altri rilievi dello stesso archivio (Guaita, Montale, Palazzo Pubblico, Basilica) hanno la licenza ancora da verificare.

## Monte Titano, stato

Da dove si vede su "I Laghi": tra circa 1000 e 2420 m dalla partenza, 9–10° sopra l'orizzonte. Dalla partenza è coperto dal rilievo.

| Elemento | Da dato | Stimato o interpretato |
|---|---|---|
| Profilo del monte | TINITALY 1.1, griglia 10 m | parete resa più ripida entro 42 m dalla linea di rupe principale di OSM |
| Rupe | tracciato OSM `natural=cliff` | disegno di fratture, macchie di vegetazione, colore |
| Bosco | aree OSM e versanti ripidi non costruiti | posizione, specie e colore dei singoli alberi |
| Mura | tracciato OSM `barrier=city_wall` | altezza 5,2 m, merli |
| Guaita | pianta OSM di torre e corpi | altezza (circa 24 m), campanile, tetti |
| Cesta | pianta OSM del corpo | posizione della torre nel corpo, altezze, torretta |
| Montale | posizione OSM, altezza [17,68 m](https://en.wikipedia.org/wiki/Montale_(San_Marino)) | pianta pentagonale |

Riferimenti guardati, nessuna immagine copiata: [Tellerrandstories](https://en.tellerrandstories.de/san-marino-hiking/), [SiViaggia](https://siviaggia.it/posti-incredibili/seconda-torre-san-marino/588751/), [Maristos Tourist](https://www.maristostourist.com/europe/san-marino/borgo-maggiore/), miniature delle schede di Google Maps.

**Street View**: le panoramiche stradali non si sono caricate e Google ha poi chiesto una verifica anti-robot, che non è stata aggirata. I luoghi lungo "I Laghi" non sono quindi ancora confrontati con foto: servono scatti di Federico.

## Centro storico, stato

Dentro le mura gli edifici sono in conci di arenaria color miele, come nelle foto Panoramax del centro.

| Monumento | Da dato | Stimato o interpretato |
|---|---|---|
| Porta San Francesco | pianta OSM, aspetto da [foto CC BY 4.0](https://commons.wikimedia.org/wiki/File:Porta_San_Francesco_(San_Marino).jpg) | altezza 12 m, ricavata dalle proporzioni della foto |
| Palazzo Pubblico | pianta OSM, merli e posizione della torre dall'ortofoto | altezze, disposizione di finestre e balcone: **da verificare con una foto frontale** |
| Pronao della Basilica | pianta OSM, colonne corinzie [da fonte](https://www.finestresullarte.info/viaggi/san-marino-cosa-vedere-10-luoghi-repubblica-titano) | numero e disposizione delle colonne, altezza: **da verificare con una foto frontale**. Il campanile manca |

## Nomi delle attività

I nomi reali sono scritti in carattere neutro, senza marchi. I colori vengono dalle foto solo per le pensiline dei distributori e per le 44 insegne lette nelle foto (`strumenti/insegne_foto.json`); le altre hanno tinte generiche. Prima di un uso commerciale vanno ricontrollati.

## Rotatorie

Contenuto dell'isola, raggi e corona di ognuna sono in `strumenti/rotonde.json`. Riferimenti: ["Ombre" di Gabriele Gambuti ai Tavolucci](https://www.poste.sm/poste-san-marino-celebra-lopera-ombre-con-un-annullo-postale-speciale/), ["Diversi/Uguali" di Leonardo Blanco](http://giornalesm.com/san-marino-unopera-che-costera-molto-cara/). Le opere sono richiamate in forma semplificata.

## Schede dei castelli

Le voci "in OSM" sono presenti nei dati scaricati. Materiali, colori, vegetazione tipica e vedute restano **da documentare** con foto dalla licenza verificata: finché non lo sono, non vengono descritti qui.

### Città di San Marino
- In OSM: Castello della Guaita, Castello De La Fratta (la Cesta), Torre del Montale, Palazzo Pubblico, Basilica di San Marino, Chiesa di San Francesco, Porta San Francesco, Porta della Rupe, Statua della Libertà, Cava dei Balestrieri.
- Candidati alla modellazione: tre torri, Palazzo Pubblico, Basilica, Porta San Francesco.
- Da documentare: materiali, colori, vegetazione, vedute.

### Borgo Maggiore
- In OSM: Santuario della Beata Vergine della Consolazione, Santuario Cuore Immacolato di Maria, Chiesa di San Giovanni Sotto Le Penne, Monastero di Santa Clara, Fonte Vecchia, Calanchi di San Giovanni, Piazzale Campo della Fiera.
- Candidati alla modellazione: Santuario della Consolazione, San Giovanni Sotto Le Penne, calanchi.
- Da documentare: materiali, colori, vegetazione, vedute.

### Serravalle
- In OSM: San Marino Stadium, stadio di baseball, Piscina Olimpica, Parco Laiala, Parco Ausa, chiesa di San Pietro Apostolo a Falciano, Centro Atlante, Azzurro Shopping Center.
- Candidati alla modellazione: stadio, San Pietro Apostolo, castello di Serravalle.
- Da documentare: materiali, colori, vegetazione, vedute; posizione del castello, assente con nome nei dati scaricati.

### Domagnano
- In OSM: Parrocchia San Michele Arcangelo, Beata Vergine della Misericordia, ruderi della torre di Montelupo, Parco Montelupo, Arboreto di Ca' Vagnetto, Aeroclub San Marino.
- Candidati alla modellazione: San Michele Arcangelo, ruderi di Montelupo, aeroclub.
- Da documentare: materiali, colori, vegetazione, vedute.

### Faetano
- In OSM: Lago di Faetano, Monte Pulito, Monte della Mandra.
- Candidati alla modellazione: lago, chiesa del paese.
- Da documentare: materiali, colori, vegetazione, vedute; terzo elemento e chiesa, assente con nome nei dati scaricati.

### Fiorentino
- In OSM: Monte San Cristoforo, Monte Seghizzo, Monte Carlo, Monte San Lorenzo, Monte Moganzio, campo sportivo Federico Crescentini, cippo Widmer.
- Candidati alla modellazione: profilo dei monti, campo sportivo.
- Da documentare: materiali, colori, vegetazione, vedute; edifici simbolo, assenti con nome nei dati scaricati.

### Acquaviva
- In OSM: Monte Cerreto, Parco delle Fontane Azzurre, Piazza Castello di Monte Cerreto, Torrente San Marino, Gualdicciolo.
- Candidati alla modellazione: Monte Cerreto, area di Gualdicciolo.
- Da documentare: materiali, colori, vegetazione, vedute; edifici simbolo, assenti con nome nei dati scaricati.

### Chiesanuova
- In OSM: Monte Cucco, Pietraminuta, zona produttiva, località La Venezia.
- Candidati alla modellazione: profilo dei monti.
- Da documentare: materiali, colori, vegetazione, vedute; edifici simbolo, assenti con nome nei dati scaricati.

### Montegiardino
- In OSM: campo sportivo, Torrente Marano, località Santa Maria.
- Candidati alla modellazione: nucleo del paese.
- Da documentare: materiali, colori, vegetazione, vedute; edifici simbolo, assenti con nome nei dati scaricati.
