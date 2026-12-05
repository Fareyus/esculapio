/* Dati dei link: validazione e lettura/scrittura di links.js. Usato dal portale, da modifica.html e dai test. */
(function (g) {
  "use strict";
  const SEZIONI = ["comune", "urgenti", "emergenza", "archivio"];
  const NOMI = { comune: "Comune", urgenti: "Trasporti Urgenti", emergenza: "Emergenza Sanitaria", archivio: "Archivio" };
  const MARCA = "window.SITE_DATA =";
  const testo = (v) => (typeof v === "string" ? v.trim() : "");

  function pulisci(dati) {
    const out = {};
    SEZIONI.forEach((s) => {
      out[s] = ((dati && dati[s]) || []).map((l) => {
        const r = { label: testo(l.label), url: testo(l.url) };
        if (l.intranet === true) r.intranet = true;
        if (l.dashboard === true) r.dashboard = true;
        return r;
      });
    });
    return out;
  }

  function valida(dati) {
    if (!dati || typeof dati !== "object") return ["Elenco dei link illeggibile."];
    const errori = [];
    let totale = 0;
    SEZIONI.forEach((s) => {
      if (!Array.isArray(dati[s])) { errori.push(`${NOMI[s]}: sezione mancante.`); return; }
      dati[s].forEach((l, i) => {
        totale++;
        if (!l || typeof l !== "object") { errori.push(`${NOMI[s]}, riga ${i + 1}: riga illeggibile.`); return; }
        const titolo = testo(l.label);
        const chi = `${NOMI[s]}, ${titolo ? `“${titolo}”` : `riga ${i + 1}`}`;
        if (!titolo) errori.push(`${chi}: manca il titolo.`);
        if (!/^https?:\/\/\S+$/i.test(testo(l.url))) errori.push(`${chi}: l'indirizzo deve iniziare con http:// o https:// e non avere spazi.`);
        ["intranet", "dashboard"].forEach((f) => {
          if (f in l && typeof l[f] !== "boolean") errori.push(`${chi}: valore non valido per ${f}.`);
        });
      });
    });
    if (!errori.length && !totale) errori.push("Non c'è nessun link: il portale resterebbe vuoto.");
    return errori;
  }

  function serializza(dati) {
    return "/* Link del portale EsculapioNET. Si modificano da modifica.html.\n" +
      "   A mano: il contenuto tra le parentesi graffe deve restare JSON valido. */\n" +
      MARCA + " " + JSON.stringify(dati, null, 2) + ";\n";
  }

  function analizza(sorgente) {
    const i = String(sorgente).indexOf(MARCA);
    if (i < 0) throw new Error("links.js illeggibile.");
    const dati = JSON.parse(String(sorgente).slice(i + MARCA.length).trim().replace(/;$/, ""));
    const errori = valida(dati);
    if (errori.length) throw new Error(errori.join(" "));
    return dati;
  }

  const api = { SEZIONI, NOMI, pulisci, valida, serializza, analizza };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else g.LinkCore = api;
})(this);
