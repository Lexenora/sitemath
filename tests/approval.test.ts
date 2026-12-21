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

test("createRegistry rejeita lista de aprovações externa inválida com INVALID_APPROVAL", () => {
  const invalidList = "not an array";
  assert.throws(() => api.createRegistry(invalidList), { code: "INVALID_APPROVAL" });
});

test("createRegistry rejeita lista de aprovações com item inválido na primeira posição", () => {
  const approvals = [null];
  assert.throws(() => api.createRegistry(approvals), { code: "INVALID_APPROVAL" });
});

test("createRegistry rejeita lista de aprovações com item inválido em posição intermediária", () => {
  const approvals = [sampleApproval(), null, { ...sampleApproval(), name: "other" }];
  assert.throws(() => api.createRegistry(approvals), { code: "INVALID_APPROVAL" });
});

test("createRegistry rejeita lista de aprovações com item inválido na última posição", () => {
  const approvals = [sampleApproval(), null];
  assert.throws(() => api.createRegistry(approvals), { code: "INVALID_APPROVAL" });
});

test("createRegistry rejeita lista de sobrecargas inválidas com INVALID_SIGNATURE", () => {
  const approval = {
    name: "rates", version: "1.0.0",
    functions: { double: [{ args: ["number"], returns: "number" }, null] },
    load() {}
  };
  assert.throws(() => api.createRegistry([approval]), { code: "INVALID_SIGNATURE" });
});

test("createRegistry rejeita lista de argumentos inválidos com INVALID_SIGNATURE", () => {
  const approval = {
    name: "rates", version: "1.0.0",
    functions: { double: { args: [null], returns: "number" } },
    load() {}
  };
  assert.throws(() => api.createRegistry([approval]), { code: "INVALID_SIGNATURE" });
});

test("o registro aceita aprovações, sobrecargas e argumentos congelados", () => {
  const double = Object.freeze(["number", "string"].map(type =>
    Object.freeze({ args: Object.freeze([type]), returns: type })));
  const approval = Object.freeze({ ...sampleApproval(), functions: Object.freeze({ double }) });
  const registry = api.createRegistry(Object.freeze([approval]));
  assert.equal(registry.status("rates"), "unverified");
});

for (const level of ["aprovações", "sobrecargas", "argumentos"]) {
  for (const kind of ["getter", "lacuna", "índice herdado"]) {
    test("o registro rejeita " + kind + " na lista de " + level + " sem ler o índice", () => {
      const approval = sampleApproval();
      const signature = approval.functions.double;
      const overloads = [signature, { args: ["string"], returns: "string" }];
      const approvals = level === "aprovações" ? [approval, { ...sampleApproval(), name: "other" }]
        : level === "sobrecargas" ? [{ ...approval, functions: { double: overloads } }] : [approval];
      const list = level === "aprovações" ? approvals : level === "sobrecargas" ? overloads : signature.args;
      const index = list.length - 1;
      const original = list[index];
      assert.equal(api.createRegistry(approvals).status("rates"), "unverified");
      let reads = 0;
      assert.ok(Reflect.deleteProperty(list, index));
      if (kind !== "lacuna") {
        const owner = kind === "getter" ? list : Object.create(Array.prototype);
        Object.defineProperty(owner, index, { enumerable: true, get() { reads++; return original; } });
        if (owner !== list) Object.setPrototypeOf(list, owner);
      }
      const code = level === "aprovações" ? "INVALID_APPROVAL" : "INVALID_SIGNATURE";
      assert.throws(() => api.createRegistry(approvals), { code });
      assert.equal(reads, 0);
    });
  }
}
