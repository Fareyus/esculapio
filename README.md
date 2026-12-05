# EsculapioNET — Portale link rapidi

Portale di link operativi per gli operatori della Centrale 118.
Disponibile su **[fareyus.github.io/esculapio](https://fareyus.github.io/esculapio)**.

## Funzionalità

- **Link rapidi** suddivisi in sezioni: Comune, Trasporti Urgenti, Emergenza Sanitaria, Archivio
- **Ricerca in tempo reale** (scorciatoia `\`) — filtra tutti i link istantaneamente
- **Ticker notizie** La Nazione Firenze/Prato — aggiornato automaticamente ogni 15 minuti
- **Orologio e data** in tempo reale nell'header
- **Countdown fine turno** per Ordinari ed Emergenza, unificato quando coincidono
- **Contatore servizi mezzi** — quanti servizi ha fatto ciascun mezzo, condiviso tra tutte le postazioni (foglio Google). Nome modificabile, − e +, reset con data/ora, aggiunta e rimozione mezzi. Foglio dati: [Contatore mezzi](https://docs.google.com/spreadsheets/d/16t4INNe1ZIKcmWGA-6kTOHFMRtllsQHwkkXR1OIqRhQ/edit?usp=sharing) · setup e manutenzione: [docs/contatore-mezzi-setup.md](docs/contatore-mezzi-setup.md)
- **Tema chiaro/scuro** con memoria locale (chiaro di default)
- **Badge intranet** sui link raggiungibili solo dalla rete interna 118

## Come aggiungere o modificare un link

In fondo al portale: **Modifica link** (`modifica.html`). Con la password si cambiano ordine,
titoli e indirizzi, e **Salva per tutti** pubblica la modifica. Istruzioni, chiave di GitHub,
ripristino e passaggio di consegne: [docs/guida-modifica-link.md](docs/guida-modifica-link.md).

I link stanno in `links.js` (JSON valido dopo `window.SITE_DATA =`).

## Struttura

```
index.html   # il portale — HTML, CSS e JS incorporati, zero dipendenze
links.js     # i link (li riscrive la paginetta)
modifica.html        # paginetta di modifica dei link
link-core.js         # validazione e lettura dei link
modifica-core.js     # chiave cifrata e salvataggio su GitHub
chiave.json          # chiave GitHub cifrata (creata da modifica.html)
logo.png     # logo EsculapioNET usato nell'header
favicon.png  # icona della scheda browser
robots.txt   # noindex — pagina a uso interno
LICENSE      # CC BY-NC-ND 4.0
apps-script/ # backend del contatore mezzi (Google Apps Script) + test
test/        # stub locale e controlli del riquadro mezzi, prototipi grafici
docs/        # spec di design, piani e guida di installazione
```

## Note tecniche

- **Ticker notizie:** usa tre proxy in cascata (rss2json → allorigins → corsproxy.io) per aggirare le restrizioni CORS sui feed RSS de La Nazione.
- **Link intranet:** raggiungibili solo dalla rete interna 118 (`intranet.118.asf.locale`, `172.19.19.x`, `192.168.x.x`).
- **Privacy:** pagina a uso interno — `robots.txt` con `noindex` più meta tag che escludono i crawler AI (GPTBot, ClaudeBot, Google-Extended, CCBot, ecc.).
- **Turni Ordinari:** Mattina 06:50–14:00 · Pomeriggio 14:00–20:00 · Notte 20:00–07:00
- **Turni Emergenza:** Mattina 07:00–13:00 · Pomeriggio 13:00–20:00 · Notte 20:00–07:00
