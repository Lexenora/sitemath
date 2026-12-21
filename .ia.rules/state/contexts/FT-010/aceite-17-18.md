# FT-017 e FT-018 · Verificação da Issue 1

O [pedido preservado](../../requests/FT-010/issue-1.json) tem o mesmo corpo da Issue em 21/12/2026. Os números seguem os critérios de aceite. A versão final da entrega e a validação do desenvolvedor têm registros próprios.

| Critério | Evidência e limites |
| --- | --- |
| 1 | FT-010/plano.md e validação normativa. A governança distribui os mecanismos comuns e o produto fornece os hooks locais. Preservada a separação das raízes. |
| 2 | tests/sitemath.test.ts, detection.test.ts, runtime.test.ts, extensions.test.ts, approval.test.ts, manifest.test.ts, compliance.test.ts e site.test.ts. Matrizes de motores e extensões em aceite-11.md e aceite-13.md. Configuração inválida, aritmética, seletores, limites, cursores, eventos, isolamento e erros cobertos. |
| 3 | tests/fixtures/proveniencia.md identifica Census e USGS com datas, origem, políticas, finalidade e transformação. As amostras numéricas de população e magnitude são locais. Os cenários sintéticos de transporte ficam separados dos fatos de origem. |
| 4 | tests/runtime.test.ts controla o relógio do anfitrião de price. Dez cenários incluem desordem, vazio, falta de campo, tipo inválido, duplicação, ausência, atraso, 429, 503 e recuperação exatamente no prazo. Nenhum serviço externo. |
| 5–6 | O README acompanha pages.yml em dev. A CI usa npm run check:all com propagação dos códigos de saída. Os testes do painel recusam relatórios incompletos. A publicação conserva revisão, tentativa e saída real de cada grupo. |
| 7 | site/index.html, main.tsx e style.scss, demo separada, Vite e publicação de scripts/site.ts. Navegação e teclado, Chrome a 375 e 1280 px, teste sem JavaScript para documentação. |
| 8 | Portal e ZIP comprovados em [execucao.md](execucao.md) até a v0.1.0. Comparação integral de 22 estados com 202 páginas HTML e o índice, 203 de 203 arquivos conferidos. |
| 9–11 | O editor monta o produto real com saída e Diagnostics. Origem opaca, CSP, canais privados, descarte, prazos, cancelamento, retomada e um único formulário. O executor de prévia só recebe o comando fixo em loopback. A página pública estática mostra o relatório validado da revisão e dá acesso aos logs de Actions. A execução interativa da suíte completa requer a prévia local. O RCF §22 prevê informar a indisponibilidade do executor remoto. |
| 12 e 14 | Responsabilidade conjunta com FT-019. O registro de execução discrimina ensaio local, workflow de entrega, anexos, npm, Pages e validação após publicação. |
| 13 | Medições abaixo. Os recursos do navegador foram limitados na máquina disponível. Não houve teste em outro aparelho antigo ou com pouca RAM física. |

## Prova da suíte pelo painel local

Na árvore de 72fb323 com a alteração que formou 41bf3ea, a prévia oficial foi servida em loopback. O botão Run full suite abriu o fluxo NDJSON com o SHA e a indicação de alterações locais. O servidor executou npm run check:all. A primeira conferência externa tratou o espaço de apresentação anterior a Passed como parte do veredito e falhou após a conclusão do painel. Repeti o fluxo completo com a leitura do estado sem os espaços de borda. O critério de saída zero permaneceu intacto. O leitor oficial summarize reconheceu as dez etapas no log capturado e os três totais coincidiram com o texto mostrado no navegador. VISUAL_FULL_OK com 8 documentais, 150 de produto, 29 de navegador. VISUAL_COUNTS_OK com 403 para POST sem origem e identificação, 404 para /.git/config e 409 para execução concorrente. A prova separada de falhas usa entradas controladas em tests/site.test.ts. Não representa execução pública remota.

## Método para repetir a medição do editor

Em Windows, Chrome headless 159.0.8154.110, Intel Xeon E5-2699 v3 a 2,30 GHz, Node 24.24.0. Playwright sobre a saída local de site.js --published sem injetar relatório de CI. Demo antes da correção igual à da v0.0.21, instrumento em 72fb323 e revisão medida em 41bf3ea. Cada perfil cria três contextos novos de 375 × 812. Sem rede externa, service worker ou cache. A fila de rede limitada adiciona 500 ms por pedido e serializa a transferência a 32.000 bytes/s conforme o tamanho gzip de cada recurso, incluindo o iframe. São estimativas dos corpos comprimidos em conexão equivalente a 2G. Cabeçalhos, negociação e tráfego de upload não são medidos.

