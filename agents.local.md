# Especializacao local

`AGENTS.md`, `./.ia.rules/core/`, cenarios gerenciados, metaarquivos e scripts de governanca espelham outro repositorio e DEVEM permanecer imutaveis neste projeto. A atualizacao ocorre por `update:agents`, tambem disponivel pelo alias `agent:agents`; alteracao manual sera revertida e e vedada.

Especializacao do SiteMath DEVE residir em codigo do produto, `scripts/` fora da arvore gerenciada, `./.ia.rules/local/` ou `./.ia.rules/hooks/` declarados. Integracao com a governanca gerenciada DEVE usar hooks/adaptadores, sem fork ou edicao direta.
