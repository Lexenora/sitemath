// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import { resolveDslData } from "@jeancarloem/dslens/browser/components/resolve-data";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Confere os artefatos da suíte aprovada antes da montagem oficial. */
function prepare() {
  const dist = (file: string) => resolve(__dirname, "../../dist", file);
  const api = require(dist("sitemath.js")) as typeof import("../src/sitemath");
  const program = api.parse('field a: hidden = {}; on.init(() => { a = select({x: 1}, ".x"); });');
  if (program.fields[0]?.id !== "a" || program.events[0]?.name !== "init" ||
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

export = { prepare };
