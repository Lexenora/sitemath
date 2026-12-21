# SiteMath

**Português (Brasil)** · [English (US)](i18n/README.en-US.md) · [Español](i18n/README.es.md)

[![SiteMath CI](https://github.com/Lexenora/sitemath/actions/workflows/pages.yml/badge.svg?branch=dev)](https://github.com/Lexenora/sitemath/actions/workflows/pages.yml?query=branch%3Adev)

SiteMath é uma biblioteca TypeScript para criar formulários e cálculos no navegador. O gerenciador de conteúdo pode detectar blocos válidos durante o build e carregar o runtime só nas páginas que precisam dele. O conteúdo permanece legível mesmo se o runtime falhar.

O [RCF](RCF.md) define o contrato da linguagem. [AGENTS.md](AGENTS.md) rege a operação da IA e [handoff.md](handoff.md) resume o trabalho em andamento. O bundle UMD/CommonJS incorpora os módulos de produção necessários.

O SiteMath analisa a linguagem de formulários. O DSLens interpreta os seletores de dados e o FormulaKit fornece os cálculos. Consulte o §19 para os critérios de distribuição dos dois motores.

## Primeiros passos

Inclua `dist/sitemath.js` e declare um bloco com linguagem exata `sitemath` no Markdown, ou um elemento HTML `script[type="text/x-sitemath"]`. O runtime é iniciado por `SiteMath.mount(document)`.

```sitemath
field nome: text = { label: "Nome", placeholder: "Informe o nome" };
field aceite: checkbox = { label: "Aceito os termos", required: true };
on.change([nome], () => { if (nome != "") { notify.info(nome); } });
```

Em HTML, este formulário recalcula o total quando a quantidade muda.

```html
<script src="dist/sitemath.js"></script>
<script type="text/x-sitemath">
field quantidade: number = { label: "Quantidade", value: 1, min: 1 };
field total: number = { label: "Total", readonly: true };
on.change([quantidade], () => { total = quantidade * 12; });
</script>
<script>SiteMath.mount(document);</script>
```

## Linguagem e API

Os tipos disponíveis são `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` e `hidden`. Campos visíveis exigem `label`. Use `placeholder` apenas em campos de texto. A dica acessível `tip` complementa o rótulo e a mensagem de erro.

A sintaxe lembra TypeScript. Use `on.init`, `on.change`, `on.submit` e `on.error`, condições, `for` no estilo C++ e `for...of limit()`. A linguagem não permite JavaScript arbitrário, `eval`, rede ou acesso livre ao DOM. Cada instância enfileira ações. O limite padrão de 500 iterações interrompe apenas a ação que o excedeu e emite um diagnóstico estruturado.

```js
SiteMath.configure({
  maxIterations: 500,
  onNotify: ({ level, message }) => console.info(level, message)
});
```

## Integração de build

A [norma de integração de bibliotecas](DSL-INTEGRATION-COMPLIANCE.md) rege a exposição de APIs, adaptadores e extensões externas. Consulte os perfis, modelos e testes antes de integrar.

Para integração de build, `require("@jeancarloem/sitemath").createNodeAdapter()` expõe os detectores Markdown e HTML sem executar o script encontrado. O pacote inclui `dist/sitemath.d.ts` para consumo tipado. O CMS fornece `markdown` e `includeRuntime`.

```js
const adapter = require("@jeancarloem/sitemath").createNodeAdapter();
const result = adapter.detectMarkdown(markdown);
if (result.valid > 0) includeRuntime();
```

## Operação local

Use Node.js 24 ou superior e instale as dependências com `npm ci`. O build usa TypeScript estrito e Rust 1.91.1 com o alvo `wasm32-unknown-unknown`. Para preparar o compilador com rustup, use `rustup target add wasm32-unknown-unknown`.

Rode `npm run check:all` para validar o produto, o pacote, os seis ambientes e o site. O teste visual requer Chrome no Windows ou Chromium do Playwright em outros sistemas. Use `npm run site:preview` para abrir o editor e acompanhar a suíte local. A versão pública permite consultar as execuções da CI.

- `npm run build`
- `npm test`
- `npm run check`
- `npm run dev`
- `npm run test:targets:web`
- `npm run test:targets:jekyll`
- `npm run test:targets`
- `npm run validate:package`
- `npm run agent:setup`
- `npm run update:agents -- check` verifica a versão da governança. `npm run update:agents` aplica a atualização e publica o commit na branch atual.
- `npm run agent:doctor`
- `npm run agent:handoff`
- `npm run agent:status`

Para a versão de exemplo 0.0.2, execute `npm run release:asset -- 0.0.2` para gerar o tarball local, depois `npm run release -- 0.0.2 --dry-run` para verificar a seleção sem publicar. O build preserva os anexos em `dist/releases` e os exclui do pacote. Antes da publicação, valide os §§19 e 23 e o vínculo OIDC do workflow com o repositório efetivo.

O desenvolvimento ocorre em `dev`. O comando de release cria o único gatilho padrão `release`. O workflow valida, publica o tarball no NPM e somente depois cria a GitHub Release. As releases automatizadas usam Trusted Publishing OIDC e não usam `NPM_TOKEN`. O primeiro bootstrap é publicado localmente por mantenedor autenticado com `npm publish --access public`. O npm pode abrir o navegador para concluir a autenticação por chave pública. O manifesto fixa o registro NPM público e o acesso `public`. Depois do êxito confirmado no registro, o pacote é vinculado ao repositório e ao workflow `release.yml` no NPM.

## Matriz de desenvolvimento

As fixtures em `tests/targets/` verificam o artefato `dist/sitemath.js` em HTML estático, Vite JavaScript, Vite TypeScript, Vite React, Vite Preact e Jekyll com Markdown. Cada alvo possui uma página declarada e uma página controle sem declaração. Vite, TypeScript, React, Preact e seus plugins ficam em `devDependencies`. Jekyll e as gemas compatíveis com o Ruby local ficam somente no `Gemfile` da fixture.

## Baseline de navegador

O bundle resolve a consulta Browserslist `baseline widely available with downstream` a cada build e usa ES2022 como piso sintático, sem polyfills automáticos. A política corresponde à janela de 30 meses de recursos interoperáveis da Baseline Web Platform.

## Documentação pública

O português do Brasil é o idioma principal. Somente o README e o RCF têm versões obrigatórias nos três idiomas. O GitHub Pages abre em inglês dos EUA. Use os links de idioma no topo para mudar de versão. A governança segue em português.

Em cada inclusão, alteração ou remoção, atualize as três versões e confira os trechos relacionados do outro documento. Revise o sentido, as regras, os exemplos e os links antes de executar `npm run docs:sync` para registrar a revisão e gerar `docs/index.html` e as demais páginas. Execute `npm run docs:check` para verificar a paridade. O workflow `pages.yml` valida `dev` e `main`. Apenas `main` publica o site, a demo e o portal em conjunto. O manifesto `dist/sitemath.manifest.json` identifica as dependências por origem, versão, licença e integridade SHA-512. O hook de preparo da release verifica `field`, `on.init` e `import` com o parser oficial antes de montar o pacote.

[Repositório GitHub](https://github.com/Lexenora/sitemath) · [JeanCarloEM](https://jeancarloem.com) · [Pacote NPM](https://www.npmjs.com/package/@jeancarloem/sitemath) · [MPL-2.0](https://www.mozilla.org/MPL/2.0/)
