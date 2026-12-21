// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { signaturesFromTypes, membersFromTypes } = require(process.cwd() + "/.tmp/tools/scripts/extension-manifest.js");

import { createHash } from "node:crypto";
import { manifestFromJson } from "../scripts/association";

const declarations = [
  "type Unit = number;",
  "export declare function gap(x: Unit, y: Unit): Unit;",
  "export declare function privateRate(): string;",
  "export declare const desk: { readonly currency: string; rows(): AsyncIterable<Unit> };"
].join("\n");
const association = {
  format: "sitemath/association/v1", name: "rates", version: "1.0.0",
  typesSha256: createHash("sha256").update(declarations).digest("hex"),
  expose: ["gap"],
  members: {
    unit: { owner: "desk", member: "currency", kind: "property" },
    stream: { owner: "desk", member: "rows", kind: "method" }
  },
  operators: { gap: { token: "@", precedence: 7, associativity: "left" } }
};

const requirements = {
  language: "0.1", dependencies: { "tax-table": "2.0.1" }, capabilities: ["network", "storage"],
  effects: "read", state: "registry"
};
const contracted = { ...association, pinContract: true, requirements };
const hashOf = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const approvedContract = JSON.stringify(contracted);
// Dados fixos da aprovação de teste. Alterar o texto sob teste não deve renovar o aceite.
const policy = {
  format: "sitemath/host/v1", contractSha256: hashOf(approvedContract),
  allow: ["storage", "network"], dependencies: { "tax-table": "2.0.1" }
};

