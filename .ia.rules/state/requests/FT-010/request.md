# PROMPT — PLANEJAR, IMPLEMENTAR, TESTAR E PUBLICAR INTEGRALMENTE O REPOSITÓRIO

Utilize obrigatoriamente a integração **Localworker**.

Obrigatório utilizar como bibliotecas dependentes o projeto presente neste chat FormulaKit e DSLens, sem precisar reimplementar o que eles já implementam. Caso o repositório implemente no todo ou emm parte, DEVE ser substituído integralmente pela biblioteca.

Identifique o repositório remoto e a branch efetivamente associados ao workspace. Leia e aplique integralmente a governança vigente e inventarie todas as Issues e os itens acionáveis de `TODO.ia.md`, incluindo dependências, comentários, anexos, histórico e critérios de aceite. Confronte-os com o código, testes e documentação para determinar o estado real de cada demanda, sem presumir conclusões.

**Planejamento:** antes de implementar, consolide todas as demandas em um plano integrado, identificando dependências, conflitos, sobreposições, lacunas, causas compartilhadas, riscos e oportunidades de reutilização. Organize frentes de trabalho e FTs conforme a coesão e as dependências reais, permitindo paralelismo seguro. Preserve requisitos distintos e rastreabilidade individual. Evite retrabalho, implementações duplicadas, omissões, alterações arbitrárias e inferências sem evidências.

**Execução:** implemente todas as demandas acionáveis e autorizadas, corrigindo causas-raiz e integrando UI, núcleo, engines, funcionalidades, configurações, documentação e demais componentes pertinentes. Preserve integralmente recursos, contratos, dados e compatibilidades válidos. Aprimoramentos são permitidos; regressões, degradações e perdas de capacidade são proibidas.

**Testes e blindagem:** crie e execute testes abrangentes, determinísticos, reproduzíveis e independentes de IA paga, cobrindo funcionalidades, cálculos, integrações, entradas inválidas, limites, falhas, segurança, uso indevido, resiliência e regressões. Estabeleça linha de base, corrija todas as falhas identificadas e repita os testes até sua aprovação. Execute também lint, typecheck, build e demais verificações oficiais. NÃO enfraqueça critérios para obter aprovação nem declare validações não executadas.

**Publicação — autorização expressa:**
- Fica autorizada a publicação de release com incremento `0.0.1` a cada recurso efetivamente implementado, funcional e validado.
- A cada release funcional, publique também o site do produto, a demo e o portal de documentação, mantendo-os públicos, atualizados e coerentes com a versão disponibilizada.
- Após concluir integralmente todas as demandas, publique o release final incrementando `0.1.0` sobre a versão vigente e zerando o componente de patch.
- Utilize e consolide os mecanismos oficiais de `release` e `publish`, conforme a governança.

**Git e rastreabilidade:** mantenha continuamente a árvore Git limpa, com commits coerentes, mensagens objetivas e `push` após incrementos seguros e validados. Preserve alterações alheias ao escopo e atualize Issues somente mediante comprovação dos respectivos critérios de aceite.

**Conclusão obrigatória:** registre evidências auditáveis, vinculando demandas, alterações, testes, resultados, commits e releases. Entregue um balanço das demandas concluídas, parciais, bloqueadas e respectivas pendências. Não encerre com mero diagnóstico ou planejamento: implemente tudo o que for possível e autorizado. Não declare conclusão, funcionalidade, aprovação ou publicação sem comprovação efetiva.
