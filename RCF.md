# RCF — SiteMath

**Português (Brasil)** · [English (US)](i18n/RCF.en-US.md) · [Español](i18n/RCF.es.md)

[README](README.md) · [Norma de integração de bibliotecas](DSL-INTEGRATION-COMPLIANCE.md) · Revisar a norma a cada alteração de extensibilidade, integração ou contrato associado.

## 1. Escopo e precedência

Este RCF define o produto SiteMath; `AGENTS.md` define o processo da IA. O produto é uma linguagem declarativa embutível em conteúdo gerenciado, com runtime obrigatório no navegador e integração opcional de detecção no build. Código, sintaxe e adaptador Node v0.1 existem; extensão semântica não registrada não deve ser inferida. [4de1724]

## 2. Execução cliente

Todo script SiteMath DEVE executar no cliente. O documento base DEVE continuar utilizável quando o runtime falhar; elementos declarados devem ter estrutura HTML acessível. Processamento assíncrono DEVE evitar bloquear a interface; Worker PODE ser usado para cálculo sem DOM, com retorno ordenado e cancelável. O runtime DEVE expor gatilhos de ciclo de vida, eventos declarados, notificações e leitura dos campos declarados. [4de1724]

## 3. Campos

Cada campo DEVE declarar identificador estável e tipo. Tipos iniciais reconhecíveis incluem `checkbox`, `radio`, `text`, `number`, `textarea`, `select`, `date` e `hidden`; tipo desconhecido DEVE falhar com diagnóstico, sem coerção silenciosa. A especificação futura deve definir valor padrão, validação, máscara, acessibilidade e o vínculo entre campo e script sem duplicar a estrutura visual do anfitrião. [4de1724]

## 4. Segurança e limites

Toda execução DEVE possuir limite de iterações. O default é `500` por execução; a precedência é API explícita, variável exportada, arquivo de configuração e default. Valor inválido, zero, negativo ou acima do máximo seguro declarado DEVE falhar de forma previsível. O limite deve abranger ciclos aninhados e múltiplos blocos presentes no mesmo artigo, com contagem isolada por execução e diagnóstico acionável ao excedê-lo. [4de1724]

## 5. Identificação e detecção

O identificador canônico da linguagem é `jcem.pro/sitemath`; `sitemath` é somente alias explícito. Markdown DEVE usar bloco cercado com linguagem exata `sitemath`; HTML DEVE usar `script[type="text/x-sitemath"]`; o manifesto usa a chave `sitemath`. Detectores DEVEM reconhecer somente esses identificadores exatos e candidatos estruturalmente válidos, evitando falso positivo em texto comum, exemplos escapados e código de outras linguagens. [4de1724]

## 6. Manifesto e adaptadores de build

`package.json.sitemath` DEVE declarar schema, identificadores, estratégia de detecção, requisitos do runtime e adaptadores. A biblioteca PODE oferecer adaptadores plugáveis para gerenciadores de conteúdo; cada adaptador DEVE declarar runtime de build compatível, função de detecção, entradas, saída, versão do contrato e falha segura. O servidor DEVE poder avaliar o detector antes de incluir a biblioteca, incluindo-a somente nas páginas com blocos SiteMath válidos. Adaptador incompatível com o runtime do gerenciador NÃO DEVE ser selecionado. [4de1724]

## 7. Qualidade e rastreabilidade

A implementação DEVE ser modular, acessível, testável e sem dependências desnecessárias. A fonte de produto DEVE usar TypeScript puro, com `strict` ativo e TSDoc/JSDoc em toda API pública, tipo exportado, erro público, adaptador e função de ciclo de vida. Build e runtime DEVEM validar os mesmos marcadores canônicos. Alteração de sintaxe, manifesto, limite, eventos ou modo de execução DEVE atualizar este RCF, testes, documentação, memória e adaptadores aplicáveis no mesmo ciclo. [f896815]

