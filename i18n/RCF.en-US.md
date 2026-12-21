# RCF — SiteMath

[Português (Brasil)](../RCF.md) · **English (US)** · [Español](RCF.es.md)

[README](README.en-US.md) · [Library integration standard](../DSL-INTEGRATION-COMPLIANCE.md) · Review the standard whenever extensibility, integration or a related contract changes.

## 1. Scope and precedence

This RCF defines the SiteMath product. `AGENTS.md` defines the AI process. SiteMath is a declarative language embedded in managed content, with a required browser runtime and optional build-time detection. Code, syntax and the Node adapter exist for v0.1. Do not infer undocumented extensions to the language semantics. [4de1724]

## 2. Client-side execution

Every SiteMath script MUST run on the client. The underlying document MUST remain usable if the runtime fails. Declared elements must have accessible HTML structure. Asynchronous processing MUST avoid blocking the interface. A Worker MAY perform computations without the DOM, with ordered results and support for cancellation. The runtime MUST expose lifecycle triggers, declared events, notifications and read access to declared fields. [4de1724]

## 3. Fields

Each field MUST declare a stable identifier and a type. Initially recognized types include `checkbox`, `radio`, `text`, `number`, `textarea`, `select`, `date` and `hidden`. An unknown type MUST produce a diagnostic and fail without silent coercion. A future specification must define defaults, validation, input masks, accessibility and the binding between fields and scripts without duplicating the host's visual structure. [4de1724]

## 4. Safety and limits

Every execution MUST have an iteration limit. The default is `500` per execution. An explicit API setting takes precedence over an exported variable, followed by a configuration file and then the default. An invalid value, zero, a negative value or a value above the declared safe maximum MUST cause a predictable failure. The limit must cover nested loops and multiple blocks in the same article, with an isolated counter per execution and an actionable diagnostic when exceeded. [4de1724]

## 5. Identification and detection

The canonical language identifier is `jcem.pro/sitemath`. The only role of `sitemath` is as an explicit alias. Markdown MUST use a fenced block with the exact language `sitemath`. HTML MUST use `script[type="text/x-sitemath"]`. The manifest uses the `sitemath` key. Detectors MUST recognize only these exact identifiers and structurally valid candidates, avoiding false positives in ordinary text, escaped examples and code in other languages. [4de1724]

## 6. Manifest and build adapters

`package.json.sitemath` MUST declare the schema, identifiers, detection strategy, runtime requirements and adapters. The library MAY offer pluggable adapters for content management systems. Each adapter MUST declare a compatible build runtime, detection function, inputs, output, contract version and safe failure behavior. The server MUST be able to run the detector before including the library and include it only on pages with valid SiteMath blocks. An adapter incompatible with the content manager's runtime MUST NOT be selected. [4de1724]

## 7. Quality and traceability

The implementation MUST be modular, accessible, testable and free of unnecessary dependencies. Product source MUST use plain TypeScript with `strict` enabled and TSDoc/JSDoc for every public API, exported type, public error, adapter and lifecycle function. Build and runtime MUST validate the same canonical markers. Changes to syntax, manifest, limits, events or execution mode MUST update this RCF, tests, documentation, project memory and applicable adapters in the same cycle. [f896815]

## 8. SiteMath v0.1 grammar

SiteMath uses TypeScript-like syntax, its own parser and restricted execution. It DOES NOT interpret arbitrary JavaScript or TypeScript. Spaces and line breaks have no syntactic significance. Every declaration or statement MUST end in `;` except for blocks closed by `}`. Blocks use `{` and `}`. [4de1724]

Declare a field with `field <id>: <tipo> = { <propriedades> };`. The v0.1 types are `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` and `hidden`. Properties use a TypeScript-like object with `label`, `required`, `readonly`, `placeholder`, `tip`, `options`, `min`, `max` and `value` as applicable. A `label` is required except for `hidden`. A `placeholder` is valid only for `text` and `textarea`. A `tip` is plain text and cannot replace a label or error. Both `radio` and `select` use `options: [{ label: string, value: string }]`. [4de1724]

