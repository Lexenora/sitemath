// Autor: JeanCarloEM (https://jeancarloem.com)
// Repositório: https://github.com/jcempro/sitemath
// Licença: Mozilla Public License 2.0 — https://www.mozilla.org/MPL/2.0/
// Uso, cópia, modificação e distribuição conforme a MPL-2.0.
/** Valida que o tarball NPM contém somente o contrato de distribuição autorizado. */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { publicPackage, verifyArchive } from "./release";

interface PackedFile { path: string; }
interface PackReport { files: PackedFile[]; }
const root = resolve(__dirname, "..", "..", "..");
// FIX-BUG: o prepare continua ativo e sua saída fica fora do relatório JSON.
const output = process.platform === "win32"
  ? execFileSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", "npm pack --dry-run --json --foreground-scripts=false --cache .tmp/npm-cache"], { cwd: root, encoding: "utf8" })
  : execFileSync("npm", ["pack", "--dry-run", "--json", "--foreground-scripts=false", "--cache", ".tmp/npm-cache"], { cwd: root, encoding: "utf8" });
const report = (JSON.parse(output) as PackReport[])[0];
if (!report || !Array.isArray(report.files)) throw new Error("NPM_PACK_REPORT_INVALID");
const allowed = new Set(["dist/extensions.d.ts", "README.md", "package.json", "dist/sitemath.js", "dist/sitemath.wasm.mjs", "dist/sitemath.wasm", "dist/sitemath.d.mts", "dist/sitemath.d.ts", "dist/sitemath.manifest.json"]);
const files = report.files.map((file) => file.path).sort();
const unexpected = files.filter((file) => !allowed.has(file));
const missing = [...allowed].filter((file) => !files.includes(file));
if (unexpected.length || missing.length) throw new Error(`NPM_PAYLOAD_INVALID:unexpected=${unexpected.join(",") || "-"};missing=${missing.join(",") || "-"}`);
console.log(JSON.stringify({ code: "SITEMATH_PACKAGE_OK", files }));

/** Gera a entrada versionada antes que a governança prepare o commit de versão. */
function packProduct(version: string) {
  if (!/^\d+\.\d+\.\d+$/u.test(version)) throw Error("RELEASE_VERSION_INVALID");
  const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));
  if (!isDeepStrictEqual(pkg.files, files.filter(file => file.startsWith("dist/")))) throw Error("RELEASE_FILES_INVALID");
  const stage = mkdtempSync(resolve(root, ".tmp/product-"));
  try {
    mkdirSync(join(stage, "dist"));
    for (const file of files) {
      if (file === "package.json") writeFileSync(join(stage, file), JSON.stringify(publicPackage(pkg, version), null, 2) + "\n");
      else if (file.endsWith(".wasm")) copyFileSync(join(root, file), join(stage, file));
      else writeFileSync(join(stage, file), readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n"));
    }
    // O prepare do projeto já participou da validação acima. A cópia contém apenas os arquivos públicos.
    const npm = process.env.npm_execpath;
    if (!npm) throw Error("NPM_CLI_REQUIRED");
    const [packed] = JSON.parse(execFileSync(process.execPath, [npm, "pack", "--ignore-scripts", "--json"],
      { cwd: stage, encoding: "utf8", windowsHide: true }));
    if (packed.name !== pkg.name || packed.version !== version ||
        !isDeepStrictEqual(packed.files.map((file: PackedFile) => file.path).sort(), files) ||
        packed.filename !== "jeancarloem-sitemath-" + version + ".tgz") throw Error("RELEASE_PACKAGE_INVALID");
    const boundary = require(resolve(root, ".ia.rules/core/runtime/scripts/repository-boundary.js"));
    const base = boundary.resolveRepositoryBoundary(root);
    const path = "out/sitemath-" + version + ".tgz";
    const dest = boundary.assertRepositoryTarget(base, path);
    const bytes = readFileSync(join(stage, packed.filename));
    verifyArchive(root, join(stage, packed.filename), { ...pkg, version });
    if (existsSync(dest)) {
      if (!readFileSync(dest).equals(bytes)) throw Error("RELEASE_PACKAGE_CONFLICT:" + path);
    } else {
      mkdirSync(resolve(root, "out"), { recursive: true });
      writeFileSync(dest, bytes, { flag: "wx" });
    }
    console.log(JSON.stringify({ code: "SITEMATH_ASSET_OK", path, version, integrity: packed.integrity }));
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

if (process.argv[2] === "--asset") packProduct(process.argv[3] ?? "");
