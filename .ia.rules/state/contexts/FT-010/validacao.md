# Verificação da fase normativa · 20/12/2026

Plano e fontes em a4b391b, base f3c0b51, Windows, Node 24.24.0 e npm 10.9.4. O commit contendo este registro identifica a revisão normativa. Nenhum código de produção, dependência, teste, versão ou workflow alterado.

| Controle | Resultado observado |
| --- | --- |
| Integridade | Cinco SHA-256 de plano.md conferidos. Cabeçalho do TODO preservado pelo parser oficial. As duas frentes originais permanecem recuperáveis pelo blob de origem e pelos históricos FT-012 e FT-014. |
| RCF | O prefixo integral anterior foi preservado nos três idiomas. PT-BR passou de 15539 a 27535 bytes, en-US de 15140 a 26544, es de 17206 a 29460. Uma leitura por idioma. O acréscimo em português equivale a cerca de 2999 tokens estimados por quatro bytes, sem medição de latência ou gasto. Os novos parágrafos cobrem motores, extensões, conformidade, verificações e distribuição. A estrutura existente evita uma alteração antecipada do leitor. |
| agent:rcf:trace | 54 entradas, 47 linhas detectadas pelo verificador. As 32 entradas anteriores são idênticas. As 22 novas permanecem pendentes sem commit material. Em cópias na memória, remover a última entrada, atribuir commit a uma pendência ou divergir o digest causou rejeição em cada caso. |
| docs:sync e docs:check | Seis HTML estáticos gerados e conferidos. Quatro testes passaram, inclusive rejeição de divergências e link quebrado. Repetidos após retirar a instrução de publicação insegura do README. |
| check | Código 0. Lint delega a typecheck. Quatro testes documentais, quatro do runtime e seis ambientes passaram. O build produziu JS, declarações e manifesto. Não mede paridade WASM ou a futura demo. |
| validate:package | Código 0 antes e depois da revisão, inclusive após o aviso no README. Seleção de cinco arquivos confirmada. |
| agent:doctor | Código 1, ROTA_OFICIAL_INVALIDA em release:publish. A rota já consta em f3c0b51:package.json. A combinação compile:tools e scripts/release-publish.ts executa uma sequência própria de alteração de versão, commits, gatilho e pushes. |
| Estado | agent:state preservou as fontes e indexou 14 FTs. agent:compress gerou handoff.md. agent:git-add devolveu COMMAND_DEGRADED sem alterar o índice. Git local usado com seleção explícita e conferência do diff. |

## Retomada sob autorização

- FT-019 deve delegar integralmente o alias a release, preservando a interface. Verificar os pontos de extensão de publish, a rota dos workflows e o vínculo OIDC para Lexenora/sitemath. Repetir doctor, ensaio sem efeito e testes de falha antes da publicação. O resultado atual impede release.
- FT-017 começa pelos testes de caracterização. FT-018 pode desenvolver o site em paralelo. Para FT-011, conferir o tarball oficial do DSLens, o perfil ausente e a compatibilidade aritmética. A ausência de suporte do fornecedor não autoriza criar um parser alternativo.
- O impacto no futuro documento de conformidade é direto em §§19–21. A FT-014 depende da prova de estabilidade da FT-013. Não há norma autônoma para publicar ou declarar conforme nesta fase.
- Nenhuma Issue teve os critérios integrais comprovados. Não houve alteração remota de Issue, tag, release, publicação npm, execução de demo ou deploy. Não usar estes resultados como comprovação de funcionalidades futuras.

## Revisão da análise local · FT-013

Na revisão de 20/12/2026, a base 509e2cc estava limpa em dev e alinhada a origin/dev, de acordo com o estado Git determinístico do Localworker às 22:45:46 UTC. A execução de leitura terminou sem comandos nem commits verificados pelo Worker. Avaliação Q8S registrada na revisão 1, nota 3/10. A resposta não cobre o aceite da FT-013. Durante o job, a compactação deslocou as linhas 68–501 para [o pedido preservado](../../requests/FT-012/request.md). O relatório usou a fila resumida.

| Afirmação revisada | Evidência independente e decisão |
| --- | --- |
| Registro e preço | Falta o registro compartilhado do §20. Já existe resolvedor de preço em src/sitemath.ts, linhas 28–29 e 416. No dist, configure preservou a função identidade e aceitou também o número 1, inválido pelo tipo. Conservar a função válida e testar separadamente a ausência do resolvedor e a entrada inválida na FT-017. |
| Adaptador | createNodeAdapter retorna languageId e dois detectores. package.json.sitemath.buildAdapters já declara runtime e versão 1. Testar compatibilidade na seleção do adaptador antes de propor outro campo público. |
| Detecção | O mesmo campo hidden válido produziu valid igual a 1 com text/x-sitemath e found igual a 0 com application/sitemath. Isso verifica o MIME, sem provar a resolução de extensões. |
| Jekyll e pacote | tests/targets/jekyll contém páginas com e sem declaração. scripts/test-targets.ts executa ambas. scripts/validate-package.ts já usa npm pack --dry-run e inclui o manifesto entre os cinco arquivos aceitos. RCF.md não integra esse tarball. Preservar as verificações existentes. |

### Casos prioritários ainda sem execução

Os intervalos referem-se ao pedido preservado da FT-012. Cada caso deve rodar nos dois motores quando disponíveis.

1. Linhas 397–409. Controlar o sinal de carga e observar o contador de efeitos. Dependência requerida pendente não produz efeitos nem ausência prematura. Falha definitiva interrompe antes do primeiro efeito. Opcional ausente preserva o caminho independente, uso sem guarda falha e erro posterior à confirmação permanece erro.
2. Linhas 410–416. Concorrer duas instâncias no mesmo contexto e exigir descoberta e callback únicos. Variar ambiente e permissões, invalidar uma versão durante a carga e comprovar que o resultado tardio não reativa o vínculo.
3. Linhas 417–427. Inverter a ordem de duas extensões conflitantes. Conferir precedência nativa, rejeição simétrica, acesso negado a membros não expostos e diagnóstico localizado quando um hook retrocede ou excede o trecho. O bloco independente deve permanecer íntegro.
4. Linhas 428–433. Interromper uma promessa e um iterador, conferir descarte único e ausência de notificações tardias. Inspecionar o artefato sem extensões para detectar vazamento de ferramentas ou bibliotecas opcionais.
