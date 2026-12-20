# Referência técnica

`SiteMath.configure(options, sources)` devolve uma configuração imutável. O orçamento de uma ação aceita inteiros de 1 a 1.000.000 e segue esta ordem.

1. `options.maxIterations`
2. `sources.exported.maxIterations`
3. `sources.file.sitemath.runtime.defaultMaxIterations`, lido pelo DSLens em dados já fornecidos
4. Padrão de 500

Passe o resultado como segundo argumento de `SiteMath.mount`. Valores acima do máximo e funções inválidas geram diagnósticos antes da montagem. A contagem inclui voltas vazias e aninhadas. Ações independentes recebem orçamentos próprios.

O pacote incorpora FormulaKit 0.1.0 para operações no domínio finito e DSLens 0.1.1 para seleção de dados. O lock fixa a origem, a versão e a integridade de ambos sob MPL-2.0. O SiteMath interpreta campos, eventos e declarações. O DSLens interpreta a linguagem de seletores, assim como document.querySelector interpreta seletores CSS. A seleção do DSLens percorre dados locais, sem consultar o DOM. O §19 descreve a função `select(dados, caminho)` e os critérios de paridade.

Consulte os comentários de API gerados de `src/sitemath.ts`, o [guia de uso](usage.md) e o [RCF](../RCF.md).
