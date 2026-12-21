# SiteMath · Norma de integração de bibliotecas externas

Revisão SM-IC-1 · contrato de integração v1 · [RCF](RCF.md) §§8–9 e 19–21, base técnica 65a4927 · gramática 0.1 · perfis publicados até SiteMath 0.0.20. A revisão fica identificada pelo arquivo na tag de distribuição. Estado estável nos limites declarados. Nenhuma depreciação nesta revisão inicial. DEVE indica obrigação, DEVERIA indica recomendação, PODE dá permissão e É PROIBIDO veda a ação.

## C01 · Ordem de trabalho e autoridade

Antes de editar, a IA ou pessoa integradora DEVE ler as normas da biblioteca e este documento inteiro. O RCF prevalece no contrato do SiteMath. A biblioteca governa seu negócio e funcionamento interno. O anfitrião decide quais implementações e poderes admite. Só a interseção compatível pode ser ativada. Em divergência com o RCF, suspender o uso do trecho e corrigir a norma. Nenhum participante pode impor alterações ao outro.

1. Identificar repositórios, permissões, precedências, revisão do RCF, versão do SiteMath e contratos aplicáveis. Inspecionar código, arquitetura, invariantes, API pública, garantias, erros, ciclo de vida, segurança, plataformas, build, distribuição, licenças e testes. Registrar uma linha de base sem integração. Resolver incertezas na fonte ou manter a decisão pendente.
2. Inventariar candidatos conforme C03. Escolher modalidades e perfis por necessidade. Comparar tipos e comportamento real, identificar lacunas e conflitos. Excluir elementos privados e internos. Componentes experimentais ou instáveis exigem justificativa, marcação e aprovação específicas.
3. Preferir nesta ordem manifesto declarativo, geração de metadados, adaptador separado e módulo opcional. Só alterar o interior da biblioteca quando inevitável, autorizado, mínimo, documentado, opcional e coberto por regressão independente. Preservar contrato, regras, segurança, comportamento nativo e custo dos demais consumidores. Limitar a exposição ou recusá-la se persistir o conflito.
4. Reutilizar declarações, complementar só o necessário, construir o adaptador mínimo, conferir colisões e permissões, gerar os artefatos e testar os dois lados. Emitir relatório C12 com evidências. É proibido ocultar restrições, simular resultados ou desligar validações para obter aprovação.

## C02 · Vocabulário e fronteiras

- A DSL é a linguagem de domínio do SiteMath. O núcleo controla tokens, gramática, parser, símbolos, tipos, árvore de sintaxe (AST), semântica, efeitos, segurança e orçamentos. FormulaKit fornece cálculo e DSLens interpreta seus próprios seletores de dados. Nenhuma dessas interfaces delega o programa inteiro.
- Biblioteca externa é a implementação independente. Integração é a superfície compatível selecionada. Adaptador é a camada que converte protocolos preservando significado. Capacidade é uma operação ou acesso específico. Símbolo exposto é o nome aprovado de entrada. Global significa utilizável sem qualificador dentro do bloco vinculado.
- Manifesto é o contrato de metadados. O manifesto de tipos descreve assinaturas. O de associação escolhe símbolos e completa vínculos. Extensão linguística é uma notação delimitada e aprovada. Hook é uma transferência limitada de trabalho que devolve controle ao núcleo.
- Contexto de execução identifica documento, ambiente, registro e aprovações compatíveis. Registro mantém aprovações e estados. Descoberta identifica o recurso, resolução determina disponibilidade e vinculação associa os dados e funções conferidos aos símbolos. Dependência requerida bloqueia efeitos se faltar. A opcional permite caminho independente protegido.
- Conformidade é a satisfação demonstrável das regras aplicáveis a uma combinação específica de versões e capacidades. Uma declaração de tipos não comprova implementação ou segurança.

## C03 · Matriz de modalidades e perfis

Para cada candidato, registrar origem, finalidade, nome externo, representação na DSL, parâmetros, tipos e retorno, sincronismo, efeitos, mutabilidade, erros, permissões, duração, riscos, modalidade, perfil e decisão. Conservar também as exclusões e motivos. Declarar apenas o necessário. Em cada linha aplicável, exigir os artefatos, negar os demais poderes e aprovar somente se os testes indicados e C11 passarem.

