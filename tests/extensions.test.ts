// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import assert = require("node:assert/strict");
import { test } from "node:test";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import type { Approval, Implementation, Registry } from "../src/sitemath";
import { membersFromTypes, signaturesFromTypes } from "../scripts/extension-manifest";
import "./approval.test";
import "./infix-matrix";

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

const infix = (name = "rates"): Approval => ({
  name, version: "1.0.0",
  functions: { gap: { args: ["number", "number"], returns: "number" } },
  operators: { gap: { token: "@", precedence: 7, associativity: "left" } },
  load() { throw Error("A análise nunca deve carregar a implementação."); }
});
const infixImport = 'import required { gap as delta } from "rates";';
const infixSource = infixImport + "\n" + init("notify.info(8 @ 5);");

function measure(): Approval {
  return { name: "units", version: "1.0.0",
    functions: { weight: { args: ["string"], returns: "number", async: true } },
    literals: { weight: { token: "#", phases: ["lexical", "syntax", "semantic", "type", "transform"], workerTimeoutMs: 500 } },
    load() { throw Error("Não deve carregar no parser."); } };
}

const literalHeader = 'import required { weight as kg } from "units";';

test("marcadores são locais, mantêm posição e não substituem expressões nativas ou guardas", () => {
  const approval = measure();
  const registry = api.createRegistry([approval, infix()]);
  const source = literalHeader + infixImport + '\n' + init('notify.info(2 + #"12kg" @ # "3kg");');
  const profile = api.inspectImports(source, registry)[0].literal!;
  assert.deepEqual(profile, approval.literals!.weight);
  assert.ok(Object.isFrozen(profile) && Object.isFrozen(profile.phases));
  approval.literals!.weight.token = "~";
  const ast = api.parse(source, registry);
  const roots = JSON.stringify(ast);
  assert.ok(roots.includes('"name":"kg"') && roots.includes('"token":"#"') && roots.includes('"token":"@"'));
  assert.equal(registry.status("units"), "unverified");
  const multiline = api.parse(literalHeader + "\n" + init('notify.info(# "a\nb");'), registry);
  assert.match(JSON.stringify(multiline), /"line":2,"column":29,"token":"#","endLine":3,"endColumn":3/);
  assert.ok(api.detectHtml('<script type="text/x-sitemath">' + source + '</script>', registry).results[0].valid);
  assert.throws(() => api.parse(source), { code: "INVALID_CHARACTER" });
  assert.throws(() => api.parse(init('notify.info(#"x");'), registry), { code: "INVALID_CHARACTER" });
  const attempt = (expr: string) => api.parse(literalHeader + "\n" + init("notify.info(" + expr + ");"), registry);
  for (const bad of ["#4", "#true", "#(1)", "##", "#fields.value", 'kg("10")'])
    assert.throws(() => attempt(bad), { code: "LITERAL_REQUIRED" });
  assert.throws(() => attempt("#1"), { line: 2, column: 29 });
  assert.throws(() => attempt('1 # "x"'), { code: "EXPECTED_TOKEN" });
  assert.doesNotThrow(() => attempt('"#"'));
  assert.doesNotThrow(() => attempt('#"' + "x".repeat(4096) + '"'));
  assert.throws(() => attempt('#"' + "x".repeat(4097) + '"'), { code: "HOOK_SIZE" });
  assert.doesNotThrow(() => attempt(Array(12).fill('#"x"').join("+")));
  assert.throws(() => attempt(Array(13).fill('#"x"').join("+")), { code: "HOOK_LIMIT" });
  assert.throws(() => api.parse(source.replace("required", "optional"), registry), { code: "OPTIONAL_UNGUARDED" });
  assert.doesNotThrow(() => api.parse(literalHeader.replace("required", "optional") +
    init('if (dependency.available("units")) { notify.info(#"1"); }'), registry));
  registry.revoke("units");
  assert.equal(api.inspectImports(literalHeader, registry)[0].literal, undefined);
  assert.throws(() => attempt('#"x"'), { code: "INVALID_CHARACTER" });
});

test("os dois sentidos de colisão são recusados e o perfil não lê acessores", () => {
  const other = infix();
  other.operators!.gap.token = "#";
  for (const entries of [[measure(), other], [other, measure()]]) {
    const registry = api.createRegistry(entries);
    for (const header of [literalHeader + infixImport, infixImport + literalHeader])
      assert.throws(() => api.inspectImports(header, registry), { code: "OPERATOR_CONFLICT" });
  }
  let reads = 0;
  const spec = measure().literals!.weight;
  const getter = { get() { reads++; return "transform"; } };
  for (const variant of [Object.defineProperty({ ...spec }, "token", getter),
    { ...spec, phases: Object.defineProperty(["transform"], "0", getter) }, { ...spec, phases: Array(1) },
    { ...spec, phases: ["type"] }, { ...spec, phases: ["type", "syntax", "transform"] },
    { ...spec, phases: ["transform", "transform"] }, { ...spec, phases: ["unknown", "transform"] },
    { ...spec, phases: [] }, { ...spec, url: "https://invalid" }, { ...spec, token: "*" },
    { ...spec, workerTimeoutMs: 0 }, { ...spec, workerTimeoutMs: 1.5 }, { ...spec, workerTimeoutMs: 30001 }])
    assert.throws(() => api.createRegistry([{ ...measure(), literals: { weight: variant } } as Approval]),
      { code: "INVALID_LITERAL_PROFILE" });
  assert.equal(reads, 0);
  for (const signature of [{ args: ["number"], async: true }, { args: ["string"] }, { args: [], async: true },
    { args: ["string"], async: true, signal: "last" }])
    assert.throws(() => api.createRegistry([{ ...measure(), functions: { weight: { ...signature, returns: "number" } } } as Approval]),
      { code: "INVALID_LITERAL_PROFILE" });
});

test("a inspeção lê só o cabeçalho, mesmo se o corpo não puder ser tokenizado", () => {
  const header = '// import required { fake } from "fake";\r\n' + required + '\n// ;\nimport optional { gap as diff, other } from "more";';
  const declarations = api.parse(header).imports!;
  assert.deepEqual(declarations.map(b => [b.library, b.symbol, b.alias, b.required, b.line, b.column]), [
    ["rates", "double", "twice", true, 2, 19], ["more", "gap", "diff", false, 4, 19], ["more", "other", "other", false, 4, 32]
  ]);
  const node = api.createNodeAdapter();
  for (const body of ['"aberta', 'on.init(() => { @? });', 'imported;', "import_abc", "import0", "§", "1.2.3"]) {
    assert.throws(() => api.parse(header + body));
    const info = api.inspectImports(header + body);
    assert.deepEqual(info, declarations.map(b => ({ ...b, status: "unverified", version: null, signatures: [], operator: null })));
    assert.deepEqual(node.inspectImports(header + body), info);
    assert.deepEqual(api.inspectImports(body + required), []);
  }
  assert.deepEqual(api.inspectImports(init("notify.info(1);") + required), []);
});

test("declarações inválidas ou em conflito são recusadas antes da descoberta", () => {
  for (const [header, code] of [
    ['import maybe { x } from "x";', "IMPORT_MODE"],
    ['import required { x } from "https://other";', "IMPORT_SOURCE"],
    ['import optional { x as constructor } from "x";', "INVALID_IDENTIFIER"],
    ['import required { x } from "x"', "EXPECTED_TOKEN"],
    [required + required, "BINDING_CONFLICT"],
    ['import required { x as price } from "x";', "BINDING_CONFLICT"]
  ]) {
    assert.throws(() => api.inspectImports(header), { code });
    assert.throws(() => api.parse(header), { code });
  }
  const registry = api.createRegistry([infix(), infix("tax")]);
  assert.throws(() => api.inspectImports(infixImport + 'import required { gap } from "tax";', registry),
    { code: "OPERATOR_CONFLICT" });
  assert.equal(registry.status("tax"), "unverified");
});

