// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, extname } from "node:path";
import { execFileSync } from "node:child_process";
import { createInterface } from "node:readline";
import { stripVTControlCharacters } from "node:util";

const root = resolve(__dirname, "../../..");
const directory = resolve(root, ".tmp/pages");
const port = Number(process.env.SITEMATH_PORT ?? 4173);
const host = "127.0.0.1:" + port;
const assets = new Map<string, Buffer>();
const mime: Record<string,string> = { ".svg":"image/svg+xml", ".png":"image/png", ".ico":"image/x-icon", ".webmanifest":"application/manifest+json", ".pdf":"application/pdf", ".zip":"application/zip", ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".wasm":"application/wasm", ".css":"text/css", ".json":"application/json" };
const cli = process.env.npm_execpath;
if (!cli) throw Error("Iniciar com npm run site:preview");
let running = false;

/** Serve só a seleção estática de arquivos regulares, inclusive durante o rebuild. */
function collect(path: string): void {
  for (const entry of readdirSync(resolve(directory, path), { withFileTypes: true })) {
    const file = path + entry.name;
    if (entry.isDirectory()) collect(file + "/");
    if (entry.isFile()) assets.set("/" + file, readFileSync(resolve(directory, file)));
  }
}
collect("");

/** A entrada local aceita apenas o comando fixo, sem argumentos, corpo ou parâmetros do navegador. */
createServer((req, res) => {
  const deny = (status: number) => { res.writeHead(status); res.end(); };
  if (req.headers.host !== host) return deny(403);
  if (req.method === "POST" && req.url === "/__suite") {
    if (req.headers.origin !== "http://" + host || req.headers["x-sitemath-suite"] !== "run" ||
        req.headers["transfer-encoding"] || req.headers["content-length"] !== "0") return deny(403);
    if (running) return deny(409);
    let revision: string;
    try {
      const git = (args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", timeout: 10000 }).trim();
      revision = git(["rev-parse", "HEAD"]) + (git(["status", "--porcelain"]) ? " + local changes" : "");
    } catch { return deny(503); }
    running = true;
    res.writeHead(200, { "Content-Type":"application/x-ndjson", "Cache-Control":"no-store" });
    res.write(JSON.stringify({ output: "npm run check:all · " + revision }) + "\n");
    const child = spawn(process.execPath, [cli, "run", "check:all"], { cwd:root, shell:false, windowsHide:true, stdio:["ignore","pipe","pipe"] });
    // O terminal local retém o log completo. A interface recebe somente marcos e resultados.
    for (const stream of [child.stdout, child.stderr]) {
      stream.pipe(process.stdout, { end: false });
      createInterface({ input: stream, crlfDelay: Infinity }).on("line", raw => {
        const line = stripVTControlCharacters(raw);
        if (/^(?:> @jeancarloem\/sitemath@|[✔✖ℹ]|\s*\d+ (?:passed|failed)|\{"code":"SITEMATH_)/u.test(line))
          res.write(JSON.stringify({output: line.slice(0,250)}) + "\n");
      });
    }
    child.on("error", () => res.write(JSON.stringify({output: "Runner startup failed"}) + "\n"));
    child.on("close", status => { running = false; res.end(JSON.stringify({status: status ?? 1}) + "\n"); });
    return;
  }
  if (req.method !== "GET") return deny(405);
  let path: string;
  try { path = decodeURIComponent((req.url ?? "/").split("?")[0]); } catch { return deny(400); }
  if (path.endsWith("/")) path += "index.html";
  const file = assets.get(path);
  if (!file) return deny(404);
  res.writeHead(200, { "Content-Type": (mime[extname(path)] ?? "application/octet-stream") + "; charset=utf-8", "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy": path === "/frame.html" ? "frame-ancestors 'self'" : "frame-ancestors 'none'" });
  res.end(file);
}).listen(port, "127.0.0.1", () => console.log("http://" + host));