| Modalidade | Entrada e saída | Permissão e limite | Risco e prova obrigatória |
| --- | --- | --- | --- |
| build | declarações e seleção geram assinaturas | leitura local, sem carga | detectar declaração trocada e geração divergente |
| declarativa | JSON e tipos produzem manifesto | somente chaves aceitas | rejeitar duplicação, versão ou política divergente |
| direta | função pública vira símbolo | dados próprios e escalares | comparar resultado e negar símbolos extras |
| adaptada | camada opcional converte protocolos | só a seleção aprovada | confrontar negócio, falha, cancelamento e descarte |
| encapsulada | conteúdo delimitado chega ao hook | apenas o literal, Worker aprovado | recusar fase inválida e demonstrar retorno ao núcleo |
| global | alias ou notação importada | só o bloco e seu registro | justificar uso, provar origem, isolamento e conflito nas duas ordens |
| híbrida | união explícita dos artefatos | conferir cada permissão e separar políticas diferentes | executar os cenários individuais e combinados sem escalada |

| Perfil declarado | Capacidades permitidas e pré-requisitos | Evidência de aprovação |
| --- | --- | --- |
| tipos | C04 e C05, sem executar implementação | extrair somente a seleção, rejeitar assinaturas ambíguas |
| API | tipos e C06 | comparar chamada e membro com API original, inclusive entradas inválidas |
| assíncrono | API e promessa C07 | ordem, rejeição, resultado tardio e sinal quando declarado |
| fluxos | API e protocolos escolhidos em C07 | avanço, fim, excesso, falha e liberação para cada protocolo |
| linguagem | API e C08, assíncrono quando aplicável | agrupamento ou delimitação, colisões e limites, falhas de hooks se usados |
| global | API e C08–C09 | nome rastreável, indisponível sem seleção ou em outro contexto |
| completo | todos os perfis e todas as capacidades do escopo de certificação publicado | matriz integral sem lacunas ou desvios e provas para cada recurso |

Uma integração parcial PODE declarar um subconjunto. Não exigir eventos para uma função pura. Um modelo de manifesto completo exemplifica campos combinados e por si só não certifica o perfil completo.

## C04 · Tipos como fonte

Usar o arquivo público [sensor.d.ts](examples/integration/sensor.d.ts) como exemplo. Reutilizar o .d.ts publicado ou gerá-lo com o compilador TypeScript. Para formatos diferentes produzir uma projeção equivalente, versionada e testada no build. Nunca copiar assinaturas à mão para outro manifesto. O extrator do SiteMath usa Babel nas ferramentas. Aceita arquivo maior, funções exportadas ou listas de exportações locais e constantes de tipo chamável. Selecionar pelo nome público. Comentários, nomes posicionais sem valor semântico e declarações não selecionadas não concedem acesso. Preservar nomes significativos no mapeamento.

Cada variante informa ordem, aridade exata, tipos e retorno. Escalares são string, boolean e number finito. Resolver aliases locais transitivos. Separar sobrecargas pelos argumentos visíveis. Não distinguir apenas por retorno ou sinal. Recusar ambiguidade, genéricos arbitrários, tipos externos não resolvidos ou objetos como valores. Reexportação externa, exportação padrão ou somente de tipo não cria autorização. Usar adaptador se necessário.

Com scalarInputs verdadeiro, entradas de funções e métodos podem unir um escalar a null ou undefined. A DSL envia só o escalar. Apenas o sufixo com ? admite omissão, até 64 aridades por declaração. Um número obrigatório anulável continua obrigatório. Nunca preencher omitidos. Retornos, sinais e callbacks de inscrição permanecem estritos. Protocolos genéricos aceitos no retorno são Promise, Iterable, AsyncIterable e ReadableStream sobre escalar, sem mascarar esses nomes localmente.

## C05 · Associação e política

O [schema de associação v1](schemas/association-v1.schema.json) rege o JSON sitemath/association/v1 e sua definição host rege sitemath/host/v1. Mesmos bytes UTF-8, inclusive espaços e quebras, devem produzir os mesmos SHA-256 hexadecimais. Rejeitar campos desconhecidos, repetidos mesmo com escapes, assinaturas duplicadas e representações ambíguas.