The v0.1 events are `on.init(() => { ... });`, `on.change([campo, ...], () => { ... });`, `on.submit((event) => { ... });` and `on.error((error) => { ... });`. Conditions use `if`/`else`. The language DOES NOT have `when`. `event.preventDefault()` is valid only in `on.submit`. [4de1724]

Allowed statements include assignment to a mutable field, `if`/`else`, `return`, calls to allowed functions, `for (let <id>: number = <expr>; <expr>; <incremento>) { ... }` and `for (const <id> of limit(<coleção>, <limite>)) { ... }`. Expressions accept literals, arrays, objects, math operators, comparisons, booleans, member access and allowed functions. The language rejects `import`, `new`, `eval`, unrestricted DOM access, networking, reflection and external code execution. [4de1724]

## 9. Runtime and state

The runtime MUST execute event actions asynchronously in order per instance. Execution state is isolated by block. A declared field is available by identifier. Reading an unknown field fails. The functions `notify.info`, `notify.success`, `notify.error` and `notify.debug` emit a structured event and MAY call a configured notifier. The initial pure functions are `min`, `max`, `sum` and `price`. Calling `price` without a configured resolver fails explicitly. [f896815]

Each action has its own iteration budget. The expression `limit(coleção, N)` caps that loop at `N` iterations. The runtime also enforces `maxIterations`, which defaults to 500. Exceeding the limit stops only the current action, emits a diagnostic and DOES NOT block other blocks. A Worker is OPTIONAL for serializable pure computations and MUST NOT access the DOM. The absence of a Worker DOES NOT change events, fields or diagnostics. [4de1724]

## 10. Accessibility and interface

A visible field MUST generate an associated `label`. A `placeholder` suggests a format. Essential information must appear in the `label`, `tip` or error message. The `tip` MUST be available on focus, touch and pointer interaction through text linked by `aria-describedby`. Errors must use an accessible region and preserve the entered value. No text property accepts executable HTML. [3347eb8]

## 11. Detection and Node adapter

The Markdown detector recognizes only fenced blocks with the exact language `sitemath`. The HTML detector recognizes only `script[type="text/x-sitemath"]`. Both MUST validate structure before recommending runtime inclusion. The Node adapter MUST expose programmatic detection for CMS builds, return deterministic results per file and never execute the script during detection. [4de1724]

## 12. Distribution and baseline

Library source lives in `src/**/*.ts`, local automation in `scripts/**/*.ts`, product tests in `tests/**/*.ts` and library artifacts in `dist/`. JavaScript is allowed only as a generated artifact, a fixture explicitly representing a JavaScript target or a third-party dependency. The local build MUST compile strict TypeScript, generate a standalone UMD bundle for browsers and CommonJS, emit declarations, validate syntax and keep source structure out of the artifact. [f896815]

The browser target is the exact Browserslist query `baseline widely available with downstream`, defined by a rolling 30-month window. On 2026-07-14, this roughly covered features interoperable by 2024-01-14. Each build MUST resolve the query to compiler and bundler targets. TypeScript uses `target: ES2022` as its syntax floor and DOES NOT inject polyfills. Features outside the baseline require a local fallback or a new decision recorded here. The v0.1 runtime has no external dependencies. The compiler, bundler, types, tests and documentation tools belong exclusively in `devDependencies` and stay out of the distribution. [f896815]

## 13. Test environment matrix

Every supported target MUST have a verifiable development fixture. The minimum matrix covers static HTML with JavaScript, Vite JavaScript, Vite TypeScript, Vite React, Vite Preact and Jekyll with Markdown. Vite, TypeScript, React, Preact and their plugins belong exclusively in the repository's `devDependencies`. Jekyll and Ruby plugins belong only in the fixture's `Gemfile`. No fixture, tool or test dependency ships with the published package. [2dc6b69]

Each fixture MUST contain a page declaring SiteMath and a page without a declaration. Validation MUST demonstrate that the environment builds, detection is exact, only the declaring page includes the runtime, no false positives occur and the `dist/` artifact works without importing `src/`. The matrix MAY reuse fixture templates when only CSS, SCSS, WASM or bundler configuration varies, provided the orchestrator records each covered profile and runs the representative environment. [2dc6b69]

## 14. Documentation site

