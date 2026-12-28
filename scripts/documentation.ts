// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/jcempro/sitemath
// Uso, cópia, modificação e distribuição conforme a MPL-2.0 (https://www.mozilla.org/MPL/2.0/).
// RCF.md §§14 e 18.
import { readFileSync, existsSync } from "node:fs";
import { resolve, posix } from "node:path";
import { metadata, origin } from "./identity";
import { strict as assert } from "node:assert";

const root = resolve(__dirname, "../../..");
const { replaceRepositoryFile }: {
  replaceRepositoryFile(root: string, path: string, content: string): void;
} = require(resolve(root, ".ia.rules/core/runtime/scripts/repository-boundary.js"));
const repository = (JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).repository.url as string)
  .replace(/^git\+/, "").replace(/\.git$/, "");
const languages = [
  { code: "pt-BR", label: "Português (Brasil)", skip: "Ir ao conteúdo", menu: "Idioma", suffix: "-pt-BR" },
  { code: "en-US", label: "English (US)", skip: "Skip to content", menu: "Language", suffix: "" },
  { code: "es", label: "Español", skip: "Ir al contenido", menu: "Idioma", suffix: "-es" }
];
/** Contrato público do renderizador Markdown da instalação local. HTML bruto fica desativado. */
const { documentPage }: {
  documentPage(source: string, rewrite?: (href: string) => string): { html: string };
} = require(resolve(root, ".ia.rules/core/runtime/scripts/document-markdown.js"));

const pages = ["README", "RCF"].flatMap(doc => languages.map(lang => ({
  doc, lang,
  source: lang.code === "pt-BR" ? doc + ".md" : "i18n/" + doc + "." + lang.code + ".md",
  output: (doc === "README" ? "index" : "rcf") + lang.suffix + ".html"
})));
/** Uma edição do mesmo documento, com nome estável no repositório e no Pages. */
type Page = typeof pages[number];

// Os guias acompanham a revisão pública em português. O arquivo de releases conserva seu próprio conteúdo.
const guides: Page[] = [
  { doc: "Guia de uso", lang: languages[0], source: "guides/usage.md", output: "usage.html" },
  { doc: "Referência técnica", lang: languages[0], source: "guides/technical.md", output: "technical.html" }
];

/** Normaliza apenas as quebras do checkout para que a CI reproduza o HTML local. */
function read(path: string): string {
  return readFileSync(resolve(root, path), "utf8").replaceAll("\r\n", "\n");
}

/** Exige a barra Markdown antes de substituí-la pelo seletor semântico no Pages. */
function navigation(page: Page): string {
  return pages.filter(p => p.doc === page.doc).map(p => p === page
    ? "**" + p.lang.label + "**"
    : "[" + p.lang.label + "](" + posix.relative(posix.dirname(page.source), p.source) + ")"
  ).join(" · ");
}

/** Resolve links no diretório da tradução e mantém os documentos internos fora do artefato. */
function render(page: Page, source: string) {
  const [title, separator, menu, ...lines] = source.split("\n");
  assert.equal(title, page.doc === "README" ? "# SiteMath" : "# RCF — SiteMath", page.source);
  assert.equal(separator, "");
  assert.equal(menu, navigation(page), "Seletor inválido em " + page.source);
  const links: string[] = [];
  const { html } = documentPage(lines.join("\n"), href => {
    if (href.startsWith("https://")) {
      links.push(href);
      return href;
    }
    const name = posix.normalize(posix.join(posix.dirname(page.source), href));
    const target = pages.find(p => p.source === name);
    if (target) {
      assert.equal(target.lang, page.lang, "Idioma do link incorreto em " + page.source);
      links.push(target.doc);
      return target.output;
    }
    assert(["AGENTS.md", "handoff.md", "DSL-INTEGRATION-COMPLIANCE.md"].includes(name) && existsSync(resolve(root, name)), "Link inválido: " + href);
    links.push(name);
    return repository + "/blob/main/" + name;
  });
  assert(links.includes(page.doc === "README" ? "RCF" : "README"), "Falta o link complementar em " + page.source);

  // A ordem de parágrafos, listas e células também faz parte do contrato de tradução.
  const shape = html.match(/<\/?[a-z0-9]+(?=[ >])/g);
  const code = html.match(/<code\b[^>]*>[\s\S]*?<\/code>/g);
  const numbers = html.replace(/<[^>]+>/g, "").match(/\d+(?:[.-]\d+)*/g);
  const markers = html.match(/\[(?:PENDENTE-CODIGO|[a-f\d]{7})\]/g);
  const signature = { links, shape, code, numbers, markers };
  return { html, signature };
}