test("o inventário é imutável, seletivo e não carrega nem autoriza implementações", () => {
  const source = infixImport + 'import optional { hidden } from "rates"; import required { x } from "missing";';
  const approval = infix();
  let loads = 0;
  approval.load = () => { loads++; throw Error(); };
  const registry = api.createRegistry([approval]);
  const info = api.inspectImports(source, registry);
  const [selected, hidden, absent] = info;
  assert.equal(selected.version, "1.0.0");
  assert.deepEqual(selected.operator, approval.operators!.gap);
  assert.deepEqual(selected.signatures[0].args, ["number", "number"]);
  assert.deepEqual([hidden.version, hidden.signatures, hidden.operator, absent.status], [null, [], null, "absent"]);
  assert.deepEqual(Object.keys(selected).sort(),
    ["alias", "column", "library", "line", "operator", "required", "signatures", "status", "symbol", "version"]);
  for (const value of [info, selected, selected.operator, selected.signatures, selected.signatures[0], selected.signatures[0].args])
    assert.ok(Object.isFrozen(value));
  assert.equal(Reflect.set(selected.operator!, "token", "#"), false);
  assert.equal(Reflect.set(selected.signatures[0].args, "0", "boolean"), false);
  assert.doesNotThrow(() => api.parse(infixSource, registry));
  registry.replace({ ...approval, version: "2.0.0" });
  assert.equal(api.inspectImports(source, registry)[0].version, "2.0.0");
  registry.revoke("rates");
  const revoked = api.inspectImports(source, registry)[0];
  assert.deepEqual([revoked.status, revoked.version, revoked.signatures, revoked.operator], ["revoked", null, [], null]);
  assert.equal(selected.version, "1.0.0");
  assert.equal(selected.status, "unverified");
  assert.equal(loads, 0);
});

test("as assinaturas sem registro continuam válidas como callbacks de map", () => {
  const core = init("notify.info(1);");
  const sources = [core, core];
  assert.deepEqual(sources.map(api.parse), [api.parse(core), api.parse(core)]);
  const adapter = api.createNodeAdapter();
  for (const detect of [api.detectHtml, api.detectMarkdown, adapter.detectHtml, adapter.detectMarkdown]) {
    assert.deepEqual(sources.map(detect), [detect(core), detect(core)]);
  }
});

test("operador usa somente a aprovação importada e os detectores não descobrem implementações", () => {
  const original = infix();
  const registry = api.createRegistry([original]);
  original.operators!.gap.token = "#";
  const ast = api.parse(infixSource, registry);
  const statement = ast.events[0].body[0];
  assert.ok(statement.kind === "expression" && statement.expression.kind === "call");
  const operation = statement.expression.args[0];
  assert.ok(operation.kind === "call");
  assert.deepEqual(operation.callee, { kind: "identifier", name: "delta" });
  assert.deepEqual(operation.origin, { line: 2, column: 31, token: "@" });
  const node = api.createNodeAdapter();
  const script = (body: string) => '<script type="text/x-sitemath">' + body + '</script>';
  const html = script(infixSource) + script(init("notify.info(8 @ 5);"));
  assert.equal(node.detectHtml(html, registry).valid, 1);
  assert.equal(node.detectHtml(html).valid, 0);
  assert.equal(node.detectMarkdown("~~~sitemath\n" + infixSource + "\n~~~", registry).valid, 1);
  assert.equal(registry.status("rates"), "unverified");
  assert.throws(() => api.parse(infixSource), { code: "INVALID_CHARACTER" });
  assert.throws(() => api.parse(infixSource.replace("@", "#"), registry), { code: "INVALID_CHARACTER" });
  const core = init('notify.info("@"); notify.info(2 + 3 * 4);');
  assert.deepEqual(api.parse(core, registry), api.parse(core));
  registry.revoke("rates");
  assert.throws(() => api.parse(infixSource, registry), { code: "INVALID_CHARACTER" });
});

test("colisões de operadores bloqueiam o bloco nas duas ordens sem afetar o próximo", () => {
  const imports = [infixImport, 'import required { gap } from "fees";'];
  for (const pair of [[infix(), infix("fees")], [infix("fees"), infix()]]) {
    const registry = api.createRegistry(pair);
    for (const order of [imports, [...imports].reverse()]) {
      assert.throws(() => api.parse(order.join("\n") + init("notify.info(1);"), registry), { code: "OPERATOR_CONFLICT", line: 2 });
    }
    assert.equal(registry.status("rates"), "unverified");
    assert.equal(registry.status("fees"), "unverified");
    assert.doesNotThrow(() => api.parse(infixSource, registry));
  }
});

test("manifestos infixos recusam colisão nativa, acessores, assinatura e descritor inválidos", () => {
  const base = infix();
  const op = base.operators!.gap;
  const registry = api.createRegistry([base]);
  let reads = 0;
  const getter = { get token() { reads++; return "@"; } };
  for (const patch of [{ token: "+" }, { token: "&&" }, { token: "@" + "@" }, { token: 42 },
    { precedence: 0 }, { precedence: 8 }, { precedence: 1.5 }, { precedence: NaN }, { precedence: "6" },
    { associativity: "both" }, { evaluate: true }]) {
    const invalid = { ...op, ...patch };
    assert.throws(() => registry.replace({ ...base, operators: { gap: invalid } } as Approval), { code: "INVALID_OPERATOR" });
  }
  for (const operators of [{ missing: op }, { gap: getter }, Object.create({ gap: op }),
    { gap: Object.defineProperty({ ...op }, "token", Object.getOwnPropertyDescriptor(getter, "token")!) }]) {
    assert.throws(() => registry.replace({ ...base, operators }), { code: "INVALID_OPERATOR" });
  }
  assert.equal(reads, 0);
  for (const signature of [{ args: ["number"] }, { args: ["number", "number"], iteration: "sync" }]) {
    assert.throws(() => registry.replace({ ...base, functions: { gap: { ...signature, returns: "number" } } } as Approval),
      { code: "INVALID_OPERATOR" });
  }
  assert.doesNotThrow(() => api.parse(infixSource, registry));
});

test("o perfil Worker exige promessa, prazo inteiro limitado e fábrica sem vínculo de membro", () => {
  const base = infix();
  const op = base.operators!.gap;
  const isolated = { ...base, functions: { gap: { args: ["number", "number"] as const, returns: "number" as const, async: true } } };
  const options = (workerTimeoutMs: number) => ({ gap: { ...op, workerTimeoutMs } });
  assert.throws(() => api.createRegistry([{ ...base, operators: options(2000) }]), { code: "INVALID_OPERATOR" });
  for (const limit of [0, -1, 30001, 1.5, NaN, Infinity, null, "100", undefined]) {
    assert.throws(() => api.createRegistry([{ ...isolated, operators: options(limit as number) }]), { code: "INVALID_OPERATOR" });
  }
  for (const limit of [1, 30000]) {
    const registry = api.createRegistry([{ ...isolated, operators: options(limit) }]);
    assert.equal(api.inspectImports(infixImport, registry)[0].operator!.workerTimeoutMs, limit);
    assert.equal(registry.status("rates"), "unverified");
  }
  let reads = 0;
  const trap = { ...op, get workerTimeoutMs() { reads++; return 100; } };
  assert.throws(() => api.createRegistry([{ ...isolated, operators: { gap: trap } }]), { code: "INVALID_OPERATOR" });
  assert.equal(reads, 0);
  assert.throws(() => api.createRegistry([{ ...isolated, operators: options(5000),
    members: { gap: { kind: "method", member: "gap", owner: "table" } } }]), { code: "INVALID_OPERATOR" });
});

