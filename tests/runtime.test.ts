// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import assert = require("node:assert/strict");
import { test } from "node:test";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { resolveDslData } from "@jeancarloem/dslens/browser";
import { deliver, verifyDownload, type RegistryRecord } from "../scripts/npm-delivery";
import { publicPackage } from "../scripts/release";
import { summarize, verifyReport } from "../scripts/suite-report";

const api = require(resolve("dist/sitemath.js")) as typeof import("../src/sitemath");

test("o relatório da suíte exige todas as etapas e omite texto arbitrário dos logs", () => {
  const revision = "a".repeat(40);
  const step = (name: string) => "> @jeancarloem/sitemath@0.0.3 " + name;
  const counts = (n: number) => ["tests " + n, "pass " + n, "fail 0", "cancelled 0", "skipped 0", "todo 0"]
    .map(row => "ℹ " + row).join("\n");
  const log = [step("check:all"), step("check"), step("lint"), step("typecheck"), step("docs:check"),
    counts(2), step("test"), "private build detail", counts(11), step("test:targets"), step("validate:package"),
    step("agent:doctor"), step("agent:rcf:trace"), step("test:site"), "  3 passed (5s)"].join("\n");
  const parse = (text: string) => summarize(text, revision, "123", "2");
  const result = { revision, run: "123", attempt: "2", documents: 2, product: 11, browser: 3 };
  assert.deepEqual(parse(log.replaceAll("\n", "\r\n")), result);
  assert.deepEqual(parse(log.replaceAll("ℹ", "#")), result);
  assert.deepEqual(verifyReport({ ...result, log: "secret" }, revision, "123"), result);
  for (const [original, change] of [
    ["fail 0", "fail 1"], ["skipped 0", "skipped 1"], ["pass 11", "pass 10"], ["pass 11", "pass 0"],
    ["cancelled 0", "cancelled 1"], ["todo 0", "todo 1"],
    ["3 passed", "3 failed"], ["3 passed", "1 flaky\n3 passed"], ["3 passed", "0 passed"],
    [step("agent:doctor"), ""], [step("test"), step("test") + "\n" + step("test")]
  ]) assert.throws(() => parse(log.replace(original, change)), /SUITE_/);
  for (const bad of [{ revision: "b".repeat(40) }, { run: "124" }, { attempt: "../2" }, { browser: 1.5 },
    { product: -1 }, { documents: NaN }]) {
    assert.throws(() => verifyReport({ ...result, ...bad }, revision, "123"), /SUITE_REPORT/);
  }
  assert.throws(() => verifyReport(null, revision, "123"), /MISSING/);
});

test("a entrega usa o perfil consumidor e exclui anexos e scripts internos do pacote", () => {
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  const output = publicPackage(pkg, "0.0.2");
  assert.equal(output.version, "0.0.2");
  assert.equal(pkg.agentsGovernance.repositoryProfile, "consumer");
  assert.deepEqual(pkg.agentsGovernance.release.assets, [
    { source: "out/sitemath-{version}.tgz", name: "sitemath-{version}.tgz" }
  ]);
  for (const key of ["scripts", "agentsGovernance", "agentsUpstream", "devDependencies"]) assert.ok(!(key in output));
  assert.deepEqual(output.dependencies, pkg.dependencies);
  assert.deepEqual(output.exports, pkg.exports);
  assert.equal(pkg.files.length, 7);
  assert.ok(pkg.files.every((entry: string) => /^dist\/(extensions|sitemath)\.[a-z.]+$/u.test(entry)));
  const policy = require(resolve(".ia.rules/core/runtime/scripts/release-trigger-policy.js"));
  const assets = [{ name: "sitemath-0.0.2.tgz", size: 3, sha256: "a".repeat(64) }];
  const uploaded = { name: assets[0].name, size: 3, digest: "sha256:" + assets[0].sha256, state: "uploaded" };
  policy.assertProductAssets({ assets }, [uploaded]);
  for (const entries of [[], [uploaded, uploaded], [{ ...uploaded, size: 1 }], [{ ...uploaded, digest: "sha256:0" }]])
    assert.throws(() => policy.assertProductAssets({ assets }, entries), /ASSET/);
});