The repository MUST maintain static documentation under `docs/` derived from the README and public specification with no production runtime dependency. The page MUST be responsive, semantic, keyboard accessible and readable without JavaScript. It MUST present syntax, API, integration and development commands. It MUST include visible direct links to the GitHub repository, the author's profile or website and the NPM package page using the URLs declared in `package.json`. [fbebaae]

The documentation workflow MUST use GitHub Pages, perform only static builds and validation and publish the `docs/` directory. Runs on `main` and manual runs are independent of versions, tags, GitHub Releases and NPM. The workflow publishes documentation independently of package releases. [fbebaae]

## 15. Package release and publication

The sole release trigger is the root file `release`, created by `agent:release:trigger <versao>` and consumed by `.github/workflows/release.yml`. The workflow MUST validate the working tree and explicit version, install locked dependencies, run the full suite, generate the package, validate its contents with `npm pack --dry-run`, publish the tarball to NPM and only then create the GitHub Release linked to tag `v<versao>`. Any failure MUST prevent the dependent step. The NPM → GitHub Release order prevents a public release without a published package. [fbebaae]

Normal publication uses Trusted Publishing via OIDC with `id-token: write` and NPM authorization for repository `jcempro/sitemath` and workflow `.github/workflows/release.yml`. The repository MUST NOT store `NPM_TOKEN` as a secret. OIDC requires an existing package, so the initial bootstrap is the sole exception. An authenticated maintainer publishes it locally and validates it with `npm publish --access public`. The npm client may open a browser to finish public key authentication. No OTP may be embedded in the command, repository or CI. Once publication is confirmed in the registry, configure the OIDC relationship explicitly. The managed routine removes the trigger in commit `release: v<versao>`, preserves tag traceability and does not reuse `publish` for releases. The NPM package MUST contain only files declared in `package.json.files`, limited to the compiled runtime, language manifest and type declarations in `dist/` plus mandatory NPM metadata. Source, tests, fixtures, site documentation, environment files, workflows, governance and development tools are excluded. [e5004a9]

## 16. FT-003 — TypeScript, documentation and delivery

### Approved architecture

1. Convert the runtime, Node adapter, local scripts and product tests to strict TypeScript. Keep JavaScript only in deliberately multi-target fixtures and generated artifacts. [f896815]
2. Resolve `baseline widely available with downstream` at build time and generate `dist/sitemath.js` in UMD format, preserving `window.SiteMath` in the browser and `require()` in the Node adapter. [f896815]
3. Emit `dist/sitemath.d.ts` and the manifest from a single source of truth in `package.json`. [f896815]
4. Create `docs/index.html` and minimal local assets. Publish exclusively through GitHub Pages. [fbebaae]
5. Create separate workflows for static documentation on Pages and atomic NPM → GitHub Release delivery through the `release` trigger. [fbebaae]

### Functional tests

| FT | Acceptance criterion |
| --- | --- |
| FT-003.1 | Strict type checking passes for the runtime, scripts and tests. The UMD bundle preserves the client API and Node adapter. |
| FT-003.2 | The build resolves the baseline Browserslist query. No automatic polyfills, JavaScript source or production dependencies are present. |
| FT-003.3 | The documentation site renders without JavaScript, contains the required external links and passes static validation. |
| FT-003.4 | The Pages workflow is independent of the `release` workflow. Releases consume only `release`, publish to NPM before creating the GitHub Release and verify tarball contents. |
| FT-003.5 | The unit suite, target matrix, visual inspection, `npm pack --dry-run` and YAML validation pass before completion. |

## 17. FT-004 — NPM bootstrap and Trusted Publishing

The initial `@jeancarloem/sitemath@0.0.1` package will be published locally after full validation solely to create the registry resource. The `package.json.publishConfig` field MUST specify the public registry and `public` access. The bootstrap command keeps `npm publish --access public` as explicit confirmation. The maintainer then configures OIDC with GitHub Actions for repository `jcempro/sitemath`, workflow `release.yml` and publishing permission. CI uses `id-token: write` without an `NPM_TOKEN` secret. This FT validates registry identity, the trust relationship and the absence of credentials stored in the repository. [40d63ac]

## 18. FT-007 and FT-008 — Documentation languages