test("o exemplo do guia preserva o vínculo dos três textos e recusa uma permissão adicional", () => {
  const guide: string = require("node:fs").readFileSync("guides/technical.md", "utf8");
  const section = guide.split("### Requisitos e política do anfitrião")[1].split("\n### ")[0];
  const types = /texto da declaração é `([^`]+)`/u.exec(section)?.[1];
  const files = [...section.matchAll(/```json\r?\n([^\r\n]+)\r?\n```/gu)].map(match => match[1]);
  if (!types || files.length !== 2) throw Error("MISSING_HOST_EXAMPLE");
  const [json, host] = files;
  const result = manifestFromJson(types, json, host);
  assert.equal(result.contractSha256, hashOf(json));
  assert.deepEqual(result.functions.fee, { args: [], returns: "number" });
  assert.throws(() => manifestFromJson(types, json, host.replace('["storage"]', '["storage","dom"]')),
    /HOST_CAPABILITY_MISMATCH/);
});

test("o anfitrião vincula requisitos e versões sem incluir a política no registro", () => {
  const result = manifestFromJson(declarations, approvedContract, JSON.stringify(policy));
  assert.deepEqual(result, { ...manifestFromJson(declarations, JSON.stringify(association)), contractSha256: policy.contractSha256 });
  assert.equal(JSON.stringify(result).includes("tax-table"), false);
  const local = JSON.stringify({ ...contracted, requirements: {
    language: "0.1", dependencies: {}, capabilities: [], effects: "none", state: "none"
  } });
  const offline = { ...policy, contractSha256: hashOf(local), dependencies: {}, allow: [] };
  assert.equal(manifestFromJson(declarations, local, JSON.stringify(offline)).contractSha256, hashOf(local));
  assert.throws(() => manifestFromJson(declarations, local, JSON.stringify(policy)), /HOST_CONTRACT_MISMATCH/);
});

test("a política não é implícita, não aceita excesso de escopo e não corrige dados divergentes", () => {
  const compile = (patch: object) => manifestFromJson(declarations, approvedContract, JSON.stringify({ ...policy, ...patch }));
  assert.throws(() => manifestFromJson(declarations, approvedContract), /HOST_POLICY_REQUIRED/);
  assert.throws(() => manifestFromJson(declarations, JSON.stringify(association), JSON.stringify(policy)), /UNEXPECTED_HOST_POLICY/);
  assert.throws(() => compile({ contractSha256: "a".repeat(64) }), /HOST_CONTRACT_MISMATCH/);
  for (const allow of [[], ["network"], ["network", "storage", "dom"], ["network", "worker"]])
    assert.throws(() => compile({ allow }), /HOST_CAPABILITY_MISMATCH/);
  for (const dependencies of [{}, { "tax-table": "2.0.0" }, { other: "2.0.1" }, { ...policy.dependencies, other: "1.0.0" }])
    assert.throws(() => compile({ dependencies }), /HOST_DEPENDENCY_MISMATCH/);
  for (const patch of [{ format: "v2" }, { allow: ["network", "network"] }, { allow: ["eval"] },
    { dependencies: { other: "latest" } }, { contractSha256: "bad" }, { grants: true }])
    assert.throws(() => compile(patch), /INVALID_HOST_POLICY/);
  const duplicate = JSON.stringify(policy).replace('"tax-table":', '"tax-table":"9.0.0","tax-\\u0074able":');
  assert.throws(() => manifestFromJson(declarations, approvedContract, duplicate), /DUPLICATE_ASSOCIATION_KEY/);
  assert.throws(() => manifestFromJson(declarations, approvedContract + " ", JSON.stringify(policy)), /HOST_CONTRACT_MISMATCH/);
  assert.throws(() => manifestFromJson(declarations, approvedContract, "{"), /INVALID_HOST_POLICY_JSON/);
});

test("requisitos rejeitam versões alheias à gramática, caminhos, ciclos, campos e capacidades indevidas", () => {
  const build = (patch: object, top = {}) => {
    const text = JSON.stringify({ ...contracted, requirements: { ...requirements, ...patch }, ...top });
    return manifestFromJson(declarations, text, JSON.stringify({ ...policy, contractSha256: hashOf(text) }));
  };
  for (const patch of [{ language: "0.0.19" }, { language: "0.2" }, { language: undefined },
    { effects: "unknown" }, { state: "shared" }, { capabilities: ["eval"] }, { capabilities: ["dom", "dom"] },
    { dependencies: { "../x": "1.0.0" } }, { dependencies: { x: "^1.0.0" } },
    { dependencies: { constructor: "1.0.0" } }, { dependencies: { ["__proto__"]: "1.0.0" } }, { allow: ["network"] }])
    assert.throws(() => build(patch), /INVALID_ASSOCIATION/);
  assert.throws(() => build({}, { pinContract: undefined }), /INVALID_ASSOCIATION/);
  assert.throws(() => build({}, { policy }), /INVALID_ASSOCIATION/);
  assert.throws(() => build({ dependencies: { rates: "2.0.0" } }), /SELF_DEPENDENCY/);
  const changed = JSON.stringify({ ...contracted, requirements: { ...requirements, effects: "write" } });
  assert.throws(() => manifestFromJson(declarations, changed, JSON.stringify(policy)), /HOST_CONTRACT_MISMATCH/);
});

test("uma declaração de hook isolado exige a capacidade de Worker no perfil com requisitos", () => {
  const source = "export function gap(a: number, b: number): Promise<number>; export function unit(s: string): Promise<number>;";
  for (const hook of [
    { operators: { gap: { ...association.operators.gap, workerTimeoutMs: 200 } } },
    { literals: { unit: { token: "#", workerTimeoutMs: 200, phases: ["transform"] } } }
  ]) {
    const build = (capabilities: string[]) => {
      const text = JSON.stringify({ ...contracted, typesSha256: hashOf(source), members: undefined, operators: undefined,
        expose: ["gap", "unit"], ...hook, requirements: { ...requirements, capabilities } });
      return manifestFromJson(source, text, JSON.stringify({ ...policy, allow: capabilities, contractSha256: hashOf(text) }));
    };
    assert.throws(() => build([]), /WORKER_CAPABILITY_REQUIRED/);
    assert.ok(build(["worker"]).contractSha256);
  }
});

function eventManifest(source: string, patch: Record<string, unknown> = {}) {
  return manifestFromJson(source, JSON.stringify({
    format: association.format, name: "feed", version: "1.0.0", events: ["rows"],
    typesSha256: createHash("sha256").update(source).digest("hex"), ...patch
  }));
}

const sourceEvent = [
  "type Item = number; type Emit = (item: Item) => void; type Stop = () => void;",
  "type End = AbortSignal; type Start = Promise<void>;",
  "declare function subscribe(emit: Emit, done: Stop, error: Stop, end: End): Start;",
  "export { subscribe as rows };",
  "export declare function rate(): number;"
].join("\n");

function scalarManifest(source: string, patch: Record<string, unknown> = {}) {
  return manifestFromJson(source, JSON.stringify({
    format: association.format, name: "rates", version: "1.0.0", scalarInputs: true, expose: ["f"],
    typesSha256: createHash("sha256").update(source).digest("hex"), ...patch
  }));
}

test("scalarInputs extrai aridades exatas, preserva obrigatoriedade e não cria null ou undefined", () => {
  const source = "type Amount = number | null; type Value = Amount | undefined; type Unit = (undefined | string); " +
    "export declare function f(a: Value, label?: Unit, round?: boolean | null | undefined): Promise<number>;";
  const result = scalarManifest(source);
  assert.deepEqual(result.functions.f, [
    { args: ["number"], returns: "number", async: true },
    { args: ["number", "string"], returns: "number", async: true },
    { args: ["number", "string", "boolean"], returns: "number", async: true }
  ]);
  assert.throws(() => scalarManifest(source, { scalarInputs: undefined }), /UNSUPPORTED_/);
  assert.throws(() => scalarManifest(source, { scalarInputs: "true" }), /INVALID_ASSOCIATION/);
  assert.deepEqual(scalarManifest("export const f: (a: number | undefined) => string;").functions.f,
    { args: ["number"], returns: "string" });
  assert.deepEqual(scalarManifest("export function f(n?: number): Iterable<boolean>;").functions.f, [
    { args: [], returns: "boolean", iteration: "sync" }, { args: ["number"], returns: "boolean", iteration: "sync" }
  ]);
  assert.deepEqual(scalarManifest("export function f(n: number | null, s: AbortSignal): Promise<string>;").functions.f,
    { args: ["number"], returns: "string", async: true, signal: "last" });
});

test("scalarInputs admite somente um escalar por entrada e mantém estritos sinais, eventos e resultados", () => {
  for (const source of [
    "export function f(a?: number, b: boolean): number;", "export function f(a?: AbortSignal): Promise<number>;",
    "export function f(a?: number, b: AbortSignal): Promise<number>;",
    "export function f(a: number | null): string | null;", "export function f(): Promise<number | undefined>;",
    "export function f(a: string | boolean): number;", "export function f(a: null | undefined): number;",
    "export function f(a?: unknown): number;", "export function f(a?: any): number;",
    "export function f(a: number | {}): number;", "export function f(...a: string[]): number;",
    "type A = A | null; export function f(a: A): number;",
    "export function f(a: AbortSignal | null): Promise<number>;"
  ]) assert.throws(() => scalarManifest(source), /UNSUPPORTED_/, source);
  assert.throws(() => eventManifest(sourceEvent.replace("end: End", "end?: End"), {
    expose: ["rate"], scalarInputs: true
  }), /UNSUPPORTED_PARAMETER/);
  assert.throws(() => scalarManifest("export function f(): boolean; export function f(a?: number): boolean;"),
    { code: "AMBIGUOUS_SIGNATURE" });
  assert.throws(() => scalarManifest("export function f(n: number, m?: number): number;", {
    operators: { f: association.operators.gap }
  }), /INVALID_OPERATOR/);
});

test("scalarInputs limita a expansão a 64 aridades por declaração e conserva membros estáticos", () => {
  const make = (count: number) => "export function f(" +
    Array.from({ length: count }, (_, i) => "p" + i + "?: number").join(",") + "): string;";
  const allowed = scalarManifest(make(63)).functions.f;
  if (!Array.isArray(allowed)) throw Error("EXPECTED_OVERLOADS");
  assert.equal(allowed.length, 64);
  assert.equal(allowed[0].args.length, 0);
  assert.equal(allowed[63].args.length, 63);
  assert.throws(() => scalarManifest(make(64)), /OPTIONAL_ARITY_LIMIT/);
  const method = { owner: "Rates", member: "quote", kind: "staticMethod" };
  const source = "export declare class Rates { static quote(scale?: number | null): boolean }";
  const result = scalarManifest(source, { expose: undefined, members: { priceOf: method } });
  assert.deepEqual(result.functions.priceOf, [
    { args: [], returns: "boolean" }, { args: ["number"], returns: "boolean" }
  ]);
});

test("events extrai apenas o item da assinatura selecionada, inclusive por alias e lista local", () => {
  const selected = eventManifest(sourceEvent);
  assert.deepEqual(Object.keys(selected.functions), ["rows"]);
  assert.deepEqual(selected.functions.rows, { args: [], returns: "number", iteration: "stream" });
  const text = "export declare const rows: (a: (v: string) => void, b: () => void, c: () => void, d: AbortSignal) => void;";
  assert.deepEqual(eventManifest(text).functions.rows, { args: [], returns: "string", iteration: "stream" });
  const mixed = eventManifest(sourceEvent.replace("Item = number", "Item = boolean"), { expose: ["rate"], pinContract: true });
  assert.deepEqual(mixed.functions.rows, { args: [], returns: "boolean", iteration: "stream" });
  assert.deepEqual(mixed.functions.rate, { args: [], returns: "number" });
  assert.match(mixed.contractSha256, /^[a-f0-9]{64}$/u);
});

test("events recusa callbacks, assinaturas, tipos e sinais incompatíveis sem executar a declaração", () => {
  for (const [before, after] of [
    ["item: Item", "item?: Item"], ["item: Item", "item: Item, n: string"],
    ["item: Item", "this: Item"], ["item: Item", "...item: Item[]"],
    ["(item: Item)", "<T>(item: Item)"], ["(item: Item) => void", "(item: Item) => boolean"],
    ["Stop = ()", "Stop = (n: number)"], ["Item = number", "Item = number | null"],
    ["End = AbortSignal", "End = string"], ["end: End", "end?: End"], [", end: End", ""],
    ["end: End", "end: End, extra: number"], ["Promise<void>", "Promise<number>"],
    ["end: End", "end: AbortSignal<number>"], ["Start = Promise<void>", "Start = unknown"],
    ["emit: Emit", "emit: Stop"], ["Emit = (item: Item) => void", "Emit = Emit"]
  ]) assert.throws(() => eventManifest(sourceEvent.replace(before, after)), /UNSUPPORTED_/, after);
  for (const prefix of ["interface AbortSignal {} ", "type Promise<T> = T; ", "import { AbortSignal } from 'x'; "])
    assert.throws(() => eventManifest(prefix + sourceEvent), /UNSUPPORTED_/);
  assert.throws(() => eventManifest(sourceEvent + "\ndeclare function subscribe(a: Emit,b: Stop,c: Stop,d: End): void;"),
    /AMBIGUOUS_EVENT/);
});

test("events exige associação explícita, única e separada de funções, membros e operadores", () => {
  for (const events of [[], ["rows", "rows"], ["constructor"], [{ name: "rows", returns: "string" }]])
    assert.throws(() => eventManifest(sourceEvent, { events }), /INVALID_ASSOCIATION/);
  assert.throws(() => eventManifest(sourceEvent, { events: ["subscribe"] }), /NOT_EXPORTED/);
  assert.throws(() => eventManifest(sourceEvent, { events: ["rate"], expose: ["rate"] }), /AMBIGUOUS_EXPOSURE/);
  assert.throws(() => eventManifest(sourceEvent, { members: { rows: association.members.unit } }), /AMBIGUOUS_EXPOSURE/);
  assert.throws(() => eventManifest(sourceEvent, { operators: { rows: association.operators.gap } }), /INVALID_OPERATOR/);
  assert.throws(() => signaturesFromTypes(sourceEvent, ["rows"]), /UNSUPPORTED_/);
});

test("a associação JSON usa tipos transitivos, membros e operadores sem incluir a implementação", () => {
  const manifest = manifestFromJson(declarations, JSON.stringify(association));
  const plain = JSON.parse(JSON.stringify(manifest));
  assert.deepEqual(plain, {
    name: "rates", version: "1.0.0", functions: {
      gap: { args: ["number", "number"], returns: "number" },
      unit: { args: [], returns: "string" },
      stream: { args: [], returns: "number", iteration: "async" }
    }, members: association.members, operators: association.operators
  });
  const api = require(process.cwd() + "/dist/sitemath.js");
  assert.throws(() => api.createRegistry([plain]), { code: "INVALID_APPROVAL" });
  const registry = api.createRegistry([{ ...plain, load() { throw Error("carga indevida"); } }]);
  const source = 'import required { gap, unit, stream, privateRate } from "rates";';
  const entries = api.inspectImports(source, registry);
  assert.deepEqual(entries.map((item: { version: string | null }) => item.version), ["1.0.0", "1.0.0", "1.0.0", null]);
  assert.equal(registry.status("rates"), "unverified");
  const { members, expose, operators, ...base } = association;
  assert.deepEqual(Object.keys(manifestFromJson(declarations, JSON.stringify({ ...base, members })).functions), ["unit", "stream"]);
  assert.deepEqual(Object.keys(manifestFromJson(declarations, JSON.stringify({ ...base, expose, operators })).functions), ["gap"]);
});

test("o schema fecha a exposição e rejeita redefinições, versões, caminhos e campos desconhecidos", () => {
  for (const patch of [
    { name: "../foo" }, { version: "latest" }, { format: "sitemath/association/v2" },
    { typesSha256: "file:///local.d.ts" }, { load: "https://example.invalid" }, { permissions: ["network"] },
    { functions: { gap: { args: [], returns: "number" } } }, { expose: ["constructor"] }, { expose: ["gap", "gap"] },
    { expose: [], members: undefined }, { expose: undefined, members: undefined },
    { members: { unit: { ...association.members.unit, returns: "string" } } },
    { operators: { gap: { ...association.operators.gap, precedence: "7" } } },
    { operators: { gap: { ...association.operators.gap, token: "+" } } }
  ]) assert.throws(() => manifestFromJson(declarations, JSON.stringify({ ...association, ...patch })), /^Error: INVALID_ASSOCIATION$/);
  const text = JSON.stringify(association);
  assert.throws(() => manifestFromJson(declarations + " ", text), /DECLARATION_MISMATCH/);
  assert.throws(() => manifestFromJson(declarations, text.slice(0, -1)), /INVALID_ASSOCIATION_JSON/);
  for (const malformed of [
    text.replace('"name":', '"name":"different","name":'),
    text.replace('"member":', '"m\\u0065mber":"changed","member":'),
    text.replace('"token":', '"token":"+","token":')
  ]) assert.throws(() => manifestFromJson(declarations, malformed), /DUPLICATE_ASSOCIATION_KEY/);
});

test("o JSON seleciona as fases do literal sem redefinir o tipo ou fornecer código", () => {
  const types = "export function weight(text: string): Promise<number>;";
  const spec = { token: "#", phases: ["type", "transform"], workerTimeoutMs: 500 };
  const build = (options: object) => manifestFromJson(types, JSON.stringify({
    format: association.format, name: "units", version: "1.0.0", expose: ["weight"],
    typesSha256: createHash("sha256").update(types).digest("hex"), literals: { weight: { ...spec, ...options } }
  }));
  assert.deepEqual(build({}).literals?.weight, spec);
  assert.deepEqual(build({}).functions.weight, { args: ["string"], returns: "number", async: true });
  for (const patch of [{ phases: ["execution"] }, { phases: ["type", "type"] }, { phases: [] },
    { returns: "boolean" }, { spawn: "worker.js" }, { token: "+" }, { workerTimeoutMs: 30001 }])
    assert.throws(() => build(patch), /INVALID_ASSOCIATION/);
  assert.throws(() => build({ phases: ["transform", "syntax"] }), /INVALID_LITERAL_PROFILE/);
});

test("o último AbortSignal pertence ao adaptador e não aumenta a aridade pública", () => {
  const text = [
    "type Stop = AbortSignal; type Job = Promise<number>;",
    "export function gap(n: number, stop: Stop): Job;",
    "export const now: (s: AbortSignal) => Promise<boolean>;",
    "export const desk: { get(n: number, s: AbortSignal): Job };"
  ].join("\n");
  const result = manifestFromJson(text, JSON.stringify({
    format: association.format, name: "rates", version: "1.0.0",
    typesSha256: createHash("sha256").update(text).digest("hex"), expose: ["gap", "now"],
    members: { price: { owner: "desk", member: "get", kind: "method" } }
  }));
  const signature = { args: ["number"], returns: "number", async: true, signal: "last" };
  assert.deepEqual({ ...result.functions }, { gap: signature, price: signature,
    now: { ...signature, args: [], returns: "boolean" } });
  for (const declaration of [
    "export function gap(s: AbortSignal, n: number): Job;",
    "export function gap(s: AbortSignal, t: AbortSignal): Job;",
    "export function gap(s?: AbortSignal): Job;",
    "export function gap(s: AbortSignal): number;",
    "export function gap(s: AbortSignal): AsyncIterable<number>;",
    "export function gap(s: AbortSignal<number>): Job;",
    "export function gap(s: AbortSignal): Promise<AbortSignal>;",
    "interface AbortSignal {} export function gap(s: AbortSignal): Job;",
    'import {AbortSignal} from "other"; export function gap(s: AbortSignal): Job;',
    "type AbortSignal = {aborted: boolean}; export function gap(s: AbortSignal): Job;"
  ]) assert.throws(() => signaturesFromTypes("type Job = Promise<number>;" + declaration, ["gap"]), /UNSUPPORTED/);
  assert.deepEqual(signaturesFromTypes("type AbortSignal = number; export function gap(x: AbortSignal): Promise<number>;", ["gap"]).gap,
    { args: ["number"], returns: "number", async: true });
});

test("pinContract identifica o JSON exato, incluindo o vínculo com os tipos", () => {
  const data = { ...association, pinContract: true };
  const json = JSON.stringify(data);
  const digest = createHash("sha256").update(json, "utf8").digest("hex");
  const compiled = manifestFromJson(declarations, json);
  assert.equal(compiled.contractSha256, digest);
  assert.deepEqual(manifestFromJson(declarations, json), compiled);
  assert.equal(manifestFromJson(declarations, JSON.stringify(association)).contractSha256, undefined);
  const changedTypes = declarations + "// revisão";
  const typesSha256 = createHash("sha256").update(changedTypes).digest("hex");
  assert.notEqual(manifestFromJson(changedTypes, JSON.stringify({ ...data, typesSha256 })).contractSha256, digest);
  assert.throws(() => manifestFromJson(changedTypes, json), /DECLARATION_MISMATCH/);
  for (const other of [json + "\n", JSON.stringify({ ...data, operators: undefined })])
    assert.notEqual(manifestFromJson(declarations, other).contractSha256, digest);
  for (const patch of [{ pinContract: false }, { pinContract: "true" }, { pinContract: 1 }, { contractSha256: digest }])
    assert.throws(() => manifestFromJson(declarations, JSON.stringify({ ...data, ...patch })), /INVALID_ASSOCIATION/);
  assert.throws(() => manifestFromJson(declarations, '{"pinContract":false,' + json.slice(1)), /DUPLICATE_ASSOCIATION_KEY/);
});

test("o schema do Worker preserva as assinaturas assíncronas do .d.ts e recusa código no JSON", () => {
  const types = "export declare function gap(x: number, y: number): Promise<number>;";
  const compile = (options: object) => manifestFromJson(types, JSON.stringify({
    ...association, typesSha256: createHash("sha256").update(types).digest("hex"),
    members: undefined, operators: { gap: { ...association.operators.gap, ...options } }
  }));
  const info = compile({ workerTimeoutMs: 3000 });
  assert.equal(info.operators?.gap.workerTimeoutMs, 3000);
  assert.deepEqual(info.functions.gap, { args: ["number", "number"], returns: "number", async: true });
  for (const patch of [{ workerTimeoutMs: 0 }, { workerTimeoutMs: 30001 }, { spawn: "worker.js" }, { url: "/worker" }])
    assert.throws(() => compile(patch), /INVALID_ASSOCIATION/);
  assert.throws(() => manifestFromJson(declarations, JSON.stringify({
    ...association, operators: { gap: { ...association.operators.gap, workerTimeoutMs: 100 } }
  })), /INVALID_OPERATOR/);
});

test("uma associação estruturalmente válida ainda precisa de exportações e semântica compatíveis", () => {
  const compile = (extra: object) => manifestFromJson(declarations, JSON.stringify({ ...association, ...extra }));
  assert.throws(() => compile({ expose: ["missing"] }), /NOT_EXPORTED/);
  assert.throws(() => compile({ members: { gap: association.members.unit } }), /AMBIGUOUS_EXPOSURE/);
  assert.throws(() => compile({ operators: { privateRate: association.operators.gap } }), /INVALID_OPERATOR/);
  assert.throws(() => compile({ operators: { stream: association.operators.gap } }), /INVALID_OPERATOR/);
  assert.throws(() => compile({ name: "prototype" }), /INVALID_APPROVAL/);
});

test("matriz de rejeição de membros valida o diagnóstico e a forma de cada declaração", () => {
  const data = JSON.parse(require("node:fs").readFileSync("tests/fixtures/members.json", "utf8"));
  assert.ok(Array.isArray(data) && data.length >= 10);
  const required = new Set([
    "método opcional", "propriedade gravável", "acessor", "chave calculada",
    "somente leitura opcional", "tipo composto", "argumento opcional", "generico",
    "retorno complexo", "membro ausente"
  ]);
  const names = new Set<string>();
  const fields = new Set<string>();
  for (const row of data) {
    const { field, kind, error } = row;
    assert.deepEqual(Object.keys(row).sort(), ["case", "error", "field", "kind"]);
    assert.ok(typeof row.case === "string" && row.case.trim() && !names.has(row.case));
    names.add(row.case);
    required.delete(row.case);
    assert.ok(kind === "method" || kind === "property");
    assert.ok(typeof field === "string" && field.length < 120 && /^[^;\n]+;$/.test(field));
    const key = field.replace(/\s+/gu, "");
    assert.ok(!fields.has(key), field);
    fields.add(key);
    assert.ok(["UNSUPPORTED_MEMBER", "UNSUPPORTED_TYPE", "UNSUPPORTED_SIGNATURE",
      "UNSUPPORTED_PARAMETER", "NOT_EXPORTED:fee"].includes(error));
    const text = "export declare const catalog: { " + field + " };";
    const selection = { fee: { owner: "catalog", member: "quote", kind } };
    assert.throws(() => membersFromTypes(text, selection), { message: error }, field);
    console.log("RECUSADO", row.case, error);
  }
  assert.deepEqual([...required], []);
  const allowed = membersFromTypes(
    "export declare const catalog: { quote(amount: number): Promise<number>; readonly currency: string };",
    { fee: { owner: "catalog", member: "quote", kind: "method" },
      unit: { owner: "catalog", member: "currency", kind: "property" } }
  );
  assert.deepEqual({ ...allowed.functions }, {
    fee: { args: ["number"], returns: "number", async: true },
    unit: { args: [], returns: "string" }
  });
});

test("seleção estática preserva sobrecargas, aliases e separação entre classe e instância", () => {
  const links = {
    convert: { owner: "Rates", member: "quote", kind: "staticMethod" },
    unit: { owner: "Rates", member: "currency", kind: "staticProperty" }
  };
  const manifest = membersFromTypes(`
    type Price = number;
    declare class Local {
      constructor(privateData: object);
      quote(amount: object): object;
      static quote(amount: Price): Price;
      static quote(amount: string): Promise<string>;
      static readonly currency: string;
      private static token: unknown;
    }
    export { Local as Rates };
  `, links);
  assert.deepEqual(manifest.members, links);
  assert.deepEqual({ ...manifest.functions }, {
    convert: [{ args: ["number"], returns: "number" }, { args: ["string"], returns: "string", async: true }],
    unit: { args: [], returns: "string" }
  });
  const source = "export declare class Rates { public static quote(): number; }";
  assert.deepEqual(membersFromTypes(source, { convert: links.convert }).functions.convert,
    { args: [], returns: "number" });
  assert.throws(() => membersFromTypes(source, { convert: { ...links.convert, kind: "method" } }),
    { message: "UNSUPPORTED_OWNER" });
  assert.throws(() => membersFromTypes("export declare const Rates: { quote(): number };", { convert: links.convert }),
    { message: "UNSUPPORTED_OWNER" });
});

test("o extrator rejeita membros não públicos, herdados, opcionais e metadados de função", () => {
  for (const [field, kind, message] of [
    ["private static quote(): number;", "staticMethod", "UNSUPPORTED_MEMBER"],
    ["protected static readonly quote: string;", "staticProperty", "UNSUPPORTED_MEMBER"],
    ["static quote: number;", "staticProperty", "UNSUPPORTED_MEMBER"],
    ["static get quote(): number;", "staticMethod", "UNSUPPORTED_MEMBER"],
    ["static quote?(): number;", "staticMethod", "UNSUPPORTED_MEMBER"],
    ["static quote<T>(key: T): number;", "staticMethod", "UNSUPPORTED_SIGNATURE"],
    ["quote(): number;", "staticMethod", "NOT_EXPORTED:fee"],
    ["", "staticMethod", "NOT_EXPORTED:fee"]
  ]) {
    const source = "declare class Parent { static quote(): number; } export declare class Rates extends Parent { " + field + " }";
    const selected = { fee: { owner: "Rates", member: "quote", kind } };
    assert.throws(() => membersFromTypes(source, selected), { message }, field);
  }
  for (const member of ["caller", "name", "length", "prototype", "constructor", "arguments", "__proto__"]) {
    const selected = { fee: { owner: "Rates", member, kind: "staticProperty" } };
    assert.throws(() => membersFromTypes("", selected), { code: "INVALID_MEMBER" }, member);
  }
});

test("membros selecionados preservam aliases e sobrecargas sem incluir estado privado", () => {
  const links = {
    convert: { kind: "method", owner: "rates", member: "quote" },
    unit: { kind: "property", owner: "rates", member: "currency" }
  };
  const manifest = membersFromTypes(`
    type Price = number;
    type Table = { quote(x: Price): Price; quote(x: string): Promise<string>;
      readonly currency: string; internal: unknown; inspect(): object };
    declare const local: Table;
    export { local as rates };
  `, links);
  assert.deepEqual({ ...manifest.functions }, {
    convert: [{ args: ["number"], returns: "number" }, { args: ["string"], returns: "string", async: true }],
    unit: { args: [], returns: "string" }
  });
  assert.deepEqual(manifest.members, links);
  links.unit.owner = "other";
  assert.equal(manifest.members.unit.owner, "rates");
});

test("membros sem origem local, valor somente de tipo e associações protegidas ficam fora do manifesto", () => {
  const spec = { owner: "catalog", member: "rate", kind: "method" };
  for (const text of [
    "declare const catalog: { rate(): number };",
    "declare const catalog: { rate(): number }; export type { catalog };",
    'export { catalog } from "external";',
    "export declare let catalog: { rate(): number };"
  ]) assert.throws(() => membersFromTypes(text, { fee: spec }), { message: "NOT_EXPORTED:catalog" });
  for (const member of ["__proto__", "prototype", "constructor", "a.b", "a-b"]) {
    assert.throws(() => membersFromTypes("", { fee: { ...spec, member } }), { code: "INVALID_MEMBER" });
  }
});

test("constantes de função expõem somente a seleção e seguem aliases de itens e retornos", () => {
  for (const [wrapper, iteration] of [["Iterable", "sync"], ["AsyncIterable", "async"], ["ReadableStream", "stream"]]) {
    const result = signaturesFromTypes(`
      type Row = string;
      type Stream = ${wrapper}<Row>;
      type Read = ((key: (number)) => Stream);
      export declare const rows: Read, internal: { secret: string };
      export declare function list(): Stream;
    `, ["list", "rows"]);
    assert.deepEqual({ ...result }, {
      list: { args: [], returns: "string", iteration },
      rows: { args: ["number"], returns: "string", iteration }
    });
  }
});

test("constantes recusam ciclos, propriedades, construtores, genéricos, parâmetros inseguros e módulos externos", () => {
  for (const [source, message] of [
    ["type A = (A); export declare const f: A;", "UNSUPPORTED_TYPE"],
    ["export declare const f: { (): number; secret: string };", "UNSUPPORTED_SIGNATURE"],
    ["export declare const f: { new(): number };", "UNSUPPORTED_SIGNATURE"],
    ["export declare const f: <T>(x: T) => T;", "UNSUPPORTED_SIGNATURE"],
    ["export declare const f: (this: string) => boolean;", "UNSUPPORTED_PARAMETER"],
    ["export declare const f: (x?: number) => boolean;", "UNSUPPORTED_PARAMETER"],
    ["export declare const f: (x: Promise<string>) => number;", "UNSUPPORTED_TYPE"],
    ["export declare let f: () => boolean;", "NOT_EXPORTED:f"],
    ['import type { Fn } from "untrusted"; export declare const f: Fn;', "UNSUPPORTED_TYPE"]
  ]) assert.throws(() => signaturesFromTypes(source, ["f"]), { message });
});

test("um alias de retorno não contorna o bloqueio de protocolos com significado local", () => {
  for (const name of ["Promise", "Iterable", "AsyncIterable", "ReadableStream"]) {
    for (const prefix of [`type ${name}<T> = T;`, `import type { ${name} } from "other";`,
      `export default class ${name}<T> {}`]) {
      const source = prefix + `type Result = ${name}<string>; export declare const f: () => Result;`;
      assert.throws(() => signaturesFromTypes(source, ["f"]), { message: "UNSUPPORTED_TYPE" });
    }
  }
});

test("signaturesFromTypes: INVALID_SELECTION para seleção vazia ou duplicada", () => {
  assert.throws(() => signaturesFromTypes("", []), { message: "INVALID_SELECTION" });
  assert.throws(() => signaturesFromTypes("", ["foo", "foo"]), { message: "INVALID_SELECTION" });
});

test("signaturesFromTypes: UNSUPPORTED_TYPE para alias circular", () => {
  const text = `
    type A = B;
    type B = A;
    export declare function foo(): A;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_TYPE" });
});

