# Referência técnica

### Seleção de dados locais

```sitemath
field total: hidden = {};
on.init(() => {
  total = select({items: [{price: 7}]}, ".items[0].price") * 2;
  notify.info(total);
});
```

O caminho devolve o texto `"7"`. A multiplicação converte o valor em número e o resultado é 14. Caminho sem correspondência devolve `null`. A chamada exige exatamente dois argumentos, um objeto ou array e um caminho textual. Não há consulta remota.

### Motores de navegador

O build requer Node 24 e Rust 1.91.1 com o alvo `wasm32-unknown-unknown`. Em uma instalação com rustup, execute `rustup target add wasm32-unknown-unknown` para a toolchain selecionada. Rode `npm run check:all`. O manifesto registra o compilador e o SHA-256 do módulo. A saída padrão `sitemath.js` expõe `SiteMath` e dispensa WebAssembly.

Para executar a edição Rust, sirva `sitemath.wasm.mjs` e `sitemath.wasm` no mesmo diretório em HTTPS ou localhost. Use o módulo no navegador.

```js
import * as SiteMath from "./sitemath.wasm.mjs";
SiteMath.mount(document);
```

O subcaminho npm `@jeancarloem/sitemath/wasm` expõe a fachada ES. Ao usar um empacotador, preserve o módulo adjacente. A importação verifica o hash e a versão da interface antes da montagem. Falhas rejeitam a importação com código `WASM_LOAD`. O parser converte o programa em instruções compartilhadas. Rust controla o fluxo, os saltos, o retorno e o orçamento. A fachada executa as expressões, delega os seletores e cálculos e atualiza o DOM.

`SiteMath.configure(options, sources)` devolve uma configuração imutável. O orçamento de uma ação aceita inteiros de 1 a 1.000.000 e segue esta ordem.

1. `options.maxIterations`
2. `sources.exported.maxIterations`
3. `sources.file.sitemath.runtime.defaultMaxIterations`, lido pelo DSLens em dados já fornecidos
4. Padrão de 500

Passe o resultado como segundo argumento de `SiteMath.mount`. Valores acima do máximo e funções inválidas geram diagnósticos antes da montagem. A contagem inclui voltas vazias e aninhadas. Ações independentes recebem orçamentos próprios.

O pacote incorpora FormulaKit 0.1.0 para operações no domínio finito e DSLens 0.1.1 para seleção de dados. O lock fixa a origem, a versão e a integridade de ambos sob MPL-2.0. O SiteMath interpreta campos, eventos e declarações. O DSLens interpreta a linguagem de seletores, assim como document.querySelector interpreta seletores CSS. A seleção do DSLens percorre dados locais, sem consultar o DOM. O §19 descreve a função `select(dados, caminho)` e os critérios de paridade.

Consulte os comentários de API gerados de `src/sitemath.ts`, o [guia de uso](usage.md) e o [RCF](../RCF.md).
