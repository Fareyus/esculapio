# Paginetta di modifica dei link — design

Data: 2026-12-05 · Stato: approvato dall'utente il 2026-12-05

## Intento
Chi verrà dopo l'autore deve poter cambiare ordine, titoli e indirizzi dei link
senza toccare il codice. Il criterio principale è la massima semplicità.

## Obiettivi
- Un link discreto nel piè di pagina apre `modifica.html`.
- Per ogni sezione (Comune, Trasporti Urgenti, Emergenza Sanitaria, Archivio):
  cambiare titolo e URL, spostare su/giù. *(Proposte aggiunte: aggiungere,
  eliminare, spostare in un'altra sezione, spuntare i badge `lan` e `dashboard`.)*
- "Salva per tutti" pubblica su GitHub, protetto da una password semplice.
- Istruzioni scritte per chi subentra.

## Non-obiettivi
- Utenti, ruoli, registro di chi ha modificato.
- Creare, rinominare o eliminare sezioni.
- Modificare altro della pagina (grafica, notizie, turni, mezzi).

## Anti-obiettivi
- Serve saper programmare o avere dimestichezza con GitHub per cambiare un link.
- Un salvataggio sbagliato lascia il portale senza link.
- Il portale richiede scroll per colpa del nuovo link.

## Vincoli
- Sito statico su GitHub Pages, repo pubblico `Fareyus/esculapio`, dominio
  `esculapio.secronius.it`, nessuna dipendenza esterna.
- Verificato dall'utente il 2026-12-05: dalla postazione della centrale si
  raggiunge `api.github.com` (`fareyus.github.io` è invece bloccato).
- La cifratura del browser (WebCrypto) funziona solo in HTTPS; il sito oggi
  risponde anche in HTTP senza reindirizzare.
- GitHub Pages fa tenere i file in cache fino a 10 minuti.

## Approcci considerati
- A. Foglio Google + Apps Script: password controllata dal server, ma un pezzo
  in più e dipendenza da Google.
- **B. Salvataggio diretto su GitHub (scelto).** Tutto resta nel repo, con la
  cronologia. Richiede una chiave GitHub usata dal browser.
  - **B1. Chiave cifrata nel sito, sbloccata da password (scelta).**
  - B2. Ognuno incolla la chiave: più sicura, più scomoda.
- C. Modifica diretta di un foglio Google: nessuna paginetta.

## Rischio accettato
L'autore ha scelto una password semplice. Il file con la chiave cifrata è
pubblico: una password semplice si può trovare per tentativi con un programma.
Chi la trova può riscrivere **qualunque file del sito**, non solo i link (anche
una finta pagina di accesso). Rimedio: annullare la chiave dall'account GitHub,
ripristinare dalla cronologia, creare chiave e password nuove.

## Design

### File
- `links.js`: `window.SITE_DATA = { ...JSON valido... };` con le quattro
  sezioni. È l'unico file che il salvataggio dei link riscrive.
- `index.html`: perde il blocco `SITE_DATA`, carica `links.js` evitando la
  cache, ricontrolla ogni 5 minuti, tiene l'ultima copia buona in
  `localStorage` e la usa se il file non si carica o non è valido.
- `modifica.html`: la paginetta, stile e temi come il portale (`DESIGN.md`).
- `chiave.json`: chiave cifrata (AES-GCM, chiave derivata con PBKDF2-SHA256,
  600.000 iterazioni, sale e IV casuali).

### Modificare
1. La paginetta chiede la password e sblocca la chiave.
2. Legge `links.js` aggiornato tramite l'API di GitHub (non dalla cache).
3. Mostra schede per sezione, una riga per link, con ↑ ↓, titolo, URL, elimina.
4. "Salva per tutti" controlla che titoli non siano vuoti e che gli URL inizino
   con `http://` o `https://`, poi crea un commit.
5. Conferma: "Salvato. Sulle postazioni compare entro qualche minuto."

### Errori
- Password errata: messaggio, nessun salvataggio.
- Qualcun altro ha salvato nel frattempo: avviso e ricarica, senza sovrascrivere.
- Chiave scaduta o annullata: messaggio che rimanda alle istruzioni.
- GitHub irraggiungibile: le modifiche restano sullo schermo, si può riprovare.
- Uscita con modifiche non salvate: richiesta di conferma.

### Chiave e password
La sezione "Configura chiave" di `modifica.html` accetta una chiave GitHub e una
password nuova, cifra nel browser e salva `chiave.json`. Serve alla prima
installazione e per ogni rinnovo, senza codice. La chiave è di tipo
*fine-grained*, limitata a questo repo, permesso *Contents: read and write*,
con la scadenza più lunga consentita. La incolla l'autore: non va in chat né
nel repo in chiaro.

### Passaggio di consegne
`docs/guida-modifica-link.md`: modificare i link, rinnovare la chiave, tornare a
una versione precedente. La chiave dipende dall'account GitHub dell'autore:
prima di lasciare, nominare un collaboratore o trasferire il repo, e chiarire
chi rinnova il dominio `secronius.it`. Dopo un trasferimento vanno aggiornati
nome del repo nella paginetta e chiave.

## Lasciato a chi costruisce
Disposizione delle righe, testi dei messaggi, organizzazione dei test
(sul modello di `test/`, con GitHub simulato). Aggiornare `README.md` e
`PRODUCT.md` (i link non stanno più in `index.html`).
