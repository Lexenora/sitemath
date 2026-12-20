// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import { parseDslExpression } from "@jeancarloem/dslens/browser";

/** Testa o parser distribuído, sem resolver endpoints ou executar o texto da sonda. */
function prepare() {
  const probes = [
    ["field", "field a: hidden = {};"],
    ["on.init", "on.init(() => { notify.info(1); });"],
    ["import", 'import required { x as y } from "lib";']
  ] as const;
  const missing = probes.filter(([, source]) => !parseDslExpression(source)).map(([name]) => name);
  if (missing.length) throw new Error("DSLENS_PERFIL_SITEMATH_AUSENTE:" + missing.join(","));
  return { ok: true };
}

export = { prepare };
