// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { copyFileSync, cpSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { homeHead } from "./identity";
import { prepareSelectors } from "./portal-history";
import { verifyReport } from "./suite-report";

const root = resolve(__dirname, "../../..");
const portal = require(resolve(root, ".ia.rules/scenarios/content-publication/scripts/documentation-portal.js"));

/** Monta a saída estática sem executar código das revisões usadas no histórico. */
async function buildSite(): Promise<void> {
  const { build, transformWithEsbuild } = await import("vite");
  const publicBuild = process.argv.includes("--published");
  const version = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).version;
  const revision = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
  const report = publicBuild && process.env.GITHUB_ACTIONS === "true"
    ? verifyReport(JSON.parse(process.env.SITEMATH_SUITE || "null"), revision, process.env.GITHUB_RUN_ID ?? "") : null;
  const history = publicBuild ? portal.buildPublishedPortal(root)
    : portal.generatePortal(root, [{ label: "Preview " + revision.slice(0, 7), ref: revision }]);
  const out = resolve(root, ".tmp/pages");
  await build({
    root: resolve(root, "site"), base: "./", configFile: false, publicDir: false,
    define: { __SITEMATH_SUITE__: JSON.stringify(report) },
    esbuild: { jsx: "automatic", jsxImportSource: "preact" },
    build: { outDir: out, emptyOutDir: true, target: "es2022" },
    plugins: [{ name: "sitemath-version", transformIndexHtml: html =>
      html.replace("%IDENTITY%", homeHead())
        .replace("%SIGNATURE%", '<img src="./brand/horizontal-light.svg" width="156" height="36" alt="SiteMath">')
        .replace("%VERSION%", publicBuild ? "v" + version : "PREVIEW · " + revision.slice(0, 7))
        .replace("%DOWNLOAD%", publicBuild && history.releases.some((item: {label: string}) => item.label.startsWith("v"))
          ? '<a href="https://github.com/Lexenora/sitemath/releases">Download</a>' : "") }]
  });
  const brand = resolve(root, "brand");
  cpSync(brand, resolve(out, "brand"), { recursive: true });
  copyFileSync(resolve(brand, "favicon.ico"), resolve(out, "favicon.ico"));
  const archive = require(resolve(root, ".ia.rules/core/runtime/scripts/archive.js"));
  archive.createZipFromDirectory(brand, resolve(out, "sitemath-brand.zip"));
  cpSync(history.output, resolve(out, "history"), { recursive: true });
  prepareSelectors(resolve(out, "history"), history);
  cpSync(resolve(root, "docs"), resolve(out, "docs"), { recursive: true });
  // Mantém as URLs estáticas já referenciadas por consumidores.
  for (const name of ["styles.css", "index-pt-BR.html", "index-es.html", "rcf.html", "rcf-es.html", "rcf-pt-BR.html", "usage.html", "technical.html"]) {
    copyFileSync(resolve(root, "docs", name), resolve(out, name));
  }
  for (const asset of ["sitemath.js", "sitemath.wasm.mjs", "sitemath.wasm"]) {
    copyFileSync(resolve(root, "dist", asset), resolve(out, asset));
  }
  copyFileSync(resolve(root, "demo/frame.html"), resolve(out, "frame.html"));
  const frame = await transformWithEsbuild(readFileSync(resolve(root, "demo/frame.ts"), "utf8"), "frame.ts", { format: "iife", minify: true });
  writeFileSync(resolve(out, "frame.js"), frame.code);
  console.log(JSON.stringify({ revision, version, publicBuild, latest: history.latest, states: history.states.length }));
}
void buildSite();