- Fixar nome lógico, versão exata do vínculo e typesSha256 das declarações. Selecionar funções em expose, inscrições em events e aliases de membros em members. Declarar operadores e literais só sobre funções selecionadas. Aliases de importação pertencem ao programa. Registrar no relatório conversões, erros, inicialização e descarte sem inventar campos JSON.
- pinContract verdadeiro gera contractSha256 da associação exata. O adaptador DEVE fornecer seu próprio identificador fixado quando foi preparado. Copiar o esperado durante a carga anula a verificação. Um digest verifica correspondência, não autoria.
- Para requisitos de disponibilidade interna, poderes e efeitos usar requirements e pinContract. Informar language 0.1, dependencies com versões exatas de outras identidades, capabilities entre network, storage, dom e worker, effects none, read ou write e state none, call, registry ou persistent conforme a maior duração. Usar worker para hooks nesse perfil.
- Conferir origem, código, dependências instaladas e limites reais. O anfitrião fixa separadamente o digest, dependências e allow após revisão. Exigir conjuntos exatos, sem autorizar automaticamente o que o fornecedor pediu. Não enviar política sem requirements. No perfil simples, a aprovação continua sob responsabilidade do anfitrião.
- No checkout correspondente do SiteMath, preparar as dependências de desenvolvimento com o lockfile e executar `npm run compile:tools`. Em Node, importar `manifestFromJson` de `.tmp/tools/scripts/association.js`. Passar os textos de declarações, associação e, quando exigido, política. A saída contém a aprovação sem load. A validação combina schema, extração e semântica do registro. Não carrega a biblioteca.

Modelos sobre os mesmos tipos, em ordem crescente de exposição.

| Arquivo | Obrigatório no caso | Opcional ou excluído |
| --- | --- | --- |
| [mínimo](examples/integration/minimal.json) | above compara dois números | nenhum membro ou hook |
| [intermediário](examples/integration/intermediate.json) | unit lê scale.unit além de above | nenhum Worker |
| [completo](examples/integration/full.json) | usar a [política separada](examples/integration/host.json), seis símbolos e limite por fase | calibrate excluído porque altera estado, sem autorização de escrita |

## C06 · Adaptador e exposição

O anfitrião DEVE acrescentar load à aprovação. Retornar dados próprios version, functions e, quando fixado, contractSha256. Entregar apenas funções de confiança. Para membros, entregar em functions o proprietário identificado por owner. Usar method ou property para objeto constante e staticMethod ou staticProperty para classe pública estática. A leitura de propriedade obrigatória readonly vira chamada sem parâmetros. Métodos preservam o receptor. Só dados próprios, sem herança, getters, construção de instância, protótipos ou metadados da classe. Encapsular operações de instância em fachada separada. Não entregar o objeto ao script.

Exemplo mínimo de adaptador para a aprovação mínima de C05. A carga assíncrona é opcional. A origem e versão do módulo já devem ter sido conferidas pelo anfitrião. A inclusão de scale exige trocar para a aprovação intermediária e fornecer também scale em functions.

```js
const registry = SiteMath.createRegistry([{
  ...manifest,
  async load(signal) {
    const sensor = await import("./sensor.mjs");
    signal.throwIfAborted();
    return { version: "1.0.0", functions: { above: sensor.above } };
  }
}]);
SiteMath.mount(document, { registry });
```

## C07 · Chamada, fluxo e término

- A biblioteca materializa um escalar na chamada direta. Uma assinatura assíncrona exige Promise de escalar. O motor aguarda em ordem por instância. Se houver AbortSignal obrigatório final em promessa escalar, signal igual a last injeta sinal privado por chamada. Respeitar abort e remover ouvintes no fim. Descarte cancela apenas a instância, revogação alcança todos os vinculados. Não expor sinal à DSL ou a Workers.
- Iteração exige fonte direta de for-of, sem async verdadeiro na assinatura do manifesto. Usar iteration sync, async ou stream conforme o retorno. A DSL controla início e avanço um a um, confere done e cada item e pode consultar um item adicional para distinguir fim de excesso. Em saída antecipada, oferecer return para iteradores. Em erro preservar a causa inicial. Liberar recursos no fim, erro, revogação e descarte. Um ReadableStream DEVE ser novo, nativo e desbloqueado. Cancelar na interrupção, liberar a trava e tratar o cancelamento também no produtor.
- Para events, exportar inscrição com quatro argumentos obrigatórios, nesta ordem, emissão de um escalar, término sem argumentos, falha sem argumentos e AbortSignal. Callbacks retornam void. Inscrição retorna void ou Promise de void. Adaptar com `SiteMath.createEventStream(({next, close, fail, signal}) => sensor.readings(next, close, fail, signal), 2)`. Expor apenas a função sem argumentos que cria o fluxo. Esse caso comporta dois itens. Dimensionar a fila de 1 a MAX_ITERATIONS, padrão 1. A fila independe do orçamento do laço.
- Remover ouvintes ao abortar. Resolver a inscrição não encerra a fonte. O primeiro término aborta e neutraliza callbacks posteriores. close preserva a fila, fail descarta. Exceção ou rejeição antes do fim gera EVENT_FAILED, excesso EVENT_OVERFLOW e item inválido INVALID_EVENT_ITEM no leitor. Adaptar observáveis e callbacks proprietários para esses protocolos antes da exposição. A DSL não recebe inscrições, leitores ou controladores.