test("a guarda opcional e o limite de 64 operadores valem por bloco", () => {
  const registry = api.createRegistry([infix()]);
  assert.throws(() => api.parse(infixSource.replace("required", "optional"), registry),
    { code: "OPTIONAL_UNGUARDED", line: 2, column: 31 });
  const program = (count: number) => infixImport + init("notify.info(1" + " @ 1".repeat(count) + ");");
  assert.doesNotThrow(() => api.parse(program(64), registry));
  assert.throws(() => api.parse(program(65), registry), { code: "OPERATOR_LIMIT" });
  assert.doesNotThrow(() => api.parse(program(1), registry));
});

test("corpus de importações do §20 verifica diagnósticos, efeitos e cargas por programa", async () => {
  const corpus = JSON.parse(readFileSync("tests/fixtures/imports.json", "utf8"));
  assert.ok(Array.isArray(corpus) && corpus.length >= 11);
  const sources = new Set<string>();
  const names = new Set<string>();
  for (const { case: title, source, error, output, loads } of corpus) {
    assert.ok(typeof title === "string" && title.trim() && !names.has(title));
    assert.ok(typeof source === "string" && source.startsWith("import ") && !sources.has(source), title);
    names.add(title);
    sources.add(source);
    if (error === null) {
      assert.ok(api.parse(source).imports?.length, title);
      assert.equal(typeof output, "string", title);
      assert.ok(Array.isArray(loads), title);
    } else {
      assert.match(error, /^[A-Z_]+$/);
      assert.throws(() => api.parse(source), { code: error }, title);
      assert.equal(output, undefined, title);
      assert.equal(loads, undefined, title);
    }
    const calls: string[] = [];
    const signature = { args: ["number"], returns: "number" } as const;
    const registry = api.createRegistry(Object.entries({ rates: 1, ratesA: 2, ratesB: 3 }).map(([name, factor]) => ({
      name, version: "1.0.0", functions: { fee: signature, tax: signature },
      load() {
        calls.push(name);
        return { version: "1.0.0", functions: {
          fee: (amount: number) => amount * factor, tax: (amount: number) => amount + 1
        } };
      }
    })));
    const { report, instance } = mount(source, registry);
    await tick();
    assert.deepEqual(report, error === null ? { attached: 1, messages: [output], errors: [] }
      : { attached: 0, messages: [], errors: [error] }, title);
    assert.deepEqual(calls, loads ?? [], title);
    instance.dispose();
  }
});

class NodeStub extends EventTarget {
  setAttribute() {}
  append() {}
}
function mount(source: string, registry?: Registry, maxIterations?: number) {
  const report = { attached: 0, messages: [] as string[], errors: [] as string[] };
  const script = Object.assign(new NodeStub(), { textContent: source, insertAdjacentElement() { report.attached++; } });
  const onError = (event: Event) => report.errors.push((event as CustomEvent).detail.code);
  script.addEventListener("sitemath:error", onError);
  const document = { querySelectorAll: () => [script], createElement: () => new NodeStub() };
  const [instance] = api.mount(document as unknown as Document, { registry, maxIterations, onNotify: n => report.messages.push(n.message) });
  instance.form?.addEventListener("sitemath:error", onError);
  return { report, instance };
}

test("a identidade da associação exige dado próprio válido e fica restrita ao vínculo autorizado", () => {
  const digest = "ab".repeat(32);
  let reads = 0;
  const base = approved(() => values());
  const bad = [undefined, "", null, 1, digest.toUpperCase(), digest + "0", digest.slice(1), digest + "\n", "g".repeat(64)];
  const registry = api.createRegistry([{ ...base, contractSha256: digest }]);
  for (const value of bad)
    assert.throws(() => registry.replace({ ...base, contractSha256: value } as Approval), { code: "INVALID_APPROVAL" });
  for (const item of [Object.assign(Object.create({ contractSha256: digest }), base),
    Object.defineProperty({ ...base }, "contractSha256", { get() { reads++; return digest; } })])
    assert.throws(() => api.createRegistry([item]), { code: "INVALID_APPROVAL" });
  const [visible, hidden] = api.inspectImports(required.replace("double as twice", "double as twice, secret"), registry);
  assert.equal(visible.contractSha256, digest);
  assert.ok(Object.isFrozen(visible));
  assert.equal(Object.hasOwn(hidden, "contractSha256"), false);
  registry.revoke("rates");
  assert.equal(Object.hasOwn(api.inspectImports(required, registry)[0], "contractSha256"), false);
  assert.equal(reads, 0);
});

test("um contrato divergente bloqueia a superfície antes de efeitos e permite substituição na mesma versão", async () => {
  const digest = "a".repeat(64);
  let reads = 0;
  const wrong = { ...values(), contractSha256: "b".repeat(64) };
  for (const impl of [values(), Object.assign(Object.create({ contractSha256: digest }), values()),
    Object.defineProperty(values(), "contractSha256", { get() { reads++; return digest; } }),
    new Proxy(wrong, { getOwnPropertyDescriptor(target, name) {
      if (name === "functions") reads++;
      return Reflect.getOwnPropertyDescriptor(target, name);
    } })]) {
    let loads = 0;
    const entry = { ...approved(() => { loads++; return impl; }), contractSha256: digest };
    const registry = api.createRegistry([entry]);
    entry.contractSha256 = wrong.contractSha256;
    const first = mount(required + init("notify.info(1);" + call), registry);
    const second = mount(optional + init(guard), registry);
    await tick();
    assert.equal(loads, 1);
    assert.equal(registry.status("rates"), "incompatible");
    assert.deepEqual(first.report, { attached: 0, messages: [], errors: ["DEPENDENCY_INCOMPATIBLE"] });
    assert.deepEqual(second.report.messages, ["0"]);
    assert.deepEqual(second.report.errors, []);
    registry.replace({ ...approved(() => ({ ...values(), contractSha256: digest })), contractSha256: digest });
    const current = mount(required + init(call), registry);
    await tick();
    assert.deepEqual(current.report.messages, ["8"]);
    assert.equal(registry.status("rates"), "available");
    for (const instance of [first.instance, second.instance, current.instance]) instance.dispose();
  }
  assert.equal(reads, 0);
});

test("uma carga rejeitada libera o sinal uma vez e preserva o diagnóstico e a recuperação", async () => {
  for (const mode of ["version", "contract", "surface", "throw", "reject"]) {
    let loads = 0, stops = 0;
    const digest = "a".repeat(64);
    const entry = approved(signal => {
      loads++;
      signal.addEventListener("abort", () => stops++);
      if (mode === "throw") throw Error("load");
      if (mode === "reject") return Promise.reject(Error("load"));
      return { version: mode === "version" ? "2.0.0" : "1.0.0",
        contractSha256: mode === "contract" ? "b".repeat(64) : digest,
        functions: mode === "surface" ? {} : values().functions };
    });
    const registry = api.createRegistry([{ ...entry, contractSha256: digest }]);
    const first = mount(required + init(call), registry);
    const waiting = mount(optional + init(guard), registry);
    await tick();
    const state = mode === "throw" || mode === "reject" ? "failed" : "incompatible";
    assert.equal(registry.status("rates"), state);
    assert.equal(stops, 1, mode);
    assert.deepEqual(first.report, { attached: 0, messages: [], errors: ["DEPENDENCY_" + state.toUpperCase()] });
    assert.deepEqual(waiting.report.messages, ["0"]);
    const again = mount(optional + init(guard), registry);
    await tick();
    assert.equal(loads, 1);
    assert.deepEqual(again.report.messages, ["0"]);
    registry.replace(approved(signal => {
      signal.addEventListener("abort", () => stops++);
      return values();
    }));
    const recovered = mount(required + init(call), registry);
    await tick();
    assert.deepEqual(recovered.report.messages, ["8"]);
    assert.equal(stops, 1);
    registry.revoke("rates");
    registry.revoke("rates");
    assert.equal(stops, 2);
    for (const block of [first, waiting, again, recovered]) block.instance.dispose();
  }
});