test("signaturesFromTypes: UNSUPPORTED_TYPE para tipo não escalar", () => {
  const text = `
    type MyType = { x: number };
    export declare function foo(): MyType;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_TYPE" });
});

test("tipos externos ficam sem resolução mesmo quando o nome é importado", () => {
  const text = `
    import type { Money } from "external";
    type Price = Money;
    export declare function foo(value: Price): number;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_TYPE" });
});

test("nomes reservados não concedem acesso ao protótipo", () => {
  for (const name of ["constructor", "prototype", "__proto__"]) {
    const text = `export declare function ${name}(): number;`;
    assert.throws(() => signaturesFromTypes(text, [name]), { message: "NOT_EXPORTED:" + name });
  }
});

test("signaturesFromTypes: NOT_EXPORTED para função não exportada", () => {
  const text = `
    declare function foo(): number;
    export declare function bar(): string;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "NOT_EXPORTED:foo" });
});

test("signaturesFromTypes: UNSUPPORTED_PARAMETER para parâmetro opcional", () => {
  const text = `
    export declare function foo(a?: number): number;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_PARAMETER" });
});

test("signaturesFromTypes: UNSUPPORTED_PARAMETER para parâmetro rest", () => {
  const text = `
    export declare function foo(...args: number[]): number;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_PARAMETER" });
});

test("signaturesFromTypes: controle positivo — função simples", () => {
  const text = `
    export declare function add(a: number, b: number): number;
  `;
  const result = signaturesFromTypes(text, ["add"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    add: { args: ["number", "number"], returns: "number" }
  });
});

test("signaturesFromTypes: controle positivo — sobrecarga", () => {
  const text = `
    export declare function process(x: number): number;
    export declare function process(x: string): string;
  `;
  const result = signaturesFromTypes(text, ["process"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    process: [
      { args: ["number"], returns: "number" },
      { args: ["string"], returns: "string" }
    ]
  });
});

test("signaturesFromTypes: controle positivo — boolean e string", () => {
  const text = `
    export declare function isTrue(x: boolean): boolean;
    export declare function greet(name: string): string;
  `;
  const result = signaturesFromTypes(text, ["isTrue", "greet"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    isTrue: { args: ["boolean"], returns: "boolean" },
    greet: { args: ["string"], returns: "string" }
  });
});

test("signaturesFromTypes: controle positivo — seleção parcial", () => {
  const text = `
    export declare function foo(): number;
    export declare function bar(): string;
    export declare function baz(): boolean;
  `;
  const result = signaturesFromTypes(text, ["foo", "baz"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    foo: { args: [], returns: "number" },
    baz: { args: [], returns: "boolean" }
  });
});

test("listas locais expõem somente os nomes públicos selecionados e mantêm sobrecargas", () => {
  const source = `
    declare function hidden(x: number): Promise<number>;
    declare function hidden(x: string): string;
    declare function plain(x: boolean): boolean;
    export { hidden as rate, plain };
  `;
  const selection = signaturesFromTypes(source, ["rate", "plain"]);
  assert.deepEqual(Object.keys(selection), ["rate", "plain"]);
  assert.equal(Object.getPrototypeOf(selection), null);
  assert.deepEqual(selection.rate, [
    { args: ["number"], returns: "number", async: true },
    { args: ["string"], returns: "string" }
  ]);
  assert.deepEqual(selection.plain, { args: ["boolean"], returns: "boolean" });
  assert.throws(() => signaturesFromTypes(source, ["hidden"]), { message: "NOT_EXPORTED:hidden" });
});

test("listas de tipos e reexportações externas não concedem acesso a funções locais", () => {
  const source = "declare function hidden(): number; ";
  for (const suffix of [
    'export { hidden as rate } from "foreign";',
    "export type { hidden as rate };",
    "export { type hidden as rate };"
  ]) {
    assert.throws(() => signaturesFromTypes(source + suffix, ["rate"]), { message: "NOT_EXPORTED:rate" });
  }
});

test("a ordem de declaração não interfere e dois nomes públicos podem apontar à mesma função", () => {
  const source = 'export { f as fee, f as rate }; declare function f(): number; declare function other(x: unknown): unknown;';
  const result = signaturesFromTypes(source, ["rate", "fee"]);
  assert.deepEqual(Object.keys(result), ["rate", "fee"]);
  assert.deepEqual(result.rate, { args: [], returns: "number" });
  assert.deepEqual(result.fee, result.rate);
});

test("exportações ambíguas, padrão e nomes reservados não concedem acesso", () => {
  const source = "declare function a(): string; declare function b(): boolean; ";
  for (const pair of ["a as rate, b as rate", "b as rate, a as rate"]) {
    assert.throws(() => signaturesFromTypes(source + "export { " + pair + " };", ["rate"]),
      { message: "AMBIGUOUS_EXPORT:rate" });
  }
  for (const name of ["default", "__proto__", "constructor", "prototype"]) {
    assert.throws(() => signaturesFromTypes(source + "export { a as " + name + " };", [name]),
      { message: "NOT_EXPORTED:" + name });
  }
});