## C08 · Sintaxe, alternância e globais

Somente importações explícitas no início do bloco introduzem aliases e marcadores. Justificar toda forma sem qualificador, preservar origem e provar ausência de colisão. Não há injeção automática de constantes, classes, objetos, tipos, gatilhos ou funções em outros blocos. Expor uma constante pelo leitor de C06 e eventos pelo fluxo de C07. É proibido acrescentar livremente delimitadores, palavras reservadas, instruções, blocos ou tipos nativos. Para uma notação própria, encapsular o conteúdo nas aspas de um literal. O núcleo indexa o manifesto antes de delegar. Rejeitar conflito de marcadores inclusive entre operador e literal em ambas as ordens com OPERATOR_CONFLICT.

- Operador infixo em expressão usa @, ^, ~ ou #. Todas as variantes recebem dois escalares e devolvem escalar. O núcleo produz chamada ao alias com origem e dois operandos. Precedência crescente de 1 a 7 corresponde a disjunção, conjunção, igualdade, comparação, soma, multiplicação e nível abaixo dos unários. Associatividade left ou right decide empate. Até 64 usos por bloco. A comparação de leituras justifica @ na referência. O núcleo avalia os argumentos uma vez. Um operador assíncrono com workerTimeoutMs exige Worker, sem sinal injetado.
- Literal é expressão primária com um marcador disponível e exatamente uma string entre aspas simples ou duplas. O núcleo delimita, decodifica, guarda a origem e decide o cursor. Vincular uma única assinatura assíncrona de texto para escalar, sem membro, sinal ou sobrecarga. Não chamar o alias diretamente, sob pena de LITERAL_REQUIRED. Preparar uma vez por ocorrência antes dos efeitos requeridos ou do evento opcional disponível. Limitar as fases a min(maxIterations, 64) por bloco.
- O anfitrião entrega um objeto com spawn síncrono que cria Worker dedicado novo por chamada ou fase. Receber somente texto JSON como `{"phase":"lexical","token":"#","args":["12kg"]}`. Cada fase selecionada recebe o mesmo conteúdo. Para operador, phase é execution e args contém os dois valores. Limite de 4096 unidades UTF-16 por texto e prazo inteiro de 1 a 30000 ms por Worker incluindo criação. Limitar chamadas de operação isolada a min(maxIterations, 64) por ação.
- Responder uma vez com objeto `{"status":"accept","advance":1,"value":true}` para validação ou `{"status":"decline"}` para recusa sem efeito. O núcleo valida e retoma depois de uma unidade. Não enviar portas, código, AST ou referências. Nunca controlar retrocesso, ler programa, recursar na delegação ou editar outro trecho. Encerrar sempre, inclusive em cancelamento, erro, prazo ou resposta inválida.

O exemplo completo seleciona as fases abaixo em ordem, sem repetição. Só transform é obrigatória para literais.

| Fase | Tarefa do exemplo | value aceito |
| --- | --- | --- |
| lexical | reconhecer algarismos e sufixo kg | true |
| syntax | exigir a sequência quantidade e unidade | true |
| semantic | conferir domínio numérico suportado | true |
| type | informar o tipo declarado | "number" |
| transform | converter o conteúdo delimitado | 12 para 12kg |

Em `2 * #"12kg" + #"3kg" + 1`, o núcleo chama a extensão para o primeiro literal, retoma a multiplicação, chama novamente para o segundo e conclui as somas com resultado 28. Um texto recusado produz HOOK_DECLINED. Avanço zero, resposta com campos extras ou tipo de validação errado produz HOOK_RESPONSE. Tempo excedido produz HOOK_TIMEOUT. Não há interpretação alternativa do trecho recusado.

## C09 · Descoberta e ciclo de vida

O anfitrião cria um registro por documento e conjunto de aprovações compatíveis. A página, o global do Worker, o processo de build, o módulo, a instância e o bloco da DSL são escopos distintos. Não procurar bibliotecas em window ou globalThis. Para Node usar o adaptador de detecção. Não transportar um registro entre documentos ou motores.

