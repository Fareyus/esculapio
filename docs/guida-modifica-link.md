# Guida: modificare i link di EsculapioNET

## Cambiare un link

1. Apri il portale e in fondo alla pagina premi **Modifica link**
   (oppure vai su <https://esculapio.secronius.it/modifica.html>).
2. Scrivi la password e premi **Entra**.
3. Scegli la sezione (Comune, Trasporti Urgenti, Emergenza Sanitaria, Archivio).
4. Cambia titolo o indirizzo. Con **↑ ↓** sposti il link, con il menu sotto la riga
   lo mandi in un'altra sezione, con **+ aggiungi link** ne crei uno.
5. Premi **Salva per tutti**. Sulle postazioni la modifica compare entro qualche minuto
   (ricaricando la pagina di solito prima).

L'indirizzo va copiato intero, compreso `https://`.

**Se una postazione non mostra la modifica** dopo qualche minuto, ricarica la pagina del
portale (tasto F5).

## La chiave di GitHub (prima volta, o quando smette di funzionare)

La paginetta salva usando una "chiave" dell'account GitHub che possiede il sito.

1. Entra in GitHub con quell'account.
2. Foto del profilo → **Settings** → **Developer settings** → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**.
3. Compila:
   - **Token name:** `modifica link`
   - **Expiration:** *No expiration* (oppure la scadenza più lunga proposta)
   - **Repository access:** *Only select repositories* → `esculapio`
   - **Permissions** → Repository permissions → **Contents:** *Read and write*
4. Premi **Generate token** e copia la chiave (si vede una volta sola).
5. Apri la paginetta → **Configura chiave**, incolla la chiave, scegli la password
   (almeno 4 caratteri), premi **Salva chiave**.

Se il browser propone di **memorizzare** la chiave, rispondi di no.
Non mandare la chiave per mail o in chat. GitHub elimina le chiavi inutilizzate da un anno.

**Messaggio "La chiave non è più valida":** è scaduta o è stata cancellata. Rifai i passi qui sopra.

**Password dimenticata:** non si recupera. Rifai i passi qui sopra con una password nuova.

## Se qualcuno ha scoperto la password

Chi ha la password può cambiare tutto il sito. Cambiare solo la password **non basta**:
la vecchia chiave cifrata resta nella cronologia.

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens →
   **Delete** accanto alla chiave.
2. Controlla la cronologia del repository (<https://github.com/Fareyus/esculapio/commits/main>)
   e annulla le modifiche che non riconosci, in qualsiasi file.
3. Crea una chiave nuova e una password nuova.

## Tornare ai link di prima

1. Su GitHub apri `links.js` → **History** e scegli la versione buona.
2. Apri il file in quella versione, copia tutto il contenuto.
3. Torna a `links.js` attuale → matita (**Edit**) → sostituisci tutto → **Commit changes**.

## Passaggio di consegne (da fare prima di lasciare)

- **Il sito (GitHub).** La chiave descritta sopra la può creare solo chi **possiede** il
  repository: un semplice collaboratore non può. La strada più pulita è trasferire il
  repository all'account di chi subentra, o a un'organizzazione della centrale
  (repository → Settings → *Transfer ownership*). Dopo il trasferimento:
  - in `modifica.html` cambiare la riga `const REPO = "Fareyus/esculapio";` col nuovo nome;
  - in repository → Settings → *Pages* controllare che il sito sia pubblicato e che il
    dominio sia ancora `esculapio.secronius.it`;
  - creare una chiave nuova dal nuovo account.
- **Il dominio** `secronius.it`: chi lo rinnova? Se scade, il portale non si raggiunge più
  a quell'indirizzo.
- **Il contatore mezzi** vive in un foglio Google con il suo script: va condiviso o
  trasferito a parte (vedi `contatore-mezzi-setup.md`).
- **La password** della paginetta: comunicarla a voce a chi deve modificare i link.

## Per chi tocca il codice: prove

```bash
node --test test/link-core.test.js test/modifica-core.test.js
node test/link-stub.js                      # simula GitHub su http://127.0.0.1:8098
google-chrome --headless=new --remote-debugging-port=9222 about:blank &
ALTEZZA=981 node test/link-ui-check.js /percorso/screenshot
```
