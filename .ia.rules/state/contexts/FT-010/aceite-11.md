# FT-011 · Motores e dependências na v0.0.21

A numeração segue a [Issue 2 preservada](../../requests/FT-010/issue-2.json). As decisões posteriores do desenvolvedor nos adendos da FT-010 e o RCF §19 restringem os critérios 1–2 ao DSL de seleção. A leitura antiga que atribui toda a linguagem a DSLens foi superada. Este registro não altera a Issue nem declara aceite humano.

| Critério | Prova e limite |
| --- | --- |
| 1 | §19, src/sitemath.ts e 55afba3. O parser único do SiteMath reconhece field, on.init e import. O único intérprete de seletores de dados é resolveDslData do DSLens. |
| 2 | §19 proíbe parser alternativo de caminhos. tests/runtime.test.ts confronta select com a biblioteca para índice, ausência, chave de protótipo e caminho inválido. Tipos e aridades erradas produzem INVALID_SELECTOR. |
| 3 | tests/site.test.ts seleciona .items[1].price em programa com campo e evento. A fachada compartilha essa operação com o motor Rust. Os testes de montagem com import e a referência C11 também passam nos dois. |
| 4 | 55afba3, src/engine.ts, src/rust/engine.rs e src/rust/engine.mts. Execução por instrução separada, com retomada, orçamento e chamadas ao hospedeiro. Rust não replica o parser, o DOM ou a matemática da fachada. |
| 5 | O tarball tipado inclui sitemath.wasm.mjs, sitemath.d.mts e o módulo relativo sitemath.wasm. A fachada verifica SHA-256 e ABI 2 antes de expor a API. Consumidor isolado CONSUMER_OK. |
| 6 | O teste de paridade de AST e relatórios compara detecção, posição de falhas, laços, isolamento e resultados no navegador, inclusive reuso do módulo. Provas adicionais de eventos, promessas e revogação em FT-010/aceite-13.md e C11. |
| 7 | check:all em Windows e CI Linux, alvos de build e navegador Chrome/Chromium. Prova limitada aos navegadores realmente exercitados. Ferramentas Node e Jekyll permanecem fora do runtime. |
| 8 | tests/runtime.test.ts exige ausência de WebAssembly e de referência .wasm na saída TS. Em navegador, 404, bytes inválidos e outro módulo geram WASM_LOAD, duas requisições e nenhum formulário ou troca de motor. |
| 9 | 53a2e6c, d39672e e 55afba3. O lock e o manifesto de distribuição fixam origem, versão, licença e integridade. A inspeção dos módulos do build compara a lista de cada artefato. Cada entrada independente inclui a resolução de dados de navegador e math/basic uma vez para dispensar downloads adicionais. |
| 10 | Casos por entrada de associação, eventos, limites, diagnóstico e recuperação em tests/site.test.ts. A mesma suíte inclui as comparações cruzadas, a referência SM-IC-1 e a falha de carregamento sem efeitos. |
| 11 | O procedimento oficial gerou a tag 71dfddd e os três anexos após a CI de 13368c4. A distribuição v0.0.21 e o npm conferem com o candidato. Rastreabilidade das seis sentenças do §19 sincronizada em 455b450 e conferida nos três idiomas. |

FormulaKit fornece add, subtract, multiply, divide, mod, min, max e sum no domínio comum. A conversão preserva concatenação, não finitos, divisão por zero e sinal do resto. O caso de mod restringe a chamada à faixa de inteiros em que a normalização positiva mantém exatidão. O contrato legado do operador % fora dessa faixa fica a cargo da compatibilidade do SiteMath. price permanece externo. A revisão de conformidade não altera esses limites.
