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

(async () => {
  await portale();
  console.log(fails ? `${fails} controlli falliti` : "tutto ok");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