## 8. Gramática SiteMath v0.1

SiteMath usa superfície TypeScript-like, parser próprio e execução restrita; NÃO interpreta JavaScript ou TypeScript arbitrário. Espaços e quebras de linha não possuem significado sintático. Toda declaração ou instrução DEVE terminar em `;`, exceto bloco fechado por `}`. Blocos usam `{` e `}`. [4de1724]

Declaração de campo: `field <id>: <tipo> = { <propriedades> };`. Tipos v0.1: `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` e `hidden`. Propriedades usam objeto TypeScript-like, com `label`, `required`, `readonly`, `placeholder`, `tip`, `options`, `min`, `max` e `value` quando aplicáveis. `label` é obrigatório, exceto em `hidden`; `placeholder` só é válido em `text` e `textarea`; `tip` é texto puro e não substitui rótulo ou erro. `radio` e `select` usam `options: [{ label: string, value: string }]`. [4de1724]

Eventos v0.1: `on.init(() => { ... });`, `on.change([campo, ...], () => { ... });`, `on.submit((event) => { ... });` e `on.error((error) => { ... });`. Condições usam `if`/`else`; a linguagem NÃO possui `when`. `event.preventDefault()` só é válido em `on.submit`. [4de1724]

Instruções permitidas: atribuição a campo mutável, `if`/`else`, `return`, chamada a função permitida, `for (let <id>: number = <expr>; <expr>; <incremento>) { ... }` e `for (const <id> of limit(<coleção>, <limite>)) { ... }`. Expressões aceitam literais, arrays, objetos, operadores matemáticos, comparação, booleanos, acesso a membro e funções permitidas. `import`, `new`, `eval`, acesso livre ao DOM, rede, reflexão e execução de código externo são inválidos. [4de1724]

## 9. Runtime e estado

O runtime DEVE executar ações de evento assincronamente, preservando a ordem por instância. Estado de execução é isolado por bloco; campo declarado é exposto por seu identificador e leitura de campo desconhecido falha. `notify.info`, `notify.success`, `notify.error` e `notify.debug` emitem evento estruturado e PODEM chamar notificador configurado. Funções puras iniciais: `min`, `max`, `sum` e `price`; `price` sem resolvedor configurado falha de modo explícito. [f896815]

Cada ação possui orçamento de iteração próprio. `limit(coleção, N)` restringe aquela iteração a `N`; o runtime também aplica `maxIterations`, cujo default é 500. Excesso interrompe somente a ação corrente, emite diagnóstico e NÃO bloqueia outros blocos. Worker é OPCIONAL para cálculo puro serializável e NÃO PODE acessar DOM; a ausência de Worker NÃO altera eventos, campos ou diagnóstico. [4de1724]

## 10. Acessibilidade e interface

Campo visível DEVE gerar `label` associado. `placeholder` é sugestão de formato; informação essencial deve residir em `label`, `tip` ou erro. `tip` DEVE ser exposto em foco, toque e apontador, por texto associado via `aria-describedby`. Erro deve usar região acessível e preserva o valor preenchido. Nenhuma propriedade textual aceita HTML executável. [3347eb8]

## 11. Detecção e adaptador Node

Detector Markdown reconhece somente bloco cercado de linguagem exata `sitemath`; detector HTML reconhece somente `script[type="text/x-sitemath"]`. Ambos DEVEM validar a estrutura antes de indicar inclusão do runtime. O adaptador Node DEVE expor detecção programática para build de CMS, retornar resultado determinístico por arquivo e não executar o script durante a detecção. [4de1724]

## 12. Distribuição e baseline

Fonte de biblioteca reside em `src/**/*.ts`; automação local reside em `scripts/**/*.ts`; testes do produto residem em `tests/**/*.ts`; artefato de biblioteca reside em `dist/`. JavaScript só é admitido como artefato gerado, fixture que representa explicitamente um target JavaScript, ou dependência de terceiro. Build local DEVE compilar TypeScript estrito, gerar bundle UMD autônomo para navegador e CommonJS, emitir declarações, validar sintaxe e não vazar estrutura-fonte no artefato. [f896815]

