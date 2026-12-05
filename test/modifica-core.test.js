const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../modifica-core.js");

const risposta = (status, corpo = {}, headers = {}) => new Response(JSON.stringify(corpo), { status, headers });
const gh = (status, headers) => M.client({ token: "t", repo: "o/r", ramo: "main", api: "https://x", fetch: async () => risposta(status, {}, headers) });

test("cifra e decifra, anche con accenti e spazio finale", async () => {
  const k = await M.cifra("token-finto", "città");
  assert.equal(k.iterazioni, 600000);
  assert.ok(!JSON.stringify(k).includes("token-finto"));
  assert.equal(await M.decifra(k, "città "), "token-finto");
  await assert.rejects(M.decifra(k, "sbagliata"), { tipo: "password" });
});
test("sale e IV cambiano ogni volta", async () => {
  const a = await M.cifra("t", "pass"), b = await M.cifra("t", "pass");
  assert.notEqual(a.sale, b.sale); assert.notEqual(a.iv, b.iv);
});
test("leggi e scrivi conservano gli accenti", async () => {
  const chiamate = [];
  const c = M.client({ token: "t", repo: "o/r", ramo: "main", api: "https://x", fetch: async (url, opz = {}) => {
    chiamate.push({ url, opz });
    return opz.method === "PUT"
      ? risposta(200, { content: { sha: "s2" } })
      : risposta(200, { sha: "s1", content: Buffer.from("à 🚑").toString("base64").replace(/(.{4})/g, "$1\n") });
  } });
  assert.deepEqual(await c.leggi("links.js"), { testo: "à 🚑", sha: "s1" });
  assert.deepEqual(await c.scrivi("links.js", "è 🚑", "s1", "msg"), { sha: "s2" });
  assert.equal(chiamate[0].url, "https://x/repos/o/r/contents/links.js?ref=main");
  assert.equal(chiamate[0].opz.cache, "no-store");
  const corpo = JSON.parse(chiamate[1].opz.body);
  assert.equal(Buffer.from(corpo.content, "base64").toString(), "è 🚑");
  assert.equal(corpo.sha, "s1"); assert.equal(corpo.branch, "main"); assert.equal(corpo.message, "msg");
  assert.equal(chiamate[1].opz.headers.Authorization, "Bearer t");
});
test("senza token non manda Authorization", async () => {
  let h;
  const c = M.client({ token: null, repo: "o/r", ramo: "main", api: "https://x", fetch: async (u, o) => { h = o.headers; return risposta(404); } });
  await c.leggi("a");
  assert.equal(h.Authorization, undefined);
});
for (const [stato, tipo] of [[401, "chiave"], [403, "chiave"], [404, "chiave"], [409, "conflitto"], [422, "conflitto"], [500, "altro"]])
  test(`scrivi: ${stato} → ${tipo}`, async () => { await assert.rejects(gh(stato).scrivi("links.js", "x", "s", "m"), { tipo }); });
test("403 per troppe richieste → altro", async () => {
  await assert.rejects(gh(403, { "x-ratelimit-remaining": "0" }).leggi("a"), { tipo: "altro" });
});
test("leggi: 404 → null", async () => assert.equal(await gh(404).leggi("chiave.json"), null));
test("fetch che fallisce → rete", async () => {
  const c = M.client({ token: "t", repo: "o/r", ramo: "main", api: "https://x", fetch: async () => { throw new TypeError("giù"); } });
  await assert.rejects(c.leggi("a"), { tipo: "rete" });
});
test("operazioni sulle righe", () => {
  const d = { comune: [{ label: "A" }, { label: "B" }], urgenti: [{ label: "C" }], emergenza: [], archivio: [] };
  const n = (x, s = "comune") => x[s].map((l) => l.label).join("");
  assert.equal(n(M.sposta(d, "comune", 1, -1)), "BA");
  assert.equal(n(M.sposta(d, "comune", 0, -1)), "AB");
  assert.equal(n(M.cambiaSezione(d, "comune", 0, "urgenti"), "urgenti"), "CA");
  assert.equal(n(M.elimina(d, "comune", 0)), "B");
  assert.equal(M.aggiungi(d, "archivio").archivio.length, 1);
  assert.equal(n(d), "AB");
});