test("a confirmação NPM exige o digest e latest sem repetir publicação nem sobrescrever outra versão", async () => {
  const version = "0.0.2";
  const integrity = "sha512-test";
  const record = (hash = "", latest = version): RegistryRecord => ({
    name: "@jeancarloem/sitemath", "dist-tags": { latest },
    versions: hash ? { [version]: { dist: { integrity: hash } } } : {}
  });
  const immediate = async () => {};
  let writes = 0;
  const publish = () => { writes++; };
  const sequence = [record("", "0.0.1"), record(integrity, "0.0.1"), record(integrity)];
  await deliver(version, integrity, async () => sequence.shift()!, publish, immediate);
  assert.equal(writes, 1);
  assert.equal(sequence.length, 0);
  await deliver(version, integrity, async () => record(integrity), publish, immediate);
  await assert.rejects(deliver(version, integrity, async () => record("wrong"), publish, immediate), /VERSION_CONFLICT/);
  await assert.rejects(deliver(version, integrity, async () => record("", "0.0.3"), publish, immediate), /VERSION_STEP/);
  await assert.rejects(deliver(version, integrity, async () => record(integrity, "0.0.1"), publish, immediate), /PENDING/);
  await assert.rejects(deliver(version, integrity, async () => { throw Error("offline"); }, publish, immediate), /offline/);
  assert.equal(writes, 1);
  await assert.rejects(deliver(version, integrity, async () => record("", "0.0.1"),
    () => { writes++; throw Error("refused"); }, immediate), /refused/);
  assert.equal(writes, 2);
});

test("o npm pode exibir a versão antes do download público, inclusive na retomada", async () => {
  const version = "0.0.2";
  const name = "@jeancarloem/sitemath";
  const integrity = "sha512-example";
  const bytes = Buffer.from("tarball");
  const visible = { name, versions: { [version]: { dist: { integrity } } }, "dist-tags": { latest: version } };
  let downloads = 0, elapsed = 0, writes = 0;
  const pause = async (ms: number) => { elapsed += ms; };
  const publish = () => { writes++; };
  const check = () => verifyDownload(version, bytes, async (url, options) => {
    assert.equal(url, "https://registry.npmjs.org/@jeancarloem/sitemath/-/sitemath-0.0.2.tgz");
    assert.equal(options?.redirect, "error");
    return ++downloads < 8 ? new Response(null, { status: 404 }) : new Response("tarball");
  });
  await deliver(version, integrity, async () => visible, publish, pause, check);
  assert.equal(downloads, 8);
  assert.equal(writes, 0);
  assert.ok(elapsed > 15000);
  elapsed = 0;
  await assert.rejects(deliver(version, integrity, async () => visible, publish, pause, async () => false), /PENDING/);
  assert.equal(elapsed, 600000);
  assert.equal(writes, 0);
  for (const text of ["", "tar", "tarballs", "tamper!"]) {
    await assert.rejects(verifyDownload(version, bytes, async () => new Response(text)), /DOWNLOAD_CONFLICT/);
  }
  await assert.rejects(verifyDownload(version, bytes, async () => new Response(null, { status: 403 })), /HTTP_403/);
});

