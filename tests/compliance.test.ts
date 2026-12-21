// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§20–21
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { manifestFromJson } from "../scripts/association";
import { reviewIntegration } from "../scripts/compliance";

const read = (p: string) => readFileSync(p, "utf8");
const example = (name: string) => read("examples/integration/" + name);
const types = example("sensor.d.ts"), full = example("full.json"), host = example("host.json");
const norm = read("DSL-INTEGRATION-COMPLIANCE.md");
const pkg = JSON.parse(read("package.json"));
const report = { ...JSON.parse(example("report.json")), siteMath: pkg.version,
  tests: ["C05 · conferência de metadados em andamento"] };
const review = (changes = {}) => reviewIntegration(types, full, JSON.stringify({ ...report, ...changes }), host);

test("C01–C03 e C12–C13 · a norma vigente integra as seis fontes e o histórico", () => {
  const name = "DSL-INTEGRATION-COMPLIANCE.md";
  for (const doc of ["README", "RCF"]) for (const locale of ["", "en-US", "es"]) {
    const path = locale ? "i18n/" + doc + "." + locale + ".md" : doc + ".md";
    assert.ok(read(path).includes("](" + (locale ? "../" : "") + name + ")"), path);
  }
  assert.ok(JSON.parse(read("config/documentation.json")).documents.includes(name));
  for (const [,link] of norm.matchAll(/\]\(([^)]+)\)/gu))
    if (!link.startsWith("https://")) assert.ok(existsSync(link), link);
  for (const key of [report.standard, report.rcf, report.language, report.association, ...report.profiles, ...report.modes])
    assert.ok(norm.includes(key), key);
  assert.equal([...norm.matchAll(/^## C\d\d ·/gmu)].length, 13);
  assert.equal([...norm.matchAll(/^- \[ \] C/gmu)].length, 6);
  assert.match(read("RCF.md"), /sitemath\/association\/v1/);
  assert.match(read("RCF.md"), /gramática `0\.1`/);
  for (const artifact of report.artifacts) assert.ok(example(artifact).length);
});

test("C04–C05 · a seleção cresce sem autorizar calibração, tipos alterados ou política excedente", () => {
  for (const [name, expected] of [["minimal", ["above"]], ["intermediate", ["above", "unit"]]] as const) {
    const manifest = manifestFromJson(types, example(name + ".json"));
    assert.deepEqual(Object.keys(manifest.functions), expected);
    assert.equal(manifest.contractSha256, undefined);
  }
  const result = review();
  assert.equal(result.verdict, "revalidate");
  assert.equal(review({ modes: ["build"], profiles: ["tipos"] }).verdict, "revalidate");
  assert.throws(() => review({ modes: ["build"] }), /REPORT_PROFILES/);
  assert.deepEqual(Object.keys(result.manifest.functions).sort(), [...report.symbols].sort());
  assert.ok(!Object.hasOwn(result.manifest.functions, "calibrate"));
  assert.throws(() => reviewIntegration(types + " ", full, JSON.stringify(report), host), /DECLARATION_MISMATCH/);
  assert.throws(() => reviewIntegration(types, full + " ", JSON.stringify(report), host), /HOST_CONTRACT_MISMATCH/);
  assert.throws(() => reviewIntegration(types, full, JSON.stringify(report),
    host.replace('"worker"', '"worker","network"')), /HOST_CAPABILITY_MISMATCH/);
});

test("C06–C07 · o sensor funciona sem a DSL e o adaptador mantém a semântica e o cancelamento", async () => {
  const url = (file: string) => pathToFileURL(resolve("examples/integration", file)).href;
  assert.doesNotMatch(example("sensor.mjs"), /\b(?:import|require)\b/u);
  assert.ok(pkg.files.every((file: string) => !file.includes("integration")));
  const sensor = await import(url("sensor.mjs"));
  assert.deepEqual([...sensor.rows()], [3, 12]);
  assert.equal(await sensor.kilograms("12kg"), 12);
  await assert.rejects(sensor.kilograms("12lb"), /UNIT/);
  await assert.rejects(sensor.kilograms("9007199254740992kg"), /RANGE/);
  const api = require(resolve("dist/sitemath.js"));
  const { load } = await import(url("adapter.mjs"));
  const controller = new AbortController();
  const binding = await load(api, controller.signal);
  assert.equal(binding.contractSha256, review().manifest.contractSha256);
  assert.equal(binding.version, report.integrationVersion);
  assert.deepEqual(Object.keys(binding.functions).sort(), ["above", "kilograms", "readings", "rows", "sample", "scale"]);
  for (const n of [-1, 0, 1, Number.MAX_VALUE])
    assert.equal(binding.functions.above(n, 0), sensor.above(n, 0));
  assert.equal(binding.functions.scale.unit, sensor.scale.unit);
  assert.deepEqual([...binding.functions.rows()], [...sensor.rows()]);
  const reader = binding.functions.readings().getReader();
  assert.deepEqual(await reader.read(), { done: false, value: 12 });
  assert.equal((await reader.read()).done, true);
  reader.releaseLock();
  controller.abort();
  await assert.rejects(load(api, controller.signal), { name: "AbortError" });
  await assert.rejects(binding.functions.sample(controller.signal), { name: "AbortError" });
});

test("C08–C11 · exemplos normativos preservam as importações e os limites sem acionar a carga", () => {
  const api = require(resolve("dist/sitemath.js"));
  let loads = 0;
  const registry = api.createRegistry([{ ...review().manifest, load() { loads++; throw Error(); } }]);
  const programs = [...norm.matchAll(/^`{3}sitemath\r?\n([\s\S]*?)^`{3}/gmu)].map(match => match[1]);
  assert.deepEqual(programs.map(code => api.parse(code, registry).imports.length), [6, 1]);
  assert.throws(() => api.parse(programs[0].replace('12 @ 3', '12 @ 3 @'), registry));
  assert.throws(() => api.parse(programs[1].replace('dependency.available("sensor", "above")', 'true'), registry),
    { code: "OPTIONAL_UNGUARDED" });
  assert.equal(loads, 0);
  assert.equal(registry.status("sensor"), "unverified");
});

test("C12–C13 · o relatório recusa alegações sem correspondência e revisões obsoletas", () => {
  for (const change of [{ profiles: ["completo"] }, { standard: "retirada" }, { rcf: "antigo" },
    { verdict: "conformant", deviations: ["falha"] }, { tests: [] }, { authorize: true }])
    assert.throws(() => review(change), /INVALID_COMPLIANCE_REPORT/);
  for (const change of [{ library: "outro" }, { siteMath: "999.0.0" }, { integrationVersion: "1.0.1" }])
    assert.throws(() => review(change), /REPORT_IDENTITY/);
  assert.throws(() => review({ symbols: [...report.symbols, "calibrate"] }), /REPORT_SYMBOLS/);
  assert.throws(() => review({ permissions: [] }), /REPORT_PERMISSIONS/);
  assert.throws(() => review({ profiles: ["tipos"] }), /REPORT_PROFILES/);
  assert.throws(() => review({ modes: ["direta"] }), /REPORT_MODES/);
  assert.throws(() => reviewIntegration(types, full, '{"library":"outro",' + JSON.stringify(report).slice(1), host),
    /DUPLICATE_ASSOCIATION_KEY/);
});
