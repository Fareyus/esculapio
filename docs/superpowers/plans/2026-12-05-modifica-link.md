# Paginetta di modifica dei link — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cambiare ordine, titoli e URL dei link da una paginetta protetta da password che salva su GitHub.

**Architecture:** I link passano da `index.html` a `links.js`. `modifica.html` sblocca con la password una chiave GitHub cifrata (`chiave.json`) e riscrive `links.js` con l'API Contents. La logica sta in due script senza dipendenze, provabili in Node.

**Tech Stack:** HTML/CSS/JS vanilla, WebCrypto, GitHub REST API; test con `node:test` e Chrome headless in Docker.

**Spec:** `docs/superpowers/specs/2026-12-05-modifica-link-design.md`

## Global Constraints

- Nessuna dipendenza esterna, nessun build. Sito statico su GitHub Pages.
- Repo `Fareyus/esculapio`, ramo `main`.
- Sezioni fisse: `comune`, `urgenti`, `emergenza`, `archivio`.
- Cifratura: AES-GCM, PBKDF2-SHA256, 600.000 iterazioni, sale (16 byte) e IV (12 byte) casuali.
- Password semplice ammessa: minimo 4 caratteri, nessuna regola di complessità.
- La chiave GitHub non compare mai in chiaro nel repo, nei test, in `localStorage` o nei log.
- Testi in italiano. Stile e temi di `DESIGN.md` (teal unico accento, niente bordi laterali >1px).
- Il portale non guadagna righe in altezza: il link "Modifica link" sostituisce la frase su `SITE_DATA` nel piè di pagina.
- Titoli e URL si inseriscono nel DOM con `textContent`/proprietà, mai con `innerHTML`.

Comandi di test (dalla radice del repo):

```bash
NODE='docker run --rm --network host -v '"$PWD"':/w -w /w node:22-alpine node'
$NODE --test test/link-core.test.js test/modifica-core.test.js
docker run -d --rm --network host --name esc-chrome ghcr.io/karakeep-app/karakeep-chrome:release
```

## Review Focus

1. Password con accenti, o con uno spazio finale aggiunto dalla tastiera: deve sbloccare (Task 2).
2. Titoli con virgolette, `\`, `</script>`, emoji: si salvano e si rivedono identici (Task 1).
3. URL incollato con spazi attorno, senza `https://`, o `javascript:`: gli spazi si tolgono, gli altri si rifiutano indicando quale link (Task 1).
4. Doppio click su "Salva per tutti": un solo salvataggio (Task 4).
5. Due salvataggi di fila nella stessa sessione: il secondo non deve dare un falso "qualcun altro ha salvato" (Task 4).

---

### Task 1: Dati dei link in `links.js`

**Files:**
- Create: `link-core.js`, `links.js`, `test/link-core.test.js`
- Read: `index.html` (blocco `const SITE_DATA`)

**Interfaces — Produces** (globale `LinkCore` nel browser, `module.exports` in Node):
- `SEZIONI: ["comune","urgenti","emergenza","archivio"]`
- `pulisci(dati) -> dati`: copia con `label` e `url` senza spazi attorno; `intranet`/`dashboard` presenti solo se `true`.
- `valida(dati) -> string[]`: errori in italiano, vuoto se valido.
- `serializza(dati) -> string`: commento di intestazione + `window.SITE_DATA = <JSON indentato di 2>;\n`
- `analizza(testo) -> dati`: legge il JSON dopo `window.SITE_DATA =` senza `eval`; lancia `Error` se illeggibile o non valido.