test("substituição valida antes de invalidar e mantém os demais vínculos e formulários", async () => {
  let original = 0;
  let other = 0;
  let changed = 0;
  const registry = api.createRegistry([
    approved(() => { original++; return values(); }),
    { ...approved(() => { other++; return values(() => 9); }), name: "stable" }
  ]);
  const old = mount(required + init(call), registry);
  const stable = mount(required.replace("rates", "stable") + init(call), registry);
  await tick();
  assert.throws(() => registry.replace({ ...approved(() => values()), version: "bad" }), { code: "INVALID_APPROVAL" });
  assert.throws(() => registry.replace({ ...approved(() => values()), name: "extra" }), { code: "UNKNOWN_APPROVAL" });
  assert.equal(registry.status("rates"), "available");
  old.instance.run("init");
  await tick();
  assert.deepEqual(old.report.messages, ["8", "8"]);
  const next = { ...approved(() => { changed++; return { ...values(() => 17), version: "2.0.0" }; }), version: "2.0.0" };
  registry.replace(next);
  next.version = "3.0.0";
  assert.equal(registry.status("rates"), "unverified");
  assert.equal(changed, 0);
  old.instance.run("init");
  stable.instance.run("init");
  const current = [mount(required + init(call), registry), mount(required + init(call), registry)];
  await tick();
  assert.deepEqual([original, other, changed], [1, 1, 1]);
  assert.deepEqual(old.report, { attached: 1, messages: ["8", "8"], errors: ["DEPENDENCY_REVOKED"] });
  assert.deepEqual(stable.report, { attached: 1, messages: ["9", "9"], errors: [] });
  for (const block of current) assert.deepEqual(block.report, { attached: 1, messages: ["17"], errors: [] });
  for (const block of [old, stable, ...current]) block.instance.dispose();
});

test("resultado tardio de carga descartada não reativa a versão original", async () => {
  let ready!: (implementation: Implementation) => void;
  let cancelled = 0;
  const registry = api.createRegistry([approved(signal => {
    signal.addEventListener("abort", () => cancelled++);
    return new Promise(resolve => { ready = resolve; });
  })]);
  const old = mount(required + init("notify.info(1);" + call), registry);
  await tick();
  assert.equal(registry.status("rates"), "loading");
  registry.replace(approved(() => values(() => 3)));
  const current = mount(required + init(call), registry);
  await tick();
  ready(values());
  await tick();
  current.instance.run("init");
  await tick();
  assert.equal(cancelled, 1);
  assert.equal(registry.status("rates"), "available");
  assert.deepEqual(old.report, { attached: 0, messages: [], errors: ["DEPENDENCY_REVOKED"] });
  assert.deepEqual(current.report, { attached: 1, messages: ["3", "3"], errors: [] });
  old.instance.dispose();
  current.instance.dispose();
});

test("trocar durante uma promessa cancela a espera e não transfere a permissão ao bloco opcional", async () => {
  let finish!: (value: number) => void;
  const pending = new Promise<number>(resolve => { finish = resolve; });
  const registry = api.createRegistry([{
    ...approved(() => values(() => pending)),
    functions: { double: { args: ["number"], returns: "number", async: true } }
  }]);
  const waiting = mount(required + init(call), registry);
  const guarded = mount(optional + init(guard), registry);
  await tick();
  registry.replace(approved(() => values(() => 3)));
  await tick();
  assert.deepEqual(waiting.report.errors, ["DEPENDENCY_REVOKED"]);
  assert.deepEqual(guarded.report.errors, ["DEPENDENCY_REVOKED"]);
  finish(90);
  guarded.instance.run("init");
  await tick();
  assert.equal(registry.status("rates"), "unverified");
  assert.deepEqual(waiting.report.messages, []);
  assert.deepEqual(guarded.report.messages, ["0"]);
  waiting.instance.dispose();
  guarded.instance.dispose();
});

const classMembers = () => membersFromTypes(`
  export declare class Rates {
    static quote(value: number): number;
    static readonly currency: string;
  }
`, {
  double: { owner: "Rates", member: "quote", kind: "staticMethod" },
  unit: { owner: "Rates", member: "currency", kind: "staticProperty" }
});