O alvo de navegador é a consulta Browserslist exata `baseline widely available with downstream`, cuja definição é a janela móvel de 30 meses. Em 2026-07-14, ela corresponde aproximadamente a recursos interoperáveis até 2024-01-14. O build DEVE resolver essa consulta para alvos do compilador/bundler em cada execução; TypeScript usa `target: ES2022` como piso sintático e NÃO injeta polyfills. Recurso fora da baseline exige fallback local ou nova decisão registrada neste RCF. O runtime v0.1 não possui dependência externa; compilador, bundler, tipos, testes e ferramentas de documentação pertencem exclusivamente a `devDependencies` e não integram a distribuição. [f896815]

## 13. Matriz de ambientes de teste

Cada alvo suportado DEVE possuir fixture de desenvolvimento verificável. A matriz mínima é: HTML estático JavaScript; Vite JavaScript; Vite TypeScript; Vite React; Vite Preact; e Jekyll com Markdown. Vite, TypeScript, React, Preact e plugins pertencem exclusivamente a `devDependencies` do repositório; Jekyll e plugins Ruby pertencem somente ao `Gemfile` da fixture. Nenhuma fixture, ferramenta ou dependência de teste integra o pacote publicado. [2dc6b69]

Toda fixture DEVE conter página que declara SiteMath e página sem declaração. A validação DEVE comprovar build do ambiente, detecção exata, inclusão do runtime somente na página declarada, ausência de falso positivo e funcionamento do artefato `dist/` sem importação de `src/`. A matriz PODE reutilizar arquétipos de fixture quando variar somente CSS, SCSS, WASM ou configuração de bundler, desde que o orquestrador registre cada perfil coberto e o ambiente representativo seja executado. [2dc6b69]

## 14. Site de documentação

O repositório DEVE manter uma página estática de documentação sob `docs/`, derivada do README e da especificação pública, sem dependência de runtime de produção. A página DEVE ser responsiva, semântica, acessível por teclado, legível sem JavaScript e apresentar a sintaxe, API, integração e comandos de desenvolvimento. Ela DEVE conter links visíveis e diretos para o repositório GitHub, o perfil/site do autor e a página do pacote no registro NPM, usando as URLs declaradas no `package.json`. [fbebaae]

O workflow de documentação DEVE usar GitHub Pages, executar somente build/validação estáticos e publicar o diretório `docs/`. Seu acionamento em `main` e manual é independente de versão, tag, GitHub Release e NPM. O fluxo representa publicação de documentação, não release de pacote. [fbebaae]

## 15. Release e publicação de pacote

O único gatilho de release é o arquivo raiz `release`, criado por `agent:release:trigger <versao>` e consumido pelo workflow `.github/workflows/release.yml`. O workflow DEVE validar worktree e versão explícita, instalar dependências bloqueadas, executar a suíte integral, gerar o pacote, validar o conteúdo com `npm pack --dry-run`, publicar o tarball no NPM e somente após êxito criar a GitHub Release vinculada à tag `v<versao>`. Falha em qualquer etapa DEVE impedir a etapa dependente; a ordem NPM → GitHub Release impede release público sem pacote efetivamente publicado. [fbebaae]

