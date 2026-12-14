# Correções

FT-006 — O atualizador legado falhava em `createUpdateLock` por falta de `SOURCE_OWNER` e `SOURCE_REPO`. A execução única da ponte usou a origem configurada `jcempro/agents.md`. A distribuição completa instalou o atualizador que consulta o sucessor `Axiotrel/agents.md` pelo manifesto. Verificação recorrente: `npm run update:agents -- check`.