test("classe aprovada preserva o receptor sem expor o construtor, herança ou getters", async () => {
  let effects = 0;
  class Rates {
    constructor() { effects++; }
    static #factor = 4;
    static currency = "BRL";
    static quote(value: number) { return value * this.#factor; }
  }
  const approval = (owner: unknown): Approval => ({ name: "rates", version: "1.0.0", ...classMembers(),
    load: () => ({ version: "1.0.0", functions: { Rates: owner } }) });
  for (const owner of [class extends Rates {}, { ...Rates, quote: Rates.quote },
    class { static get currency() { effects++; return "BRL"; } static quote = Rates.quote; },
    class { static currency = "BRL"; static get quote() { effects++; return Rates.quote; } }
  ]) {
    const { instance, report } = mount(prices, api.createRegistry([approval(owner)]));
    await tick();
    assert.deepEqual(report, { attached: 0, messages: [], errors: ["DEPENDENCY_INCOMPATIBLE"] });
    instance.dispose();
  }
  const registry = api.createRegistry([approval(Rates)]);
  const { instance, report } = mount(prices, registry);
  await tick();
  assert.deepEqual(report, { attached: 1, messages: ["16", "BRL"], errors: [] });
  const hidden = mount(required.replace("double", "Rates") + init(call), registry);
  await tick();
  assert.deepEqual(hidden.report, { attached: 0, messages: [], errors: ["DEPENDENCY_UNEXPOSED"] });
  registry.revoke("rates");
  instance.run("init");
  await tick();
  assert.deepEqual(report.errors, ["DEPENDENCY_REVOKED"]);
  assert.equal(effects, 0);
  hidden.instance.dispose();
  instance.dispose();
});

const ratesMembers = () => membersFromTypes(`
  type Price = number;
  type Rates = { quote(value: Price): Promise<Price>; readonly currency: string; privateState: unknown };
  declare const internal: Rates;
  export { internal as catalog };
`, {
  double: { owner: "catalog", member: "quote", kind: "method" },
  unit: { owner: "catalog", member: "currency", kind: "property" }
});
const prices = required.replace("twice", "twice, unit") + init(call + " notify.info(unit());");

test("método preserva receptor e promessa, propriedade só admite leitura e revogação vale para ambos", async () => {
  const catalog = { factor: 3, currency: "BRL", async quote(value: number) { return value * this.factor; } };
  const manifest = ratesMembers();
  const registry = api.createRegistry([{ name: "rates", version: "1.0.0", ...manifest,
    load: () => ({ version: "1.0.0", functions: { catalog } }) }]);
  manifest.members.double.member = "privateState";
  manifest.members.unit.owner = "other";
  const { instance, report } = mount(prices, registry);
  await tick();
  assert.deepEqual(report, { attached: 1, messages: ["12", "BRL"], errors: [] });
  catalog.currency = "EUR";
  instance.run("init");
  await tick();
  assert.deepEqual(report.messages, ["12", "BRL", "12", "EUR"]);
  registry.revoke("rates");
  instance.run("init");
  await tick();
  assert.deepEqual(report.errors, ["DEPENDENCY_REVOKED"]);
  assert.equal(report.messages.length, 4);
  instance.dispose();
});

test("nenhum efeito com receptor, método ou valor incompatível, mesmo com função solta homônima", async () => {
  let calls = 0;
  const quote = () => { calls++; return Promise.resolve(1); };
  const catalog = { currency: "EUR", quote };
  for (const functions of [
    Object.create({ catalog }),
    { get catalog() { calls++; return catalog; } },
    { catalog: Object.create(catalog) },
    { catalog: { currency: "EUR", get quote() { calls++; return quote; } } },
    { catalog: { quote, get currency() { calls++; return "EUR"; } } },
    { catalog: { quote, currency: {} } }, { catalog: { ...catalog, quote: 42 } }
  ]) {
    Object.assign(functions, { double: quote, unit: () => "USD" });
    const registry = api.createRegistry([{ ...ratesMembers(), name: "rates", version: "1.0.0",
      load: () => ({ version: "1.0.0", functions }) }]);
    const { instance, report } = mount(required + init("notify.info(42); " + call), registry);
    await tick();
    assert.deepEqual(report, { attached: 0, messages: [], errors: ["DEPENDENCY_INCOMPATIBLE"] });
    instance.dispose();
  }
  assert.equal(calls, 0);
});

test("propriedade aprovada é revalidada sem ler getter após a descoberta", async () => {
  let calls = 0;
  const catalog = { currency: "USD", quote: () => Promise.resolve(1) };
  const registry = api.createRegistry([{ ...ratesMembers(), name: "rates", version: "1.0.0",
    load: () => ({ version: "1.0.0", functions: { catalog } }) }]);
  const { instance, report } = mount('import required { unit } from "rates";' + init("notify.info(unit());"), registry);
  await tick();
  for (const descriptor of [{ value: {} }, { get() { calls++; return "BRL"; } }]) {
    Object.defineProperty(catalog, "currency", descriptor);
    instance.run("init");
    await tick();
  }
  assert.deepEqual(report.messages, ["USD"]);
  assert.deepEqual(report.errors, ["INVALID_EXTENSION_RESULT", "INVALID_EXTENSION_RESULT"]);
  assert.equal(calls, 0);
  instance.dispose();
});

test("objeto, método interno e estado não são importáveis nem causam carga", async () => {
  let loads = 0;
  const registry = api.createRegistry([{ ...ratesMembers(), name: "rates", version: "1.0.0",
    load: () => { loads++; return values(); } }]);
  for (const symbol of ["catalog", "quote", "privateState", "currency"]) {
    const { instance, report } = mount(required.replace("double", symbol) + init("notify.info(1);"), registry);
    await tick();
    assert.deepEqual(report, { attached: 0, messages: [], errors: ["DEPENDENCY_UNEXPOSED"] });
    instance.dispose();
  }
  assert.equal(loads, 0);
});

test("metadados de membro exigem assinatura, tipo de associação e identificadores próprios", () => {
  let reads = 0;
  const link = { owner: "catalog", member: "quote", kind: "method" } as const;
  for (const members of [null, [], { missing: link }, { double: { ...link, path: "" } },
    { double: { ...link, kind: "property" } }, { double: { ...link, kind: "event" } },
    { double: { ...link, owner: "lib.catalog" } }, { double: { ...link, member: "constructor" } },
    { double: Object.create(link) }, Object.create({ double: link }),
    { get double() { reads++; return link; } }, { double: { ...link, get member() { reads++; return "quote"; } } }
  ]) assert.throws(() => api.createRegistry([{ ...approved(() => values()), members }]), { code: "INVALID_MEMBER" });
  for (const signature of [{ async: true }, { iteration: "sync" as const }]) {
    assert.throws(() => api.createRegistry([{ ...approved(() => values()),
      functions: { unit: { args: [], returns: "string", ...signature } },
      members: { unit: { ...link, kind: "property" } }
    }]), { code: "INVALID_MEMBER" });
  }
  assert.equal(reads, 0);
});

const streamImport = 'import required { rows } from "table";';
function table(asyncMode: boolean, create: () => unknown): Registry {
  const type = asyncMode ? "AsyncIterable" : "Iterable";
  const functions = signaturesFromTypes("export declare function rows(): " + type + "<number>;", ["rows"]);
  return api.createRegistry([{ name: "table", version: "1.0.0", functions,
    load: () => ({ version: "1.0.0", functions: { rows: create } }) }]);
}

test("matriz de eventos respeita capacidade, ordem e término único mesmo sob reentrada", async () => {
  const cases = JSON.parse(readFileSync("tests/fixtures/events.json", "utf8"));
  const scenarios = ["ordem", "falha", "excesso", "tardio", "invalido", "descarte"];
  assert.ok(Array.isArray(cases) && cases.length >= scenarios.length);
  const names = new Set<string>();
  const sequences = new Set<string>();
  for (const row of cases) {
    const { capacity, steps, items, error } = row;
    assert.deepEqual(Object.keys(row).sort(), ["capacity", "case", "error", "items", "steps"]);
    assert.ok(typeof row.case === "string" && /^[a-z]+$/.test(row.case) && !names.has(row.case));
    names.add(row.case);
    assert.ok(Number.isSafeInteger(capacity) && capacity >= 1 && capacity <= 5);
    assert.ok(Array.isArray(steps) && steps.length > 0 && steps.length <= 12);
    const sequence = JSON.stringify([capacity, steps]);
    assert.ok(!sequences.has(sequence));
    sequences.add(sequence);
    assert.ok(Array.isArray(items) && items.every(Number.isFinite));
    assert.ok([null, "EVENT_FAILED", "EVENT_OVERFLOW", "INVALID_EVENT_ITEM"].includes(error));
    let aborted = 0;
    const stream = api.createEventStream<number>(sink => {
      assert.ok(Object.isFrozen(sink));
      sink.signal.addEventListener("abort", () => {
        aborted++;
        sink.next(999);
        sink.fail();
      });
      for (const step of steps) {
        if (step === "close") sink.close();
        else if (step === "fail") sink.fail();
        else sink.next(step);
      }
    }, capacity);
    assert.ok(steps.every((step: unknown) => Number.isFinite(step) || step === null || step === "close" || step === "fail"));
    assert.equal(aborted, 1, row.case);
    const reader = stream.getReader();
    const values = [];
    let failure = null;
    try {
      for (;;) {
        const result = await reader.read();
        if (result.done) break;
        values.push(result.value);
      }
    } catch (cause) { failure = (cause as { code: string }).code; }
    finally { reader.releaseLock(); }
    assert.deepEqual(values, items, row.case);
    assert.equal(failure, error, row.case);
    assert.equal(aborted, 1);
    console.log("EVENTO", row.case, failure ?? "fim", JSON.stringify(values));
  }
  for (const scenario of scenarios) assert.ok(names.has(scenario), scenario);
});

test("assinatura inválida e capacidade fora do intervalo não iniciam a fonte", () => {
  let starts = 0;
  for (const capacity of [0, -1, 0.5, Infinity, NaN, api.MAX_ITERATIONS + 1]) {
    assert.throws(() => api.createEventStream(() => { starts++; }, capacity), { code: "INVALID_EVENT_CAPACITY" });
  }
  assert.throws(() => api.createEventStream(null as never), { code: "INVALID_CALLBACK" });
  assert.equal(starts, 0);
});

test("falhas na inscrição são isoladas e um encerramento válido ignora rejeição tardia", async () => {
  for (const mode of ["throw", "reject", "closed"]) {
    let stopped = 0;
    const source = api.createEventStream<string>(sink => {
      sink.signal.addEventListener("abort", () => stopped++);
      if (mode === "throw") throw Error("privado");
      if (mode === "closed") { sink.next("ok"); sink.close(); }
      return Promise.reject(Error("privado"));
    });
    const reader = source.getReader();
    if (mode === "closed") {
      assert.deepEqual(await reader.read(), { done: false, value: "ok" });
      assert.equal((await reader.read()).done, true);
    } else await assert.rejects(reader.read(), { code: "EVENT_FAILED", message: "Falha na fonte de eventos." });
    await tick();
    assert.equal(stopped, 1);
    reader.releaseLock();
  }
});

test("pressão excessiva e item não escalar falham antes de entregar dados ao formulário", async () => {
  for (const item of [2, NaN, Infinity, {}]) {
    let stopped = 0;
    const registry = readableTable(() => api.createEventStream<number>(sink => {
      sink.signal.addEventListener("abort", () => stopped++);
      sink.next(1);
      sink.next(item as number);
    }));
    const { report, instance } = mount(readStream, registry);
    await tick();
    assert.deepEqual(report, { attached: 1, messages: [], errors: ["EXTENSION_FAILED"] });
    assert.equal(stopped, 1);
    instance.dispose();
  }
});

const readStream = streamImport + init("for (const n of rows()) { notify.info(n); }");
function readableTable(create: () => unknown) {
  const functions = signaturesFromTypes("export declare function rows(): ReadableStream<number>;", ["rows"]);
  return api.createRegistry([{ name: "table", version: "1.0.0", functions,
    load: () => ({ version: "1.0.0", functions: { rows: create } }) }]);
}

test("fluxos pendentes liberam o leitor imediatamente no descarte e na revogação", async () => {
  for (const revoke of [false, true]) {
    let pulls = 0;
    let cancels = 0;
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    const input = new ReadableStream<number>({
      pull() { pulls++; },
      cancel() { cancels++; return pending; }
    }, { highWaterMark: 0 });
    const registry = readableTable(() => input);
    const { report, instance } = mount(readStream, registry);
    await tick();
    assert.equal(pulls, 1);
    assert.equal(input.locked, true);
    if (revoke) registry.revoke("table");
    else instance.dispose();
    await tick();
    assert.equal(cancels, 1);
    assert.equal(input.locked, false);
    assert.deepEqual(report.messages, []);
    assert.deepEqual(report.errors, revoke ? ["DEPENDENCY_REVOKED"] : []);
    finish();
    instance.dispose();
    await tick();
    assert.equal(cancels, 1);
  }
});

test("fluxos recusam impostores, leitores concorrentes e chamadas fora do laço", async () => {
  let reads = 0;
  const fake = {
    get getReader() { reads++; throw Error("privado"); },
    get [Symbol.asyncIterator]() { reads++; throw Error("privado"); }
  };
  const real = new ReadableStream<number>();
  const owner = real.getReader();
  for (const input of [fake, real, null]) {
    const { instance, report } = mount(readStream, readableTable(() => input));
    await tick();
    assert.deepEqual(report, { attached: 1, messages: [], errors: ["INVALID_ITERABLE"] });
    instance.dispose();
  }
  assert.equal(real.locked, true);
  owner.releaseLock();
  await real.cancel();
  const invalid = mount(streamImport + init("notify.info(rows());"), readableTable(() => { reads++; return real; }));
  await tick();
  assert.deepEqual(invalid.report.errors, ["ITERATION_REQUIRED"]);
  assert.equal(reads, 0);
  invalid.instance.dispose();
});

test("uma falha de leitura libera o fluxo e a próxima ação começa em um novo leitor", async () => {
  let calls = 0;
  const inputs: ReadableStream<number>[] = [];
  const registry = readableTable(() => {
    const input = new ReadableStream<number>({
      pull(controller) {
        if (!calls++) controller.error(Error("privado"));
        else { controller.enqueue(42); controller.close(); }
      }
    }, { highWaterMark: 0 });
    inputs.push(input);
    return input;
  });
  const { report, instance } = mount(readStream, registry);
  await tick();
  assert.deepEqual(report, { attached: 1, messages: [], errors: ["EXTENSION_FAILED"] });
  assert.equal(inputs[0].locked, false);
  instance.run("init");
  await tick();
  assert.deepEqual(report, { attached: 1, messages: ["42"], errors: ["EXTENSION_FAILED"] });
  assert.equal(inputs.length, 2);
  assert.equal(inputs[1].locked, false);
  instance.dispose();
});

test("cancelamento rejeitado não substitui a falha do item nem mantém a trava", async () => {
  let cancels = 0;
  const input = new ReadableStream<number>({
    pull(controller) { controller.enqueue(Infinity); },
    cancel() { cancels++; throw Error("privado"); }
  }, { highWaterMark: 0 });
  const { instance, report } = mount(readStream, readableTable(() => input));
  await tick();
  assert.deepEqual(report, { attached: 1, messages: [], errors: ["INVALID_EXTENSION_RESULT"] });
  assert.equal(cancels, 1);
  assert.equal(input.locked, false);
  instance.dispose();
});

test("matriz de iteração controla avanço, entrega e descarte em ambos os protocolos", async () => {
  const cases = JSON.parse(readFileSync("tests/fixtures/iteration.json", "utf8"));
  assert.ok(Array.isArray(cases) && cases.length >= 4);
  assert.equal(new Set(cases.map(row => row.case)).size, cases.length);
  for (const row of cases) for (const asyncMode of [false, true]) {
    let closed = 0;
    const registry = table(asyncMode, () => ({
      [asyncMode ? Symbol.asyncIterator : Symbol.iterator]() {
        const iterator = row.rows.values();
        const wrap = (step: unknown) => asyncMode ? Promise.resolve(step) : step;
        return { next: () => wrap(iterator.next()), return() { closed++; return wrap({ done: true }); } };
      }
    }));
    const { report } = mount(streamImport + init(row.body), registry, 3);
    await tick();
    assert.deepEqual(report, { attached: 1, messages: row.messages, errors: row.error ? [row.error] : [] }, row.case);
    assert.equal(closed, row.closed, row.case);
  }
});

test("iteradores privados não escapam para chamadas escalares e liberam a espera no cancelamento", async () => {
  for (const revoke of [false, true]) {
    let opened = 0;
    let closed = 0;
    const registry = table(true, () => {
      opened++;
      return { [Symbol.asyncIterator]() {
        return { next: () => new Promise(() => {}), return() { closed++; return Promise.resolve({ done: true }); } };
      } };
    });
    const bad = mount(streamImport + init("notify.info(rows());"), registry);
    const active = mount(streamImport + init("for (const n of rows()) { notify.info(n); }"), registry);
    await tick();
    assert.deepEqual(bad.report.errors, ["ITERATION_REQUIRED"]);
    assert.equal(opened, 1);
    if (revoke) registry.revoke("table");
    else active.instance.dispose();
    await tick();
    assert.deepEqual(active.report.errors, revoke ? ["DEPENDENCY_REVOKED"] : []);
    assert.deepEqual(active.report.messages, []);
    assert.equal(closed, 1);
  }
});

test("recusa perfis de iteração ambíguos, tipos sombreados e falhas do protocolo", async () => {
  assert.throws(() => api.createRegistry([{
    ...approved(() => values()), functions: { double: { args: [], returns: "number", iteration: "sync", async: true } }
  }]), { code: "INVALID_SIGNATURE" });
  for (const type of ["Iterable", "AsyncIterable", "ReadableStream"]) {
    assert.throws(() => signaturesFromTypes("type " + type + "<T> = T; export function rows(): " + type + "<number>;", ["rows"]),
      /UNSUPPORTED_TYPE/);
  }
  for (const [step, code] of [
    [() => Promise.reject(Error("privado")), "EXTENSION_FAILED"],
    [() => { throw Error("privado"); }, "EXTENSION_FAILED"],
    [() => Promise.resolve({ done: 1 }), "INVALID_EXTENSION_RESULT"],
    [() => Promise.resolve({ value: NaN }), "INVALID_EXTENSION_RESULT"],
    [() => ({ value: 1 }), "INVALID_EXTENSION_RESULT"]
  ] as const) {
    let closed = 0;
    const registry = table(true, () => ({ [Symbol.asyncIterator]: () => ({
      next: step, async return() { closed++; throw Error("erro posterior"); }
    }) }));
    const block = mount(streamImport + init("for (const n of rows()) { notify.info(n); }"), registry);
    await tick();
    assert.deepEqual(block.report, { attached: 1, messages: [], errors: [code] });
    assert.equal(closed, 1);
  }
});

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

test("constantes com sobrecargas e retornos transitivos alimentam o registro sem executar o módulo", async () => {
  const functions = signaturesFromTypes(`
    type Amount = number;
    type Pending = Promise<Amount>;
    type Later = Pending;
    type Action = { (x: Amount): Later; (x: string): string };
    declare const local: Action, ignored: unknown;
    export { local as double };
  `, ["double"]);
  assert.deepEqual({ ...functions }, { double: [
    { args: ["number"], returns: "number", async: true }, { args: ["string"], returns: "string" }
  ] });
  const registry = api.createRegistry([{ ...approved(() => values((x: number | string) =>
    typeof x === "number" ? Promise.resolve(x * 2) : x + x)), functions }]);
  const block = mount(required + init(call + 'notify.info(twice("x"));'), registry);
  await tick();
  assert.deepEqual(block.report, { attached: 1, messages: ["8", "xx"], errors: [] });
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

test("cada saída de uma condição comprova somente os vínculos comuns aos seus percursos", async () => {
  const has = 'dependency.available("rates")';
  const condition = (q: string) => "if (" + q + ") { " + call + " } else { notify.info(0); }";
  for (const code of [
    condition("!!" + has), condition(has + " || " + has),
    "if (!" + has + ") { notify.info(0); } else { " + call + " }",
    "if (!" + has + " || twice(1) < 1) { notify.info(0); } else { " + call + " }",
    "if (!(" + has + " && twice(1) > 0)) { notify.info(0); } else { " + call + " }"
  ]) {
    const absent = mount(optional + init(code));
    const present = mount(optional + init(code), api.createRegistry([approved(() => values())]));
    await tick();
    assert.deepEqual(absent.report, { attached: 1, messages: ["0"], errors: [] }, code);
    assert.deepEqual(present.report, { attached: 1, messages: ["8"], errors: [] }, code);
  }
  for (const code of [condition("!" + has), condition(has + " || twice(1)"), condition("!" + has + " && twice(1)"),
    condition(has + " || !" + has), "if (!" + has + " && 2 < 1) { } else { " + call + " }",
    condition("!!" + has) + call]) {
    assert.throws(() => api.parse(optional + init(code)), { code: "OPTIONAL_UNGUARDED" }, code);
  }
});

test("o teste do laço protege corpo e incremento, sem conceder acesso depois da saída", async () => {
  const loop = 'for (let i: number = 0; dependency.available("rates") && i < 3; i += twice(1)) { notify.info(twice(i)); }';
  const block = mount(optional + init(loop), api.createRegistry([approved(() => values())]));
  const absent = mount(optional + init(loop));
  await tick();
  assert.deepEqual(block.report, { attached: 1, messages: ["0", "4"], errors: [] });
  assert.deepEqual(absent.report, { attached: 1, messages: [], errors: [] });
  assert.throws(() => api.parse(optional + init(loop + call)), { code: "OPTIONAL_UNGUARDED" });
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

test("requerida inválida não fica atrás de uma carga sem término", async () => {
  for (const mode of ["absent", "failed", "unexposed"]) {
    let loads = 0;
    const pending = { ...approved(() => { loads++; return new Promise<Implementation>(() => {}); }), name: "slow" };
    const registry = api.createRegistry(mode === "absent" ? [pending] :
      [pending, approved(() => { throw Error("indisponível"); })]);
    const declaration = mode === "unexposed" ? required.replace("double", "hidden") : required;
    const slow = required.replace("rates", "slow").replace("twice", "other");
    const { report } = mount(slow + declaration + init(call), registry);
    await tick();
    assert.deepEqual(report, { attached: 0, messages: [], errors: ["DEPENDENCY_" + mode.toUpperCase()] });
    assert.equal(loads, mode === "failed" ? 1 : 0);
    registry.revoke("slow");
  }
});

test("opcional de submit não atrasa init e aguarda carga apenas no evento correspondente", async () => {
  let finish!: (result: Implementation) => void;
  const registry = api.createRegistry([approved(() => new Promise(resolve => { finish = resolve; }))]);
  const block = mount(optional + init("notify.info(1);") + "on.submit(() => { " + guard + " });", registry);
  await tick();
  assert.equal(registry.status("rates"), "unverified");
  assert.deepEqual(block.report, { attached: 1, messages: ["1"], errors: [] });
  block.instance.run("submit");
  await tick();
  assert.equal(registry.status("rates"), "loading");
  assert.deepEqual(block.report.messages, ["1"]);
  finish(values());
  await tick();
  assert.deepEqual(block.report.messages, ["1", "8"]);
});

test("condições literais conservam validação estática sem carregar o ramo inalcançável", async () => {
  const registry = api.createRegistry([approved(() => new Promise(() => {}))]);
  const block = mount(optional + init('if (false) { ' + guard + ' } if (true || dependency.available("rates")) { notify.info(1); }'), registry);
  await tick();
  assert.equal(registry.status("rates"), "unverified");
  assert.deepEqual(block.report, { attached: 1, messages: ["1"], errors: [] });
  assert.throws(() => api.parse(optional + init("if (false) { " + call + " }")), { code: "OPTIONAL_UNGUARDED" });
});

const promised = (fn: unknown): Approval => ({
  ...approved(() => values(fn)),
  functions: signaturesFromTypes("type Unit = number; export function double(x: Unit): Promise<Unit>;", ["double"])
});

const cooperative = (fn: unknown): Approval => ({
  ...promised(fn), functions: { double: { args: ["number"], returns: "number", async: true, signal: "last" } }
});

test("o sinal exige promessa e dado próprio, sem criar uma sobrecarga ou permissão de Worker", () => {
  const base = promised(() => 0);
  const valid = { args: ["number"], returns: "number", async: true, signal: "last" };
  let reads = 0;
  for (const spec of [{ ...valid, async: false }, { ...valid, signal: true }, { ...valid, signal: undefined },
    { ...valid, signal: "first" }, { ...valid, iteration: "async" },
    Object.create({ signal: "last" }, { args: { value: ["number"] }, returns: { value: "number" }, async: { value: true } }),
    Object.defineProperty({ ...valid }, "signal", { get() { reads++; return "last"; } })])
    assert.throws(() => api.createRegistry([{ ...base, functions: { double: spec } }]), { code: "INVALID_SIGNATURE" });
  assert.equal(reads, 0);
  assert.throws(() => api.createRegistry([{ ...base, functions: { double: [valid, { args: ["number"], returns: "number" }] } } as Approval]),
    { code: "AMBIGUOUS_SIGNATURE" });
  assert.throws(() => api.createRegistry([{ ...infix(),
    functions: { gap: { args: ["number", "number"], returns: "number", async: true, signal: "last" } },
    operators: { gap: { token: "@", precedence: 4, associativity: "left", workerTimeoutMs: 100 } }
  }]), { code: "INVALID_OPERATOR" });
});

test("a DSL não fornece o sinal e só a variante aprovada recebe o argumento extra", async () => {
  const seen: unknown[][] = [];
  const entry = cooperative((...args: unknown[]) => { seen.push(args); return Promise.resolve(3); });
  entry.functions = signaturesFromTypes([
    "export function double(n: number, s: AbortSignal): Promise<number>;",
    "export function double(n: string): Promise<number>;"
  ].join("\n"), ["double"]);
  const registry = api.createRegistry([entry]);
  const ok = mount(required + init(call + 'notify.info(twice("x"));'), registry);
  const bad = mount(required + init('notify.info(twice(1, "fake"));'), registry);
  await tick();
  assert.deepEqual(ok.report.messages, ["3", "3"]);
  assert.deepEqual(bad.report.errors, ["INVALID_EXTENSION_ARGUMENTS"]);
  assert.equal(seen.length, 2);
  assert.equal(seen[0].length, 2);
  assert.ok(seen[0][1] instanceof AbortSignal);
  assert.deepEqual(seen[1], ["x"]);
  ok.instance.dispose();
  bad.instance.dispose();
});

test("cancelamento por chamada não atinge a carga nem outro formulário e não sobrevive ao término", async () => {
  let shared!: AbortSignal;
  const requests: { signal: AbortSignal; finish: (n: number) => void }[] = [];
  const calls = cooperative(() => 0);
  calls.load = signal => {
    shared = signal;
    return values((n: number, signal: AbortSignal) => new Promise<number>(finish => requests.push({ signal, finish })));
  };
  const registry = api.createRegistry([calls]);
  assert.equal(api.inspectImports(required, registry)[0].signatures[0].signal, "last");
  const first = mount(required + init(call), registry);
  const second = mount(required + init(call), registry);
  await tick();
  assert.equal(requests.length, 2);
  const [a, b] = requests;
  assert.equal(new Set([a.signal, b.signal, shared]).size, 3);
  let stops = 0;
  a.signal.addEventListener("abort", () => stops++);
  first.instance.dispose();
  first.instance.dispose();
  assert.equal(stops, 1);
  assert.ok(a.signal.aborted && !b.signal.aborted && !shared.aborted);
  a.finish(1);
  b.finish(2);
  await tick();
  assert.deepEqual(first.report.messages, []);
  assert.deepEqual(second.report.messages, ["2"]);
  second.instance.dispose();
  registry.revoke("rates");
  assert.ok(shared.aborted && !b.signal.aborted);
  assert.equal(stops, 1);
});

test("troca, revogação e falhas no protocolo encerram somente a operação pendente", async () => {
  for (const mode of ["replace", "revoke", "throw", "invalid", "reject", "inside"]) {
    let request!: AbortSignal;
    const registry = api.createRegistry([cooperative((n: number, signal: AbortSignal) => {
      request = signal;
      if (mode === "throw") throw Error("externo");
      if (mode === "invalid") return n;
      if (mode === "reject") return Promise.reject(Error("externo"));
      if (mode === "inside") registry.revoke("rates");
      return new Promise<number>((_, reject) => signal.addEventListener("abort", () => reject(Error("tardio"))));
    })]);
    const block = mount(required + init(call), registry);
    await tick();
    if (mode === "replace") registry.replace(approved(() => values()));
    if (mode === "revoke") registry.revoke("rates");
    await tick();
    assert.equal(request.aborted, mode !== "reject", mode);
    assert.deepEqual(block.report.messages, []);
    assert.deepEqual(block.report.errors, [mode === "invalid" ? "INVALID_EXTENSION_RESULT" :
      mode === "reject" || mode === "throw" ? "EXTENSION_FAILED" : "DEPENDENCY_REVOKED"], mode);
    block.instance.dispose();
  }
});

test("a assinatura de promessa valida tipo, rejeição e sincronismo sem confiar em then arbitrário", async () => {
  let reads = 0;
  for (const [fn, code] of [
    [() => 5, "INVALID_EXTENSION_RESULT"],
    [async () => Infinity, "INVALID_EXTENSION_RESULT"],
    [async () => "5", "INVALID_EXTENSION_RESULT"],
    [async () => { throw Error("interno"); }, "EXTENSION_FAILED"],
    [() => ({ get then() { reads++; return 1; } }), "INVALID_EXTENSION_RESULT"]
  ] as const) {
    const { report } = mount(optional + init(guard), api.createRegistry([promised(fn)]));
    await tick();
    assert.deepEqual(report, { attached: 1, messages: [], errors: [code] });
  }
  assert.equal(reads, 0);
  const sync = mount(required + init(call), api.createRegistry([approved(() => values(async () => 2))]));
  await tick();
  assert.deepEqual(sync.report.errors, ["INVALID_EXTENSION_RESULT"]);
  for (const prefix of ['import type { Promise } from "untrusted";', "type Promise<T> = T;"]) {
    assert.throws(() => signaturesFromTypes(prefix + "export function f(): Promise<number>;", ["f"]), /UNSUPPORTED_TYPE/);
  }
});

test("descarte e revogação interrompem o consumo de promessas mesmo sem cooperação da função", async () => {
  for (const revoke of [true, false]) {
    let finish!: (value: number) => void;
    const registry = api.createRegistry([promised(() => new Promise(resolve => { finish = resolve; }))]);
    const block = mount(required + init(call + "notify.info(9);"), registry);
    await tick();
    if (revoke) registry.revoke("rates");
    else block.instance.dispose();
    await tick();
    assert.deepEqual(block.report.errors, revoke ? ["DEPENDENCY_REVOKED"] : []);
    finish(8);
    await tick();
    assert.deepEqual(block.report.messages, []);
    assert.equal(block.report.errors.length, revoke ? 1 : 0);
  }
});

test("descartar um bloco não revoga a carga compartilhada nem permite efeitos tardios", async () => {
  let finish!: (result: Implementation) => void;
  const registry = api.createRegistry([approved(() => new Promise(resolve => { finish = resolve; }))]);
  const first = mount(required + init(call), registry);
  const second = mount(required + init(call), registry);
  await tick();
  first.instance.dispose();
  first.instance.dispose();
  finish(values());
  await tick();
  first.instance.run("init");
  second.instance.run("init");
  await tick();
  assert.equal(registry.status("rates"), "available");
  assert.deepEqual(first.report, { attached: 0, messages: [], errors: [] });
  assert.deepEqual(second.report, { attached: 1, messages: ["8", "8"], errors: [] });
});

test("revogação durante a espera opcional invalida o evento antes de seus efeitos", async () => {
  const registry = api.createRegistry([approved(() => values()), {
    ...approved(() => new Promise<Implementation>(() => {})), name: "slow"
  }]);
  const slow = optional.replace("rates", "slow").replace("twice", "other");
  const block = mount(required + slow + init(call + guard.replace("rates", "slow").replace("twice", "other")), registry);
  await tick();
  assert.equal(registry.status("slow"), "loading");
  registry.revoke("rates");
  await tick();
  assert.deepEqual(block.report, { attached: 1, messages: [], errors: ["DEPENDENCY_REVOKED"] });
  registry.revoke("slow");
});

test("o registro copia dados próprios sem aceitar contratos herdados ou reter estruturas do anfitrião", async () => {
  const spec = approved(() => values());
  assert.throws(() => api.createRegistry([Object.create(spec)]), { code: "INVALID_APPROVAL" });
  const inherited = Object.create({ async: true });
  Object.assign(inherited, { args: ["number"], returns: "number" });
  assert.throws(() => api.createRegistry([{ ...spec, functions: { double: inherited } }]), { code: "INVALID_SIGNATURE" });
  const args: ("number" | "string")[] = ["number"];
  const functions = Object.create(null);
  functions.double = { args, returns: "number" };
  const registry = api.createRegistry([Object.freeze({ ...spec, functions })]);
  args[0] = "string";
  functions.double.returns = "string";
  delete functions.double;
  const block = mount(required + init(call), registry);
  await tick();
  assert.deepEqual(block.report, { attached: 1, messages: ["8"], errors: [] });
  block.instance.dispose();
});

test("o carregador não libera getters ou implementações herdadas", async () => {
  let reads = 0;
  for (const implementation of [
    Object.create(values()),
    { version: "1.0.0", get functions() { reads++; return values().functions; } },
    { version: "1.0.0", functions: { get double() { reads++; return () => 3; } } }
  ]) {
    const registry = api.createRegistry([approved(() => implementation)]);
    const block = mount(required + init(call), registry);
    await tick();
    assert.deepEqual(block.report, { attached: 0, messages: [], errors: ["DEPENDENCY_INCOMPATIBLE"] });
    assert.equal(reads, 0);
  }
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
