# FT-020 · Documentação de uso do SiteMath

Pedido direto no chat do projeto em 21/12/2026, preservado em [request.md](../../requests/FT-020/request.md), SHA-256 `1b8c9090013b09bdaca967e68864dc280d51e102395c74c5af6ae26e3025cad4`. Autorizados edição, Localworker, validação e publicação de conteúdo. Base dev 121ad58, versão 0.1.0. Acervo de recusas ausente. Aplicam-se os contratos existentes do RCF §§1–7, 14, 18–22. O pedido descreve uma lacuna de explicação. Preservar linguagem, API, distribuição, histórico e limites de confiança.

## 1/3 · Conteúdo em andamento

1. Confrontar guia inicial e configurações com a implementação. Demonstrar página executável, exposição opcional do texto pelo anfitrião e limite da confidencialidade no cliente. Distinguir detector de Markdown, montagem HTML e editor público. Validar com apresentação e inspeção separadas.
2. Orientar iniciantes nos campos, eventos, tipos, operadores, controle de fluxo e diferenças para TypeScript. Usar o Worker em unidade isolada e revisar o resultado conforme a fonte.
3. Documentar assinatura, obrigatoriedade, valor padrão, efeito, erro e origem das opções, funções, métodos, extensões e adaptadores. Vincular FormulaKit e DSLens às respectivas referências. Preservar a gramática do formulário no SiteMath.

## 2/3 · Integração pendente do conteúdo

1. Ligar os guias à documentação atual pelo site, manter equivalência do README nos três idiomas e preservar a navegação histórica sem reescrever versões publicadas.
2. Conferir exemplos executáveis, diagnóstico, HTML estático sem JavaScript, links, navegação e leitura móvel. Usar docs:sync, docs:check, check:all e prévia oficial. Corrigir divergências na origem. Registrar resultados e commits.

## 3/3 · Publicação pendente dos testes

1. Validar CI em dev. Publicar o conteúdo da revisão validada pelo mecanismo oficial em main limpa e sincronizada. O portal histórico segue as releases. Nenhuma alteração de pacote ou de tags para uma edição documental.
2. Conferir a revisão, exemplos, destinos, idiomas e histórico em HTTPS. Registrar o aceite técnico e os limites sem presumir validação humana.

## Registro da primeira etapa

Após 046ab3d, os oito testes de documentação passaram na base. README, traduções e HTML atualizados com montagem, exposição opcional do programa, diferença entre apresentação e sigilo, TypeScript, laços, operações, responsáveis e opções do anfitrião. Conferidas as seções das referências nas tags DSLens v0.1.1 e FormulaKit v0.1.0 pelo GitHub. docs:sync, docs:check, lint e typecheck passaram. Chrome a 375 px executou o teste “HTML dos três guias” com os exemplos dos próprios documentos. As seis montagens mostraram 12 e depois 48. A listagem abriu por teclado somente nos três casos com details e reproduziu literalmente a fonte. A fonte permaneceu inspecionável em todos os casos. Os laços produziram 17 com success nos três idiomas.

Unidade independente para o Localworker em guides/usage.md, limitada aos campos e eventos. Revisar a alteração e exemplos antes de integrar. Faltam a referência do anfitrião e extensões, acesso direto aos guias atuais, suíte completa, CI e publicação. A rota de compactação nativa de conversa N7C não consta do catálogo desta sessão.

## Revisão do repasse e integração em 21/12/2026

O job 692f1d0b-2142-4a72-b405-2df3c6537ab6 retornou NEEDS_SUPERVISOR antes de iniciar qualquer ação. A guarda de escritas estagnadas exigiu recuperação vinculada a 5fd48175-da0b-4513-807b-63dad33ccba9, já examinado em [FT-010](../FT-010/execucao.md). Nenhuma indicação de erro de infraestrutura, duração ou consumo de hardware no retorno. Não havia seção de estado Git determinístico. Verificação direta em e7a1a82, dev limpa e sincronizada, guia com SHA-256 1945f0c45f3f3abdd92c0c0556697644b44d8edf5d68c80aa1ff52c8301a1216, um único exemplo válido. Resultado recebido uma vez, Q8S 0/10 registrada com recibo, revisão 1. Não houve entrega para o objetivo nem execução do verificador.

Separação do trabalho por responsabilidade. A referência técnica cobre a API do anfitrião, parâmetros, aprovações, fontes, erros e ciclo de vida dos quatro eventos. Os guias são renderizados por docs:sync e ligados ao site atual sem reescrever o histórico. A chamada createRegistry exige a lista de aprovações. Corrigida a assinatura nos três idiomas. O exemplo Node deu 2 blocos, 1 válido e MISSING_FIELD_LABEL. A navegação sem scripts, largura em 375 e 1280 px, confirmação de 36, aviso em 0, alteração por JavaScript para 48 e erro de preço ausente passaram em Chrome com os exemplos lidos do HTML gerado. npm run check:all passou com 9 testes documentais, 150 de produto, 31 de navegador, lint, tipos, builds JS e WASM, seis alvos, validação do pacote, doctor e rastreabilidade.

Recuperação restrita ao capítulo de campos em guides/usage.md. Sem edição de eventos ou acesso às antigas fixtures. O novo verificador validarCampos usa o detector da distribuição local 0e299ae650bc3e92f9f2415ed80dd73f999c056f62e3bab871226e23186d79ef. Controles independentes em memória rejeitaram a base com um único exemplo e aceitaram dois programas válidos. Requer revisão das opções, regeneração após o último exemplo, suíte integral da revisão, CI, publicação e conferência pública.
