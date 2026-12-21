# FT-013 e FT-017 · evidências por critério do §20

A coluna de origem aponta para os 35 critérios consecutivos do [pedido preservado](../../requests/FT-012/request.md#L399). Base inicial em 28ebf83. As provas adicionais acompanham os incrementos registrados em execucao.md. As observações delimitam o que cada prova sustenta. O aceite técnico da FT-013 abrange os perfis definidos no §20. A validação humana e o aceite das demais frentes permanecem separados.

As referências abreviadas apontam para [runtime](../../../../tests/runtime.test.ts), [site](../../../../tests/site.test.ts), [extensions](../../../../tests/extensions.test.ts), [approval](../../../../tests/approval.test.ts), [manifest](../../../../tests/manifest.test.ts) e [infix-matrix](../../../../tests/infix-matrix.ts). As massas de [importação](../../../../tests/fixtures/imports.json) e [isolamento](../../../../tests/fixtures/registry-realm.cjs) são compartilhadas. Os resultados e as medições estão no [registro de execução](execucao.md).

| Origem | Critério | Prova ou inspeção | Alcance |
| --- | --- | --- | --- |
| [399](../../requests/FT-012/request.md#L399) | Scripts anteriores | runtime, site · paridade de AST e formulários | O caminho sem importações executa em ambos os motores. |
| [400](../../requests/FT-012/request.md#L400) | Autonomia | site · editor e demo, runtime | A montagem sem registro mantém cálculos e eventos. |
| [401](../../requests/FT-012/request.md#L401) | Ausência de inclusão automática | runtime · dois bundles reais | Somente componentes de FormulaKit e DSLens autorizados pelo pedido, além do código de src. |
| [402](../../requests/FT-012/request.md#L402) | Dimensão | execucao.md · medidas antes e depois da 0.0.17 | JS +1.153 bytes gzip e fachada +1.291 sobre a 0.0.16. Sem limiar quantitativo de proporcionalidade fornecido. Acumulado medido abaixo. |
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
| [428](../../requests/FT-012/request.md#L428) | Protocolos | site · promessas, iteráveis, eventos e fluxos | Nos dois motores, inclusive eventos extraídos do .d.ts com cancelamento e recusa de emissões tardias. |
| [429](../../requests/FT-012/request.md#L429) | Recuperação | extensions · falha de leitura, runtime · falha no resolvedor | Ação posterior independente e nova leitura. |
| [430](../../requests/FT-012/request.md#L430) | Descarte | site · eventos, promessa por formulário, hook e literal | Sinal por chamada, ouvintes, encerramento de Worker e revogação. Adaptadores externos precisam cooperar. |
| [431](../../requests/FT-012/request.md#L431) | Ferramentas de build | runtime · dois bundles reais | Comparação em memória com dist, sem importações externas, Ajv ou Babel nos motores. |
| [432](../../requests/FT-012/request.md#L432) | Extensão customizada | site · literais, operadores e membros | Implementações de teste fornecidas pelo anfitrião sem adicionar código específico no núcleo. |
| [433](../../requests/FT-012/request.md#L433) | Reutilização | src/extensions.ts, src/worker-hook.ts, scripts/association.ts | Mesmo parser, registro e canais de diagnóstico. O Worker existente processa as novas fases. Conjunto revisado na v0.0.20. |

## Medições acumuladas

Em Node 24 comparei cada arquivo tgz com o SHA-256 do seu release.json e extraí os três arquivos em memória com tar. Cada célula indica bytes originais e bytes com gzip padrão do Node. As saídas de navegador da v0.0.17 à v0.0.19 são idênticas. Para repetir a medição, rode o comando abaixo na raiz desta revisão.

| Versão | JS | Fachada WASM | WASM |
| --- | --- | --- | --- |
| 0.0.2 | 37909/13988 | 53056/16365 | 339/264 |
| 0.0.3 | 38157/14072 | 53427/16451 | 339/264 |
| 0.0.4 | 38157/14072 | 53427/16451 | 339/264 |
| 0.0.5 | 38656/14193 | 54055/16579 | 339/264 |
| 0.0.6 | 39745/14561 | 55517/16966 | 339/264 |
| 0.0.7 | 40199/14746 | 56265/17185 | 339/264 |
| 0.0.8 | 41006/15042 | 57416/17531 | 339/264 |
| 0.0.9 | 41292/15120 | 57746/17618 | 339/264 |
| 0.0.10 | 41705/15289 | 58352/17800 | 339/264 |
| 0.0.11 | 43425/15906 | 60616/18512 | 339/264 |
| 0.0.12 | 44266/16167 | 61726/18835 | 339/264 |
| 0.0.13 | 44266/16167 | 61726/18835 | 339/264 |
| 0.0.14 | 47114/17128 | 65572/19972 | 339/264 |
| 0.0.15 | 47458/17229 | 66002/20063 | 339/264 |
| 0.0.16 | 47745/17330 | 66408/20177 | 339/264 |
| 0.0.17 | 51095/18483 | 70961/21468 | 339/264 |
| 0.0.18 | 51095/18483 | 70961/21468 | 339/264 |
| 0.0.19 | 51095/18483 | 70961/21468 | 339/264 |

```powershell
node -e 'const fs=require("node:fs"),{execFileSync}=require("node:child_process"),{gzipSync}=require("node:zlib"),{createHash}=require("node:crypto");for(let i=2;i<=19;i++){const v="0.0."+i,root="dist/releases/v"+v+"/",name="sitemath-"+v+".tgz",path=root+name,manifest=JSON.parse(fs.readFileSync(root+"release.json","utf8"));if(createHash("sha256").update(fs.readFileSync(path)).digest("hex")!==manifest.assets.find(a=>a.name===name).sha256)throw Error(path);const sizes=["sitemath.js","sitemath.wasm.mjs","sitemath.wasm"].map(f=>{const b=execFileSync("tar",["-xOf",path,"package/dist/"+f]);return b.length+"/"+gzipSync(b).length});console.log([v,...sizes].join(" | "))}'
```

A v0.0.2 já continha o registro. Desde então o JS aumentou 4.495 bytes gzip (32,1%) e a fachada 5.103 (31,2%). Os incrementos que introduziram o Worker e os literais, v0.0.14 e v0.0.17, somaram 2.114 bytes gzip no JS e 2.428 na fachada. As demais variações incluem o registro e as APIs de integração. A linha de base anterior às sete frentes, f3c0b51, tinha apenas JS com cerca de 5,05 kB gzip. A mudança desde essa base abrange também os motores e a adoção das dependências. As medições delimitam o custo, sem estabelecer por si só a proporcionalidade. O RCF não fixa um orçamento numérico para o bundle.

## Conferência final da FT-013

Os testes de scalarInputs em manifest e site cobrem a extração de parâmetros opcionais e anuláveis. Somente escalares atravessam a fronteira, com omissão final preservada. A linha 139 do RCF e os testes de requirements distinguem gramática 0.1, versão da integração, referência dos tipos e versões internas. A política do anfitrião fixa o digest da associação e confere conjuntos exatos de capacidades e dependências. A ferramenta rejeita autoconcessão e divergências antes de gerar a aprovação. O anfitrião verifica instalação, conduta e isolamento do adaptador. As declarações não certificam o comportamento real.

O carregador mantém uma operação compartilhada enquanto a aprovação é válida. O teste de carga rejeitada verifica fim do sinal em cinco casos, preservação do diagnóstico sem nova carga e recuperação por troca. A matriz de contrato exato comprova, nos dois motores, a recusa de assinaturas ausentes ou antigas antes de anexar o formulário, inclusive após troca de versão interna. A carga válida mantém seu sinal até revogação. As provas de cancelamento de promessa, fluxo, eventos e Worker continuam independentes.

A verificação de política acrescenta somente ferramentas de build. O encerramento de cargas rejeitadas acrescentou 15 bytes gzip ao JS e 10 à fachada. Em conjunto, os incrementos de Worker e literais correspondem a 11,4% do JS e 11,3% da fachada atuais em gzip, incluindo validação e integração. O custo é mensurável. Os perfis externos ficam fora do núcleo e o teste dos módulos reais impede inclusão de ferramentas. A avaliação de dimensão é técnica e relativa aos artefatos publicados, sem inventar um limite. O incremento dos hooks mantém o código específico de cada biblioteca fora do núcleo e compartilha o mesmo protocolo entre os perfis. Com base nas medições e no inventário de módulos, considero o custo proporcional às funções de isolamento e validação adicionadas. A medição em hardware físico limitado segue separada na FT-018.

## Vínculos da revisão estável

A publicação da v0.0.20 foi conferida em f5284db. Novamente passaram 177 testes em check:all e, à parte, duas provas de precedência com a matriz exaustiva de 395.136 combinações. Os 35 critérios acima foram confrontados com o código e os testes. As verificações comuns de ferramenta, tamanho e arquitetura são compartilhadas. Os comportamentos observáveis no navegador foram exercitados nas duas entradas. O alcance externo termina no adaptador aprovado. Persistência, operações externas e isolamento do código do anfitrião exigem sua cooperação.

| Linha do RCF | Commit material | Evidência complementar |
| --- | --- | --- |
| 131 | ef24148 | Cabeçalho e inspeção imutável sem carga |
| 133 | 26e839f | Carga rejeitada sem efeito e diagnóstico reutilizado |
| 135 | 9b42ef7 | Prova de guarda com corpus de 31a93ec |
| 137 | 26e839f | Compartilhamento, término de carga e troca de 033b34e |
| 139 | 26e839f | Associações, tipos, eventos de 1194874 e entradas de 668a4c4 |
| 141 | 8343587 | Domínio de tokens e precedência de 1dc439e |
| 143 | 8343587 | Fases de literal e operador isolado de 69944bb |
| 145 | 1530352 | Promessa cancelável, eventos, leitores e iteradores |

O commit 65a4927 sincronizou os oito parágrafos nos três idiomas. O mapa registra o hash completo de cada mudança material e o da sincronização. As demais entradas e os textos sem marcadores foram comparados à base f5284db. A atualização da norma da FT-014 só passa a depender de contratos efetivamente verificados.