A restrição de processador é efetiva no sistema operacional. O script verifica a máscara 1 de cada processo de renderização do navegador. O limite de 64 MiB incide sobre o espaço antigo de V8. Não é uma cota da RAM total do navegador. Não confundir o tempo de tarefas e o heap do alvo principal com os custos do sistema inteiro. Tarefas e heap medidos após a recuperação. A medição não estabelece limites de aprovação por tempo.

Após npm run build e node .tmp/tools/scripts/site.js --published, execute o trecho num processo PowerShell dedicado dentro da raiz. Ele repõe a afinidade ao sair.

```powershell
npm run compile:tools && node .tmp/tools/scripts/measure-demo.js
if ($LASTEXITCODE) {throw "Normal"}
$own = Get-Process -Id $PID
$original = $own.ProcessorAffinity
try { $own.ProcessorAffinity = [IntPtr]1; node .tmp/tools/scripts/measure-demo.js --restricted } finally { $own.ProcessorAffinity = $original }
if ($LASTEXITCODE) {throw "Restrito"}
```

## Medianas

Carga é o intervalo da navegação ao valor 36. Após o erro INVALID_DECLARATION, recuperação é o intervalo da escolha de Sum à saída 42. O teste verifica também largura e origem de cada pedido.

| Perfil | Inicial ms | Recuperação ms | Tarefas ms | Heap JS B | Inicial gzip B | Total gzip B | Pedidos |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Normal antes | 244 | 59 | 316 | 3182760 | 29801 | 68807 | 12 |
| Normal depois | 261 | 15 | 284 | 3181656 | 30139 | 30139 | 6 |
| Limitado antes | 4217 | 2371 | 1186 | 3552484 | 29801 | 68807 | 12 |
| Limitado depois | 4198 | 54 | 790 | 3402040 | 30139 | 30139 | 6 |

No perfil limitado, recuperação de 2344–2375 ms antes e 35–127 ms depois. A abertura inicial ficou entre 4018 e 5383 ms antes e entre 4107 e 5295 ms depois. O custo inicial cresceu 338 bytes gzip e a mediana normal de abertura aumentou 17 ms entre séries curtas. As faixas se sobrepõem. Os dados não sustentam afirmar melhora da carga inicial. A recuperação deixou de requisitar frame.html, frame.js e sitemath.js a cada comando. O fluxo completo evita 38668 bytes gzip e seis requisições. Cada novo comando preserva o iframe isolado, descarta a montagem anterior e instala nova porta privada. Cancelar ou expirar remove a sessão. O runtime e as extensões do §20 não mudaram.

## Amostras na ordem de execução

```json
{"antes":[{"initial":[298,242,244],"recovery":[63,58,59],"firstBytes":[29801,29801,29801],"bytes":[68807,68807,68807],"requests":[12,12,12],"taskMs":[340,316,280],"heap":[3511864,3176836,3182760],"affinity":["unmeasured","unmeasured","unmeasured"]},{"initial":[5383,4018,4217],"recovery":[2371,2344,2375],"firstBytes":[29801,29801,29801],"bytes":[68807,68807,68807],"requests":[12,12,12],"taskMs":[1251,1186,779],"heap":[3553916,3528848,3552484],"affinity":["1,1,1,1","1,1,1,1","1,1,1,1"]}],"depois":[{"initial":[277,245,261],"recovery":[15,15,15],"firstBytes":[30139,30139,30139],"bytes":[30139,30139,30139],"requests":[6,6,6],"taskMs":[341,284,275],"heap":[3435432,3181656,3160976],"affinity":["unmeasured","unmeasured","unmeasured"]},{"initial":[5295,4107,4198],"recovery":[35,54,127],"firstBytes":[30139,30139,30139],"bytes":[30139,30139,30139],"requests":[6,6,6],"taskMs":[1593,785,790],"heap":[3440856,3402008,3402040],"affinity":["1,1,1,1","1,1,1,1","1,1,1,1"]}]}
```
