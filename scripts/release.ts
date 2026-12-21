// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import { resolveDslData } from "@jeancarloem/dslens/browser/components/resolve-data";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { isDeepStrictEqual } from "node:util";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Confere os artefatos da suíte aprovada antes da montagem oficial. */
function prepare() {
  const dist = (file: string) => resolve(__dirname, "../../dist", file);
  const api = require(dist("sitemath.js")) as typeof import("../src/sitemath");
  const program = api.parse('import optional { fee } from "rates"; field a: hidden = {}; on.init(() => { a = select({x: 1}, ".x"); });');
  if (program.imports?.[0]?.symbol !== "fee" || program.fields[0]?.id !== "a" || program.events[0]?.name !== "init" ||
      resolveDslData({ x: 1 }, ".x") !== "1") throw Error("SITEMATH_LANGUAGE");
  const { engines } = JSON.parse(readFileSync(dist("sitemath.manifest.json"), "utf8"));
  const wasm = readFileSync(dist("sitemath.wasm"));
  const hash = createHash("sha256").update(wasm).digest("hex");
  const facade = readFileSync(dist("sitemath.wasm.mjs"), "utf8");
  if (engines?.typescript !== "sitemath.js" || engines?.wasm?.module !== "sitemath.wasm" ||
      engines.wasm.facade !== "sitemath.wasm.mjs" || engines.wasm.sha256 !== hash || !facade.includes(hash) ||
      !WebAssembly.validate(new Uint8Array(wasm)) || /WebAssembly|\.wasm\b/u.test(readFileSync(dist("sitemath.js"), "utf8")) ||
      !readFileSync(dist("sitemath.d.mts")).equals(readFileSync(dist("sitemath.d.ts")))) throw Error("SITEMATH_ENGINE_INTEGRITY");
  return { ok: true };
}

/** Mantém comandos de desenvolvimento e configuração da governança exclusivamente no repositório. */
function publicPackage(pkg: Record<string, unknown>, version: string): Record<string, unknown> {
  const fields = ["name", "description", "license", "author", "repository", "homepage", "type", "main", "types",
    "exports", "files", "publishConfig", "engines", "sitemath", "dependencies"];
  return { ...Object.fromEntries(fields.map(key => [key, pkg[key]])), version };
}

/** Confere o conteúdo do mesmo tarball no preparo local e na retomada da CI, sem extraí-lo no disco. */
function verify({ payload }: { payload: { version: string; archive: string } }) {
  const { version, archive } = payload;
  if (!/^\d+\.\d+\.\d+$/u.test(version) || archive !== "dist/releases/v" + version + "/sitemath-" + version + ".tgz")
    throw Error("SITEMATH_RELEASE_PATH");
  const root = resolve(__dirname, "../..");
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  if (pkg.name !== "@jeancarloem/sitemath" || pkg.version !== version ||
      pkg.repository.url !== "git+https://github.com/Lexenora/sitemath.git") throw Error("SITEMATH_RELEASE_IDENTITY");
  return verifyArchive(root, archive, pkg);
}

/** Compara os nove arquivos públicos com as entradas da revisão, inclusive na projeção de versão local. */
function verifyArchive(root: string, archive: string, pkg: { files: string[]; version: string }) {
  const { version } = pkg;
  const entries = ["README.md", "package.json", ...pkg.files].map(file => "package/" + file).sort();
  const tar = (args: string[]) => execFileSync("tar", args, { cwd: root, windowsHide: true, maxBuffer: 2000000 });
  const names = tar(["-tzf", archive]).toString().trimEnd().split(/\r?\n/u).sort();
  if (!isDeepStrictEqual(entries, names)) throw Error("SITEMATH_RELEASE_FILES");
  for (const name of names) {
    const bytes = tar(["-xOzf", archive, name]);
    const source = readFileSync(resolve(root, name.slice("package/".length)));
    const matches = name.endsWith(".wasm") ? bytes.equals(source)
      : name === "package/package.json" ? isDeepStrictEqual(JSON.parse(bytes.toString()), publicPackage(pkg, version))
      : bytes.toString() === source.toString().replace(/\r\n/g, "\n");
    if (!matches) throw Error("SITEMATH_RELEASE_CONTENT:" + name);
  }
  return { ok: true };
}

export = { prepare, verify, publicPackage, verifyArchive };
