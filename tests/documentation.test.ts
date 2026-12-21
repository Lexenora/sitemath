// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/jcempro/sitemath
// Uso, cópia, modificação e distribuição conforme a MPL-2.0 (https://www.mozilla.org/MPL/2.0/).
// RCF.md §§14, 18 e 22.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { prepareDocumentation } from "../scripts/documentation.js";
import { recentSelector } from "../scripts/portal-history";

test("o histórico preserva dez estados distintos, versões repetidas e arquivos antigos", () => {
  const states = Array.from({ length: 12 }, (_, index) => ({ digest: "id" + (12 - index) }));
  const render = (list: typeof states, selected: number) => '<label><select id="version">' +
    list.map(({ digest }, i) => '<option value="../' + digest + '/README.md.html"' +
      (selected === i ? " selected" : "") + ">" + digest + "</option>").join("") +
    '</select></label> <button type="button">Abrir</button><main>Dados</main>';
  for (const count of [1, 3, 10]) {
    const list = states.slice(0, count);
    const html = render(list, 0);
    assert.equal(recentSelector(html, { latest: "id12", states: list, releases: list.slice().reverse() }), html);
  }
  const history = { states, releases: [...states].reverse().concat(states[11], states[11]), latest: "id1" };
  const html = render(states, 11);
  const expected = ["id1", "id12", "id11", "id10", "id9", "id8", "id7", "id6", "id5", "id4"];
  const latest = recentSelector(html, history);
  assert.deepEqual([...latest.matchAll(/>(id\d+)<\/option>/gu)].map(match => match[1]), expected);
  assert.ok(latest.includes('selected>id1</option>'));
  assert.ok(latest.endsWith("</details><main>Dados</main>"));
  const archived = recentSelector(render(states, 10), history);
  assert.ok(archived.includes('href="../id2/README.md.html" aria-current="true"'));
  assert.ok(archived.includes("Estado arquivado · id2"));
  assert.equal(archived.match(/ selected>/gu)?.length, 1);
  assert.throws(() => recentSelector("", history), /PORTAL_SELECTOR_MISSING/);
  assert.throws(() => recentSelector(html.replace("../id4/", "../id5/"), history), /PORTAL_SELECTOR_MISMATCH/);
  assert.throws(() => recentSelector(html, { ...history, latest: "missing" }), /PORTAL_SELECTOR_MISMATCH/);
});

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