O workflow autentica a publicação normal por Trusted Publishing OIDC, com `id-token: write`, repositório `jcempro/sitemath` e workflow `.github/workflows/release.yml` autorizados no NPM. `NPM_TOKEN` NÃO DEVE ser persistido como segredo do repositório. Como o vínculo OIDC exige que o pacote exista no registro, o bootstrap inicial é a única exceção: ele é publicado localmente por mantenedor autenticado e validado com `npm publish --access public`; o cliente npm pode abrir o navegador para concluir a autenticação por chave pública. Nenhum OTP deve ser incorporado ao comando, ao repositório ou à CI. Após êxito confirmado no registro, configura-se explicitamente o vínculo OIDC. O workflow remove o gatilho em commit `release: v<versao>` pela rotina gerenciada, preserva rastreabilidade da tag, e não reutiliza `publish` para release. O pacote NPM DEVE conter somente arquivos declarados em `package.json.files`, limitados a runtime compilado, manifesto de linguagem e declarações de tipo dentro de `dist/`, além dos metadados obrigatórios do NPM. Código-fonte, testes, fixtures, documentação do site, arquivos de ambiente, workflows, governança e ferramentas de desenvolvimento são excluídos. [e5004a9]

## 16. FT-003 — TypeScript, documentação e entrega

### Arquitetura aprovada

1. Converter runtime, adaptador Node, scripts locais e testes de produto para TypeScript estrito; preservar apenas fixtures deliberadamente multi-target e artefatos gerados em JavaScript. [f896815]
2. Resolver `baseline widely available with downstream` em tempo de build e gerar `dist/sitemath.js` no formato UMD, mantendo `window.SiteMath` no navegador e `require()` no adaptador Node. [f896815]
3. Emitir `dist/sitemath.d.ts` e manifesto a partir de uma única fonte de verdade em `package.json`. [f896815]
4. Criar `docs/index.html` e recursos locais mínimos; publicar exclusivamente por GitHub Pages. [fbebaae]
5. Criar workflows separados: documentação estática em Pages e release atômico NPM → GitHub Release pelo gatilho `release`. [fbebaae]

### Testes funcionais

| FT | Critério de aceite |
| --- | --- |
| FT-003.1 | Typecheck estrito aprova runtime, scripts e testes; bundle UMD preserva API cliente e adaptador Node. |
| FT-003.2 | A consulta Browserslist da baseline é resolvida no build; não há polyfill automático, fonte JavaScript ou dependência de produção. |
| FT-003.3 | Site de documentação renderiza sem JavaScript, contém links externos exigidos e passa validação estática. |
| FT-003.4 | Workflow Pages é independente do workflow `release`; release só consome `release`, publica NPM antes de criar GitHub Release e valida higiene do tarball. |
| FT-003.5 | Suíte unitária, matriz de targets, inspeção visual, `npm pack --dry-run` e validação YAML aprovam antes da conclusão. |

## 17. FT-004 — Bootstrap NPM e Trusted Publishing

O pacote inicial `@jeancarloem/sitemath@0.0.1` será publicado localmente após validação integral, exclusivamente para criar o recurso no registro. `package.json.publishConfig` DEVE fixar o registro público e o acesso `public`, enquanto o comando de bootstrap mantém `npm publish --access public` como confirmação explícita. Em seguida, o mantenedor configura a relação OIDC com GitHub Actions pelo repositório `jcempro/sitemath`, workflow `release.yml` e permissão de publicação. A CI passa a usar `id-token: write`, sem segredo `NPM_TOKEN`. A FT valida identidade no registro, relação confiável e inexistência de credenciais persistidas no repositório. [40d63ac]

## 18. FT-007 e FT-008 — Idiomas da documentação

Somente o README e o RCF DEVEM ter versões integrais em português do Brasil (`pt-BR`), inglês dos Estados Unidos (`en-US`) e espanhol (`es`). O PT-BR permanece o idioma principal do projeto. `README.md` e `RCF.md` na raiz prevalecem em caso de divergência. As traduções em `i18n/` preservam a autoridade do original. A governança fica fora deste requisito. [7579ebb]

Cada versão DEVE oferecer links diretos para o mesmo documento nos outros idiomas e para o documento complementar no idioma em uso. O GitHub Pages DEVE abrir em `en-US`, gerar HTML estático a partir dessas fontes e permitir a troca por teclado, sem JavaScript. [7579ebb]

