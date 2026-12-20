// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

const assert: typeof import("node:assert/strict") = require("node:assert/strict");
const { test }: typeof import("node:test") = require("node:test");
const api: typeof import("../src/sitemath") = require(process.cwd() + "/dist/sitemath.js");

const first = "field origem: hidden = {};";
const invalid = "field idade: number = {};";
const last = "field destino: hidden = {}; on.init(() => { destino = price(1); });";
const html = (code: string, type = "text/x-sitemath") => '<script type="' + type + '">' + code + "</script>";
const markdown = (code: string, language = "sitemath") => "```" + language + "\n" + code + "\n```";

for (const [name, detect, wrap, wrong] of [
  ["HTML", "detectHtml", html, "text/x-sitemath-extra"],
  ["Markdown", "detectMarkdown", markdown, "sitemath-extra"]
] as const) {
  test(name + " preserva ordem, AST e diagnóstico entre blocos sem executar price", () => {
    const source = [wrap(first), wrap(first, wrong), wrap(invalid), wrap(last)].join("\r\n");
    const report = api[detect](source);
    assert.equal(report.languageId, "jcem.pro/sitemath");
    assert.equal(report.found, 3);
    assert.equal(report.valid, 2);
    assert.deepEqual(report.results.map(item => item.valid), [true, false, true]);
    const [start, failure, end] = report.results;
    assert.equal(start.ast?.fields[0].id, "origem");
    assert.equal(failure.ast, undefined);
    assert.equal(failure.error?.code, "MISSING_FIELD_LABEL");
    assert.equal(end.ast?.fields[0].id, "destino");
    assert.equal(end.ast?.events[0].name, "init");
    assert.deepEqual(api.createNodeAdapter()[detect](source), report);
  });

  test(name + " rejeita texto sem marcador, marcador incorreto e bloco incompleto", () => {
    for (const text of ["", first, wrap(first, wrong), wrap(first).slice(0, -1)]) {
      assert.deepEqual(api[detect](text), { languageId: "jcem.pro/sitemath", found: 0, valid: 0, results: [] });
    }
  });
}

test("Markdown não ativa exemplos cercados por blocos de outra linguagem", () => {
  for (const fence of ["````", "~~~"]) {
    const example = [fence + "markdown", markdown(first), fence, markdown(last)].join("\r\n");
    const report = api.detectMarkdown(example);
    assert.equal(report.found, 1, fence);
    assert.equal(report.results[0].ast?.fields[0].id, "destino");
  }
});

test("Markdown requer fechamento do mesmo tipo e de comprimento suficiente", () => {
  const source = ["````sitemath", first, "```"].join("\n");
  assert.equal(api.detectMarkdown(source).found, 0);
  assert.equal(api.detectMarkdown(source + "`").valid, 1);
  assert.equal(api.detectMarkdown("~~~sitemath\r\n" + first + "\r\n~~~").valid, 1);
});

test("HTML ignora conteúdo inerte de templates, inclusive aninhados", () => {
  const source = "<template><template>" + html(first) + "</template>" + html(invalid) + "</template>" + html(last);
  const report = api.detectHtml(source);
  assert.equal(report.found, 1);
  assert.equal(report.results[0].ast?.fields[0].id, "destino");
});
