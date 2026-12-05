// Verifica end-to-end di portale e paginetta. Richiede: test/link-stub.js su :8098 e Chrome headless su :9222.
// Uso: node test/link-ui-check.js [dir-screenshot]
const { open } = require("./cdp");
const C = require("../link-core.js");
const U = "http://127.0.0.1:8098";
const OUT = process.argv[2] || "/out";
const ALTEZZA_PRIMA = +process.env.ALTEZZA || 0;
let fails = 0;
const check = (nome, ok, extra = "") => { console.log((ok ? "PASS " : "FAIL ") + nome + (ok ? "" : "  → " + extra)); if (!ok) fails++; };
const stub = (q) => fetch(U + q).then((r) => r.text());
const leggi = async () => C.analizza(await stub("/links.js"));
async function scriviStub(modifica) {
  const j = await (await fetch(U + "/repos/Fareyus/esculapio/contents/links.js")).json();
  const d = C.analizza(Buffer.from(j.content, "base64").toString()); modifica(d);
  await fetch(U + "/repos/Fareyus/esculapio/contents/links.js", { method: "PUT", body: JSON.stringify({ sha: j.sha, content: Buffer.from(C.serializza(d)).toString("base64") }) });
}
const titoli = (p, s) => p.eval(`[...document.querySelectorAll('#links-${s} .tile .name')].map(e=>e.textContent)`);

async function portale() {
  await stub("/__reset");
  const p = await open(U + "/", 1366, 768);
  await p.eval("localStorage.clear(); location.reload()"); await p.wait(1500);
  const d = await leggi();
  for (const s of C.SEZIONI) check("portale: tile " + s, (await titoli(p, s)).length === d[s].length);
  for (const s of ["comune", "urgenti", "emergenza"]) check("portale: contatore " + s, (await p.eval(`document.getElementById('count-${s}').textContent`)) === "·" + d[s].length);
  const h = await p.eval("document.documentElement.scrollHeight");
  check(`portale: altezza ${h} non cresce (prima ${ALTEZZA_PRIMA})`, h <= ALTEZZA_PRIMA);
  check("portale: link Modifica nel piè di pagina", await p.eval(`!!document.querySelector('footer a[href="modifica.html"]') && !document.querySelector('footer').textContent.includes('SITE_DATA')`));

  await scriviStub((x) => (x.comune[0].label = "Titolo Nuovo"));
  await p.eval("ricaricaLink()"); await p.wait(300);
  check("portale: ricaricaLink mostra il nuovo titolo", (await titoli(p, "comune"))[0] === "Titolo Nuovo");
  await p.eval(`(()=>{const i=document.getElementById('search'); i.value='titolo nuovo'; i.dispatchEvent(new Event('input'))})()`);
  await scriviStub((x) => (x.comune[1].label = "Altro"));
  await p.eval("ricaricaLink()"); await p.wait(300);
  check("portale: la ricerca resta applicata", (await p.eval(`document.querySelectorAll('.tile:not(.hidden)').length`)) === 1);

  await stub("/__links?rotto=1");
  await p.eval("location.reload()"); await p.wait(1500);
  check("portale: file rotto → ultima copia buona", (await titoli(p, "comune"))[0] === "Titolo Nuovo", JSON.stringify(await titoli(p, "comune")));
  p.logs.length = 0;
  await p.eval("localStorage.clear(); location.reload()"); await p.wait(1500);
  check("portale: senza copia → 'Link non disponibili'", await p.eval(`document.body.innerText.includes('Link non disponibili')`));
  check("portale: i turni restano attivi", /\d\d:\d\d:\d\d/.test(await p.eval(`document.getElementById('cd-urg').textContent`)));
  check("portale: nessuna eccezione dal codice", !p.logs.some((l) => l.startsWith("EXC") && !l.includes("links.js") && !l.includes("SyntaxError: Unexpected end")), p.logs.join(" | "));
  await stub("/__links?rotto=0");
  await p.eval("ricaricaLink()"); await p.wait(300);
  check("portale: il messaggio sparisce quando il file torna buono", !(await p.eval(`document.body.innerText.includes('Link non disponibili')`)));
  await p.close();
}

