# FT-013 e FT-017 · evidências por critério do §20

A coluna de origem aponta para os 35 critérios consecutivos do [pedido preservado](../../requests/FT-012/request.md#L399). Base do produto em 28ebf83 e regressões adicionais no commit desta matriz. As observações delimitam o que cada prova sustenta. O aceite integral continua aberto.

As referências abreviadas apontam para [runtime](../../../../tests/runtime.test.ts), [site](../../../../tests/site.test.ts), [extensions](../../../../tests/extensions.test.ts), [approval](../../../../tests/approval.test.ts), [manifest](../../../../tests/manifest.test.ts) e [infix-matrix](../../../../tests/infix-matrix.ts). As massas de [importação](../../../../tests/fixtures/imports.json) e [isolamento](../../../../tests/fixtures/registry-realm.cjs) são compartilhadas. Os resultados e as medições estão no [registro de execução](execucao.md).

| Origem | Critério | Prova ou inspeção | Alcance |
| --- | --- | --- | --- |
| [399](../../requests/FT-012/request.md#L399) | Scripts anteriores | runtime, site · paridade de AST e formulários | O caminho sem importações executa em ambos os motores. |
| [400](../../requests/FT-012/request.md#L400) | Autonomia | site · editor e demo, runtime | A montagem sem registro mantém cálculos e eventos. |
| [401](../../requests/FT-012/request.md#L401) | Ausência de inclusão automática | runtime · dois bundles reais | Somente componentes de FormulaKit e DSLens autorizados pelo pedido, além do código de src. |
| [402](../../requests/FT-012/request.md#L402) | Dimensão | execucao.md · medidas antes e depois da 0.0.17 | JS +1.153 bytes gzip e fachada +1.291 sobre a 0.0.16. Sem limiar quantitativo de proporcionalidade fornecido. Confrontar também o acumulado. |
| [403](../../requests/FT-012/request.md#L403) | Requerida disponível | site · imports, fixtures/imports.json | Efeitos, mensagens, contagem de chamadas e formulários. |
| [404](../../requests/FT-012/request.md#L404) | Requerida inválida | extensions · ausência, versão, superfície e falha, site · contrato exato | Sem anexar formulário e sem notificação antes da falha. |
| [405](../../requests/FT-012/request.md#L405) | Carga em andamento | site · cabeçalho | Consulta antes, durante e após resolver a carga. |
| [406](../../requests/FT-012/request.md#L406) | Opcional ausente | site · imports e literal | Ramo independente preservado. |
| [407](../../requests/FT-012/request.md#L407) | Opcional disponível | site · operador e literal | Guarda positiva, chamada e valor. |
| [408](../../requests/FT-012/request.md#L408) | Estados de descoberta | extensions · troca e falha, site · cabeçalho e contrato | Distinguir unverified, loading, available, absent, incompatible, failed e revoked. |
| [409](../../requests/FT-012/request.md#L409) | Declarações embutidas | extensions · inspeção e inventário, site · cabeçalho | import é o cabeçalho declarativo. Sem leitura do corpo, carga ou resolução de URL. |
| [410](../../requests/FT-012/request.md#L410) | Descoberta única | extensions · concorrência, site · processos | Uma carga por registro usado em dois blocos. |
| [411](../../requests/FT-012/request.md#L411) | Reuso | site · promessa por formulário | Uma carga por registro usado em três formulários. |
| [412](../../requests/FT-012/request.md#L412) | Contextos distintos | site · documentos e processos, fixtures/registry-realm.cjs | Processos Node e Workers reais com hospedeiro mínimo, dois documentos no navegador. Clonagem do registro recusada. |
| [413](../../requests/FT-012/request.md#L413) | Callback único | site · processos, extensions · resultado tardio | Contagem por registro, nova aprovação não reativa a anterior. |
| [414](../../requests/FT-012/request.md#L414) | Resolução tardia | extensions · opcional de submit, site · cabeçalho | init independente, evento espera a carga aplicável. |
| [415](../../requests/FT-012/request.md#L415) | Guarda obrigatória | extensions · guardas, condições e laço, fixtures/imports.json | Provas por caminho e curto-circuito. |
| [416](../../requests/FT-012/request.md#L416) | Aprovação | approval, extensions · dados próprios | O anfitrião é a autoridade. Um script não registra uma implementação. |
| [417](../../requests/FT-012/request.md#L417) | Exposição parcial | manifest · membros, extensions · símbolo não exposto | Exportações e assinaturas selecionadas, ausência de concessão por nome. |
| [418](../../requests/FT-012/request.md#L418) | Escopo global | site · imports, extensions · classe e receptor | Métodos de objetos e estáticos e leitura de propriedades, sem entregar o objeto ou construtor. |
| [419](../../requests/FT-012/request.md#L419) | Proteção de nativos | extensions · colisões de operadores e marcadores | A notação adicional só admite pontuação reservada às extensões. |
| [420](../../requests/FT-012/request.md#L420) | Precedência | infix-matrix, site · operadores | Mesmo agrupamento com expressões nativas, sem chamada durante parse. |
| [421](../../requests/FT-012/request.md#L421) | Ambiguidade | extensions · dois sentidos de colisão | Recusa independente da ordem de importação e aprovação. |
| [422](../../requests/FT-012/request.md#L422) | Manifesto inválido | manifest, approval, site · seleção gerada e contrato exato | Validação estrutural, semântica, integridade da descrição e confronto com a superfície. |
| [423](../../requests/FT-012/request.md#L423) | Delegação restrita | site · literal e hook isolado | Apenas fase, marcador e argumentos. Conteúdo delimitado e operadores vinculados. |
| [424](../../requests/FT-012/request.md#L424) | Alternância | site · literal e operadores | Dois literais mais aritmética nativa, cinco fases por ocorrência e reuso sem novas chamadas. |
| [425](../../requests/FT-012/request.md#L425) | Contexto e origem | site · literal e hook isolado, extensions · marcadores | Linha e coluna do marcador, fim exclusivo de literal e valor tipado. O núcleo detém cursor e escopo. |
| [426](../../requests/FT-012/request.md#L426) | Limites | site · literal e hook isolado | Recusa explícita, avanço inválido, orçamento, tamanho, prazo e descarte. Não há chamada recursiva de hook pelo protocolo. |
| [427](../../requests/FT-012/request.md#L427) | Isolamento de falhas | site · imports, hook e contrato | Diagnóstico localizado, recuperação em operação válida e isolamento dos demais blocos. |
| [428](../../requests/FT-012/request.md#L428) | Protocolos | site · promessas, iteráveis, eventos e fluxos | Casos nos dois motores para os protocolos dos perfis implementados. |
| [429](../../requests/FT-012/request.md#L429) | Recuperação | extensions · falha de leitura, runtime · falha no resolvedor | Ação posterior independente e nova leitura. |
| [430](../../requests/FT-012/request.md#L430) | Descarte | site · eventos, promessa por formulário, hook e literal | Sinal por chamada, ouvintes, encerramento de Worker e revogação. Adaptadores externos precisam cooperar. |
| [431](../../requests/FT-012/request.md#L431) | Ferramentas de build | runtime · dois bundles reais | Comparação em memória com dist, sem importações externas, Ajv ou Babel nos motores. |
| [432](../../requests/FT-012/request.md#L432) | Extensão customizada | site · literais, operadores e membros | Implementações de teste fornecidas pelo anfitrião sem adicionar código específico no núcleo. |
| [433](../../requests/FT-012/request.md#L433) | Reutilização | src/extensions.ts, src/worker-hook.ts, scripts/association.ts | Mesmo parser, registro e canais de diagnóstico. O Worker existente processa as novas fases. Revisar o conjunto antes da norma. |

Antes da FT-014, reconciliar versões suportadas e vínculos, metadados complementares, assinaturas de eventos e perfis de tipos extraídos de declarações TypeScript, inclusive opcionais e anuláveis onde aplicável. Conferir o ciclo de vida e a evolução acumulada dos tamanhos com a linha de base. Distinguir capacidades opcionais de requisitos obrigatórios e manter as limitações explícitas.
