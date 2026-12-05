/* Logica della paginetta di modifica: chiave cifrata, API di GitHub, operazioni sulle righe. */
(function (g) {
  "use strict";
  const ITERAZIONI = 600000;
  const enc = new TextEncoder(), dec = new TextDecoder();

  class Errore extends Error {
    constructor(tipo, messaggio) { super(messaggio || tipo); this.tipo = tipo; }
  }

  const b64 = (byte) => { let s = ""; new Uint8Array(byte).forEach((b) => (s += String.fromCharCode(b))); return btoa(s); };
  const daB64 = (s) => Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0));

  async function derivata(password, sale, iterazioni, uso) {
    const base = await crypto.subtle.importKey("raw", enc.encode(password.trim().normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sale, iterations: iterazioni }, base,
      { name: "AES-GCM", length: 256 }, false, [uso]);
  }

  async function cifra(token, password) {
    const sale = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const k = await derivata(password, sale, ITERAZIONI, "encrypt");
    const dati = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, enc.encode(token));
    return { v: 1, iterazioni: ITERAZIONI, sale: b64(sale), iv: b64(iv), dati: b64(dati) };
  }

  async function decifra(chiave, password) {
    try {
      const k = await derivata(password, daB64(chiave.sale), chiave.iterazioni, "decrypt");
      return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: daB64(chiave.iv) }, k, daB64(chiave.dati)));
    } catch (e) {
      throw new Errore("password");
    }
  }

  function client({ token, repo, ramo, api, fetch: f }) {
    const chiama = f || ((...a) => fetch(...a));
    const indirizzo = (path) => `${api}/repos/${repo}/contents/${path}`;

    async function richiesta(url, opz) {
      const headers = { Accept: "application/vnd.github+json" };
      if (token) headers.Authorization = "Bearer " + token;
      try { return await chiama(url, { ...opz, headers, cache: "no-store" }); }
      catch (e) { throw new Errore("rete"); }
    }
    function errore(r) {
      if (r.status === 403 && r.headers.get("x-ratelimit-remaining") === "0") return new Errore("altro");
      if ([401, 403, 404].includes(r.status)) return new Errore("chiave");
      if ([409, 422].includes(r.status)) return new Errore("conflitto");
      return new Errore("altro", "GitHub ha risposto " + r.status);
    }
    async function corpo(r) {
      try { return await r.json(); } catch (e) { throw new Errore("altro"); }
    }

    return {
      async leggi(path) {
        const r = await richiesta(`${indirizzo(path)}?ref=${ramo}`, {});
        if (r.status === 404) return null;
        if (!r.ok) throw errore(r);
        const j = await corpo(r);
        return { testo: dec.decode(daB64(j.content)), sha: j.sha };
      },
      async scrivi(path, testo, sha, messaggio) {
        const body = { message: messaggio, content: b64(enc.encode(testo)), branch: ramo };
        if (sha) body.sha = sha;
        const r = await richiesta(indirizzo(path), { method: "PUT", body: JSON.stringify(body) });
        if (!r.ok) throw errore(r);
        return { sha: (await corpo(r)).content.sha };
      },
    };
  }

  const copia = (d) => JSON.parse(JSON.stringify(d));
  function sposta(dati, sez, i, delta) {
    const d = copia(dati), j = i + delta;
    if (j >= 0 && j < d[sez].length) [d[sez][i], d[sez][j]] = [d[sez][j], d[sez][i]];
    return d;
  }
  function cambiaSezione(dati, sez, i, nuova) {
    const d = copia(dati);
    if (nuova !== sez) d[nuova].push(...d[sez].splice(i, 1));
    return d;
  }
  function aggiungi(dati, sez) { const d = copia(dati); d[sez].push({ label: "", url: "" }); return d; }
  function elimina(dati, sez, i) { const d = copia(dati); d[sez].splice(i, 1); return d; }

  const mod = { Errore, cifra, decifra, client, sposta, cambiaSezione, aggiungi, elimina };
  if (typeof module !== "undefined" && module.exports) module.exports = mod;
  else g.ModificaCore = mod;
})(this);