/** Conserva os destinos publicados no primeiro site, inclusive em URLs com prefixo de projeto. */
function layout(page: Page, body: string, title = page.doc === "README" ? "SiteMath" : "RCF — SiteMath"): string {
  const { doc, lang } = page;
  const variants = pages.filter(p => p.doc === doc);
  const alternates = variants.map(p => `<link rel="alternate" hreflang="${p.lang.code}" href="${origin}/docs/${p.output === "index.html" ? "" : p.output}">`).join("\n");
  const menu = variants.map(p => `<a lang="${p.lang.code}" hreflang="${p.lang.code}" href="${p.output}"${p === page ? ' aria-current="page"' : ""}>${p.lang.label}</a>`).join("\n");
  const tabs = [...pages.filter(p => p.lang === lang), ...guides].map(p =>
    `<a href="${p.output}"${p === page ? ' aria-current="page"' : ""}>${p.lang === lang ? p.doc : '<span lang="pt-BR">' + p.doc + ' (PT-BR)</span>'}</a>`).join("\n");
  const headings = [...body.matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)];
  const sections = [...body.matchAll(/<h([23]) id="([^"]+)">([^<]+)<\/h\1>/g)];
  const index = sections.map(([, level, id, heading]) => `<a href="#${id}" class="level-${level}">${heading}</a>`).join("\n");
  if (doc === "README") {
    ["primeiros-passos", "linguagem", "integracao"].forEach((alias, i) => {
      const heading = headings[i];
      if (heading && alias !== heading[1]) body = body.replace(heading[0], `<span id="${alias}"></span>` + heading[0]);
    });
  }
  return `<!doctype html>
<!-- SiteMath · JeanCarloEM https://jeancarloem.com · MPL-2.0 https://www.mozilla.org/MPL/2.0/
     ${repository} · RCF §§14,18 · ${page.source} → npm run docs:sync -->
<html lang="${lang.code}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${metadata("SiteMath — " + doc + " (" + lang.code + ")", "/docs/" + (page.output === "index.html" ? "" : page.output), lang.code, doc)}
<link rel="stylesheet" href="styles.css">
${alternates}
</head>
<body id="inicio">
<a class="skip-link" href="#conteudo">${lang.skip}</a>
<header>
<a class="brand" href="index${lang.suffix}.html"><img src="../brand/horizontal-dark.svg" width="156" height="36" alt="SiteMath"></a>
<nav>${tabs}</nav>
${menu ? `<nav aria-label="${lang.menu}">${menu}</nav>` : ""}
</header>
<main id="conteudo">
<aside><nav aria-label="${doc}">${index}</nav></aside>
<article>
<p class="eyebrow">jcem.pro/sitemath · ${doc}</p>
<h1>${title}</h1>
${body}</article>
</main>
<footer><a href="${repository}">GitHub</a><a href="https://jeancarloem.com">JeanCarloEM</a><a href="https://www.npmjs.com/package/@jeancarloem/sitemath">NPM</a><a href="https://www.mozilla.org/MPL/2.0/">MPL-2.0</a></footer>
</body>
</html>
`;
}

