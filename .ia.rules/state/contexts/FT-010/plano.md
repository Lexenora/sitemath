# SiteMath · plano integrado de 20/12/2026

O [adendo 05](../../requests/FT-010/adendo-05.md) do desenvolvedor neste chat, 20/12/2026, SHA-256 e72c413e8917e05c6aa7e15c4d6d16bf7e89fb5e8c314f92a95c0c9cdb101ecd, confirma a exclusividade da gramática do seletor no DSLens. Aplicação conjunta nos §§19–20 e FTs 010–013, 017 e 019.
## Retomada e decisão de escopo

Decisão vigente do desenvolvedor em 20/12/2026 neste chat, [adendo 03](../../requests/FT-010/adendo-03.md) SHA-256 7e672f0fd040fdae71849287e06c5298b0a7cf4a6111202abd6584664107c842 e [adendo 04](../../requests/FT-010/adendo-04.md) SHA-256 d8fce780a8f39b31007d6e04a15e5a973aa9c31c84f7673c06d962ae09cad918. Substitui a atribuição da gramática completa ao DSLens na #2.1–3 e no plano original. Preserva a proibição de duplicar os seletores e o cálculo das bibliotecas. O SiteMath é a fonte única da linguagem dos formulários. A analogia com querySelector refere-se à seleção, sem acesso ao DOM pelo DSLens.

Retificar §§19 e 20 da FT-010/012 e as traduções, sincronizar vínculos pendentes e documentar a decisão na #2 depois de validar. FT-011 deve expor seleção local via DSLens, compartilhar o parser e usar o programa validado nos motores independentes. Compilar Rust para wasm32-unknown-unknown e validar a fachada, sem fallback. FT-017 cobre as duas entradas. FT-019 deve substituir a sonda de parser externo por verificação das responsabilidades reais e manter o bloqueio de paridade. Demais dependências inalteradas.

[Adendo 02](../../requests/FT-010/adendo-02.md) do desenvolvedor neste chat em 20/12/2026, SHA-256 54796c72f00a26593dc9c6cf2ef9fe76b5bedac0ac9b37360e6adef5a98b9d09. Mantém FT-011, 013–015 e 017–019, §§19–23 e a ordem abaixo. A consulta de competência antecede qualquer Issue ou despacho externo.