const M = require("../modifica-core.js");
const TOKEN = "github_pat_finto_123";
const val = (p, sel, v, evento = "input") => p.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); e.value=${JSON.stringify(v)}; e.dispatchEvent(new Event(${JSON.stringify(evento)},{bubbles:true}))})()`);
const testo = (p, sel) => p.eval(`document.querySelector(${JSON.stringify(sel)}).textContent`);
const visibile = (p, sel) => p.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length>0})()`);
const nput = async () => +(await stub("/__put"));
const righe = (p) => p.eval(`[...document.querySelectorAll('#righe .riga .r-titolo')].map(e=>e.value)`);
async function attendi(p, expr, ms = 8000) { for (let t = 0; t < ms; t += 200) { if (await p.eval(expr)) return true; await p.wait(200); } return false; }
const stato = (p, re) => attendi(p, `${re}.test(document.getElementById('stato').textContent)`);
async function entra(p, pw) { await val(p, "#password", pw); await p.click("#entra"); }

async function paginetta() {
  await stub("/__reset");
  const p = await open(U + "/modifica.html", 1366, 768);
  await p.eval("localStorage.clear(); location.reload()"); await p.wait(1500);
  check("config: senza chiave si apre 'Configura chiave'", await visibile(p, "#configura"));
  const prova = async (a, b) => { await val(p, "#token", TOKEN); await val(p, "#pw1", a); await val(p, "#pw2", b); await p.click("#salva-chiave"); await p.wait(600); };
  await prova("abcd", "abce"); check("config: password diverse rifiutate", (await nput()) === 0);
  await prova("abc", "abc"); check("config: meno di 4 caratteri rifiutata", (await nput()) === 0);
  await prova("abcd", "abcd");
  await attendi(p, `!document.getElementById('token').value`);
  const k = await (await fetch(U + "/chiave.json")).text();
  check("config: chiave.json creato senza token in chiaro", k.includes('"dati"') && !k.includes(TOKEN) && !k.includes(Buffer.from(TOKEN).toString("base64")), k);
  check("config: token mai in localStorage", !(await p.eval("JSON.stringify(localStorage)")).includes(TOKEN));

  await p.eval("location.reload()"); await p.wait(1500);
  await entra(p, "sbagliata");
  check("accesso: password errata", await attendi(p, `/Password errata/.test(document.getElementById('stato-accesso').textContent)`));
  check("accesso: nessuna riga", (await righe(p)).length === 0);
  await entra(p, "abcd ");
  check("accesso: entra", await attendi(p, `document.querySelectorAll('#righe .riga').length>0`));
  let d = await leggi();
  check("accesso: righe uguali a links.js", JSON.stringify(await righe(p)) === JSON.stringify(d.comune.map((l) => l.label)));

  await p.eval("window.confirm=()=>true");
  await val(p, "#righe .riga .r-titolo", "<b>x</b>");
  check("modifiche: beforeunload annullato", await p.eval(`(()=>{const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented})()`));
  await p.click("#righe .riga .r-giu");
  check("righe: ↓ sposta", (await righe(p))[1] === "<b>x</b>");
  check("righe: titolo letterale, nessun HTML", (await p.eval(`document.querySelectorAll('#righe b').length`)) === 0);
  let n = await nput();
  await p.eval(`(()=>{const b=document.getElementById('salva'); b.click(); b.click()})()`);
  check("salva: messaggio", await stato(p, "/Salvato\\. Sulle postazioni compare entro qualche minuto\\./"), await testo(p, "#stato"));
  await p.wait(500);
  check("salva: doppio click = una sola PUT", (await nput()) === n + 1);
  check("salva: links.js aggiornato", (await leggi()).comune[1].label === "<b>x</b>");
  check("salva: dopo, beforeunload libero", !(await p.eval(`(()=>{const e=new Event('beforeunload',{cancelable:true}); window.dispatchEvent(e); return e.defaultPrevented})()`)));
  const q = await open(U + "/"); await q.wait(800);
  check("salva: il portale mostra la modifica", (await titoli(q, "comune"))[1] === "<b>x</b>"); await q.close();
  await p.send("Page.bringToFront");

  await val(p, "#righe .riga .r-titolo", "Secondo"); await p.click("#salva");
  await p.wait(900);
  check("salva: secondo salvataggio di fila", (await leggi()).comune[0].label === "Secondo", await testo(p, "#stato"));

  await p.click("#aggiungi"); d = await leggi();
  const ultima = "#righe .riga:last-child ";
  await val(p, ultima + ".r-titolo", "Nuovo"); await val(p, ultima + ".r-url", "www.a.it");
  n = await nput(); await p.click("#salva"); await p.wait(500);
  check("errori: url senza https cita il link", /Nuovo/.test(await testo(p, "#stato")) && (await nput()) === n, await testo(p, "#stato"));
  await val(p, ultima + ".r-url", " https://a.it/ ");
  await p.click(ultima + ".r-lan");
  await val(p, ultima + ".r-sez", "archivio", "change");
  check("righe: cambio sezione toglie la riga", (await righe(p)).length === d.comune.length);
  await p.click('#schede [data-sez="archivio"]');
  check("righe: la ritrovo in fondo all'archivio", (await righe(p)).at(-1) === "Nuovo");
  await p.click("#salva"); await p.wait(900);
  check("righe: salvata pulita con badge lan", JSON.stringify((await leggi()).archivio.at(-1)) === JSON.stringify({ label: "Nuovo", url: "https://a.it/", intranet: true }));
  await p.click(ultima + ".r-elimina");
  check("righe: elimina", (await righe(p)).at(-1) !== "Nuovo");
  await p.click("#annulla");
  check("righe: annulla ripristina", (await righe(p)).at(-1) === "Nuovo");

  await val(p, "#righe .riga .r-titolo", "Mio");
  await stub("/__esterno"); await p.click("#salva");
  check("errori: avviso di modifica altrui", await stato(p, "/[Qq]ualcun altro/"), await testo(p, "#stato"));
  check("errori: pulsante ricarica", await visibile(p, "#ricarica"));
  check("errori: nulla sovrascritto", (await leggi()).archivio[0].label !== "Mio");
  await p.click("#ricarica"); await p.wait(700);
  check("errori: ricarica rilegge", (await righe(p))[0] !== "Mio" && !(await visibile(p, "#ricarica")));

  await val(p, "#righe .riga .r-titolo", "Resta");
  await stub("/__api?stato=401"); await p.click("#salva");
  check("errori: chiave non valida", await stato(p, "/La chiave non è più valida/"), await testo(p, "#stato"));
  await stub("/__api?stato=500"); await p.click("#salva"); await p.wait(700);
  check("errori: con 500 le modifiche restano", (await righe(p))[0] === "Resta" && !(await p.eval(`document.getElementById('salva').disabled`)));
  await stub("/__api?stato=0");

  await p.click("#annulla");
  await val(p, "#righe .riga .r-titolo", "Persa");
  await stub("/__persa"); await p.click("#salva");
  check("risposta persa: avvisa della rete", await stato(p, "/riprova tra poco/"), await testo(p, "#stato"));
  await p.click("#salva");
  check("risposta persa: al nuovo tentativo risulta salvato", await stato(p, "/^Salvato/"), await testo(p, "#stato"));
  await val(p, "#righe .riga .r-titolo", "Dopo"); await p.click("#salva"); await p.wait(900);
  check("risposta persa: il salvataggio successivo funziona", (await leggi()).archivio[0].label === "Dopo", await testo(p, "#stato"));
  check("config: il campo chiave non è di tipo password", await p.eval(`(()=>{const t=document.getElementById('token'); return t.type==='text' && getComputedStyle(t).webkitTextSecurity==='disc'})()`));
  check("config: il nome utente per il browser non è la chiave", await p.eval(`(()=>{const f=[...document.querySelectorAll('#form-config input')]; const i=f.findIndex(e=>e.id==='pw1'); return f[i-1].autocomplete==='username' && f[i-1].value!==''})()`));
  await stub("/__manca"); await p.eval("location.reload()"); await p.wait(1500);
  await entra(p, "abcd");
  check("accesso: links.js mancante → messaggio giusto", await attendi(p, `/non si trova/.test(document.getElementById('stato-accesso').textContent)`), await testo(p, "#stato-accesso"));
  await stub("/__reset");

  await p.shot(OUT + "/modifica-chiaro.png");
  await p.click("#tema"); await p.shot(OUT + "/modifica-scuro.png"); await p.click("#tema");
  await p.viewport(390, 800); await p.wait(300);
  check("390 px: niente scorrimento orizzontale", await p.eval("document.documentElement.scrollWidth <= 390"), String(await p.eval("document.documentElement.scrollWidth")));
  await p.shot(OUT + "/modifica-390.png");
  check("paginetta: nessuna eccezione", !p.logs.some((l) => l.startsWith("EXC")), p.logs.join(" | "));
  await p.close();
}

(async () => {
  await portale();
  await paginetta();
  console.log(fails ? `${fails} controlli falliti` : "tutto ok");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