Toda inclusão, alteração ou remoção DEVE ser refletida na mesma revisão nos três idiomas e nas partes correspondentes do outro documento. A revisão DEVE conferir equivalência de sentido, obrigações, exceções, exemplos, identificadores e links. A validação local e a CI DEVEM bloquear a publicação com traduções ausentes, desatualizadas ou estruturalmente incompatíveis. A verificação automática não substitui a revisão de sentido. [7579ebb]

## 19. Motores para navegador e fontes oficiais

Este contrato de evolução DEVE reger a próxima distribuição. Os §§7, 8 e 12 descrevem a base já entregue quanto a TypeScript exclusivo, parser próprio e ausência de dependências. Preservam-se a superfície da linguagem e a API. Somente o navegador é alvo de execução. Node e Jekyll continuam ferramentas de detecção e build, sem runtime para servidores ou binários nativos. [PENDENTE-CODIGO]

O SiteMath DEVE definir a linguagem de formulários e compartilhar um único parser dos §§8 e 20 entre os motores, com programa estável, posições, diagnósticos e hooks limitados. A gramática de seletores de dados e seu parser pertencem exclusivamente ao [DSLens](https://github.com/Lexenora/DSLens). A função `select(dados, caminho)` delega a seleção de dados locais a `resolveDslData`, com resultado textual ou nulo, sem rede ou parser alternativo. Preservar scripts existentes e bloquear a nova distribuição até comprovar paridade. [PENDENTE-CODIGO]

Ambos os motores DEVEM consumir [FormulaKit](https://github.com/Lexenora/FormulaKit) e DSLens como dependências constitutivas. Fixar origem, versão, licença e integridade no lock e no inventário de distribuição. Incorporar uma única vez por artefato autônomo apenas os módulos de navegador necessários, sem downloads durante a execução. Toda atualização exige nova comparação nos dois motores. As extensões opcionais do §20 ficam fora desses artefatos. [PENDENTE-CODIGO]

Toda operação coberta DEVE ser delegada integralmente ao FormulaKit, inclusive `add`, `subtract`, `multiply`, `divide`, `mod`, `min`, `max` e `sum` no domínio equivalente. O adaptador só converte argumentos, resultados e erros. Comparar coerção, concatenação, sinais, precisão, variádicos, coleções vazias, não finitos e divisão por zero contra a base. Divergência sem adaptação fiel bloqueia a troca afetada. Não duplicar cálculos. Preservar o resolvedor externo de `price`. [PENDENTE-CODIGO]

O build DEVE entregar duas entradas independentes e tipadas. TypeScript estrito gera JavaScript autônomo sem incluir, consultar ou carregar WASM. A outra entrada reúne fachada TS/JS e módulo Rust compilado para WASM, localizado em relação à fachada. Após inicialização interna, Rust executa o programa validado pelo parser SiteMath compartilhado através da fachada, que intermedeia DSLens, FormulaKit e DOM. Falha de carregamento gera diagnóstico sem troca de motor ou efeito parcial. [PENDENTE-CODIGO]

Cada entrada DEVE conservar assinaturas e sincronismo de `parse`, `configure`, `detectHtml`, `detectMarkdown`, `diagnostic` e `mount`. Comparar programas, opções, relatórios, posição e código dos erros, campos, ordem de eventos, valores, notificações, isolamento, cancelamento e limites em navegador real. Testar cada saída sozinha e contra a outra, com e sem cache, inclusive recurso ausente, inválido ou incompatível. O consumidor nunca gerencia memória ou instanciação WASM. [PENDENTE-CODIGO]

## 20. Extensões opcionais

O parser do SiteMath DEVE reconhecer antes das instruções `import required { x as y } from "lib";` e `import optional { x } from "lib";`. Aceitar listas seletivas e tipos suportados. Esta exceção ao §8 declara vínculos lógicos. Nunca resolver pacotes, caminhos ou URLs. Extrair declarações e metadados embutidos sem executar código, conceder permissões ou exigir implementações ainda em carga. Vincular previamente cada sintaxe e símbolo ao manifesto aprovado. `inspectImports` lê só o cabeçalho e devolve uma cópia imutável das declarações e dos metadados autorizados, sem validar o corpo. [f683713]

O anfitrião DEVE fornecer somente integrações pré-aprovadas. Resolver no primeiro uso necessário ou sinal confiável de término. Distinguir não verificada, carregando, disponível, ausente, incompatível e falha. Antes de qualquer efeito do script, validar todas as requeridas e interromper em falha com identidade, posição, causa e recurso faltante. Carga em curso não prova ausência. Sem instalação, sondagem recorrente ou alternativa silenciosa. [53f990e]

O teste `dependency.available("lib", "x")` DEVE aceitar somente declarações do bloco e confirmar vínculo, versão e capacidade. Omitir o segundo argumento verifica a seleção completa. Exigir guarda positiva ou prova estática e refinar tipos somente no caminho válido. Ausência opcional permite alternativas independentes seguras. Erro após confirmação segue §9. Sintaxe indispensável indisponível falha localmente antes de interpretar o trecho. [d1d9ba1]

O registro DEVE compartilhar descoberta, validação, manifesto, promessa, resultado e erro definitivo por ambiente, identidade, versão e permissões compatíveis. Uma única vinculação e um sinal de carga descartável por dependência e contexto, inclusive sob concorrência. Isolar páginas, Workers, instâncias incompatíveis e dados mutáveis. Invalidar ao substituir, descarregar, revogar ou trocar versão. Ignorar resultados tardios de vínculos descartados. Em falha ou incompatibilidade da carga, abortar o sinal do carregador e preservar o diagnóstico. Uma carga disponível mantém seu sinal até a invalidação. [53f990e]

O registro DEVE filtrar declarações `.d.ts` existentes com tipos transitivos, nomes relevantes, sobrecargas e eventos. Complementar em JSON apenas lacunas de associação, identidade, versões, referências, exposição, argumentos, retornos, efeitos, permissões, erros e ciclo de vida. Validar schema, semântica e implementação real antes de ativar. Tipos não autorizam acesso. Negar por padrão acesso a membros, protótipos, estado interno, DOM, rede e armazenamento. Isolar falhas por vínculo. No build, `sitemath/association/v1` seleciona exportações do `.d.ts` identificado por SHA-256. Recusar chaves repetidas, desconhecidas e redefinições de assinatura. Com `pinContract` igual a `true`, gerar `contractSha256` do JSON exato em UTF-8 e exigir o mesmo dado próprio na implementação antes de vincular funções. A divergência invalida a integração mesmo com versão coincidente. Em `events`, selecionar inscrições exportadas com quatro parâmetros obrigatórios, na ordem de emissão de um escalar, término, falha e `AbortSignal`. Os três callbacks retornam `void`. Término e falha não recebem argumentos. A inscrição retorna `void` ou `Promise<void>`. Extrair o tipo do item do primeiro callback. O anfitrião DEVE adaptar a inscrição com `createEventStream` e liberar os ouvintes ao abortar. Expor somente o fluxo sem argumentos. Com `scalarInputs` igual a `true`, admitir nas entradas de funções e métodos um único tipo escalar com `null` ou `undefined`, expondo apenas o escalar. Gerar até 64 aridades exatas por declaração omitindo somente o sufixo marcado com `?`. Rejeitar ambiguidades. Manter retornos, sinais e inscrições estritos. Com `requirements`, exigir `pinContract`, gramática `0.1`, versões internas exatas, capacidades, efeitos e duração do estado. No build, confrontar o digest e os conjuntos exatos de dependências e capacidades com a política separada `sitemath/host/v1`. Exigir `worker` para hooks em Worker. A associação não concede permissões. [53f990e]

O manifesto linguístico DEVE indexar tokens, operadores, delimitadores, contexto, prioridade, precedência, associatividade, intervalos, fases, tipos, resultado, retorno e conflitos. Globais só existem no escopo vinculado. O núcleo prevalece sempre. Rejeitar colisões nativas e desativar todas as extensões mutuamente ambíguas independentemente da ordem. Resolver declarativamente antes de delegar, sem testar todas as bibliotecas por token. Perfil infixo `operators` por símbolo importado. Aceitar `@`, `^`, `~` ou `#` para chamadas escalares binárias, precedência inteira 1–7 crescente, associação `left` ou `right` e até 64 usos por bloco. Em `literals`, reservar um desses marcadores para texto entre aspas em expressão primária. Aceitar uma assinatura assíncrona de texto para escalar. Usar `phases` na ordem `lexical`, `syntax`, `semantic`, `type`, `transform`, somente as necessárias e sempre a última. Limitar a `min(maxIterations, 64)` fases por bloco. [2542a92]

Cada hook DEVE receber somente a visão imutável do trecho delegado e contexto mínimo da fase léxica, sintática, semântica, de tipos, transformação ou execução. Permitir alternância repetida com o núcleo. Sucesso exige avanço limitado e ponto de retorno válido, preservando origem, escopo, tipos, precedência e diagnósticos. Recusa explícita devolve controle sem mutação. Conter exceções, respostas inválidas, retrocesso, reentrada cíclica e excesso de tamanho, tempo, profundidade ou iterações com erro localizado. Nunca entregar o script inteiro nem referências internas. Para operadores assíncronos com `workerTimeoutMs` de 1 a 30000 ms, exigir Worker exclusivo por chamada, até 4096 unidades UTF-16 por texto e até `min(maxIterations, 64)` chamadas por ação. Aceitar somente um resultado escalar com avanço 1. Encerrar sempre. Para literais, aplicar `workerTimeoutMs` por fase com as mesmas proteções. Exigir `true` nas validações, o nome do tipo na tipagem e o escalar declarado na transformação. Preparar uma vez por ocorrência antes dos efeitos do bloco requerido ou do evento opcional disponível. [2542a92]

O adaptador DEVE limitar funções, métodos, objetos, classes, propriedades, eventos, callbacks e promessas ao subconjunto aprovado. Declarar proprietário, ordem, estados, término, erro, cancelamento e descarte. Preferir iteração limitada pela DSL, depois iterável síncrono ou assíncrono ou fluxo padrão. Admitir resultado final da biblioteca ou mediação por início, avanço, consulta e encerramento quando necessária. Remover ouvintes e liberar recursos mesmo em falha. Ferramentas abertas e auditáveis de manifesto ficam só no build. Medir tamanho e testar operação sem extensões. Em promessas escalares com `signal` igual a `last`, fornecer `AbortSignal` privado como último argumento externo. Cancelar a chamada pendente no descarte ou revogação, sem afetar outros blocos ativos. Não expor o sinal à DSL nem a Workers. [393ee83]

## 21. Conformidade de bibliotecas

Somente após implementar, testar e estabilizar o §20, o projeto DEVE publicar `DSL-INTEGRATION-COMPLIANCE.md` com links diretos no RCF e README. A norma versionada deve orientar pessoas e IAs desde a leitura das regras locais até o relatório. O RCF governa a DSL e cada biblioteca governa seu negócio. Aceitar somente a interseção compatível. Priorizar manifesto, geração de metadados, adaptador separado e módulo opcional, nessa ordem. Omitir ou recusar capacidades incompatíveis. Preservar o uso independente de ambas as partes. [PENDENTE-CODIGO]

A norma DEVE definir termos, responsabilidades, versões, entradas, saídas e aprovação por perfil de tipos, API, assincronismo, eventos e fluxos, linguagem, escopo global ou conformidade completa. Distinguir exposição direta, declarativa, adaptada, encapsulada, global, de build e híbrida. Para cada modalidade, identificar requisitos, permissões, riscos, limitações, artefatos e testes. Cobrir todo o §20 com exemplos mínimos e completos, contraexemplos e critérios verificáveis. Não exigir perfis alheios à exposição declarada. [PENDENTE-CODIGO]

A suíte reutilizável DEVE verificar schemas versionados, modelos mínimo e completo, matriz, checklist e integração de referência, inclusive isolamento, falhas e funcionamento independente. O relatório identifica revisão, versões, estabilidade, perfil, capacidades, permissões, testes, limitações, desvios e depreciações. Toda mudança no RCF, implementação ou contrato público exige registrar impacto, inclusive nulo. Sincronizar norma, exemplos, links, schemas, testes e migrações antes da entrega afetada. Revalidar declarações por capacidade e versão, sem atribuir conformidade total a um subconjunto. [PENDENTE-CODIGO]

## 22. Verificação e presença pública

A suíte local e GitHub Actions DEVEM compartilhar casos determinísticos, asserções e códigos de saída sem rede, segredos ou IA paga na execução padrão. Validar §§2–13 e §§19–20, incluindo uso indevido, recuperação, erros e efeitos observáveis. Separar falhas do produto, ambiente e serviços externos. Manter múltiplas amostras reais locais com origem, URL, data, licença, finalidade e transformações. Simular APIs com relógio controlado, esquemas distintos, dados inválidos, vazios, parciais, duplicados ou fora de ordem, atrasos, indisponibilidade, limites e expiração. Documentar comandos e vincular o indicador do README ao resultado real da branch. Remover indicadores obsoletos. [PENDENTE-CODIGO]

Site e demo DEVEM ter fontes separadas de `src/` e entre si, configuração comum, TypeScript, TSX, SCSS e HTML. Publicar no mesmo domínio com identidade compartilhada, leitura responsiva e acessível, autoria, repositório, portal sem versão e um botão de download para releases existentes. Preservar §§14 e 18. Comparar antes e depois CPU, memória, bytes, latência e recuperação em equipamento limitado e rede equivalente a 2G, registrando ambiente e resultados. [PENDENTE-CODIGO]

A demo DEVE executar comandos reais em tempo real em ambiente isolado e cancelável, sem acesso a segredos, dados de terceiros ou efeitos externos não autorizados. Oferecer resultado e diagnóstico. Acompanhar a suíte oficial integral com revisão, progresso, saída, falhas e conclusão reais. Etapas de build exigem executor isolado restrito à suíte fixa. Sem executor, indicar indisponibilidade e identificar qualquer subconjunto. Nunca simular êxito. [PENDENTE-CODIGO]

O portal DEVE gerar separadamente uso, documentação técnica e RCF a partir das fontes e referências de código pertinentes. Abrir `latest` no último estado publicado e oferecer seletor acessível dos dez estados distintos mais recentes ou todos se houver menos. Associar cada estado à release de origem pelo conteúdo, incluindo alterações exclusivas de RCF. Versões iguais em conteúdo compartilham opção. Usar `main` somente sem releases. [PENDENTE-CODIGO]

## 23. Publicação coordenada

Neste ciclo, cada recurso funcional validado DEVE incrementar o patch em uma unidade. Somente após concluir todas as demandas incrementar a versão menor e zerar o patch. Compor os hooks oficiais de `release` e `publish` sem duplicar gatilhos. Antes do §15, validar origem, OIDC do repositório efetivo, suíte, pacote, site, demo, portal e ZIP exclusivo de documentação e RCF da revisão. Anexar ZIP próprio com hash a cada release mesmo sem mudança documental. Publicar as três superfícies públicas na mesma versão, verificar URLs, tag, pacote e anexos. Falha interrompe dependentes. Retomar por revisão e hash sem duplicar ou sobrescrever entregas. [PENDENTE-CODIGO]
