/** Compila a biblioteca TypeScript e materializa somente o artefato publicado. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(__dirname, "..", "..", "..");
const dist = join(root, "dist");
const packagePath = join(root, "package.json");

function runNode(modulePath: string, args: string[]): void {
  execFileSync(process.execPath, [modulePath, ...args], { cwd: root, stdio: "inherit" });
}

if (!existsSync(packagePath)) throw new Error("PACKAGE_MISSING:package.json");
// A distribuição também contém dist/releases, controlado pela montagem oficial.
// Vite e as cópias abaixo substituem exclusivamente as saídas deste build.
mkdirSync(dist, { recursive: true });
const target = "wasm32-unknown-unknown";
const tools = join(root, ".tmp", "rust-1.91.1");
const portable = join(tools, "rustc-1.91.1-x86_64-pc-windows-msvc", "rustc", "bin", "rustc.exe");
const local = process.platform === "win32" && existsSync(portable);
const compiler = local ? portable : "rustc";
const sysroot = local ? ["--sysroot", join(tools, "rust-std-1.91.1-" + target, "rust-std-" + target)] : [];
const rust = execFileSync(compiler, ["--version"], { encoding: "utf8" }).trim();
const wasm = join(dist, "sitemath.wasm");
execFileSync(compiler, [...sysroot, "--edition=2024", "--crate-type=cdylib", "--target", target,
  "-C", "opt-level=z", "-C", "panic=abort", "-C", "strip=symbols", "src/rust/engine.rs", "-o", wasm],
  { cwd: root, stdio: "inherit" });
const sha256 = createHash("sha256").update(readFileSync(wasm)).digest("hex");
for (const hash of ["", sha256]) {
  execFileSync(process.execPath, [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--config", "vite.library.config.ts"],
    { cwd: root, stdio: "inherit", env: { ...process.env, SITEMATH_WASM_SHA256: hash } });
}
runNode(join(root, "node_modules", "typescript", "bin", "tsc"), ["--project", "tsconfig.library.json"]);
copyFileSync(join(root, ".tmp/types/extensions.d.ts"), join(dist, "extensions.d.ts"));

for (const name of ["sitemath.d.ts", "sitemath.d.mts"]) copyFileSync(join(root, ".tmp/types/sitemath.d.ts"), join(dist, name));
const engines = { typescript: "sitemath.js", wasm: { facade: "sitemath.wasm.mjs", module: "sitemath.wasm", target, rust, sha256 } };
const pkg = JSON.parse(readFileSync(packagePath, "utf8"));
if (!pkg.sitemath) throw new Error("SITEMATH_MANIFEST_MISSING:package.json");
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const dependencies = ["@jeancarloem/dslens", "@jeancarloem/formulakit"].map(name => {
  const entry = lock.packages["node_modules/" + name];
  const installed = JSON.parse(readFileSync(join(root, "node_modules", name, "package.json"), "utf8"));
  if (!entry || installed.name !== name || installed.version !== entry.version || installed.license !== entry.license ||
      !entry.license || !/^sha512-[A-Za-z0-9+/]{86}==$/u.test(entry.integrity) || !entry.resolved?.startsWith("https://") ||
      ![entry.resolved, entry.version].includes(pkg.dependencies[name]) ||
      lock.packages[""].dependencies[name] !== pkg.dependencies[name]) {
    throw new Error("DEPENDENCIA_INCONSISTENTE:" + name);
  }
  return { name, version: entry.version, license: entry.license, source: entry.resolved, integrity: entry.integrity };
});
const manifestPath = join(dist, "sitemath.manifest.json");
mkdirSync(dirname(manifestPath), { recursive: true });
writeFileSync(manifestPath, `${JSON.stringify({ ...pkg.sitemath, engines, dependencies }, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ code: "SITEMATH_BUILD_OK", engines }));