/** Reutiliza o renderizador seguro. Somente referências públicas conhecidas podem apontar ao repositório. */
export function prepareGuides(load: (file: string) => string = read) {
  const references = new Set(["DSL-INTEGRATION-COMPLIANCE.md", "schemas/compliance-v1.schema.json",
    "examples/integration/sensor.mjs", "examples/integration/adapter.mjs", "examples/integration/unit.mjs",
    "examples/integration/report.json"]);
  return guides.map(page => {
    const { html } = documentPage(load(page.source), href => {
      if (href.startsWith("https://")) return href;
      const name = posix.normalize(posix.join(posix.dirname(page.source), href));
      const local = [...pages, ...guides].find(p => p.source === name && p.lang === page.lang);
      if (local) return local.output;
      assert(references.has(name) && existsSync(resolve(root, name)), "Link inválido: " + href);
      return repository + "/blob/main/" + name;
    });
    const title = /^<h1 id="[^"]+">([^<]+)<\/h1>\s*/u.exec(html);
    assert(title, page.source);
    const path = "docs/" + page.output;
    return { path, previous: existsSync(resolve(root, path)) ? read(path) : "",
      next: layout(page, html.slice(title[0].length), title[1]) };
  });
}

/** Compara cada bloco com a última edição gerada. Uma revisão parcial não pode sobrescrever a referência. */
function review(previous: string[], next: string[], doc: string): void {
  const blocks = (html: string) => html.split("<article>")[1]?.split("</article>")[0].split("\n") ?? [];
  const before = previous.map(blocks);
  const after = next.map(blocks);
  // Uma linha inserida desloca as demais. Comparamos trios já conhecidos para distinguir deslocamento de edição.
  const known = new Set(before[0].map((_, i) => JSON.stringify(before.map(lines => lines[i]))));
  for (const [i, line] of after[0].entries()) {
    const row = after.map(lines => lines[i]);
    if (!line || known.has(JSON.stringify(row))) continue;
    const same = before.map((lines, j) => lines.includes(row[j]));
    assert(!same.some(Boolean), doc + ": revisão parcial na linha HTML " + (i + 1));
  }
}

/** Prepara as seis páginas em memória. O leitor injetável permite simular edições sem tocar no checkout. */
export function prepareDocumentation(load: (file: string) => string = read) {
  const outputs = pages.map(page => {
    const { html, signature } = render(page, load(page.source));
    const path = "docs/" + page.output;
    const previous = existsSync(resolve(root, path)) ? read(path) : "";
    return { page, path, previous, signature, next: layout(page, html) };
  });
  // O manifesto permite detectar o mesmo erro reproduzido nos três idiomas.
  const { runtime, contentIdentifiers, buildAdapters } = JSON.parse(read("package.json")).sitemath;
  const nodeAdapter = buildAdapters.find((adapter: { id: string }) => adapter.id === "node");
  for (const { page, next } of outputs) {
    const content = next.split("<article>")[1].split("</article>")[0];
    const limit = runtime.defaultMaxIterations;
    const limitText = page.doc === "RCF" ? "<code>" + limit + "</code>" : "maxIterations: " + limit;
    for (const token of [limitText, contentIdentifiers.htmlScriptType, "<code>" + contentIdentifiers.markdownFence + "</code>", nodeAdapter.module]) {
      assert(content.includes(token), page.source + " diverge de package.json: " + token);
    }
  }
  for (const doc of ["README", "RCF"]) {
    const group = outputs.filter(item => item.page.doc === doc);
    for (const item of group.slice(1)) {
      assert.deepEqual(item.signature, group[0].signature, "Estrutura, links, código ou números divergentes em " + item.page.source);
    }
    if (group.every(item => item.previous.includes("<article>"))) {
      review(group.map(item => item.previous), group.map(item => item.next), doc);
    }
  }
  return outputs;
}

/** A CI compara sem escrever. Somente a sincronização explícita atualiza a revisão publicada. */
function documentation(sync: boolean): void {
  for (const { path, previous, next } of [...prepareDocumentation(), ...prepareGuides()]) {
    if (previous === next) continue;
    if (!sync) throw new Error(path + " desatualizado. Revise os três idiomas e execute npm run docs:sync.");
    replaceRepositoryFile(root, path, next);
  }
  console.log("README e RCF verificados em pt-BR, en-US e es. Guias verificados em pt-BR.");
}

if (require.main === module) documentation(process.argv[2] === "--sync");
