# Execução autorizada das sete FTs · 20/12/2026

## FT-013 e FT-017 em andamento

[CI de 512fe85](https://github.com/Lexenora/sitemath/actions/runs/50699745526) e [execução de f9e1549](https://github.com/Lexenora/sitemath/actions/runs/50700282424). Ver [referência técnica](../../../../guides/technical.md). O check:all local de f9e1549 passou em Windows com quatro testes documentais, 28 do produto, sete de navegador, lint, typecheck, builds, seis ambientes e nove arquivos no pacote. JS 33,69 kB, gzip 12,65. Fachada ES 46,51 kB, gzip 14,64. Extensões externas ficam fora do pacote. Leitura de .d.ts via @babel/parser 7.29.7 restrita ao build, usando uma dependência de desenvolvimento já presente no lock.

Entrega parcial dos §§20–22. Há importações requeridas e opcionais, aliases, guardas, carregamento assíncrono compartilhado, cancelamento, invalidação e chamadas síncronas escalares aprovadas com sobrecargas. Faltam perfis compostos, associação completa, hooks de linguagem, fluxos, chamadas assíncronas, eventos e descarte abrangente. Estabilizar e testar o §20 antes das FTs 014 e 015. Nenhum aceite final.

FT-018 e FT-019. O portal oficial reconheceu dois estados em três referências. ZIP documental local de f9e1549 reproduzido duas vezes, SHA-256 5e6b730a561c4e95e64f2ac94483fe9530bb9094516969749ff92db6949f52ca. Prévia .tmp/sitemath-preview-f9e1549.zip, SHA-256 af7504ef5450e9bcdb87b07a6d3c97d4eb126b94b9f081ce5ec0978b228c8e32. npm 0.0.1 ainda indica jcempro/sitemath. Conferir OIDC após redirecionamento. update:agents check informa v0.1.23 sem alteração. Axiotrel/agents.md#23 permanece aberta.

## Próxima unidade local

[Adendo 06](../../requests/FT-010/adendo-06.md) do desenvolvedor em 20/12/2026, SHA-256 5d353c4496bea30953bccfa8769bbfb3f372256b513b3d0283de216702ddf0b7. Priorizar integração eficiente nas sete FTs. Operações determinísticas permanecem locais. FT-013/017, novos testes isolados em tests/manifest.test.ts, sem repetir detecção nem delegar decisões de arquitetura. A memória de escrita aponta riscos de falta de progresso, capacidade e ausência de diff. Mudança verificável frente ao job anterior com leitura de um extrator isolado de 57 linhas, alvo ausente, build pronto e comando único obrigatório Node 24 por ID. Estimativa de 6 mil tokens, risco 3/10 por adição reversível, sem acesso a dados reais ou publicação. Commit e aceite reservados ao supervisor. Rever evidência e integrar na suíte apenas após validação. Ausência de compactação manual nativa no catálogo do cliente.


## Retomada da FT-017 e divisão de responsabilidades

O job 71c2bf40-6184-4ba7-8780-ecd162501a01 encerrou com WORKER_INCOMPLETE na etapa 18, após 2.117.728 ms. Preservadas leituras de src/sitemath.ts e tests/sitemath.test.ts. Ações 15–18 sem progresso verificável, última ação Node recusada por restrição de comando. Estado Git determinístico em 20/12/2026 às 23:47:11 UTC e inspeção local em ded01d8 coincidiram em dev limpa, sem tests/detection.test.ts. Resultado consultado uma vez e recibo usado para Q8S 2/10 pela ausência de artefato e validação. Sem reinício.

A unidade foi concluída diretamente em f190a30. Três dos sete casos falharam inicialmente contra dist. Corrigidas cercas aninhadas, comprimento e tipo de delimitador e templates inativos. Os sete passaram em Node 24 direto e compilado. npm run check:all passou com quatro testes documentais, 21 de produto, três no Chrome, seis ambientes e cinco arquivos de pacote. JS de 26,17 kB, gzip de 9,86 kB. [CI f190a30](https://github.com/Lexenora/sitemath/actions/runs/50697667449) aprovada. A [decisão do desenvolvedor](plano.md) substitui a hipótese de migração dos formulários ao DSLens e mantém os critérios de paridade e entrega.

## Motores e seleção local

FT-010/012, [revisão de escopo 8531ee2](https://github.com/Lexenora/sitemath/actions/runs/50698100859) e [registro na #2](https://github.com/Lexenora/sitemath/issues/2#issuecomment-7897228772). Nenhum acionamento do fornecedor.

FT-011/017, 55afba3 e [CI Linux](https://github.com/Lexenora/sitemath/actions/runs/50698895627). Em Windows, Rust 1.91.1 para wasm32-unknown-unknown gerou 346 bytes, SHA-256 3bb1fe5f6098856d1a0f6ca15b3872e5385257543f1938a973c1ef956e0dd123. Fachada ES 37,29 kB, gzip 11,88. TS 26,83 kB, gzip 10,20. Rust executa controle de fluxo e orçamento sobre instruções comuns. A fachada trata expressões e valores dinâmicos. O teste de paridade obteve 19 com seletor de preço 7 e dois laços independentes. Comparou relatórios, AST, posições e saídas. Formulários, cancelamento e recuperação nas duas entradas. Módulo ausente, corrompido ou divergente impediu a carga sem fallback. Windows e Chrome, check:all aprovado com quatro testes documentais, 22 de produto, seis de navegador, seis ambientes e pacote de oito arquivos. Prosseguir com a FT-013.

FT-019, simulações de release 0.0.2 e publish aprovadas em 55afba3. A montagem local, após o hook, falhou com MANIFESTO_FONTE_AUSENTE. [Lacuna oficial aberta](https://github.com/Axiotrel/agents.md/issues/23). O workflow chama publish na revisão de main após integração porque [push com GITHUB_TOKEN](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow) não inicia outra execução por push. YAML validado, sem publicação.

## Histórico até ded01d8

Origem e inventário no [plano integrado](plano.md). A [autorização](../../requests/FT-010/adendo-01.md) está em 324516c. A branch de trabalho é dev, com origin configurado em jcempro/sitemath e redirecionado pelo GitHub para Lexenora/sitemath. Não houve alteração da primária nem dos dois pedidos originais do TODO. As Issues [1](https://github.com/Lexenora/sitemath/issues/1) e [2](https://github.com/Lexenora/sitemath/issues/2) permanecem sem encerramento.

## Incrementos enviados a dev

| Revisão | Evidência por demanda | Validação remota |
| --- | --- | --- |
| 53a2e6c | FT-011, #2.3 e 9 parciais. FT-017, #1.2–5. Integração numérica, configuração, fixtures e limites. FT-019, #1.12, correção de delegação. | [Actions 50694215437](https://github.com/Lexenora/sitemath/actions/runs/50694215437) com o fluxo anterior |
| 0f48cdd | FT-017 a 019, #1.3–13. Site e demo, simulação de preço e CI. No servidor local o botão executou check:all e informou aprovação. POST sem origem e cabeçalho recebeu 403. GET de /.git/config recebeu 404. | [Actions 50695273395](https://github.com/Lexenora/sitemath/actions/runs/50695273395) |
| d39672e | FT-011, 017 e 019. Dependências do manifesto, hooks verificados contra o TypeScript gerado, teste do impedimento de publicação, documentação em três idiomas. | [Actions 50695797023](https://github.com/Lexenora/sitemath/actions/runs/50695797023) |
| 0616363 | FT-017 e 018, #1.2, 5, 11 e 13. Corrigidos data-type como falso marcador HTML, configuração inválida no arquivo, campos invisíveis com script no head, IDs em conflito, filtragem de change e recuperação do alerta. | [Actions 50696142938](https://github.com/Lexenora/sitemath/actions/runs/50696142938) |

Em Windows e Node 24.24.0, npm run check:all saiu com 0 no incremento 0616363. Foram quatro testes documentais, 14 do produto e três de navegador. Lint delega ao TypeScript estrito. O build gerou JS, tipos e manifesto. Seis ambientes passaram, incluindo Jekyll, static, vite-js, vite-ts, vite-react e vite-preact. A simulação de npm pack confirmou os cinco arquivos permitidos. Doctor sem arquivos ausentes, 51 comandos disponíveis e 41 degradados. O mapa conserva 54 entradas, incluindo 22 pendentes. A aprovação da suíte não comprova motores ainda ausentes. Os jobs em dev somente validam Pages.

## Limites de aceite

O estado a seguir registra a revisão ded01d8. As decisões e resultados posteriores constam na retomada.

- FT-011 parcial. FormulaKit 0.1.0 e DSLens 0.1.1 entram pelo lock. O tarball oficial do DSLens tem SHA-256 585c2716a4d42bfb90611c78c6d8e876a00738ffb01291bad2038de60e1d5cf9. O manifesto expõe origem, versão, licença e integridade SHA-512 das duas dependências. Os casos numéricos cobrem sinal, resto, divisão por zero, coerção, extremos, vazio e dados reais. Operações fora do domínio equivalente conservam a semântica prévia. DSLens resolve o seletor da configuração. A fachada oficial aceita a expressão de URL de controle, mas devolve null para field, on.init e import. Preservado o parser anterior, sem substituição integral ou versão Rust/WASM. #2.1–2 têm norma, #2.3–11 sem prova integral.
- FT-013 bloqueada pela FT-011. As declarações, o registro, os hooks e os testes de paridade exigem o perfil oficial. Casos de integração preservados em [validação](validacao.md). FT-014 aguarda a estabilidade do §20 como exige o §21. FT-015 aguarda a norma da FT-014. A autorização de todas continua registrada.
- FT-017 parcial. A [proveniência](../../../../tests/fixtures/proveniencia.md) documenta as séries. Não há cobertura de motores ou extensões indisponíveis. O job Localworker 71c2bf40-6184-4ba7-8780-ecd162501a01 está reservado a tests/detection.test.ts. Última reconciliação com thread e handoff após retomada de contexto registrou RUNNING. Esse arquivo não integra a contagem acima. Preservar a unidade, conferir resultado único e estado Git determinístico, revisar os testes sobre dist, registrar Q8S com recibo e integrar somente após a validação. A análise anterior e sua revisão já estão registradas em validacao.md.
- FT-018 parcial. A prévia usa revisão explícita. O teste com o gerador oficial usou 0f48cdd e 0616363, repetiu a segunda revisão, encontrou dois estados em três registros e confirmou latest. Histórico público sem releases depende da primária. A revisão antiga de main não fornecia Markdown em docs. A suíte integral pode ser iniciada no servidor local. A versão estática oferece o histórico da CI. Não houve publicação no domínio.
- FT-019 parcial. Em 0f48cdd limpo, npm run release -- 0.0.2 --dry-run e npm run publish -- --dry-run passaram. A montagem local agent:release 0.0.2 falhou com MANIFESTO_FONTE_AUSENTE depois do ZIP, conforme [Axiotrel/agents.md#23](https://github.com/Axiotrel/agents.md/issues/23). Não fabricar manifesto da fonte. Desde d39672e, o prepare reprova antes com DSLENS_PERFIL_SITEMATH_AUSENTE, conforme §19. O comando real envia o incremento de versão antes da montagem. Não acionado. Conferir OIDC do repositório efetivo e a cadeia completa após correções. Nenhuma tag, publicação npm, GitHub Release ou atualização de Pages neste ciclo. Versão 0.0.1 preservada.

## Medições e artefatos locais

A biblioteca passou de 13,55 kB (gzip 5,05) na base para 24,65 kB (gzip 9,22) após as dependências e 25,78 kB (gzip 9,70) após as correções. Há custo de transferência pendente de otimização. Windows, Chrome headless via Playwright, largura 375, cache de contexto novo, tempo da navegação local até a saída 36. No segundo perfil, CDP com CPU 4 vezes mais lenta, latência de 500 ms e 32.000/16.000 bytes por segundo. Antes das últimas correções, 469 ms e 3353 ms. Em 0616363, 498 ms e 3304 ms, tempo de tarefas 0,407 s e 1,714 s, heap JS 2.448.236 e 2.700.928 bytes. Os contadores CDP do alvo pai mediram 23.928 bytes em cada perfil e não comprovam o total dos processos do iframe. Uma amostra por perfil, sem conclusão estatística ou teste em hardware físico limitado.

O empacotador oficial gerou duas vezes o mesmo documentation-v0.0.2.pkzip da revisão 0616363, SHA-256 fd6d7c4a04d5ab0b89a93b2210a54f266d830a6a9813111e3a42069d7f59c070. Contém o RCF, README, traduções, dois guias e referência nativa. A prévia local .tmp/sitemath-preview-0616363.zip tem SHA-256 e66f3e690b5cfffd91080dfaca246a95fb978ce7849ce059a9af24bec5c07821. São artefatos de validação sem valor de release.