test("os dois bundles reais incluem apenas os componentes aprovados e nenhum compilador de manifesto", async () => {
  const { build } = await import("vite");
  const { engines } = JSON.parse(readFileSync("dist/sitemath.manifest.json", "utf8"));
  const previous = { SITEMATH_WASM_SHA256: process.env.SITEMATH_WASM_SHA256, NODE_ENV: process.env.NODE_ENV };
  const root = process.cwd().replaceAll("\\", "/") + "/";
  try {
    for (const hash of ["", engines.wasm.sha256]) {
      process.env.SITEMATH_WASM_SHA256 = hash;
      const output = await build({ configFile: "vite.library.config.ts", logLevel: "silent", build: { write: false } });
      const chunks = [output].flat().flatMap(item => {
        assert.ok("output" in item);
        return item.output;
      });
      assert.equal(chunks.length, 1);
      const chunk = chunks[0];
      assert.ok(chunk.type === "chunk");
      assert.equal(chunk.fileName, hash ? "sitemath.wasm.mjs" : "sitemath.js");
      assert.equal(chunk.code, readFileSync(resolve("dist", chunk.fileName), "utf8"));
      assert.deepEqual([...chunk.imports, ...chunk.dynamicImports], []);
      assert.deepEqual(chunk.moduleIds.map(id => {
        const path = id.replaceAll("\\", "/");
        assert.ok(path.startsWith(root), path);
        return path.slice(root.length);
      }).sort(), [
        "src/sitemath.ts", "src/extensions.ts", "src/worker-hook.ts", hash ? "src/rust/engine.mts" : "src/engine.ts",
        "node_modules/@jeancarloem/dslens/dist/javascript/browser/components/resolve-data.js",
        "node_modules/@jeancarloem/formulakit/dist/math/basic/index.mjs"
      ].sort());
    }
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("inventário de dependências do bundle e integridade dos hooks gerados", () => {
  const manifest = JSON.parse(readFileSync("dist/sitemath.manifest.json", "utf8"));
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  assert.deepEqual(manifest.dependencies, ["@jeancarloem/dslens", "@jeancarloem/formulakit"].map(name => {
    const { version, license, resolved, integrity } = lock.packages["node_modules/" + name];
    return { name, version, license, source: resolved, integrity };
  }));
  for (const file of ["publish.js", "release.js"]) {
    const contents = (directory: string) => readFileSync(resolve(directory, file), "utf8").replace(/\r\n/g, "\n");
    assert.equal(contents(".ia.rules/hooks"), contents(".tmp/tools/scripts"));
  }
});

test("seletores locais do DSLens preservam texto, ausência, índice e restrições de acesso", async () => {
  const data = { items: [{ price: 4 }, { price: 12.5 }] };
  for (const [path, expected] of [[".items[1].price", "12.5"], [".items[2]", null], [".constructor", null], ["bad", null]] as const) {
    assert.equal(resolveDslData(data, path), expected);
    const result = await run('total = select(price(1), "' + path + '");', { price: () => data });
    assert.deepEqual(result.errors, []);
    assert.equal(result.value, expected);
  }
  for (const args of ['{}, 1', '1, ".x"', '{}', '{}, ".x", 1']) {
    assert.deepEqual((await run("total = select(" + args + ");")).errors, ["INVALID_SELECTOR"]);
  }
});

test("a preparação confere os dois artefatos, a integridade e a ausência de WASM na entrada TS", () => {
  const { runReleaseHook } = require(resolve(".ia.rules/scenarios/release/scripts/release-hooks.js"));
  assert.ok(runReleaseHook("prepare").executed);
  assert.doesNotMatch(readFileSync("dist/sitemath.js", "utf8"), /WebAssembly|\.wasm\b/u);
});

test("o atributo type precisa pertencer ao próprio script ativo", () => {
  const marker = 'type="text/x-sitemath"';
  const valid = '<script ' + marker + '>field a: hidden = {};</script>';
  for (const example of [
    "<!-- " + valid + " -->", "<textarea>" + valid + "</textarea>",
    "<script>const text = '" + valid + "';</script>", "<div title='" + valid + "'></div>",
    valid.replace(marker, "data-" + marker), valid.replace(marker, "title=' " + marker + "'"),
    valid.replace(marker, 'type="text/plain" ' + marker), valid.replace("script ", "script-demo ")
  ]) assert.equal(api.detectHtml(example).found, 0, example);
  assert.equal(api.detectHtml(valid.replace(marker, 'data-tip=">" ' + marker)).valid, 1);
  assert.equal(api.detectHtml(valid.replace(marker, "type=text/x-sitemath")).valid, 1);
});

/** Documento mínimo com fila e eventos reais, sem temporizadores ou serviços externos. */
class Control extends EventTarget {
  textContent = "";
  children: Control[] = [];
  append(child: Control): void { this.children.push(child); }
  setAttribute(): void {}
  insertAdjacentElement(): void {}
}

/** Executa somente a distribuição compilada e aguarda inclusive as ações de erro. */
async function run(source: string, options: Parameters<typeof api.mount>[1] = {}) {
  const script = new Control();
  script.textContent = 'field total: hidden = { value: 0 }; on.init(() => { ' + source + ' });';
  const doc = { createElement: () => new Control(), querySelectorAll: () => [script] };
  const errors: string[] = [];
  const [instance] = api.mount(doc as unknown as Document, options);
  assert.ok(instance?.form, JSON.stringify(instance));
  instance.form.addEventListener("sitemath:error", event => errors.push((event as CustomEvent).detail.code));
  await new Promise<void>(done => setImmediate(done));
  return { value: instance.fields.total, errors, instance };
}

test("limite padrão, precedência e rejeição de configuração inválida", () => {
  const file = { sitemath: { runtime: { defaultMaxIterations: 29 } } };
  assert.equal(api.configure().maxIterations, 500);
  assert.equal(api.configure({}, { file }).maxIterations, 29);
  assert.equal(api.configure({}, { exported: { maxIterations: 17 }, file }).maxIterations, 17);
  assert.equal(api.configure({ maxIterations: 1 }, { exported: { maxIterations: 0 }, file }).maxIterations, 1);
  assert.equal(api.configure({ maxIterations: api.MAX_ITERATIONS }).maxIterations, api.MAX_ITERATIONS);
  for (const maxIterations of [0, -1, 0.1, NaN, Infinity, api.MAX_ITERATIONS + 1, "10", null]) {
    assert.throws(() => api.configure({ maxIterations: maxIterations as number }), { code: "INVALID_ITERATION_LIMIT" });
    const file = { sitemath: { runtime: { defaultMaxIterations: maxIterations } } };
    assert.throws(() => api.configure({}, { file }), { code: "INVALID_ITERATION_LIMIT" });
    assert.equal(api.configure({ maxIterations: 3 }, { file }).maxIterations, 3);
  }
  for (const key of ["price", "onNotify"]) assert.throws(() => api.configure({ [key]: 1 }), { code: "INVALID_CALLBACK" });
  assert.ok(Object.isFrozen(api.configure()));
});

test("laços vazios e aninhados compartilham o limite por ação", async () => {
  const options = { maxIterations: 3 };
  const ok = await run("for (let i: number = 0; i < 3; i++) { total += 1; }", options);
  assert.equal(ok.value, 3);
  ok.instance.run("init");
  await new Promise<void>(done => setImmediate(done));
  assert.equal(ok.instance.fields.total, 6);
  for (const body of ["", "for (let j: number = 0; j < 2; j++) {}"]) {
    const result = await run("for (let i: number = 0; i < 4; i++) {" + body + "}", options);
    assert.deepEqual(result.errors, ["ITERATION_LIMIT"]);
  }
});

test("dados reais e semântica numérica do contrato público", async () => {
  const cases: [string, unknown][] = [
    ["sum([330759736, 348698])", 331108434], ["max(9.5, 8.8, 8.6)", 9.5],
    ["min(9.5, 8.8, 8.6)", 8.6], ["2 + 3 * 4 - 6 / 2", 11],
    ["-7 % 3", -1], ["-6 % 3", -0], ["1 / 0", Infinity], ["0 / 0", NaN],
    ["min()", Infinity], ["max()", -Infinity], ['sum(["2", 4])', 6],
    ['"R$ " + 3', "R$ 3"], ["false && price(1)", false], ["true || price(1)", true]
  ];
  for (const [expression, expected] of cases) {
    const output = await run("total = " + expression + ";");
    assert.deepEqual(output.errors, [], expression);
    assert.equal(output.value, expected, expression);
  }
});

test("itera apenas o prefixo e encerra o produtor ao alcançar o limite", async () => {
  let closed = false;
  function* values() {
    try { yield 1; yield 2; throw Error("leitura excessiva"); }
    finally { closed = true; }
  }
  const result = await run("for (const n of limit(price(0), 2)) { total += n; }", { price: values });
  assert.equal(result.value, 3);
  assert.deepEqual(result.errors, []);
  assert.ok(closed);
});

test("rejeita dados herdados, alteração de funções e chamadas fora da lista", async () => {
  for (const name of ["constructor", "__proto__", "prototype"]) {
    assert.throws(() => api.parse("field " + name + ": hidden = {};"), { code: "INVALID_IDENTIFIER" });
  }
  assert.throws(() => api.parse("field a: hidden = {}; field a: hidden = {};"), { code: "DUPLICATE_FIELD" });
  for (const code of ["total = fields.toString;", "price = 1;", "total = inexistente;", "total = price(1);", "event.preventDefault();"]) {
    const output = await run(code);
    assert.equal(output.errors.length, 1, code);
    assert.equal(output.value, 0);
  }
});

test("falha no resolvedor não contamina a próxima ação nem outra instância", async () => {
  let count = 0;
  const failing = await run("total = price(2);", { price: () => { if (!count++) throw Error("indisponível"); return 8; } });
  assert.deepEqual(failing.errors, ["RUNTIME_ERROR"]);
  failing.instance.run("init");
  const independent = await run("total = 9;");
  assert.equal(failing.instance.fields.total, 8);
  assert.equal(independent.value, 9);
  assert.equal(failing.errors.length, 1);
});

test("API de preços simulada com relógio virtual, esquema, falhas e recuperação", async () => {
  // O contrato price é síncrono. Latência e transporte pertencem ao anfitrião.
  const frames: Array<{ status: number; delay: number; rows: Array<{ id: number; value?: unknown }> | null; expected?: number }> = [
    { status: 200, delay: 10, rows: [{ id: 2, value: 15 }, { id: 1, value: 9 }], expected: 30 },
    { status: 200, delay: 20, rows: [] },
    { status: 200, delay: 10, rows: [{ id: 2 }] },
    { status: 200, delay: 0, rows: [{ id: 2, value: "15" }] },
    { status: 200, delay: 2, rows: [{ id: 2, value: 2 }, { id: 2, value: 3 }] },
    { status: 200, delay: 0, rows: null },
    { status: 200, delay: 101, rows: [{ id: 2, value: 7 }] },
    { status: 429, delay: 1, rows: [] },
    { status: 503, delay: 5, rows: [] },
    { status: 200, delay: 100, rows: [{ id: 2, value: 12.5 }], expected: 25 }
  ];
  let tick = 0;
  for (const frame of frames) {
    const start = tick;
    const price = (id: unknown) => {
      tick += frame.delay;
      if (tick - start > 100) throw Error("timeout");
      if (frame.status !== 200) throw Error("HTTP " + frame.status);
      const matches = frame.rows?.filter(row => row.id === id);
      if (matches?.length !== 1 || typeof matches[0].value !== "number") throw Error("valor indisponível");
      return matches[0].value;
    };
    const output = await run("total = price(2) * 2;", { price });
    assert.equal(tick - start, frame.delay);
    assert.equal(output.value, frame.expected ?? 0);
    assert.deepEqual(output.errors, frame.expected === undefined ? ["RUNTIME_ERROR"] : []);
  }
});