1. Extrair o cabeçalho com `SiteMath.inspectImports(source, registry)`. A cópia imutável mostra seleção, posição, status e metadados aprovados sem chamar load ou validar o corpo. Conferir o programa inteiro com parse e o mesmo registro antes de montar. Uma assinatura presente não prova disponibilidade.
2. O registro compartilha manifesto, validação, carga, promessa, vínculo e diagnóstico definitivo por contexto compatível, inclusive em concorrência. Não compartilhar dados mutáveis de formulário. Consultar `registry.status("sensor")`. unverified indica falta de verificação, loading indica carga em curso e available indica vínculo verificado. absent indica ausência, incompatible indica divergência, failed registra falha e revoked invalida a aprovação.
3. Usar load síncrono ou Promise. Para sinal de bootstrap, evento ou callback, convertê-lo em promessa descartável, idempotente e resolvida uma vez por contexto e versão. Remover ouvintes ao concluir ou abortar. É proibida sondagem periódica. Esperar o resultado confiável das requeridas antes de qualquer efeito do bloco. Resolver opcionais no evento pertinente. Carga pendente não comprova ausência.
4. Conferir a seleção completa com dependency.available ou o símbolo pelo nome original. Exigir caminho positivo demonstrável para chamar uma opcional. Uma condição com alternativa sempre verdadeira não prova nada. A sintaxe vinculada exige manifesto mesmo quando opcional. Não interpretar trecho ambíguo por tentativa.
5. No descarte do formulário, encerrar suas esperas e fluxos. Falha ou incompatibilidade aborta o sinal da carga. Sucesso mantém o sinal até revoke ou replace. Invalidar ao descarregar, trocar versão ou permissões. Descartar respostas tardias. Uma nova aprovação válida inicia unverified e requer remontagem. Os vínculos antigos permanecem revogados. Revogar não desfaz efeitos já concluídos.

## C10 · Segurança e diagnósticos

Negar por padrão. Declarar efeitos, rede inclusive fetch, DOM, armazenamento e Worker. Arquivos, processos e primitivas nativas sem perfil autorizado devem ficar excluídos. Não conceder permissões por inferência de tipos. É proibido usar eval, execução arbitrária, instalação, download ou URL indicada pelo programa, mutação global, internals ou acesso irrestrito. Um adaptador de confiança pode executar código do anfitrião. A seleção estrutural não contém código hostil nem armadilhas de Proxy. Conferir origem, isolamento e política de recursos separadamente.

Observar sitemath:error no script e registrar identidade, símbolo, posição, código e causa segura sem segredos. Incompatibilidade requerida gera DEPENDENCY_INCOMPATIBLE antes dos efeitos. A guarda opcional pode seguir alternativa independente. Uso sem prova gera OPTIONAL_UNGUARDED. Resultado inválido gera INVALID_EXTENSION_RESULT, exceção ou rejeição da operação gera EXTENSION_FAILED. Após confirmação não trocar silenciosamente de caminho. Isolar a falha e preservar outros blocos. Registrar avisos de compatibilidade e depreciação no relatório. Nunca rebaixar falha a aviso ou inventar um canal de warnings do runtime.

## C11 · Casos de aceitação e contraexemplos

Executar separadamente os dois programas com a associação completa, no navegador com cada motor, sem rede externa. A primeira montagem exige sensor disponível. A igualdade entre o resultado da API e o da integração é obrigatória. A sequência esperada é true, kg, 12, 28, 3, 12, 12. A função de comparação também pode ser usada por nome.

```sitemath
import required { above as exceeds, unit, sample, rows, readings, kilograms } from "sensor";
on.init(() => {
  notify.info(exceeds(12, 3) && (12 @ 3));
  notify.info(unit());
  notify.info(sample());
  notify.info(2 * #"12kg" + #"3kg" + 1);
  for (const n of rows()) { notify.info(n); }
  for (const n of readings()) { notify.info(n); }
});
```

A segunda admite também o modelo mínimo ou ausência. A guarda protege o alias local. Esperar true ou, sem aprovação disponível, 0.

```sitemath
import optional { above as exceeds } from "sensor";
on.init(() => {
  if (dependency.available("sensor", "above")) { notify.info(exceeds(12, 3)); }
  else { notify.info(0); }
});
```

