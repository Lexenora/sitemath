// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import assert = require("node:assert/strict");
import { test } from "node:test";
import { resolve } from "node:path";
import type { Approval, Implementation, Registry } from "../src/sitemath";
import { signaturesFromTypes } from "../scripts/extension-manifest";

const api: typeof import("../src/sitemath") = require(resolve("dist/sitemath.js"));
const required = 'import required { double as twice } from "rates";';
const optional = required.replace("required", "optional");
const call = "notify.info(twice(4));";
const guard = 'if (dependency.available("rates", "double")) { ' + call + ' } else { notify.info(0); }';
const init = (code: string) => "on.init(() => { " + code + " });";
const approved = (load: Approval["load"]): Approval => ({
  name: "rates", version: "1.0.0", functions: { double: { args: ["number"], returns: "number" } }, load
});
const values = (fn: unknown = (x: number) => x * 2): Implementation => ({ version: "1.0.0", functions: { double: fn } });
const tick = () => new Promise<void>(done => setImmediate(done));

class NodeStub extends EventTarget {
  setAttribute() {}
  append() {}
}
function mount(source: string, registry?: Registry) {
  const report = { attached: 0, messages: [] as string[], errors: [] as string[] };
  const script = Object.assign(new NodeStub(), { textContent: source, insertAdjacentElement() { report.attached++; } });
  const onError = (event: Event) => report.errors.push((event as CustomEvent).detail.code);
  script.addEventListener("sitemath:error", onError);
  const document = { querySelectorAll: () => [script], createElement: () => new NodeStub() };
  const [instance] = api.mount(document as unknown as Document, { registry, onNotify: n => report.messages.push(n.message) });
  instance.form?.addEventListener("sitemath:error", onError);
  return { report, instance };
}

test("o build segue aliases transitivos e sobrecargas sem expor a biblioteca inteira", async () => {
  const functions = signaturesFromTypes(`
    type Unit = number;
    type Price = Unit;
    export declare function double(x: Price): Price;
    export declare function double(x: string): string;
    export declare function secret(arg: unknown): unknown;
  `, ["double"]);
  assert.deepEqual(Object.keys(functions), ["double"]);
  assert.deepEqual(functions.double, [{ args: ["number"], returns: "number" }, { args: ["string"], returns: "string" }]);
  const registry = api.createRegistry([{ ...approved(() => values((x: number | string) => typeof x === "number" ? 2 * x : x + x)), functions }]);
  const ok = mount(required + init(call + 'notify.info(twice("x"));'), registry);
  const bad = mount(required + init("twice(true);"), registry);
  await tick();
  assert.deepEqual(ok.report.messages, ["8", "xx"]);
  assert.deepEqual(bad.report.errors, ["INVALID_EXTENSION_ARGUMENTS"]);
  for (const type of ["unknown", "any", "string | null", "Missing", "{ internal: number }"]) {
    assert.throws(() => signaturesFromTypes("export declare function f(n: " + type + "): number;", ["f"]), /UNSUPPORTED_TYPE/);
  }
  const ambiguous = signaturesFromTypes("export function f(x: number): string; export function f(y: number): number;", ["f"]);
  assert.throws(() => api.createRegistry([{ ...approved(() => values()), functions: ambiguous }]), { code: "AMBIGUOUS_SIGNATURE" });
});

test("declarações lógicas com alias são metadados, com posição e sem resolução", () => {
  assert.deepEqual(api.parse(required + init(call)).imports, [
    { library: "rates", symbol: "double", alias: "twice", line: 1, column: 19, required: true }
  ]);
  assert.ok(!("imports" in api.parse(init("notify.info(1);"))));
  for (const text of ["../lib", "https://invalid", "", "constructor", "a.js", "data:text/plain"]) {
    assert.throws(() => api.parse(required.replace("rates", text)), { code: "IMPORT_SOURCE" });
  }
  for (const source of [required + optional, required.replace("twice", "max"), required + "field twice: hidden = {};"])
    assert.throws(() => api.parse(source), { code: "BINDING_CONFLICT" });
  assert.throws(() => api.parse(init(call) + required), { code: "INVALID_DECLARATION" });
});

