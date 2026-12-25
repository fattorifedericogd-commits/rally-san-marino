# Formato delle tappe

Le prove ufficiali (`public/dati/prove.json`) e quelle create con l'editor (fase 5) usano **lo stesso formato**. Nessuna prova è scritta nel codice.

```json
{
  "formato": 1,
  "id": "i-laghi",
  "nome": "I Laghi",
  "origine": "ufficiale",
  "tipo": "tratta",
  "giri": 1,
  "punti": [[12.451, 43.959], [12.461, 43.962]],
  "percorso": [["0k3v9x2a", 1], ["1b7…", -1]],
  "ambiente": { "ora": "tramonto", "meteo": "sereno", "stagione": "autunno" }
}
```

- `percorso`: sequenza di tratti del grafo, `[id del tratto, verso]`. Ogni tratto comincia dove finisce il precedente.
- `id del tratto`: deriva dagli identificativi OSM di strada e incroci. Non cambia se il grafo viene rigenerato e rinumerato.
- `punti`: partenza, intermedi e arrivo in [longitudine, latitudine]. Se un aggiornamento di OSM elimina un tratto, l'editor può ricalcolare il percorso da qui.
- `tipo`: `tratta` oppure `anello` (l'ultimo tratto torna all'inizio del primo). `giri` ripete l'intero `percorso`.
- `origine`: `ufficiale` oppure `utente`.
- Lunghezza, dislivello, pendenze e fondo **non** si salvano: si calcolano dal grafo, così non possono essere incoerenti.
- Tempi e auto fantasma si salvano a parte, legati all'impronta di `percorso` e `giri`: cambiare il percorso azzera la classifica, cambiare il nome no.

## Editor di tappe (fase 5, da costruire)

- Scelta di partenza, intermedi e arrivo dalla mappa; il percorso segue le strade e si corregge trascinando i punti. Tratte e anelli, inversione del senso di marcia.
- Durante il disegno: lunghezza, dislivello, pendenza media e massima, fondo, profilo.
- Nome, ora del giorno, meteo, stagione.
- Posizionati in automatico: partenza, arrivo, intertempi, nastri, pubblico, chiusura degli incroci laterali.
- Salvataggio nel browser, modifica, eliminazione, condivisione con link o file. Tempi e fantasma propri.
- Percorso non valido: messaggio che spiega il motivo.

### Conseguenze per l'architettura, già da ora
- `src/nucleo/` non dipende dalla grafica: lettura, validazione e misure di una tappa servono sia al gioco sia all'editor.
- `validaTappa` restituisce un elenco di motivi leggibili, non un semplice vero/falso.
- Partenza, arrivo, intertempi e chiusure si ricavano dal percorso, mai da coordinate scritte a mano.
- Un tratto percorso più volte genera la strada una volta sola.