O [RCF do DSLens](https://github.com/Lexenora/DSLens/blob/dev/RCF.md#L21-L27) em main e dev tem blob 12cfb9ff8e408859ded2ffe147ea708dbf71b8a9. §§2, 5 e 8 restringem o núcleo a seletores de dados e excluem parser genérico e automação imperativa. O [plugin documental](https://github.com/Lexenora/DSLens/blob/dev/docs/rcf/browser-plugin.md#L5-L11) preserva essa gramática. Campos de formulário, eventos e vínculos de extensões pertencem aos §§8 e 20 do SiteMath. Corrige-se a hipótese abaixo de que o fornecedor deveria oferecer esse perfil. Não cabe pedir correção ou iniciar implementação no DSLens. Uma nova versão compatível com o mesmo escopo não satisfaz a Issue #2. Conciliar §19 e #2 antes da migração e distribuição. Preservar o parser legado até essa decisão.

FT-017 segue independente. Preservar a exploração do job 71c2bf40-6184-4ba7-8780-ecd162501a01, conferir relatórios e diagnósticos via dist com vetores positivos e negativos dos §§5 e 11, corrigir falsos positivos reproduzidos, executar a suíte comum e sincronizar evidências. Manter separados o aceite dos motores, o portal em produção e as verificações externas de FT-019.

Origem local em dev, f3c0b510317f3c3f70a8c9e7c0e915007a155daf. A árvore começou limpa. origin configurado como jcempro/sitemath resolve para Lexenora/sitemath. Em 20/12, dev remoto ce34ea6, main e HEAD b409fcf. Preservar os sete commits locais de rastreabilidade e reconciliação, sem reescrita. Governança consumida v0.1.23, índice validado, acervo de recusas vazio. FTs 006–009 aguardam validação própria.

## Fontes e identidade

Arquivos em .ia.rules/state/requests/, SHA-256 sobre UTF-8 LF. As Issues foram consultadas em todos os estados pelo GitHub e conferidas via REST e GraphQL. Há duas abertas, nenhuma fechada, sem comentários, edições de corpo, anexos, subissues ou relações formais de bloqueio. O único evento foi a inclusão do colchete inicial no título da #1. Não há aceite de encerramento.

| Pedido | Registro | SHA-256 | Destino |
| --- | --- | --- | --- |
| Chat do desenvolvedor, Markdown sem escapes de transporte | FT-010/request.md | 85994e59a86ffda56c710ff3700480e3c2e525b959555714409f4d67ee83eea6 | FT-010 a 019 |
| github:Lexenora/sitemath#1 | FT-010/issue-1.json | 109294d6ccf5906aad96af7d9caf39af62ab595628c241302724adde06a43e7b | FT-016 a 019, §§22–23 |
| github:Lexenora/sitemath#2 | FT-010/issue-2.json | d85146f105e8f7ddeba8aaeb60898c7b15dd1eae62d5651c1cf48f8052b066a9 | FT-010 e 011, §19 |
| TODO 68–501 | FT-012/request.md | 646acb73942dfbce545a34afb37317f5b7f6ed400a1aff40034410f1cf0bcc65 | FT-012 e 013, §20 |
| TODO 502–1415 | FT-014/request.md | cbaaa598879b5dd37a4ccf61362c0f3d1f58ca31d579739605e0fda5e1f46db8 | FT-012, 014 e 015, §21 |

As linhas remetem ao blob 0433e3a909cf326cb726dbb620b8324907aa558b de TODO.ia.md, formado em 2d7e974, 4662ac6, 1a5224a, cbc20bb, cd561bd, e8de387 e 9d72b55. O agent:state guardou as duas frentes após a transição para 📌. Conferência integral descontando marcador e linhas finais vazias. Equalizador permanente, SHA-256 da governança b80a25267531e7888f5a91374a41a38ef2b006c450f130279e7cd11944f215be.

## Ordem e controles comuns

1. Registrar as FTs em commit exclusivo. Em seguida, FT-010 → FT-012 e FT-016 no RCF, antes de código. Leitores são pessoas, Localworker, verificador de rastreabilidade e gerador de seis páginas. Manter §§1–18 e seus vínculos materiais. O leitor scripts/documentation.ts aceita apenas os seis documentos e dois links internos auxiliares. Preservar a leitura única por idioma até o suporte modular, sem duplicar módulos fora da publicação.
2. Após validação normativa, commit e nova autorização, iniciar FT-017 com a caracterização anterior às mudanças. É independente da disponibilidade do parser. Em paralelo, FT-018 pode trabalhar na estrutura, fontes e histórico. Integrar a suíte visual só com o executor real. Reservar edição de workflows e configuração comum para uma integração sequencial.
3. FT-011 consome o corpus da FT-017 e entrega os motores. Separar a aritmética verificável da migração do parser bloqueada. FT-013 depende da superfície oficial. Só então iniciar FT-014 e, após sua autorização específica, FT-015. A norma autônoma fica fora da primeira entrega normativa.
4. Preparar FT-019 com a infraestrutura web antes da primeira publicação. Para cada recurso aceito, conferir a versão vigente, incrementar patch, validar o ciclo inteiro, registrar commit, tag, npm, ZIP e URLs públicas. Incrementar minor e zerar patch somente após aceite integral. Manter Issues abertas até comprovação individual. Sem versão por planejamento ou norma.

Cada etapa herda AGENTS, RCF, pedido e restrições de raiz. Detalhes executáveis por ID em .ia.rules/state/fronts/. A numeração dos critérios abaixo segue a ordem de cada checklist original. Nenhuma evidência de um alvo certifica outro.

## Motores e integrações

- #2.1–3, 9 e 11, FT-010/011. src/sitemath.ts:121–310 e 366 mantém tokenizer e Parser próprios. package.json não declara dependências de produção. DSLens 0.1.1 local exporta parseDslExpression, resolveDslData e fachada de navegador. GitHub v0.1.1 oferece jeancarloem-dslens-0.1.1.tgz, npm expõe apenas 0.0.1. A sonda com a expressão de URL do README devolveu url/path/request. Tanto `field a: hidden = {};` quanto `on.init(() => { notify.info(1); });` retornaram null no DSLens e programa no SiteMath. Exigir do fornecedor perfil para declarações, eventos, expressões, laços, diagnósticos, metadados e transferência limitada entre hooks. Não fabricar equivalência nem editar o fornecedor.
- #2.4–8 e 10. vite.library.config.ts e scripts/sitemath-build.ts entregam UMD e tipos, sem Rust/WASM. Provar em navegador carregamento separado, falhas e paridade da API, inclusive eventos e cancelamento. Node e Jekyll são ferramentas de build. FormulaKit 0.1.0, math/basic.ts e dist, cobre add, subtract, multiply, divide, mod, min, max e sum. Sonda sum([1,2]) = 3, divide(1,0) e min([]) lançam erro. SiteMath:318–335,414–417 usa operadores JS, coerção, argumentos variádicos e redução própria. Caracterizar diferenças antes da substituição, incluindo concatenação, vazio e não finitos. Preservar price como resolução do anfitrião.
- FT-012/013. Linhas 68–145 tratam autonomia, declarações e guardas. 146–235 tratam precedência e hooks. 236–302 tratam APIs, tipos e associação. 303–368 tratam cache, ciclo e metadados. 369–436 tratam fluxos, build e segurança. 437–501 exigem documentação e testes individuais. O parser atual rejeita import, a fila é por bloco e não existe registro compartilhado. Distinguir as duas dependências constitutivas exigidas pelo pedido de extensões opcionais fornecidas pelo anfitrião. Nenhuma extensão ganha acesso geral ao objeto original.
- FT-014/015. 502–752 regem ordem, finalidade, precedência e estrutura. 753–920 perfis, autonomia, tipos e associação. 921–1126 hooks, escopo, descoberta, eventos e segurança. 1127–1247 distribuição e manutenção. 1248–1415 exemplos, schemas, processo, suíte, declaração e aceite. Faltam o contrato operacional estável e a prova por integração real. Manter os checklists como entradas obrigatórias, inclusive testes negativos e revisão contínua.

## Qualidade e entrega

- #1.1. Axiotrel/agents.md#20 e seus seis comentários confirmam as FTs 128/131 e entrega v0.1.19. Reutilizar os cenários instalados de layout, múltiplos alvos, site e portal. Aplicar à saída do navegador, sem adicionar binários nativos.
- #1.2–6, FT-017. tests/sitemath.test.ts cobre parse, placeholder, detecção e fila. Faltam corpus real licenciado, simulação, matriz de erros e CI comum com indicador. configure({maxIterations:0}) devolve zero em vez de falhar (§4). Exercitar também precedência, limites aninhados, resolução de membros permitidos, ações independentes e entradas malformadas. Separar falhas ambientais.
- #1.7–11, FT-018. docs/ contém páginas estáticas em três idiomas geradas de README e RCF. Faltam componente institucional, histórico, ZIP, demo real isolada e execução integral acompanhada. Reutilizar o gerador e os contratos de testes, sem simular no navegador os alvos de build.
- #1.12–14, FT-019 com FT-017/018. pages.yml valida documentos e publica main ou despacho manual. release.yml reage a release em dev e executa check. Conferir hooks e identidade OIDC após redirecionamento antes de publicar. Registro npm 0.0.1, zero GitHub Releases na consulta. Faltam comprovação ponta a ponta, ZIP, métricas em equipamento limitado e rede lenta.

## Linha de base

Windows, Node 24.24.0, npm 10.9.4 em 20/12/2026, revisão f3c0b51. npm run check falhou no sandbox em bundle.bat com 3221225506. Fora dele, saída 0 em check (lint via typecheck, quatro testes documentais, quatro do produto, build e seis fixtures static, vite-js, vite-ts, vite-react, vite-preact e jekyll) e validate:package (cinco arquivos). Vite 6.4.3 mediu 13,55 kB e gzip 5,05 kB. Localworker solicitado em modo leitura, job 14d935c1-61db-440f-8a1d-49349334f5a1. A fila não constitui aprovação.