| Contraexemplo | Decisão exigida |
| --- | --- |
| substituir + ou registrar @ duas vezes | rejeitar a aprovação nativa inválida ou o bloco conflitante, independentemente da ordem |
| retornar a biblioteca inteira ou transmitir o formulário ao hook | recusar o adaptador, expor somente dados selecionados |
| copiar tipos para o JSON ou mudar o arquivo após calcular o hash | bloquear no build |
| tornar SiteMath obrigatório no pacote comum | separar a integração e retestar sem ela |
| consultar window em intervalo até aparecer a biblioteca | trocar por sinal confiável, único e cancelável |
| aprovar o próprio JSON ou derivar o identificador carregado da expectativa | recusar a prova circular |
| usar a versão correta com contrato divergente | marcar incompatible e preservar o bloco independente |
| receber resposta de hook com advance 2 | interromper com HOOK_RESPONSE e encerrar o Worker |

## C12 · Distribuição, checklist e declaração

Distribuir separadamente os tipos reutilizados, associação, versão, referência ao schema, testes, matriz, relatório e, se aplicável, módulo do adaptador e Worker. Manter a política sob controle do anfitrião. Separar ferramentas de desenvolvimento e testes, geradores de build, dependências opcionais da integração, biblioteca integrada e runtime do consumidor. Não incorporar SiteMath ao bundle comum nem enviar compilador, parser de declarações ou gerador ao navegador. Medir a diferença e registrar licenças, origem e integridade.

Checklist por versão, usado com a matriz C03 e o [guia técnico](guides/technical.md).

- [ ] C01–C03. Aprovação, invariantes e mapeamento por capacidade registrados, incluindo exclusões e riscos.
- [ ] C04–C05. Validar schema, bytes, seleção, tipos, versões e política real. Rejeitar conflito, digest trocado e permissão excessiva.
- [ ] C06–C07. Comparar API isolada e integrada, testar cancelamento, falha, descarte e limites de cada protocolo usado.
- [ ] C08–C10. Provar precedência nativa, isolamento de globais, recusa de hooks, descoberta única, troca de aprovação e segurança dos diagnósticos.
- [ ] C11. Executar positivos e negativos nos motores aplicáveis. Comparar pacote, custo e testes do consumidor comum sem integração.
- [ ] C12–C13. Anexar evidências por revisão e decidir conformidade, revalidação ou migração.

Emitir uma declaração por combinação testada. O [schema do relatório](schemas/compliance-v1.schema.json) define os campos verificáveis. Usar o registro abaixo como roteiro para a evidência humana complementar.

| Registro | Conteúdo exigido |
| --- | --- |
| Identidade | revisão SM-IC-1, RCF e tag, gramática, contrato, schema, versão da integração e da biblioteca, plataformas e versão exata do SiteMath |
| Alcance | modalidades, perfis, matriz C03, capacidades e permissões, artefatos e hashes |
| Provas | comandos e resultados reais, commit, ambiente, comparação independente, custo e diagnóstico por caso |
| Decisão | desvios, limitações, avisos, depreciações, responsável e veredito por capacidade |

Na raiz preparada, executar `npm run check:all` para os controles locais. A validação estrutural isolada não certifica comportamento. O integrador DEVE repetir as provas com sua implementação e guardar o registro. Nenhuma conclusão global pode decorrer só de um modelo ou uma execução parcial.

## C13 · Evolução e compatibilidade

A cada mudança de RCF, código ou contrato público, registrar impacto ou ausência justificada em FT, commit, issue ou changelog. Comparar conceitos e precedência, parser, gramática, tipos, schemas, adaptadores, superfícies globais, protocolo de hooks, disponibilidade, erros, segurança, ciclo de vida, exemplos e testes. Não decidir por comparação textual de versões. Para linguagem exigir compatibilidade funcional com o parser da revisão e as fases de C08.

Revalidar links, declarações e provas por capacidade. Conservar a decisão anterior apenas com equivalência demonstrada. Se houver incerteza marcar revalidação. Se incompatível, suspender o vínculo, versionar a mudança, identificar consumidores afetados, documentar migração, prazo de depreciação e remoção, atualizar seleção e política e repetir a suíte. Sincronizar RCF, norma, schemas, documentação, exemplos, testes e entrega no mesmo ciclo antes de disponibilizar. Nunca conservar uma instrução insegura como orientação histórica vigente.

SiteMath · JeanCarloEM · [Repositório](https://github.com/Lexenora/sitemath) · [MPL-2.0](https://www.mozilla.org/MPL/2.0/)