- [ ] **Step 1:** `git pull` (l'utente modifica i link dal web), poi `git switch -c modifica-link`.
- [ ] **Step 2: Test che falliscono**

```js
const base = () => ({ comune:[{label:"A",url:"https://a.it/"}], urgenti:[], emergenza:[], archivio:[] });
test("andata e ritorno con caratteri difficili", () => {
  const d = base(); d.comune[0].label = 'x "y" \\ </script> 🚑 à';
  assert.deepStrictEqual(C.analizza(C.serializza(d)), d);
  const w = {}; new Function("window", C.serializza(d))(w);
  assert.deepStrictEqual(w.SITE_DATA, d);
});
test("pulisci toglie spazi e flag falsi", () => {
  const d = base(); d.comune[0] = {label:" A ", url:" https://a.it/ ", intranet:false, dashboard:true};
  assert.deepStrictEqual(C.pulisci(d).comune[0], {label:"A", url:"https://a.it/", dashboard:true});
});
for (const url of ["www.a.it", "javascript:alert(1)", "", "https://a b"]) test("rifiuta " + url, () => {
  const d = base(); d.comune[0].url = url;
  assert.match(C.valida(d).join(), /Comune.*A/);
});
test("rifiuta titolo vuoto, sezione mancante, portale senza link", () => {
  const t = base(); t.comune[0].label = "  "; assert.ok(C.valida(t).length);
  const s = base(); delete s.archivio; assert.ok(C.valida(s).length);
  assert.ok(C.valida({comune:[],urgenti:[],emergenza:[],archivio:[]}).length);
  assert.ok(C.valida(null).length);
});
test("analizza rifiuta testo rotto", () => assert.throws(() => C.analizza("window.SITE_DATA = {")));
test("links.js del repo è valido", () => {
  const d = C.analizza(fs.readFileSync("links.js","utf8"));
  assert.deepStrictEqual(C.valida(d), []);
});
```

- [ ] **Step 3:** Eseguire i test: FAIL (modulo mancante).
- [ ] **Step 4:** Scrivere `link-core.js`. URL valido: `/^https?:\/\/\S+$/i`. Ogni errore cita il nome della sezione (Comune, Trasporti Urgenti, Emergenza Sanitaria, Archivio) e il titolo, o la posizione se il titolo è vuoto. L'intestazione di `links.js` dice di usare `modifica.html`, che il contenuto deve restare JSON valido, e non contiene la stringa `window.SITE_DATA`.
- [ ] **Step 5:** Generare `links.js` dal blocco `SITE_DATA` attuale di `index.html` con uno script temporaneo nello scratchpad (estrarre l'oggetto, valutarlo, `serializza`). Verificare con `deepStrictEqual` contro l'oggetto estratto e stampare il numero di link per sezione.
- [ ] **Step 6:** Test: PASS. Commit `feat: link in links.js con validazione`.

### Task 2: Chiave, GitHub e operazioni sulle righe

**Files:**
- Create: `modifica-core.js`, `test/modifica-core.test.js`

**Interfaces — Consumes:** `LinkCore.SEZIONI`. **Produces** (globale `ModificaCore` / `module.exports`):
- `cifra(token, password) -> Promise<{v:1, iterazioni:600000, sale, iv, dati}>` (base64)
- `decifra(chiave, password) -> Promise<token>`; password errata → `Errore` con `tipo:"password"`. In entrambe la password è `trim()` + `normalize("NFC")`.
- `client({token, repo, ramo, api, fetch}) -> { leggi(path) -> Promise<{testo, sha}|null>, scrivi(path, testo, sha|null, messaggio) -> Promise<{sha}> }`. `token` può essere `null` per leggere.
- `Errore.tipo`: `"password" | "chiave" | "conflitto" | "rete" | "altro"`
- `sposta(dati, sez, i, delta)`, `cambiaSezione(dati, sez, i, nuova)` (in fondo alla nuova), `aggiungi(dati, sez)` (riga vuota in fondo), `elimina(dati, sez, i)`: ognuna restituisce una copia.

- [ ] **Step 1: Test che falliscono**

```js
test("cifra e decifra, anche con accenti e spazio finale", async () => {
  const k = await M.cifra("token-finto", "città");
  assert.equal(k.iterazioni, 600000);
  assert.ok(!JSON.stringify(k).includes("token-finto"));
  assert.equal(await M.decifra(k, "città "), "token-finto");
  await assert.rejects(M.decifra(k, "sbagliata"), { tipo: "password" });
});
test("leggi e scrivi conservano gli accenti", async () => { /* fetch finto: GET restituisce base64 UTF-8 di "à 🚑";
  PUT deve ricevere content = base64 UTF-8, sha, branch "main", header Authorization "Bearer t" */ });
for (const [stato, tipo] of [[401,"chiave"],[403,"chiave"],[404,"chiave"],[409,"conflitto"],[422,"conflitto"],[500,"altro"]])
  test(`scrivi: ${stato} → ${tipo}`, async () => { await assert.rejects(gh(stato).scrivi("links.js","x","s","m"), { tipo }); });
test("leggi: 404 → null", async () => assert.equal(await gh(404).leggi("chiave.json"), null));
test("fetch che fallisce → rete", async () => { /* fetch che lancia TypeError → rejects {tipo:"rete"} */ });
test("operazioni sulle righe", () => {
  const d = {comune:[{label:"A"},{label:"B"}], urgenti:[{label:"C"}], emergenza:[], archivio:[]};
  const n = (x, s="comune") => x[s].map(l => l.label).join("");
  assert.equal(n(M.sposta(d,"comune",1,-1)), "BA");
  assert.equal(n(M.sposta(d,"comune",0,-1)), "AB");
  assert.equal(n(M.cambiaSezione(d,"comune",0,"urgenti"),"urgenti"), "CA");
  assert.equal(n(M.elimina(d,"comune",0)), "B");
  assert.equal(M.aggiungi(d,"archivio").archivio.length, 1);
  assert.equal(n(d), "AB");
});
```

`gh(stato)` è un aiuto del test: `client` con `fetch` che risponde con quello stato e corpo `{}`. I due test descritti a commento vanno scritti per esteso con quelle asserzioni.

- [ ] **Step 2:** Eseguire: FAIL.
- [ ] **Step 3:** Scrivere `modifica-core.js`. Endpoint `{api}/repos/{repo}/contents/{path}` (`?ref={ramo}` in lettura, `cache:"no-store"`). Un 403 con `x-ratelimit-remaining: 0` è `"altro"`.
- [ ] **Step 4:** Test: PASS. Commit `feat: chiave cifrata e client GitHub`.

### Task 3: Il portale legge `links.js`

**Files:**
- Modify: `index.html` (blocco `SITE_DATA`, sezione render, `footer`)
- Create: `test/link-stub.js`, `test/link-ui-check.js`

**Interfaces — Consumes:** `LinkCore.analizza/valida`, `links.js`. **Produces:** `test/link-stub.js` su `http://127.0.0.1:8098`: serve i file del repo (con `FLEET_API` svuotata e `const API = "https://api.github.com"` riscritta verso lo stub), simula `/repos/Fareyus/esculapio/contents/<path>` (GET/PUT in memoria, sha che cambia a ogni scrittura, 409 se sha vecchia), e offre `/__reset`, `/__links?rotto=1`, `/__api?stato=<n>`, `/__esterno` (cambia la sha di `links.js`), `/__put` (numero di PUT ricevute). Ciò che è scritto con PUT è anche quello servito come file.

- [ ] **Step 1: Controlli che falliscono** in `test/link-ui-check.js` (stile di `fleet-ui-check.js`):
  - il numero di tile per sezione coincide con `links.js`, e i contatori `·N` anche;
  - dopo una PUT allo stub, richiamando `ricaricaLink()` compare il nuovo titolo, senza ricaricare la pagina;
  - con una ricerca attiva, dopo `ricaricaLink()` il filtro resta applicato;
  - con `/__links?rotto=1`, ricaricando la pagina restano i link dell'ultima copia buona;
  - rotto e `localStorage` vuoto: messaggio "Link non disponibili", countdown ancora attivi, nessuna eccezione;
  - a 1366×768 l'altezza del documento non supera quella misurata prima della modifica;
  - nel piè di pagina c'è `a[href="modifica.html"]` e non compare `SITE_DATA`.
- [ ] **Step 2:** Misurare l'altezza di riferimento, avviare stub e Chrome, eseguire: FAIL.
- [ ] **Step 3:** In `index.html`: caricare `link-core.js` e `links.js` con tag `<script>` (così funziona anche aperto in locale). All'avvio usare `window.SITE_DATA` se valido, altrimenti `localStorage["esc-links"]`. Funzione `async ricaricaLink()`: `fetch("links.js?t="+Date.now(), {cache:"no-store"})`, `analizza`, salva la copia, ridisegna solo se cambiato (svuota griglie, aggiorna contatori, riapplica la ricerca); errori ignorati. Chiamarla all'avvio e ogni 5 minuti. Aggiornare il piè di pagina.
- [ ] **Step 4:** Controlli: PASS, compreso `fleet-ui-check.js` (28 controlli, vedi `docs/contatore-mezzi-setup.md`). Commit `feat: il portale carica i link da links.js`.

### Task 4: La paginetta `modifica.html`

**Files:**
- Create: `modifica.html`
- Modify: `test/link-ui-check.js`

**Interfaces — Consumes:** `LinkCore`, `ModificaCore`, stub del Task 3. Costanti nella pagina: `API`, `REPO="Fareyus/esculapio"`, `RAMO="main"`. Id: `#password`, `#entra`, `#schede` (pulsanti `data-sez`), `#righe` (`.riga` con `.r-su .r-giu .r-titolo .r-url .r-sez .r-lan .r-dash .r-elimina`), `#aggiungi`, `#annulla`, `#salva`, `#stato`, `#configura` (`#token`, `#pw1`, `#pw2`, `#salva-chiave`).

- [ ] **Step 1: Controlli che falliscono**
  - senza `chiave.json`: si apre "Configura chiave"; password diverse o sotto i 4 caratteri rifiutate; con dati validi nasce `chiave.json`, che non contiene il token in chiaro;
  - password errata: "Password errata", nessuna riga;
  - password giusta: righe uguali a `links.js`;
  - modifica titolo + ↓ + salva: `links.js` nello stub aggiornato, messaggio "Salvato. Sulle postazioni compare entro qualche minuto."; il portale mostra la modifica;
  - doppio click su salva: `/__put` cresce di 1;
  - secondo salvataggio di fila: riesce;
  - URL `www.a.it`: errore che cita il link, nessuna PUT;
  - `/__esterno` poi salva: avviso di modifica altrui con pulsante per ricaricare, nulla sovrascritto;
  - `/__api?stato=401`: "La chiave non è più valida" con rimando alla guida; `500`: le modifiche restano a schermo;
  - titolo `<b>x</b>` mostrato letterale;
  - con modifiche non salvate `beforeunload` è annullato (`defaultPrevented`);
  - a 390 px di larghezza nessuno scorrimento orizzontale.
- [ ] **Step 2:** Eseguire: FAIL.
- [ ] **Step 3:** Scrivere `modifica.html`: `noindex` come il portale; token di colore e tema (`esc-theme`) copiati da `index.html`; reindirizzare a `https:` se aperta in `http:` su host diverso da `localhost`/`127.0.0.1`. `chiave.json` e `links.js` si leggono con `client` senza token (copia fresca, non la cache di Pages); il token sbloccato resta solo in memoria. Salvataggio: `pulisci` → `valida` → `scrivi` con la sha letta, poi conservare la sha restituita; pulsante disabilitato mentre salva. Messaggio di commit: `link: modifica dalla paginetta`; per la chiave `link: aggiorna chiave`. "Configura chiave" è raggiungibile anche dalla schermata della password; a salvataggio riuscito svuota i campi. Eliminare chiede conferma. "Annulla" torna all'ultima versione letta.
- [ ] **Step 4:** Controlli: PASS; salvare due schermate (chiaro e scuro) nello scratchpad e guardarle. Commit `feat: paginetta per modificare i link`.

### Task 5: Guida per chi subentra

**Files:**
- Create: `docs/guida-modifica-link.md`
- Modify: `README.md` (sezione "Come aggiungere o modificare un link"), `PRODUCT.md` (vincolo "singolo file"), `modifica.html` (link alla guida su GitHub)

- [ ] **Step 1:** Guida in linguaggio non tecnico, con: modificare i link; creare la chiave (GitHub → Settings → Developer settings → Fine-grained tokens, solo repo `esculapio`, *Contents: Read and write*, scadenza più lunga consentita) e incollarla in "Configura chiave"; rinnovo; password sospetta (annullare la chiave su GitHub, controllare la cronologia, chiave e password nuove, perché la vecchia chiave cifrata resta nella cronologia); tornare a una versione precedente di `links.js`; passaggio di consegne (collaboratore o trasferimento del repo, aggiornare `REPO`, chi rinnova `secronius.it`, contatore mezzi su foglio Google). Verificare i nomi dei menu GitHub sulla documentazione attuale.
- [ ] **Step 2:** Aggiornare README e PRODUCT. `grep -rn "SITE_DATA" README.md PRODUCT.md index.html` non deve più indicare `index.html` come posto dei link.
- [ ] **Step 3:** Commit `docs: guida alla modifica dei link`.

### Task 6: Pubblicazione (con l'utente)

- [ ] **Step 1:** Eseguire tutti i test; `docker stop esc-chrome`.
- [ ] **Step 2:** `git fetch`; se su `main` è cambiato `SITE_DATA` dopo il Task 1, riportare le modifiche in `links.js` prima di unire.
- [ ] **Step 3:** Chiedere conferma, poi unire in `main` e `git push git@github-esculapio:Fareyus/esculapio.git main`.
- [ ] **Step 4:** L'utente crea la chiave su GitHub e la incolla in `https://esculapio.secronius.it/modifica.html` → "Configura chiave" (mai in chat).
- [ ] **Step 5:** Ricaricare una volta il portale su **ogni** postazione: la vecchia pagina rimasta aperta non si aggiorna da sola.
- [ ] **Step 6:** Dalla postazione della centrale: cambiare un titolo, salvare, verificare sul portale, rimetterlo. `git pull`.
