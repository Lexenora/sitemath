// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §20

const { test } = require("node:test");
const assert = require("node:assert/strict");
const api = require(process.cwd() + "/dist/sitemath.js");

function sampleApproval() {
  return {
    name: "rates", version: "1.0.0",
    functions: { double: { args: ["number"], returns: "number" } },
    load() { throw Error("o registro não deve carregar a biblioteca"); }
  };
}

test("o registro não lê getters na aprovação, na função ou nas assinaturas", () => {
  let reads = 0;
  for (const field of ["name", "version", "load", "functions", "double", "args", "returns", "async", "iteration"]) {
    const approval = sampleApproval();
    const owner = Object.hasOwn(approval, field) ? approval : field === "double" ? approval.functions : approval.functions.double;
    const value = Object.getOwnPropertyDescriptor(owner, field)?.value;
    Object.defineProperty(owner, field, { enumerable: true, get() { reads++; return value; } });
    const code = owner === approval ? "INVALID_APPROVAL" : "INVALID_SIGNATURE";
    assert.throws(() => api.createRegistry([approval]), { code }, field);
    assert.equal(reads, 0, field);
  }
});
