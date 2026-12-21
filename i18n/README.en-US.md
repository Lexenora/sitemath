# SiteMath

[Português (Brasil)](../README.md) · **English (US)** · [Español](README.es.md)

[![SiteMath CI](https://github.com/Lexenora/sitemath/actions/workflows/pages.yml/badge.svg?branch=dev)](https://github.com/Lexenora/sitemath/actions/workflows/pages.yml?query=branch%3Adev)

SiteMath is a TypeScript library for building forms and calculations in the browser. A content management system can detect valid blocks at build time and load the runtime only on pages that need it. The content stays readable even if the runtime fails.

The [RCF](RCF.en-US.md) defines the language contract. [AGENTS.md](../AGENTS.md) governs AI operations and [handoff.md](../handoff.md) summarizes work in progress. The UMD/CommonJS bundle includes the required production modules.

SiteMath parses the form language. DSLens interprets data selectors and FormulaKit provides calculations. See §19 for distribution requirements for both engines.

## Getting started

Include `dist/sitemath.js` and declare a Markdown block with the exact language `sitemath` or an HTML `script[type="text/x-sitemath"]` element. Start the runtime with `SiteMath.mount(document)`.

```sitemath
field nome: text = { label: "Nome", placeholder: "Informe o nome" };
field aceite: checkbox = { label: "Aceito os termos", required: true };
on.change([nome], () => { if (nome != "") { notify.info(nome); } });
```

### Publish the form alone

Install with `npm install @jeancarloem/sitemath`. Copy `node_modules/@jeancarloem/sitemath/dist/sitemath.js` to `dist/sitemath.js` next to `index.html`. Save this example in the page body. It shows 12 on load. Change the quantity to 4 and leave the field to get 48. In the [demo](https://sitemath.jcem.pro/#play), paste only the lines inside the second script element.

```html
<script src="dist/sitemath.js"></script>
<script id="order" type="text/x-sitemath">
field quantidade: number = { label: "Quantidade", value: 1, min: 1 };
field total: number = { label: "Total", readonly: true };
on.init(() => { total = quantidade * 12; });
on.change([quantidade], () => { total = quantidade * 12; });
</script>
<script>SiteMath.mount(document);</script>
```

### When should readers see the program?

**App only.** Browsers treat the `text/x-sitemath` block as data. Mounting inserts a form after the block in the page body. No editor or source button appears. A Markdown fence rendered as `pre` displays the text. The build detector only identifies blocks. To run a program without printing it, have the page generator emit the HTML block above in place of the listing.

**App with optional source.** Add the following snippet after the example. The HTML `details` element starts collapsed. With `open` it starts expanded. Copying via `textContent` displays the literal program from the same source without duplicating the formula.

```html
<details>
  <summary>Ver código</summary>
  <pre><code id="source"></code></pre>
</details>
<script>
  document.getElementById("source").textContent =
    document.getElementById("order").textContent.trim();
</script>
```

**Privacy limit.** Code delivered to the browser remains accessible in HTML or developer tools. Neither `hidden`, CSS, minification nor WebAssembly guarantees secrecy. There is no `showCode` option in `configure`. To protect a business rule or key, run that part on an author-controlled server and send only the data the page needs.

## Language and API

The available types are `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` and `hidden`. Visible fields require a `label`. Use `placeholder` only in text fields. The accessible `tip` supplements the label and error message.

The syntax resembles TypeScript. Use `on.init`, `on.change`, `on.submit` and `on.error`, conditions, C++-style `for` and `for...of limit()`. The language disallows arbitrary JavaScript, `eval`, networking and unrestricted DOM access. Each instance queues actions. The default limit of 500 iterations stops only the action that exceeded it and emits a structured diagnostic.

### What can go inside a block?

SiteMath uses braces, expressions, comments `//` and arrow event handlers familiar to TypeScript readers. The browser passes this text to the SiteMath parser. There is no TypeScript compiler, generic types, classes, standalone functions, URL modules or direct access to `window`, `fetch` or `document`. Page JavaScript belongs outside the block.

In `field nome: tipo = { ... };`, the type selects a form control. Options are literals. Put calculations in event handlers. `if` and `else` require braces. `return;` exits the action. `=`, `+=` and `-=` change an allowed target. `let` and `const` appear in the loop forms below. The update operators `++` and `--` belong in the step of the first loop.

```sitemath
field total: number = { label: "Total", value: 0, readonly: true };
on.init(() => {
  for (let i: number = 0; i < 2; i++) { total += 2; }
  for (const item of limit([5, 8, 13], 2)) { total += item; }
  if (total > 10) { notify.success(total); } else { notify.info(total); }
});
```

The result is 17. The first loop adds 2 twice. The second uses only 5 and 8. `limit` truncates the collection before iteration. Parentheses group expressions. `!` negates, `&&` and `||` short-circuit. Comparisons `<`, `<=`, `>` and `>=` convert to numbers. `==` and `!=` compare without conversion, so `"7" == 7` is false. The spelling `===` is unsupported.

### Operations and providers

SiteMath calls [FormulaKit 0.1.0](https://github.com/Lexenora/FormulaKit/blob/v0.1.0/README.md#escopos-e-níveis) for compatible numeric inputs to `+`, `-`, `*`, `/`, `%`, `min`, `max` and `sum`. With text, `+` concatenates. The remainder keeps the sign of the dividend. `min(9, 2, 5)` gives 2 and `max(9, 2, 5)` gives 9. Pass separate values for extrema and one collection for `sum([9, 2, 5])`, which gives 16. An over-budget collection fails instead of returning a partial sum.

`select(dados, caminho)` uses [DSLens 0.1.1 selectors](https://github.com/Lexenora/DSLens/blob/v0.1.1/README.md#seletores-estruturais). It requires exactly one object or array and a string path. `select({items: [{price: 7}]}, ".items[0].price")` returns `"7"`. No match returns `null`. Multiplying the result by 2 gives 14. Adding 2 directly gives `"72"`.

SiteMath supplies `limit(colecao, n)` and also caps it at the action budget. The page supplies `price(valor)`. `notify.info`, `notify.success`, `notify.debug` and `notify.error` take one message and convert it to text. `notify.error` reports a message level without throwing an exception. Other library APIs are unavailable by default.

### Configure mounting

Replace the last mount call in the example with the following code inside the JavaScript script. Calling `mount` again creates another form per block. `configure(options, sources)` returns a shallowly frozen object. Calling it alone leaves the page unchanged. Both arguments are optional.

```js
const options = SiteMath.configure({
  maxIterations: 500,
  onNotify: ({ level, message }) => console.info(level, message)
});
SiteMath.mount(document, options);
```

| Entry in `options` | If omitted | Practical effect |
| --- | --- | --- |
| `maxIterations` | `500` | Integer from 1 to 1000000. Nested loops in the action share the budget. Exceeding it raises `ITERATION_LIMIT`. |
| `onNotify` | `null` | Function receiving `{ level, message }` on every notification. Without it, the form still emits `sitemath:notify`. There is no automatic visual alert. |
| `price` | `null` | Host function. Calling `price("A")` passes the argument to the resolver. Running it without a resolver raises `PRICE_RESOLVER_MISSING`. There is no built-in price service. |
| `registry` | `null` | Registry created by `SiteMath.createRegistry(approvals)` for approved extensions. Without a registry, a required import cannot load its library. |

Only the budget uses `sources`. The first defined value wins in this order `options.maxIterations` → `sources.exported.maxIterations` → `sources.file.sitemath.runtime.defaultMaxIterations` → 500. The host supplies parsed JSON. An invalid value such as `0` raises `INVALID_ITERATION_LIMIT` without trying the next source. Invalid callbacks raise `INVALID_CALLBACK` and invalid registries raise `INVALID_REGISTRY`.

For example, to supply a fixed product price offline, add `price: id => id === "A" ? 12 : 0` to the options and replace `12` with `price("A")` in both formulas. To see the total in the console, add `notify.info(total);` after the assignment in each event.

## Build integration

The [library integration standard](../DSL-INTEGRATION-COMPLIANCE.md) governs API exposure, adapters and external extensions. Review the profiles, templates and tests before integrating.

For build integration, `require("@jeancarloem/sitemath").createNodeAdapter()` exposes Markdown and HTML detectors without executing the scripts they find. The package includes `dist/sitemath.d.ts` for typed use. The CMS supplies `markdown` and `includeRuntime`.

```js
const adapter = require("@jeancarloem/sitemath").createNodeAdapter();
const result = adapter.detectMarkdown(markdown);
if (result.valid > 0) includeRuntime();
```

## Local development

Use Node.js 24 or later and install dependencies with `npm ci`. The build uses strict TypeScript and Rust 1.91.1 with the `wasm32-unknown-unknown` target. To prepare the compiler with rustup, use `rustup target add wasm32-unknown-unknown`.

Run `npm run check:all` to validate the product, package, six environments and site. The visual test requires Chrome on Windows or Playwright Chromium on other systems. Use `npm run site:preview` to open the editor and follow the local suite. The public version links to CI runs.

- `npm run build`
- `npm test`
- `npm run check`
- `npm run dev`
- `npm run test:targets:web`
- `npm run test:targets:jekyll`
- `npm run test:targets`
- `npm run validate:package`
- `npm run agent:setup`
- `npm run update:agents -- check` checks the governance version. `npm run update:agents` applies the update and pushes the commit to the current branch.
- `npm run agent:doctor`
- `npm run agent:handoff`
- `npm run agent:status`

For example version 0.0.2, run `npm run release:asset -- 0.0.2` to build the local tarball, then `npm run release -- 0.0.2 --dry-run` to check the selection without publishing. The build preserves assets in `dist/releases` and excludes them from the package. Before publishing, validate §§19 and 23 and the workflow's OIDC binding to the actual repository.

Development takes place on `dev`. The release command creates the sole standard trigger, `release`. The workflow validates and publishes the tarball to NPM before creating the GitHub Release. Automated releases use Trusted Publishing via OIDC without `NPM_TOKEN`. An authenticated maintainer publishes the initial package locally with `npm publish --access public`. The npm client may open a browser to complete public key authentication. The manifest specifies the public NPM registry and `public` access. Once the registry confirms publication, link the package to the repository and the `release.yml` workflow on NPM.

## Development matrix

The fixtures in `tests/targets/` test `dist/sitemath.js` in static HTML, Vite JavaScript, Vite TypeScript, Vite React, Vite Preact and Jekyll with Markdown. Each target has a page declaring SiteMath and a control page without a declaration. Vite, TypeScript, React, Preact and their plugins stay in `devDependencies`. Jekyll and gems compatible with the local Ruby version belong only in the fixture’s `Gemfile`.

## Browser baseline

Each build resolves the Browserslist query `baseline widely available with downstream` and uses ES2022 as the syntax floor without automatic polyfills. This policy follows the 30-month interoperability window of the Web Platform Baseline.

## Public documentation

Brazilian Portuguese is the primary language. Only the README and RCF require versions in all three languages. GitHub Pages opens in US English. Use the language links at the top to switch versions. Governance remains in Portuguese.

For every addition, change or removal, update all three versions and check related passages in the other document. Review meaning, rules, examples and links before running `npm run docs:sync` to record the review and generate `docs/index.html` and the other pages. Run `npm run docs:check` to check parity. The `pages.yml` workflow validates `dev` and `main`. Only `main` deploys the site, demo and portal together. The `dist/sitemath.manifest.json` file identifies dependencies by source, version, license and SHA-512 integrity. The release preparation hook checks `field`, `on.init` and `import` with the official parser before packaging.

[GitHub repository](https://github.com/Lexenora/sitemath) · [JeanCarloEM](https://jeancarloem.com) · [NPM package](https://www.npmjs.com/package/@jeancarloem/sitemath) · [MPL-2.0](https://www.mozilla.org/MPL/2.0/)
