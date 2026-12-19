// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/jcempro/sitemath
// Uso, cópia, modificação e distribuição conforme a MPL-2.0 (https://www.mozilla.org/MPL/2.0/).
// RCF.md §§14 e 18.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { prepareDocumentation } from "../scripts/documentation.js";

/** Lê o original sem depender das quebras de linha do Git no sistema local. */
function source(file: string): string {
  return readFileSync(resolve(__dirname, "../../..", file), "utf8").replaceAll("\r\n", "\n");
}

test("Pages abre em inglês, mantém o documento e oferece os três idiomas sem JavaScript", () => {
  const pages = prepareDocumentation();
  assert.equal(pages.length, 6);
  for (const { page, next } of pages) {
    assert.match(next, new RegExp('<html lang="' + page.lang.code + '">'));
    assert.doesNotMatch(next, /<script\b/i);
    if (["index.html", "rcf.html"].includes(page.output)) assert.equal(page.lang.code, "en-US");
    for (const { page: target } of pages) {
      if (target.doc === page.doc) {
        assert(next.includes('hreflang="' + target.lang.code + '" href="' + target.output + '"'));
        assert(next.includes('<a lang="' + target.lang.code + '" hreflang="' + target.lang.code + '" href="' + target.output + '"'));
      }
      if (target.lang === page.lang) assert(next.includes('<a href="' + target.output + '"'));
    }
    for (const [, id] of next.matchAll(/href="#([^"]+)"/g)) assert(next.includes('id="' + id + '"'), id);
  }
});

test("rejeita edição isolada, remoção, inclusão, comando divergente e link quebrado", () => {
  for (const [file, from, to] of [
    ["README.md", "biblioteca", "ferramenta"],
    ["i18n/RCF.es.md", "## 2.", "2."],
    ["i18n/README.en-US.md", "## Getting started", "Extra paragraph\n\n## Getting started"],
    ["i18n/README.es.md", "npm run check", "npm run typo"],
    ["i18n/RCF.en-US.md", "README.en-US.md", "README.es.md"],
    ["RCF.md", "i18n/RCF.es.md", "ausente.md"],
    ["i18n/RCF.es.md", "500", "501"]
  ]) {
    assert(source(file).includes(from));
    assert.throws(() => prepareDocumentation(name => name === file ? source(name).replace(from, to) : source(name)),
      /parcial|divergentes|diverge de package.json|Idioma|Seletor/);
  }
});

test("aceita uma nova seção equivalente nos três idiomas", () => {
  const pages = prepareDocumentation(file => {
    if (!file.includes("README")) return source(file);
    const title = file.endsWith(".es.md") ? "Novedades" : file.endsWith(".en-US.md") ? "News" : "Novidades";
    return source(file) + "\n## " + title + "\n";
  });
  assert.equal(pages.filter(p => /<h2 [^>]+>(Novedades|News|Novidades)<\/h2>/.test(p.next)).length, 3);
});

test("um limite errado nos três README ainda diverge do manifesto e do RCF", () => {
  assert.throws(() => prepareDocumentation(file => file.includes("README")
    ? source(file).replace(/maxIterations: \d+/, "maxIterations: -1")
    : source(file)), /diverge de package.json/);
});
