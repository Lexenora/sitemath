// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§22–23
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const origin = "https://sitemath.jcem.pro/history/";
const directory = resolve(".tmp/pages/history");
const normalize = (body: string) => body.replace(/\r\n/gu, "\n");
const sha = (body: string) => createHash("sha256").update(normalize(body)).digest("hex");

type State = { label: string; digest: string };
type History = { states: State[]; releases: State[]; latest: string };

/** Confere a versão de destino e os vínculos do índice oficial antes de qualquer acesso público. */
export function publishedOrder(history: History, label: string, digest: string): string[] {
  const last = history.releases.at(-1);
  if (!/^v\d+\.\d+\.\d+$/u.test(label) || last?.label !== label || last.digest !== digest || history.latest !== digest)
    throw Error("HISTORY_REVISION");
  const order = [...new Set(history.releases.map(r => r.digest).reverse())];
  const states = new Set(history.states.map(s => s.digest));
  if (states.size !== history.states.length || order.length !== states.size ||
      order.some(key => !/^[a-f0-9]{64}$/u.test(key) || !states.has(key))) throw Error("HISTORY_INVENTORY");
  return order;
}

/** Verifica o destino de cada opção e de cada link de arquivo, inclusive em documentos aninhados. */
export function verifyChoices(html: string, file: string, order: string[]) {
  const header = html.split("</header>", 1)[0];
  const menu = /<select id="version">([\s\S]*?)<\/select>/u.exec(header)?.[1] ?? "";
  const archive = /<summary>Estados anteriores<\/summary><ul>([\s\S]*?)<\/ul>/u.exec(header)?.[1] ?? "";
  const recent = [...menu.matchAll(/<option value="([^"]+)"( selected)?>/gu)];
  const older = [...archive.matchAll(/<a href="([^"]+)"/gu)];
  if (recent.length !== Math.min(order.length, 10) || recent.length + older.length !== order.length)
    throw Error("HISTORY_COUNT " + file);
  const index = order.indexOf(file.split("/")[1]);
  if (recent.filter(m => m[2]).length !== 1 || !recent[index >= 0 && index < 10 ? index : 0][2])
    throw Error("HISTORY_SELECTION " + file);
  for (const [i, link] of [...recent, ...older].entries()) {
    const target = new URL(link[1], origin + file);
    if (target.href !== origin + "states/" + order[i] + "/README.md.html")
      throw Error("HISTORY_TARGET " + file);
  }
}

async function compare(file: string, local: string) {
  const response = await fetch(origin + file, {
    redirect: "error", credentials: "omit", signal: AbortSignal.timeout(15000)
  });
  if (!response.ok || !response.body) throw Error("HISTORY_HTTP " + response.status + " " + file);
  const chunks: Buffer[] = [];
  let bytes = 0;
  const limit = 2 * Buffer.byteLength(local) + 1024;
  for await (const chunk of response.body) {
    if ((bytes += chunk.byteLength) > limit) throw Error("HISTORY_SIZE " + file);
    chunks.push(Buffer.from(chunk));
  }
  if (sha(Buffer.concat(chunks).toString("utf8")) !== sha(local)) throw Error("HISTORY_BYTES " + file);
}

async function main([label, digest, mode]: string[]) {
  if (mode !== "--all" && mode !== "--sample" && mode !== "--offline") throw Error("HISTORY_MODE");
  const local = (file: string) => readFileSync(resolve(directory, file), "utf8");
  const index = local("history.json");
  const order = publishedOrder(JSON.parse(index), label, digest);
  const files = readdirSync(directory, { recursive: true, encoding: "utf8" })
    .map(file => file.replaceAll("\\", "/")).filter(file => file.endsWith(".html")).sort();
  if (!files.includes("index.html") || order.some(key => !files.includes("states/" + key + "/README.md.html")))
    throw Error("HISTORY_MISSING");
  const summary = createHash("sha256").update(sha(index));
  for (const file of files) {
    if (file !== "index.html" && (!/^states\/[0-9a-f]{64}\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.md\.html$/u.test(file) ||
        !order.includes(file.split("/")[1]))) throw Error("HISTORY_PATH");
    const html = local(file);
    verifyChoices(html, file, order);
    summary.update(file).update(sha(html));
  }
  const proof = summary.digest("hex");
  console.log("HISTORY_LOCAL", label, digest, order.length, files.length, proof);
  if (mode === "--offline") return;
  await compare("history.json", index);
  const targets = mode === "--all" ? files : ["index.html", "states/" + digest + "/README.md.html"];
  for (let i = 0; i < targets.length; i += 2)
    await Promise.all(targets.slice(i, i + 2).map(file => compare(file, local(file))));
  console.log("HISTORY_PUBLIC_OK", label, targets.length + 1, proof);
}

if (require.main === module) main(process.argv.slice(2)).catch(error => {
  console.error(error instanceof Error ? error.message : "HISTORY_FAILURE");
  process.exitCode = 1;
});