test("guardas positivas só habilitam o símbolo declarado no ramo correspondente", async () => {
  for (const source of [call, guard + call, guard.replace("notify.info(0);", call),
    'if (dependency.available("rates") || true) { ' + call + " }"]) {
    assert.throws(() => api.parse(optional + init(source)), { code: "OPTIONAL_UNGUARDED" });
  }
  assert.throws(() => api.parse(optional + init(guard.replace("rates", "elsewhere"))), { code: "UNDECLARED_DEPENDENCY" });
  const absent = mount(optional + init(guard));
  const available = mount(optional + init(guard), api.createRegistry([approved(() => values())]));
  await tick();
  assert.deepEqual(absent.report, { attached: 1, messages: ["0"], errors: [] });
  assert.deepEqual(available.report, { attached: 1, messages: ["8"], errors: [] });
});

test("ausência, versão, superfície e falha de carga impedem qualquer efeito do bloco obrigatório", async () => {
  for (const [registry, code] of [
    [undefined, "DEPENDENCY_ABSENT"],
    [api.createRegistry([approved(() => ({ ...values(), version: "2.0.0" }))]), "DEPENDENCY_INCOMPATIBLE"],
    [api.createRegistry([approved(() => values(12))]), "DEPENDENCY_INCOMPATIBLE"],
    [api.createRegistry([approved(() => { throw Error("interno"); })]), "DEPENDENCY_FAILED"]
  ] as const) {
    const { report } = mount(required + init("notify.info(1);" + call), registry);
    await tick();
    assert.deepEqual(report, { attached: 0, messages: [], errors: [code] });
  }
  let loads = 0;
  const registry = api.createRegistry([approved(() => { loads++; return values(); })]);
  const unexposed = mount(required.replace("double", "secret") + init(call), registry);
  await tick();
  assert.equal(loads, 0);
  assert.deepEqual(unexposed.report.errors, ["DEPENDENCY_UNEXPOSED"]);
});

test("concorrência compartilha uma carga e revogação invalida blocos ativos e resultados tardios", async () => {
  for (const revokeEarly of [false, true]) {
    let loads = 0;
    let finish!: (result: Implementation) => void;
    let cancelled = 0;
    const registry = api.createRegistry([approved(signal => {
      loads++;
      signal.addEventListener("abort", () => cancelled++);
      return new Promise(resolve => { finish = resolve; });
    })]);
    assert.equal(registry.status("rates"), "unverified");
    const blocks = [mount(required + init(call), registry), mount(required + init(call), registry)];
    await tick();
    assert.equal(loads, 1);
    assert.equal(registry.status("rates"), "loading");
    for (const b of blocks) assert.deepEqual(b.report, { attached: 0, messages: [], errors: [] });
    if (revokeEarly) registry.revoke("rates");
    finish(values());
    await tick();
    registry.revoke("rates");
    for (const b of blocks) b.instance.run("init");
    await tick();
    assert.equal(cancelled, 1);
    assert.equal(registry.status("rates"), "revoked");
    for (const b of blocks) assert.deepEqual(b.report, {
      attached: revokeEarly ? 0 : 1, messages: revokeEarly ? [] : ["8"], errors: ["DEPENDENCY_REVOKED"]
    });
  }
});

test("não expõe objetos nem confunde falha de execução com ausência opcional", async () => {
  assert.throws(() => api.configure({ registry: {} as Registry }), { code: "INVALID_REGISTRY" });
  assert.throws(() => api.parse('import required { x } "from" "lib";'), { code: "EXPECTED_TOKEN" });
  const spec = approved(() => values());
  assert.throws(() => api.createRegistry([spec, spec]), { code: "INVALID_APPROVAL" });
  for (const [fn, code] of [
    [() => { throw Error("erro externo"); }, "EXTENSION_FAILED"],
    [() => ({ secret: 7 }), "INVALID_EXTENSION_RESULT"],
    [() => NaN, "INVALID_EXTENSION_RESULT"]
  ] as const) {
    const registry = api.createRegistry([approved(() => values(fn))]);
    const invalid = mount(optional + init(guard), registry);
    const nonScalar = mount(required + init(call.replace("(4)", "(fields)")), registry);
    await tick();
    assert.deepEqual(invalid.report, { attached: 1, messages: [], errors: [code] });
    assert.deepEqual(nonScalar.report.errors, ["INVALID_EXTENSION_ARGUMENTS"]);
  }
});
