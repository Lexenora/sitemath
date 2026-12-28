// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/jcempro/sitemath
// Uso, cópia, modificação e distribuição conforme a MPL-2.0 (https://www.mozilla.org/MPL/2.0/).
// RCF.md §§14, 18 e 22.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { prepareDocumentation, prepareGuides } from "../scripts/documentation.js";
import { recentSelector } from "../scripts/portal-history";

import { publishedOrder, verifyChoices } from "../scripts/published-history.js";

import { confirmUpload } from "../scripts/pages-artifact.js";

test("guias atuais usam somente destinos públicos e recusam conteúdo privado", () => {
  const pages = [...prepareDocumentation(), ...prepareGuides()];
  const files = new Set(pages.map(item => item.path));
  for (const { path, next } of pages) {
    assert.match(next, /href="usage.html"/);
    assert.match(next, /href="technical.html"/);
    assert.doesNotMatch(next, /<script\b/i);
    for (const [, href] of next.matchAll(/<a [^>]*href="([^"]+)"/gu)) {
      if (href.startsWith("https://")) continue;
      if (href.startsWith("#")) assert(next.includes('id="' + href.slice(1) + '"'), path + " " + href);
      else assert(files.has("docs/" + href), path + " " + href);
    }
  }
  for (const name of ["../package.json", "../.git/config", "../.ia.rules/continue.ia", "missing.md"])
    assert.throws(() => prepareGuides(file => source(file) + "\n[Interno](" + name + ")\n"), /Link inválido/);
});

test("Pages espera o índice da tentativa e recusa duplicação, troca, expiração e ausência persistente", async () => {
  const sha = "a".repeat(40);
  const upload = { name: "github-pages-2", id: "1234", sha };
  const item = { id: 1234, name: upload.name, expired: false, size_in_bytes: 1, workflow_run: { head_sha: sha } };
  const empty = { total_count: 0, artifacts: [] };
  const one = { total_count: 1, artifacts: [item] };
  const delays: number[] = [];
  const pause = async (ms: number) => { delays.push(ms); };
  let reads = 0;
  await confirmUpload(upload, () => ++reads === 3 ? one : empty, pause);
  assert.equal(reads, 3);
  assert.deepEqual(delays, [2000, 4000]);
  delays.length = 0;
  for (const invalid of [{ ...one, total_count: 0 }, { total_count: 2, artifacts: [item, item] }])
    await assert.rejects(confirmUpload(upload, () => invalid, pause), /PAGES_ARTIFACT_INDEX/);
  for (const change of [{ id: 999 }, { expired: true }, { size_in_bytes: 0 }, { name: "github-pages-1" },
    { workflow_run: { head_sha: "b".repeat(40) } }])
    await assert.rejects(confirmUpload(upload, () => ({ ...one, artifacts: [{ ...item, ...change }] }), pause),
      /PAGES_ARTIFACT_MISMATCH/);
  await assert.rejects(confirmUpload(upload, () => { throw Error("403"); }, pause), /403/);
  assert.deepEqual(delays, []);
  await assert.rejects(confirmUpload(upload, () => empty, pause), /PAGES_ARTIFACT_PENDING/);
  assert.deepEqual(delays, [2000, 4000, 6000, 8000, 10000]);
});

test("auditoria da publicação recusa revisão alheia, estados repetidos e navegação incorreta", () => {
  const states = ["a", "b"].map((key, i) => ({ label: "v0.0." + (i + 1), digest: key.repeat(64) }));
  const [a, b] = states.map(item => item.digest);
  const history = { latest: b, states, releases: states };
  const order = publishedOrder(history, "v0.0.2", b);
  assert.deepEqual(order, [b, a]);
  assert.throws(() => publishedOrder(history, "v0.0.1", a), /HISTORY_REVISION/);
  assert.throws(() => publishedOrder({ ...history, states: [states[1], states[1]] }, "v0.0.2", b), /HISTORY_INVENTORY/);
  const file = "states/" + a + "/guides/usage.md.html";
  const html = '<header><select id="version"><option value="../../' + b +
    '/README.md.html">B</option><option value="../README.md.html" selected>A</option></select></header>';
  assert.doesNotThrow(() => verifyChoices(html, file, order));
  assert.throws(() => verifyChoices(html, file, [a]), /HISTORY_COUNT/);
  assert.throws(() => verifyChoices(html.replace(" selected", ""), file, order), /HISTORY_SELECTION/);
  for (const target of ["https://example.invalid/", "javascript:alert(1)", "../../" + a + "/README.md.html"])
    assert.throws(() => verifyChoices(html.replace("../../" + b + "/README.md.html", target), file, order), /HISTORY_TARGET/);
});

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

test("o portal rejeita documentos fora da lista pública mesmo se existirem na raiz", () => {
  assert.throws(() => prepareDocumentation(file => source(file) +
    "\n[Interno](" + (file.startsWith("i18n/") ? "../" : "") + "package.json)\n"), /Link inválido/);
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

test("a marca tem três composições, cinco variantes e imagens sociais nas dimensões anunciadas", () => {
  function dimensions(name: string) {
    const file = readFileSync(resolve(__dirname, "../../../brand", name));
    assert.equal(file.toString("hex", 0, 8), "89504e470d0a1a0a", name);
    return [file.readUInt32BE(16), file.readUInt32BE(20)];
  }
  for (const layout of ["symbol","horizontal","vertical"]) {
    for (const color of ["light","dark","black","white","gray"]) {
      const base = layout + "-" + color;
      const svg = source("brand/" + base + ".svg");
      assert.doesNotMatch(svg, /<(?:text|image|script)\b/iu);
      const [,w,h] = /viewBox="0 0 (\d+) (\d+)"/u.exec(svg)!;
      const sizes = [128,256,512,1024,2048,4096];
      if (layout === "symbol") sizes.push(16,32,48,64);
      for (const n of sizes)
        assert.deepEqual(dimensions(base + "-" + n + ".png"), [n,Math.round(n * Number(h) / Number(w))]);
    }
  }
  for (const n of [16,32,48,180,192,512])
    assert.deepEqual(dimensions((n < 100 ? "favicon-" : "icon-") + n + ".png"), [n,n]);
  for (const n of [1200,2400]) assert.deepEqual(dimensions("share-" + n + ".png"), [n,n*0.525]);
  for (const { next } of [...prepareDocumentation(), ...prepareGuides()]) {
    assert.match(next, /rel="canonical" href="https:\/\/sitemath\.jcem\.pro\/docs\//);
    assert.match(next, /horizontal-dark\.svg/);
    assert.match(next, /favicon\.svg/);
    assert.match(next, /share-1200\.png/);
  }
});