Only the README and RCF MUST have complete versions in Brazilian Portuguese (`pt-BR`), US English (`en-US`) and Spanish (`es`). Brazilian Portuguese remains the project's primary language. The root `README.md` and `RCF.md` take precedence in case of discrepancies. Translations in `i18n/` preserve the authority of the original. Governance is outside this requirement. [7579ebb]

Each version MUST link directly to the same document in the other languages and to the companion document in the current language. GitHub Pages MUST open in `en-US`, generate static HTML from these sources and support keyboard language switching without JavaScript. [7579ebb]

Every addition, edit or removal MUST be reflected in the same revision in all three languages and in the corresponding parts of the other document. Reviewers MUST verify equivalent meaning, obligations, exceptions, examples, identifiers and links. Local checks and CI MUST block publication when translations are missing, stale or structurally incompatible. Automated checks cannot replace a review of meaning. [7579ebb]

## 19. Browser engines and authoritative sources

This evolution contract MUST govern the next distribution. Sections 7, 8 and 12 describe the shipping baseline for TypeScript only, the local parser and lack of dependencies. The language surface and API remain intact. Browsers are the sole execution target. Node and Jekyll remain detection and build tools, with no server runtime or native binaries. [PENDENTE-CODIGO]

SiteMath MUST define the form language and share one parser for §§8 and 20 across engines, with a stable program, positions, diagnostics and bounded hooks. [DSLens](https://github.com/Lexenora/DSLens) exclusively owns the data selector grammar and parser. The `select(dados, caminho)` function delegates local selection to `resolveDslData` and returns text or null without network access or a fallback parser. Preserve existing scripts and block the new distribution until parity is proven. [PENDENTE-CODIGO]

Both engines MUST consume [FormulaKit](https://github.com/Lexenora/FormulaKit) and DSLens as core dependencies. Pin source, version, license and integrity in the lock and distribution inventory. Bundle only required browser modules once per standalone artifact, with no downloads during execution. Every update requires fresh comparisons on both engines. Optional extensions from §20 stay outside these artifacts. [PENDENTE-CODIGO]

Every covered operation MUST delegate fully to FormulaKit, including `add`, `subtract`, `multiply`, `divide`, `mod`, `min`, `max` and `sum` in the equivalent domain. The adapter only converts arguments, results and errors. Compare coercion, concatenation, signs, precision, variadic arguments, empty collections, nonfinite values and division by zero against the baseline. A mismatch without a faithful adaptation blocks the affected change. Never duplicate calculations. Preserve the external `price` resolver. [PENDENTE-CODIGO]

The build MUST deliver two independent typed entries. Strict TypeScript produces standalone JavaScript without bundling, probing or loading WASM. The other entry pairs a TS/JS facade with a Rust module compiled to WASM, located relative to the facade. After internal initialization, Rust executes the program validated by the shared SiteMath parser through the facade, which mediates DSLens, FormulaKit and DOM access. Loading failures produce diagnostics without engine switching or partial effects. [PENDENTE-CODIGO]

Each entry MUST preserve signatures and timing of `parse`, `configure`, `detectHtml`, `detectMarkdown`, `diagnostic` and `mount`. Compare programs, options, reports, error positions and codes, fields, event order, values, notifications, isolation, cancellation and limits in real browsers. Test each output alone and against its peer, with and without cache, including missing, invalid or incompatible resources. Consumers never manage WASM memory or instantiation. [PENDENTE-CODIGO]

## 20. Optional extensions

The SiteMath parser MUST recognize `import required { x as y } from "lib";` and `import optional { x } from "lib";` before statements. Accept selective lists and supported types. This exception to §8 declares logical bindings. Never resolve packages, paths or URLs. Extract declarations and embedded metadata without executing code, granting permissions or requiring implementations still loading. Bind each syntax and symbol to its approved manifest in advance. `inspectImports` reads only the header and returns an immutable copy of declarations and authorized metadata without validating the body. [f683713]

The host MUST supply only preapproved integrations. Resolve on first need or a reliable completion signal. Distinguish unchecked, loading, available, missing, incompatible and failed states. Before any script effect, validate all required bindings and stop on failure with identity, location, cause and missing resource. Loading does not imply absence. No installation, polling or silent fallback. [53f990e]

The `dependency.available("lib", "x")` check MUST accept only declarations in the block and verify binding, version and capability. Omitting the second argument checks the full selection. Require a positive guard or static proof and refine types only on the valid path. Optional absence permits safe independent branches. Errors after confirmation follow §9. Unavailable essential syntax fails locally before interpreting the fragment. [d1d9ba1]

The registry MUST share discovery, validation, manifest, promise, result and final error by realm, identity, version and compatible permissions. Bind once and use a single disposable loading signal per dependency and context, even under concurrency. Isolate pages, Workers, incompatible instances and mutable data. Invalidate on replacement, unloading, revocation or version change. Ignore late results from disposed bindings. If loading fails or the implementation is incompatible, abort the loader signal and retain the diagnostic. A successful load keeps its signal until invalidation. [53f990e]

Registration MUST filter existing `.d.ts` declarations including transitive types, relevant names, overloads and events. Supplement only missing mappings, identity, versions, references, exposure, arguments, returns, effects, permissions, errors and lifecycle in JSON. Validate schema, semantics and actual implementation before activation. Types grant no access. Deny members, prototypes, internal state, DOM, network and storage by default. Isolate failures by binding. At build time, `sitemath/association/v1` selects exports from the `.d.ts` identified by SHA-256. Reject duplicate or unknown keys and signature overrides. With `pinContract` set to `true`, generate `contractSha256` from the exact UTF-8 JSON and require the same own data property on the implementation before binding functions. A mismatch invalidates the integration even if versions match. In `events`, select exported subscriptions with four required parameters in order, a scalar emission callback, a completion callback, a failure callback and `AbortSignal`. All three callbacks return `void`. Completion and failure take no arguments. The subscription returns `void` or `Promise<void>`. Infer the item type from the first callback. The host MUST adapt the subscription with `createEventStream` and remove listeners on abort. Expose only the zero-argument stream factory. With `scalarInputs` set to `true`, allow a single scalar type combined with `null` or `undefined` in function and method inputs, exposing only the scalar. Generate up to 64 exact arities per declaration by omitting only trailing parameters marked with `?`. Reject ambiguity. Keep returns, signals and subscriptions strict. With `requirements`, require `pinContract`, grammar `0.1`, exact internal versions, capabilities, effects and state lifetime. At build time, check the digest and exact dependency and capability sets against the separate `sitemath/host/v1` policy. Require `worker` for Worker hooks. The association grants no permissions. [53f990e]

The language manifest MUST index tokens, operators, delimiters, context, priority, precedence, associativity, spans, phases, types, result, return point and conflicts. Globals exist only in the bound scope. Core always takes precedence. Reject native collisions and disable all mutually ambiguous extensions regardless of order. Resolve declaratively before delegation, without probing every library per token. Infix profile `operators` per imported symbol. Accept `@`, `^`, `~` or `#` for binary scalar calls, ascending integer precedence 1–7, `left` or `right` associativity and up to 64 uses per block. In `literals`, reserve one of these markers for quoted text in a primary expression. Accept one asynchronous signature from text to scalar. Use `phases` in `lexical`, `syntax`, `semantic`, `type`, `transform` order, only as needed and always including the last. Limit each block to `min(maxIterations, 64)` phases. [2542a92]

Each hook MUST receive only an immutable view of its fragment and minimal context for the lexical, syntactic, semantic, typing, transformation or execution phase. Allow repeated handoffs to and from core. Success requires bounded progress and a valid return point preserving origin, scope, types, precedence and diagnostics. Explicit refusal returns control without mutation. Contain exceptions, invalid responses, backtracking, cyclic reentry and size, time, depth or iteration overruns with local errors. Never expose the full script or internal references. For asynchronous operators with `workerTimeoutMs` from 1 to 30000 ms, require a dedicated Worker per call, up to 4096 UTF-16 units per string and at most `min(maxIterations, 64)` calls per action. Accept only one scalar result with advance 1. Always terminate. For literals apply `workerTimeoutMs` per phase with the same safeguards. Require `true` for validation, the type name for typing and the declared scalar for transformation. Prepare each occurrence once before effects of the required block or the available optional event. [2542a92]

The adapter MUST restrict functions, methods, objects, classes, properties, events, callbacks and promises to the approved subset. Declare ownership, order, states, completion, errors, cancellation and disposal. Prefer DSL-bounded iteration, then sync or async iterables or standard streams. Allow a final library result or mediated start, advance, query and close when needed. Remove listeners and free resources even on failure. Open, auditable manifest tools stay in the build. Measure size and test operation without extensions. For scalar promises with `signal` set to `last`, supply a private `AbortSignal` as the last external argument. Cancel the pending call on disposal or revocation without affecting other active blocks. Never expose the signal to the DSL or Workers. [393ee83]

## 21. Library compliance

Only after implementing, testing and stabilizing §20 MUST the project publish `DSL-INTEGRATION-COMPLIANCE.md` with direct links in the RCF and README. The versioned standard must guide people and AI from local rules through reporting. The RCF governs the DSL and each library governs its business logic. Accept only the compatible intersection. Prefer manifests, generated metadata, separate adapters and optional modules, in that order. Omit or reject incompatible capabilities. Preserve independent use of both parties. [PENDENTE-CODIGO]

The standard MUST define terms, responsibilities, versions, inputs, outputs and acceptance by profile for types, API, async operations, events and streams, language, global scope or full compliance. Distinguish direct, declarative, adapted, encapsulated, global, build and hybrid exposure. Identify requirements, permissions, risks, limitations, artifacts and tests per mode. Cover all of §20 with minimal and complete examples, counterexamples and verifiable criteria. Never require profiles unrelated to the declared exposure. [PENDENTE-CODIGO]

The reusable suite MUST verify versioned schemas, minimal and complete templates, matrix, checklist and reference integration, including isolation, failures and standalone operation. Reports identify revision, versions, stability, profile, capabilities, permissions, tests, limitations, deviations and deprecations. Every RCF, implementation or public contract change requires a recorded impact assessment, even when none is found. Synchronize the standard, examples, links, schemas, tests and migrations before the affected delivery. Revalidate declarations by capability and version, without claiming full compliance for a subset. [PENDENTE-CODIGO]

## 22. Verification and public site

The local suite and GitHub Actions MUST share deterministic cases, assertions and exit codes without network, secrets or paid AI in the default run. Validate §§2–13 and §§19–20, including misuse, recovery, errors and observable effects. Separate product, environment and external service failures. Keep multiple real local samples with source, URL, date, license, purpose and transformations. Simulate APIs with a controlled clock, varied schemas, invalid, empty, partial, duplicate or unordered data, delays, outages, limits and timeouts. Document commands and link the README indicator to actual branch results. Remove stale indicators. [PENDENTE-CODIGO]

Site and demo MUST have separate sources outside `src/`, shared configuration, TypeScript, TSX, SCSS and HTML. Publish on one domain with consistent identity, responsive accessible reading, author, repository, unversioned portal and one download button for existing releases. Preserve §§14 and 18. Compare CPU, memory, bytes, latency and recovery before and after changes on limited hardware and a 2G equivalent network, recording environment and results. [PENDENTE-CODIGO]

The demo MUST run real commands in real time in an isolated, cancellable environment without access to secrets, third-party data or unauthorized external effects. Offer result and diagnostic views. Track the entire official suite with actual revision, progress, output, failures and completion. Build stages require an isolated runner restricted to the fixed suite. Without a runner, report unavailability and label any subset. Never simulate success. [PENDENTE-CODIGO]

The portal MUST generate separate usage, technical and RCF sections from sources and applicable code references. Open `latest` at the last published state and offer an accessible selector for the ten most recent distinct states or all if fewer. Associate each state with its originating release by content, including RCF-only changes. Versions with identical content share one option. Use `main` only without releases. [PENDENTE-CODIGO]

## 23. Coordinated publishing

In this cycle each validated working feature MUST increment the patch by one. Only after all requests are complete increment the minor version and reset the patch. Compose official `release` and `publish` hooks without duplicate triggers. Before §15, verify origin, effective repository OIDC, suite, package, site, demo, portal and a ZIP limited to that revision’s documentation and RCF. Attach an individual ZIP with hash to every release even without documentation changes. Publish all three public surfaces at the same version and verify URLs, tag, package and assets. Failure stops dependent steps. Resume by revision and hash without duplicating or overwriting deliveries. [PENDENTE-CODIGO]
