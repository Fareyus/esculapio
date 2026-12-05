const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const C = require("../link-core.js");

const base = () => ({ comune: [{ label: "A", url: "https://a.it/" }], urgenti: [], emergenza: [], archivio: [] });

test("andata e ritorno con caratteri difficili", () => {
  const d = base(); d.comune[0].label = 'x "y" \\ </script> 🚑 à';
  assert.deepStrictEqual(C.analizza(C.serializza(d)), d);
  const w = {}; new Function("window", C.serializza(d))(w);
  assert.deepStrictEqual(w.SITE_DATA, d);
});
test("pulisci toglie spazi e flag falsi", () => {
  const d = base(); d.comune[0] = { label: " A ", url: " https://a.it/ ", intranet: false, dashboard: true };
  assert.deepStrictEqual(C.pulisci(d).comune[0], { label: "A", url: "https://a.it/", dashboard: true });
});
for (const url of ["www.a.it", "javascript:alert(1)", "", "https://a b"]) test("rifiuta " + url, () => {
  const d = base(); d.comune[0].url = url;
  assert.match(C.valida(d).join(), /Comune.*A/);
});
test("rifiuta titolo vuoto, sezione mancante, portale senza link", () => {
  const t = base(); t.comune[0].label = "  "; assert.ok(C.valida(t).length);
  const s = base(); delete s.archivio; assert.ok(C.valida(s).length);
  assert.ok(C.valida({ comune: [], urgenti: [], emergenza: [], archivio: [] }).length);
  assert.ok(C.valida(null).length);
  const r = base(); r.comune.push(null); assert.ok(C.valida(r).length);
});
test("analizza rifiuta testo rotto o non valido", () => {
  assert.throws(() => C.analizza("window.SITE_DATA = {"));
  assert.throws(() => C.analizza("niente"));
  assert.throws(() => C.analizza("window.SITE_DATA = {};"));
});
test("links.js del repo è valido", () => {
  const d = C.analizza(fs.readFileSync(path.join(__dirname, "..", "links.js"), "utf8"));
  assert.deepStrictEqual(C.valida(d), []);
});
