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

### Publicar só o formulário

Instale com `npm install @jeancarloem/sitemath`. Copie `node_modules/@jeancarloem/sitemath/dist/sitemath.js` para `dist/sitemath.js` ao lado de `index.html`. Salve este exemplo no corpo da página. Ele mostra 12 ao abrir. Troque a quantidade para 4 e saia do campo para obter 48. Na [demo](https://sitemath.jcem.pro/#play), cole apenas as linhas entre as tags do segundo script.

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

### Quando o leitor deve ver o programa?

**Só o aplicativo.** O navegador mantém o bloco `text/x-sitemath` como dados. A montagem cria um formulário após o bloco no corpo da página. Nenhum editor ou botão de código aparece. Uma cerca Markdown exibida como `pre` mostra o texto. O detector de build apenas identifica blocos. Para executar sem listar o programa, o gerador da página deve emitir o bloco HTML acima em vez da listagem.

**Aplicativo com código opcional.** Acrescente o trecho abaixo depois do exemplo. O elemento HTML `details` começa fechado. Com `open` ele começa aberto. A cópia por `textContent` apresenta o programa literalmente e acompanha a mesma fonte sem duplicar a fórmula.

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

**Limite de privacidade.** O código entregue ao navegador permanece acessível no HTML ou nas ferramentas de desenvolvimento. Nem `hidden`, CSS, minificação ou WebAssembly garantem sigilo. Não há opção `showCode` em `configure`. Para proteger uma regra comercial ou chave, execute essa parte em um servidor sob controle do autor e envie apenas os dados necessários à página.

## Linguagem e API

Os tipos disponíveis são `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` e `hidden`. Campos visíveis exigem `label`. Use `placeholder` apenas em campos de texto. A dica acessível `tip` complementa o rótulo e a mensagem de erro.

A sintaxe lembra TypeScript. Use `on.init`, `on.change`, `on.submit` e `on.error`, condições, `for` no estilo C++ e `for...of limit()`. A linguagem não permite JavaScript arbitrário, `eval`, rede ou acesso livre ao DOM. Cada instância enfileira ações. O limite padrão de 500 iterações interrompe apenas a ação que o excedeu e emite um diagnóstico estruturado.

### O que dá para escrever no bloco?

SiteMath usa chaves, expressões, comentários `//` e funções de evento com seta familiares a quem lê TypeScript. O navegador entrega esse texto ao parser do SiteMath. Não há compilador TypeScript, tipos genéricos, classes, funções livres, módulos por URL nem acesso direto a `window`, `fetch` ou `document`. O JavaScript da página fica fora do bloco.

Em `field nome: tipo = { ... };`, o tipo escolhe o controle do formulário. As opções são literais. Coloque cálculos nos eventos. `if` e `else` exigem blocos com chaves. `return;` encerra a ação. `=`, `+=` e `-=` alteram um destino permitido. `let` e `const` aparecem nas formas de laço abaixo. Os operadores de atualização `++` e `--` pertencem ao passo do primeiro laço.

```sitemath
field total: number = { label: "Total", value: 0, readonly: true };
on.init(() => {
  for (let i: number = 0; i < 2; i++) { total += 2; }
  for (const item of limit([5, 8, 13], 2)) { total += item; }
  if (total > 10) { notify.success(total); } else { notify.info(total); }
});
```

O resultado é 17. O primeiro laço soma 2 duas vezes. O segundo usa apenas 5 e 8. `limit` corta a coleção antes da repetição. Parênteses agrupam expressões. `!` nega, `&&` e `||` fazem curto-circuito. As comparações `<`, `<=`, `>` e `>=` convertem para número. `==` e `!=` comparam sem conversão, portanto `"7" == 7` é falso. A grafia `===` não é aceita.

### Operações e origem

SiteMath chama [FormulaKit 0.1.0](https://github.com/Lexenora/FormulaKit/blob/v0.1.0/README.md#escopos-e-níveis) no domínio numérico compatível para `+`, `-`, `*`, `/`, `%`, `min`, `max` e `sum`. Com texto, `+` concatena. O resto conserva o sinal do dividendo. `min(9, 2, 5)` dá 2 e `max(9, 2, 5)` dá 9. Passe valores separados para extremos e uma coleção para `sum([9, 2, 5])`, que dá 16. Uma coleção acima do orçamento falha em vez de gerar uma soma parcial.

`select(dados, caminho)` usa os [seletores do DSLens 0.1.1](https://github.com/Lexenora/DSLens/blob/v0.1.1/README.md#seletores-estruturais). Exige exatamente um objeto ou array e um caminho textual. `select({items: [{price: 7}]}, ".items[0].price")` devolve `"7"`. Sem correspondência devolve `null`. Multiplicar o resultado por 2 produz 14. Somar 2 diretamente produz `"72"`.

`limit(colecao, n)` é do SiteMath e respeita também o orçamento da ação. `price(valor)` depende da página. `notify.info`, `notify.success`, `notify.debug` e `notify.error` recebem uma mensagem e a convertem para texto. `notify.error` comunica um nível de mensagem, sem lançar uma exceção. Outras APIs das bibliotecas não ficam disponíveis automaticamente.

### Configurar a montagem

Substitua a última chamada de montagem do exemplo pelo código abaixo dentro do script JavaScript. Chamar `mount` de novo cria outro formulário por bloco. `configure(options, sources)` devolve um objeto congelado no primeiro nível. A chamada sozinha não muda a página. Ambos os argumentos são opcionais.

```js
const options = SiteMath.configure({
  maxIterations: 500,
  onNotify: ({ level, message }) => console.info(level, message)
});
SiteMath.mount(document, options);
```

| Opção de `options` | Se omitida | Efeito prático |
| --- | --- | --- |
| `maxIterations` | `500` | Inteiro de 1 a 1000000. Os laços aninhados da ação compartilham o orçamento. Exceder o limite produz `ITERATION_LIMIT`. |
| `onNotify` | `null` | Função que recebe `{ level, message }` em cada notificação. Sem ela, o formulário ainda emite `sitemath:notify`. Não aparece um aviso visual automaticamente. |
| `price` | `null` | Função do anfitrião. A chamada `price("A")` entrega o argumento ao resolvedor. Sem resolvedor, executá-la produz `PRICE_RESOLVER_MISSING`. Não há serviço de preços embutido. |
| `registry` | `null` | Registro criado por `SiteMath.createRegistry(approvals)` para extensões aprovadas. Sem registro, um import obrigatório não consegue carregar a biblioteca. |

Somente o orçamento consulta `sources`. Vale a primeira origem definida na ordem `options.maxIterations` → `sources.exported.maxIterations` → `sources.file.sitemath.runtime.defaultMaxIterations` → 500. O anfitrião entrega o JSON já carregado. Um valor inválido como `0` gera `INVALID_ITERATION_LIMIT` sem tentar a próxima origem. Um callback inválido gera `INVALID_CALLBACK` e um registro inválido gera `INVALID_REGISTRY`.

Por exemplo, para incluir um preço fixo por produto sem rede, adicione `price: id => id === "A" ? 12 : 0` às opções e troque `12` por `price("A")` nas duas fórmulas. Para ver o total no console, inclua `notify.info(total);` após a atribuição em cada evento.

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
