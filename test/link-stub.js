// Server di prova: serve i file del repo e simula l'API Contents di GitHub (stato in memoria).
//   node test/link-stub.js   → http://127.0.0.1:8098
//   /__reset            stato iniziale (links.js del repo, nessuna chiave)
//   /__links?rotto=1    links.js illeggibile
//   /__api?stato=N      l'API risponde N alle scritture (0 = normale)
//   /__esterno          qualcun altro ha salvato links.js (cambia la sha)
//   /__put              numero di PUT ricevute
//   /__persa            la prossima scrittura riesce ma la risposta si perde
//   /__manca            links.js non esiste più per l'API
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = process.env.PORT || 8098;
const ROOT = path.join(__dirname, "..");
const BASE = `http://127.0.0.1:${PORT}`;
let file, put, stato, rotto, persa, manca, seq = 0;
const nuovo = (testo) => ({ testo, sha: "s" + ++seq });
function reset() {
  file = { "links.js": nuovo(fs.readFileSync(path.join(ROOT, "links.js"), "utf8")) };
  put = 0; stato = 0; rotto = false; persa = false; manca = false;
}
reset();
const TIPI = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".png": "image/png" };

http.createServer((req, res) => {
  const url = new URL(req.url, BASE);
  const manda = (s, corpo, tipo = "application/json") => { res.writeHead(s, { "Content-Type": tipo, "Cache-Control": "no-store" }); res.end(corpo); };
  const p = url.pathname;
  if (p === "/__reset") { reset(); return manda(200, "ok"); }
  if (p === "/__links") { rotto = url.searchParams.get("rotto") === "1"; return manda(200, "ok"); }
  if (p === "/__api") { stato = +url.searchParams.get("stato") || 0; return manda(200, "ok"); }
  if (p === "/__esterno") { file["links.js"] = nuovo(file["links.js"].testo); return manda(200, "ok"); }
  if (p === "/__persa") { persa = true; return manda(200, "ok"); }
  if (p === "/__manca") { manca = true; return manda(200, "ok"); }
  if (p === "/__put") return manda(200, String(put));
  const m = p.match(/^\/repos\/Fareyus\/esculapio\/contents\/(.+)$/);
  if (m) {
    const nome = m[1], f = manca && m[1] === "links.js" ? null : file[nome];
    if (req.method === "GET") return f ? manda(200, JSON.stringify({ sha: f.sha, content: Buffer.from(f.testo).toString("base64") })) : manda(404, "{}");
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      put++;
      setTimeout(() => { // un po' di ritardo, come la rete vera
        if (stato) return manda(stato, "{}");
        const j = JSON.parse(body);
        if (file[nome] && j.sha !== file[nome].sha) return manda(409, "{}");
        file[nome] = nuovo(Buffer.from(j.content, "base64").toString("utf8"));
        if (persa) { persa = false; return manda(502, "{}"); } // come un proxy che scade
        manda(200, JSON.stringify({ content: { sha: file[nome].sha } }));
      }, 300);
    });
    return;
  }
  const nome = p === "/" ? "index.html" : path.normalize(p).replace(/^[/\\]+/, "");
  if (nome === "links.js" && rotto) return manda(200, "window.SITE_DATA = {", TIPI[".js"]);
  if (file[nome]) return manda(200, file[nome].testo, TIPI[path.extname(nome)]);
  if (nome === "chiave.json") return manda(404, "404", "text/plain");
  const vero = path.join(ROOT, nome);
  if (!vero.startsWith(ROOT) || !fs.existsSync(vero) || !fs.statSync(vero).isFile()) return manda(404, "404", "text/plain");
  let corpo = fs.readFileSync(vero);
  if (nome.endsWith(".html")) corpo = corpo.toString()
    .replace(/const FLEET_API = "[^"]*";/, 'const FLEET_API = "";')
    .replace('const API = "https://api.github.com";', `const API = "${BASE}";`);
  manda(200, corpo, TIPI[path.extname(nome)] || "application/octet-stream");
}).listen(PORT, "127.0.0.1", () => console.log("stub su " + BASE));
