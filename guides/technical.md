# Referência técnica

Para montar uma calculadora, comece pelo [guia de uso](usage.md). Para receber notificações ou conectar uma biblioteca, use o JavaScript da página. Os nomes que começam com `SiteMath.` pertencem ao anfitrião. O bloco de formulário só conhece a linguagem descrita no [README](../README.md), os próprios campos e as extensões explicitamente importadas.

## Como escolher a API

Todos os argumentos na coluna central são obrigatórios. A última coluna indica o que se pode omitir. Um programa é o texto entre as tags de um único bloco, sem HTML. Um documento é o objeto `document` do navegador.

| Chamada e retorno | Entradas obrigatórias | Opcionais e efeito |
| --- | --- | --- |
| `SiteMath.parse` → árvore com campos e eventos | Programa | Registro como segundo argumento, padrão `null`. Analisa a sintaxe sem criar o formulário. Lança erro se a análise falhar. |
| `SiteMath.inspectImports` → lista de vínculos | Programa | Registro, padrão `null`. Inspeciona só o início, sem validar o corpo nem carregar bibliotecas. |
| `SiteMath.detectHtml` ou `SiteMath.detectMarkdown` → relatório | Texto HTML ou Markdown completo | Registro, padrão `null`. Informa blocos encontrados e válidos, inclusive resultados individuais. |
| `SiteMath.createNodeAdapter()` → adaptador | Nenhuma | Expõe `languageId`, os dois detectores e `inspectImports` para o gerador de páginas. |
| `SiteMath.configure` → configuração | Nenhuma | Opções e fontes, ambas vazias por padrão. Valida antes de montar. |
| `SiteMath.mount` → uma entrada por bloco | Documento | Opções como segundo argumento. Sem blocos retorna lista vazia. Cada chamada percorre o documento inteiro. |
| `SiteMath.diagnostic` → diagnóstico | Erro capturado | Sem segundo argumento. Retorna código, mensagem, linha e coluna. Uma posição desconhecida vale 0. O fim exclusivo só aparece quando disponível. |
| `SiteMath.createRegistry` → registro | Lista de aprovações, inclusive `[]` para começar sem bibliotecas | Sem segundo argumento. Só as capacidades declaradas ficam disponíveis. |
| `SiteMath.createEventStream` → fluxo de escalares | Função de assinatura | Capacidade inteira de 1 a 1000000, padrão 1. Uma fila cheia gera `EVENT_OVERFLOW`. |

As constantes `LANGUAGE_ID`, `SCRIPT_TYPE` e `MAX_ITERATIONS` valem, respectivamente, `jcem.pro/sitemath`, `text/x-sitemath` e `1000000`. O campo `code` de um erro permite tratar uma falha sem comparar mensagens traduzidas.

Para relatar um erro no JavaScript de integração, `new SiteMath.SiteMathError(code, message, token)` recebe dois textos obrigatórios e uma posição opcional como `{ line: 3, column: 5 }`. Sem posição, as duas coordenadas valem 0. O programa declarativo não cria objetos com `new`.

### Detectar erros durante o build

Salve o exemplo abaixo como `check.cjs` em uma pasta com o pacote instalado e execute `node check.cjs`. O primeiro bloco é válido. O segundo contém um campo visível sem rótulo. A saída esperada é `2 1 MISSING_FIELD_LABEL`. Um site que exige todos os blocos válidos deve comparar `found` e `valid`. Testar somente `valid > 0` serve para decidir se há algo executável.

```js
const SiteMath = require("@jeancarloem/sitemath");
const html = [
  '<script type="text/x-sitemath">field qty: number = { label: "Itens" };</script>',
  '<script type="text/x-sitemath">field cost: number = {};</script>'
].join("\n");
const report = SiteMath.createNodeAdapter().detectHtml(html);
console.log(report.found, report.valid, report.results[1].error.code);
```

Cada entrada de `results` tem `valid` e, conforme o caso, `ast` ou `error`. Os detectores não transformam uma cerca Markdown em HTML, não montam formulários nem confirmam que um preço ou uma extensão estarão disponíveis.

## Eventos e ciclo de vida

O bloco abaixo depende de um preço fornecido pela página. Cole apenas o conteúdo da cerca no elemento `script` do tipo `text/x-sitemath`. Use o JavaScript seguinte em lugar da chamada simples de montagem.

```sitemath
field qty: number = { label: "Itens", value: 2 };
field total: number = { label: "Total", readonly: true };
on.init(() => { total = qty * price("A"); });
on.change([qty], (event) => {
  total = qty * price("A");
  notify.info(event.field);
});
on.submit((event) => {
  event.preventDefault();
  if (qty < 1) { notify.error("Informe ao menos um item"); return; }
  notify.success(total);
});
on.error((error) => { notify.error(error.code); });
```

```js
const options = SiteMath.configure({
  price: id => id === "A" ? 12 : 0,
  onNotify: ({ level, message }) => console.log(level, message)
}, { file: { sitemath: { runtime: { defaultMaxIterations: 50 } } } });
const [order] = SiteMath.mount(document, options);
if (order && order.form) {
  const button = document.createElement("button");
  button.type = "submit";
  button.textContent = "Confirmar";
  order.form.append(button);
}
```

O total começa em 24. Alterar a quantidade para 3 e sair do campo produz 36 e registra `info qty` no console. Confirmar registra `success 36`. Com 0, a ação termina após o aviso. Remover a opção `price` provoca `PRICE_RESOLVER_MISSING` quando a fórmula roda. O próprio bloco não busca preços na rede.

| Evento | Quando ocorre | Como usar |
| --- | --- | --- |
| `on.init(() => { ... });` | Uma vez na montagem bem-sucedida, pela fila do bloco | Inicializar totais sem esperar a primeira edição. |
| `on.change([qty], (event) => { ... });` | Quando o controle confirma a mudança pelo evento HTML `change` | A lista é obrigatória. Use `[]` para qualquer campo ou identificadores sem aspas para filtrar. `event.field` identifica o campo editado. Uma atribuição no programa não emite outro `change`. |
| `on.submit((event) => { ... });` | Ao enviar o formulário | Havendo ação de envio, o runtime já impede o envio nativo. `event.preventDefault()` só está disponível no envio. O botão é responsabilidade do anfitrião. |
| `on.error((error) => { ... });` | Após falha na fila de execução | Consultar `error.code` e `error.message`. Uma falha dentro do próprio tratamento não dispara recursão. `notify.error` sozinho não aciona este evento. |

O parâmetro da seta é opcional. Use os nomes especiais `event` e `error` no corpo. O parser aceita um identificador na seta, mas não cria aliases arbitrários. Escreva o ponto e vírgula após cada declaração. Mudanças de campos são visíveis ao final da ação. A chamada de montagem não espera a fila terminar.

### Inspecionar, repetir e descartar

Em uma montagem válida, `order.ast` descreve o programa, `order.fields` contém os valores e `order.form` é o formulário HTML. Para recalcular após uma edição feita pelo JavaScript, prefira alterar o controle e disparar `change`. A simples escrita em `input.value` não atualiza o modelo.

```js
const input = order.form.elements.namedItem("qty");
input.value = "4";
input.dispatchEvent(new Event("change"));
```

Após a ação, o total é 48. `order.run("init")` enfileira uma nova inicialização. `order.run("change", { field: "qty" })` filtra os manipuladores sem reler o controle. O primeiro argumento é o nome obrigatório do evento, o segundo é um objeto opcional. Para um envio real, use `order.form.requestSubmit()` para obter o evento do navegador.

Erros de configuração são lançados antes da montagem. Uma falha de análise produz uma entrada com `error` e `dispose`, sem formulário. Para erros de análise ou de vínculo, instale um ouvinte de `sitemath:error` diretamente no script antes de montar. Falhas em ações usam o formulário e a região de alerta. O evento `sitemath:notify` também sai do formulário. Leia `event.detail` no JavaScript. Esses eventos não se propagam até o documento.

## Montagem com dependências

A montagem confere os nomes e permissões obrigatórios antes de iniciar os carregadores. Uma falha obrigatória interrompe a espera mesmo quando outra carga ainda não terminou. O evento que contém uma consulta opcional aguarda a respectiva carga antes de executar suas ações. Uma consulta em `on.submit` não atrasa `on.init`. A verificação é por evento. Condições literais como `if (false)` e `true || ...` dispensam a carga do ramo inalcançável, preservando a verificação de escopo. Para condições dinâmicas, o evento prepara todas as consultas possíveis antes de produzir efeitos.

Ao retirar um bloco, chame `instance.dispose()` no item retornado por `mount`. Isso remove o formulário e os ouvintes, cancela a espera do bloco e ignora eventos enfileirados. A operação é idempotente. O registro pertence ao anfitrião e mantém a carga para os demais blocos até a revogação. Para encerrar também o recurso compartilhado, use `registry.revoke("rates")`.

## Seleção de dados locais

```sitemath
field total: hidden = {};
on.init(() => {
  total = select({items: [{price: 7}]}, ".items[0].price") * 2;
  notify.info(total);
});
```

O caminho devolve o texto `"7"`. A multiplicação converte o valor em número e o resultado é 14. Caminho sem correspondência devolve `null`. A chamada exige exatamente dois argumentos, um objeto ou array e um caminho textual. Não há consulta remota.

## Motores de navegador

O build requer Node 24 e Rust 1.91.1 com o alvo `wasm32-unknown-unknown`. Em uma instalação com rustup, execute `rustup target add wasm32-unknown-unknown` para a toolchain selecionada. Rode `npm run check:all`. O manifesto registra o compilador e o SHA-256 do módulo. A saída padrão `sitemath.js` expõe `SiteMath` e dispensa WebAssembly.

No Playground, use **Run** ou Ctrl/⌘ + Enter para enviar o texto atual. A edição seguinte fica no editor até outra execução. Escolher um exemplo envia o programa escolhido. Em uma carga pendente, prevalece o último comando enviado. Ative **Diagnostics** para ver detalhes da saída ou da falha. **Cancel** remove o ambiente isolado com o formulário. Uma nova execução após cancelamento cria outro ambiente.

Na mesma sessão, a demo preserva a biblioteca carregada e descarta o formulário, o script e a porta de resposta antes de montar outro programa. Cada execução usa um canal de resposta próprio. O iframe tem origem opaca e não aceita código por mensagens globais. Se o ambiente não carregar em 20 segundos ou não responder em 5 segundos após o envio, ele é removido. Esses prazos da interface não substituem os orçamentos da linguagem.

O painel Verification do site publicado mostra os testes documentais, do produto e de navegador da revisão servida. O link abre as etapas e a saída da execução correspondente no GitHub Actions. O build interrompe a publicação se a revisão ou a execução divergir, se faltar uma etapa ou se os totais forem inconsistentes. Uma falha posterior da CI permanece visível no histórico de execuções e não altera a página já publicada.

Para executar a suíte na máquina local, rode `npm run site:preview` e escolha **Run full suite**. O servidor local permite uma execução de `npm run check:all` por vez. O painel acompanha os marcos e o código de saída. O terminal conserva o log completo. Uma resposta interrompida indica perda de conexão e não comprova aprovação.

Para executar a edição Rust, sirva `sitemath.wasm.mjs` e `sitemath.wasm` no mesmo diretório em HTTPS ou localhost. Use o módulo no navegador.

```js
import * as SiteMath from "./sitemath.wasm.mjs";
SiteMath.mount(document);
```

O subcaminho npm `@jeancarloem/sitemath/wasm` expõe a fachada ES. Ao usar um empacotador, preserve o módulo adjacente. A importação verifica o hash e a versão da interface antes da montagem. Falhas rejeitam a importação com código `WASM_LOAD`. O parser converte o programa em instruções compartilhadas. Rust controla o fluxo, os saltos, o retorno e o orçamento. A fachada executa as expressões, delega os seletores e cálculos e atualiza o DOM.

## Configuração

`SiteMath.configure(options, sources)` devolve uma configuração imutável. O orçamento de uma ação aceita inteiros de 1 a 1.000.000 e segue esta ordem.

1. `options.maxIterations`
2. `sources.exported.maxIterations`
3. `sources.file.sitemath.runtime.defaultMaxIterations`, lido pelo DSLens em dados já fornecidos
4. Padrão de 500

Passe o resultado como segundo argumento de `SiteMath.mount`. Valores acima do máximo e funções inválidas geram diagnósticos antes da montagem. A contagem inclui voltas vazias e aninhadas. Ações independentes recebem orçamentos próprios.

Nenhum dos quatro parâmetros de `options` é obrigatório. As fontes já devem estar carregadas. A biblioteca não lê arquivos nem variáveis globais. Com `options.maxIterations` igual a 20 e `sources.exported.maxIterations` igual a 50 prevalece 20. Com 0 no primeiro, a configuração falha em vez de tentar 50.

| Opção | Valor inicial | Contrato e consequência |
| --- | --- | --- |
| `maxIterations` | 500 na ausência de outras fontes | Inteiro. Texto como `"50"` provoca `INVALID_ITERATION_LIMIT`. O orçamento mede iterações e limita coleções, sem garantir um prazo em milissegundos. |
| `price` | `null` | Função do anfitrião com um argumento. Retorne o preço diretamente. Uma promessa não é aguardada como preço. |
| `onNotify` | `null` | Função que recebe um objeto com `level` e `message` textual. Trate a mensagem como texto ao exibi-la. Nenhuma caixa de diálogo é criada. |
| `registry` | `null` | Registro criado pelo mesmo runtime. Um objeto que apenas imita os métodos provoca `INVALID_REGISTRY`. |

Em `price` e `onNotify`, fornecer algo diferente de função, `null` ou `undefined` causa `INVALID_CALLBACK`. A configuração resultante é congelada no primeiro nível. Guarde o retorno e passe-o a `mount`.

## De onde vêm as funções

Os dois motores incorporam os módulos necessários. O arquivo de dependências fixa origem, versão e integridade sob MPL-2.0. Cada biblioteca mantém seu próprio contrato. Não importe seus pacotes diretamente na linguagem do formulário.

| Expressão do programa | Exemplo e limite | Responsável |
| --- | --- | --- |
| `min(a, b, ...)`, `max(a, b, ...)` | `min(4, 9)` dá 4. Use argumentos separados. Sem argumentos os resultados são respectivamente infinito positivo e negativo. | [FormulaKit 0.1.0, math/basic](https://github.com/Lexenora/FormulaKit/blob/v0.1.0/README.md#escopos-e-níveis) para valores finitos, com conversão e tratamento dos extremos pelo SiteMath. |
| `sum(colecao)` | `sum([2, 3, 4])` dá 9. Uma lista vazia dá 0. Uma lista maior que o orçamento causa `ITERATION_LIMIT`. | [FormulaKit](https://github.com/Lexenora/FormulaKit/blob/v0.1.0/README.md#uso) após a conversão dos itens finitos pelo SiteMath. |
| `+`, `-`, `*`, `/`, `%` | `"2" + 3` dá `"23"`. `-5 % 2` dá -1. Valide o divisor antes de dividir para evitar valores não finitos. | FormulaKit no domínio compatível. O SiteMath conserva concatenação, resto com sinal, divisão por zero e tratamento de não finitos. |
| `select(dados, caminho)` | Dois argumentos obrigatórios. `select({a: 7}, ".a")` dá texto. Teste a ausência com `== null` antes de calcular. | [DSLens 0.1.1, seletores estruturais](https://github.com/Lexenora/DSLens/blob/v0.1.1/README.md#seletores-estruturais). Percorre dados locais. A gramática dos formulários é do SiteMath. |
| `limit(colecao, n)` | `sum(limit([8, 5, 9], 2))` dá 13. Use um inteiro positivo. A quantidade é limitada ao orçamento da ação. | SiteMath. Limita a leitura de um iterável comum. |
| `notify.info(x)`, `notify.success(x)`, `notify.debug(x)`, `notify.error(x)` | Um valor por notificação. `notify.debug(3)` envia nível `debug` e mensagem `"3"`. | SiteMath. A página decide onde apresentar a mensagem. |
| `price(chave)` | `price("A")` só funciona se o anfitrião instalar o resolvedor. | Aplicação hospedeira. |
| `dependency.available(nome, simbolo)` | O primeiro argumento é o nome literal importado. O segundo é opcional. Sem ele, verifica a seleção inteira. | SiteMath. Para uma importação opcional, chame a função somente no ramo em que a guarda confirma disponibilidade. |

## Extensões com funções escalares

### Ler uma aprovação

O argumento de `createRegistry` é uma lista obrigatória. Cada aprovação permite apenas as operações declaradas. Os nomes `rates` e `fee` nos exemplos são fictícios, fornecidos pela página.

| Propriedade da aprovação | Presença | Efeito |
| --- | --- | --- |
| `name` e `version` | Ambas obrigatórias | Nome lógico único e versão numérica em três partes. A implementação precisa devolver a mesma versão. |
| `functions` | Obrigatória | Mapa não vazio. Cada símbolo recebe uma assinatura ou lista de sobrecargas. Não repita a mesma sequência de tipos de entrada. |
| `load(signal)` | Obrigatória | Recebe o sinal do registro e retorna `{ version, functions }` diretamente ou por promessa. Um carregador assíncrono não torna todas as funções assíncronas. |
| `contractSha256` | Opcional | Quando presente, exige 64 dígitos hexadecimais minúsculos e o mesmo valor no resultado de `load`. |
| `members` | Opcional | Liga o símbolo a `owner`, `member` e `kind`. Escolha `method`, `property`, `staticMethod` ou `staticProperty`. Uma leitura de propriedade não recebe argumentos. |
| `operators` | Opcional | Exige `token`, `precedence` de 1 a 7 e `associativity` igual a `left` ou `right` para a operação binária. O prazo opcional `workerTimeoutMs` ativa isolamento com limite de 1 a 30000 ms. |
| `literals` | Opcional | Exige `token`, `phases` em ordem terminando em `transform` e `workerTimeoutMs` de 1 a 30000 ms. A seção de literais detalha as fases e o Worker. |

Em cada assinatura, `args` e `returns` são obrigatórios. Use `[]` quando não houver argumentos. Os tipos escalares são `number`, `string` e `boolean`. Sem opções a chamada é síncrona. Para uma promessa, declare `async: true`. A opção `signal: "last"` acrescenta o sinal de cancelamento ao adaptador assíncrono sem mudar os argumentos do programa. Para receber uma sequência, use `iteration` com `sync`, `async` ou `stream` sem combinar com `async: true`. Nesse caso `returns` identifica cada item.

### Registrar e chamar uma função

O anfitrião define permissões por registro. Crie um registro por documento e conjunto de permissões. A primeira montagem que seleciona uma biblioteca registrada vincula o registro ao documento. Em outra página, inclusive em um iframe, as dependências desse registro são tratadas como ausentes. Uma requerida bloqueia o formulário. Uma opcional permite seguir o caminho independente. Crie outro registro para a outra página. O programa não resolve módulos nem solicita acesso à rede. O carregador abaixo representa uma biblioteca previamente aprovada pelo anfitrião.

```js
const registry = SiteMath.createRegistry([{
  name: "rates",
  version: "1.0.0",
  functions: { fee: { args: ["number"], returns: "number" } },
  load: async signal => ({
    version: "1.0.0",
    functions: { fee: amount => amount * 0.05 }
  })
}]);
SiteMath.mount(document, { registry });
```

```sitemath
import optional { fee as cost } from "rates";
on.init(() => {
  if (dependency.available("rates", "fee")) {
    notify.info(cost(100));
  } else {
    notify.info(0);
  }
});
```

Use `required` quando a ausência deve interromper o bloco antes de inserir o formulário. A posição do símbolo acompanha o diagnóstico `sitemath:error` no script. A guarda de um símbolo opcional usa o nome original. O alias só vale no bloco vinculado. A descoberta ocorre uma vez por registro. `registry.status("rates")` informa o estado. O carregador deve concluir ou rejeitar a promessa e observar o sinal de cancelamento. `registry.revoke("rates")` cancela a vinculação, descarta resultados tardios e impede novas chamadas. Para trocar a versão de uma biblioteca sem descartar as demais, use `registry.replace(novaAprovacao)` no anfitrião.

A nova aprovação deve usar o mesmo nome lógico. Uma identidade desconhecida gera `UNKNOWN_APPROVAL`. Um manifesto inválido falha antes de alterar o registro. A substituição bem-sucedida aborta a carga anterior e as esperas dos formulários antigos. Resultados tardios são ignorados. A entrada nova começa em `unverified` e só é carregada na primeira utilização. O registro não tenta restaurar a versão anterior se a carga nova falhar.

Os blocos já montados conservam o vínculo original, agora revogado. Uma nova ação que depende dele como obrigatório gera `DEPENDENCY_REVOKED`. Se for opcional, a guarda volta a ser falsa. Descarte os formulários afetados e monte os respectivos blocos novamente para usar a nova versão. A troca não concede automaticamente permissões aos scripts antigos.

O SiteMath segue as condições de curto-circuito. Em `if (!dependency.available("rates")) { notify.info(0); } else { notify.info(cost(100)); }`, o ramo `else` comprova a disponibilidade. Em `if (dependency.available("rates") || true)`, o resultado pode ser verdadeiro com a biblioteca ausente. Nesse caso, chamar `cost` no ramo positivo gera `OPTIONAL_UNGUARDED`. Uma guarda no teste de um laço vale no corpo e no incremento. Ao sair do laço, verifique o vínculo novamente.

O adaptador permite argumentos e resultados `string`, `boolean` e `number` finito. O carregamento pode ser assíncrono independentemente das funções. Forneça `version`, `functions` e cada função como propriedades próprias de dados. O registro rejeita membros herdados e getters, limita símbolos, argumentos e retornos. As funções são código de confiança do anfitrião. Não há isolamento de código hostil dentro de uma função fornecida pelo próprio anfitrião.

Para uma função que devolve `Promise<number>`, declare a assinatura `{ args: ["number"], returns: "number", async: true }`. O programa escreve a chamada como de costume. A instância espera o resultado antes de continuar a expressão ou passar à próxima ação. Outras instâncias continuam executando. Os dois motores preservam o orçamento de iterações. Um retorno síncrono nessa assinatura ou uma promessa em assinatura síncrona gera `INVALID_EXTENSION_RESULT`. Uma rejeição produz `EXTENSION_FAILED`. Descartar a instância ou revogar a aprovação interrompe a espera e impede a aplicação do resultado tardio. O cancelamento da operação externa em si depende do anfitrião.

O registro lê os dados próprios de cada aprovação, função e assinatura no momento da criação. Use listas densas de argumentos e sobrecargas, sem getters, campos herdados ou posições vazias. Uma declaração inválida gera `INVALID_APPROVAL` ou `INVALID_SIGNATURE` antes da carga. Alterar as listas originais depois do registro não muda o contrato aprovado. Forneça objetos de dados confiáveis. Um `Proxy` pode executar código até em operações de reflexão e fica fora dessa garantia.

### Cancelamento por chamada

Uma operação assíncrona pode cooperar com o descarte sem encerrar o carregador compartilhado. Declare o último parâmetro externo como `AbortSignal` obrigatório. Por exemplo, neste arquivo de tipos o script só fornece o número.

```ts
export declare function quote(n: number, stop: AbortSignal): Promise<number>;
```

O extrator produz `{ args: ["number"], returns: "number", async: true, signal: "last" }`. O anfitrião pode aprovar essa mesma assinatura diretamente. A chamada `quote(3)` recebe um sinal exclusivo depois do argumento escalar. A implementação deve observar `stop.aborted`, interromper a operação quando receber `abort` e liberar seus ouvintes ao concluir. Mantenha o sinal da carga separado. Uma implementação que ignora o sinal pode continuar trabalhando, mas o SiteMath descarta a resposta tardia.

O descarte do formulário cancela apenas suas chamadas pendentes. Revogar ou substituir uma aprovação cancela as operações pendentes que dependem dela, inclusive nos demais formulários vinculados. Aprovações independentes continuam ativas. Exceção síncrona ou ausência da promessa contratada também aciona o sinal. Depois que o SiteMath processa a resolução ou rejeição da promessa, a chamada sai da espera e o sinal deixa de receber cancelamentos.

O sinal não aparece nos argumentos da DSL nem distingue sobrecargas. O perfil aceita funções e métodos que retornam promessas escalares. Não se aplica a iteradores, a parâmetros opcionais nem a operadores executados por Worker. A extração respeita tipos locais que usam o mesmo nome. Sem a opção, a implementação continua recebendo só os argumentos declarados na DSL.

### Inspeção antes da execução

Use `SiteMath.inspectImports(source, registry)` para preparar as dependências de um bloco antes de analisar todo o programa. O adaptador de Node oferece a mesma operação em `SiteMath.createNodeAdapter().inspectImports`. Sem o registro, a consulta identifica os símbolos mesmo quando a página ainda aguarda os recursos do anfitrião.

```js
const header = 'import optional { fee as cost } from "rates";';
const [item] = SiteMath.inspectImports(header + " on.init(", registry);
console.log(item.library, item.symbol, item.alias, item.required);
console.log(item.line, item.column, item.status, item.version);
```

O exemplo usa o registro da seção anterior. A consulta termina no primeiro trecho fora das importações iniciais. Ela valida os nomes, as fontes lógicas e os conflitos do cabeçalho. Um corpo incompleto pode ser inspecionado. Use `parse` para validar o programa inteiro antes de aceitá-lo.

A lista imutável contém uma entrada por símbolo, na ordem declarada. `status` indica a situação da biblioteca no instante da leitura. Sem registro, o estado é `unverified`. Uma biblioteca ausente do registro fornecido aparece como `absent`. Somente símbolos aprovados e não revogados recebem a versão, as assinaturas e, quando existir, o operador. Nos demais casos, `version` e `operator` são nulos e `signatures` fica vazia. A presença de uma assinatura não garante disponibilidade. Consulte a guarda do programa para usar integrações opcionais.

A leitura não chama `load`, não concede acesso e não aguarda promessas. Uma nova consulta reflete a mudança de estado ou versão sem alterar a cópia anterior. A implementação e seus objetos internos permanecem privados.

### Operadores infixos

O anfitrião pode dar uma notação binária a uma função escalar importada. Neste exemplo, `@` compara duas leituras de um sensor. O programa usa a mesma assinatura, aprovação e guarda de uma chamada a `excede(8, 5)`.

```js
const registry = SiteMath.createRegistry([{
  name: "sensor", version: "1.0.0",
  functions: { acima: { args: ["number", "number"], returns: "boolean" } },
  operators: { acima: { token: "@", precedence: 4, associativity: "left" } },
  load: () => ({
    version: "1.0.0",
    functions: { acima: (leitura, limite) => leitura > limite }
  })
}]);
const source = `
  import optional { acima as excede } from "sensor";
  on.init(() => {
    if (dependency.available("sensor", "acima")) {
      notify.info(6 + 2 @ 5);
    }
  });
`;
const program = SiteMath.parse(source, registry);
```

Passe o registro como segundo argumento de `parse`, `detectHtml` e `detectMarkdown`, inclusive nos detectores do adaptador Node. Essas operações leem o manifesto sem chamar `load`. Para executar, use o mesmo registro na configuração de `mount`. A carga ocorre durante a preparação do evento. A árvore representa a operação por uma chamada ao alias com dois argumentos. O campo `origin` preserva linha, coluna e token.

São aceitos `@`, `^`, `~` e `#`. A precedência cresce de 1 a 7. Os níveis de 1 a 6 correspondem a disjunção, conjunção, igualdade, comparação, soma e multiplicação. O nível 7 fica acima da multiplicação e abaixo dos unários. Em empate, `left` agrupa primeiro à esquerda e `right` à direita. Use parênteses para tornar misturas explícitas. O limite é de 64 ocorrências por bloco.

Todas as sobrecargas devem aceitar dois escalares e devolver um escalar, inclusive por promessa. Uma assinatura iterável, um token nativo ou um descritor inválido produz `INVALID_OPERATOR` no registro. Duas importações com o mesmo token produzem `OPERATOR_CONFLICT` antes de executar o bloco, em qualquer ordem. Sem importação vinculada, a pontuação continua inválida. O perfil se limita a expressões infixas. A biblioteca recebe somente os valores dos argumentos.

A suíte comum verifica 1.456 combinações com operadores nativos e 1.152 com três extensões. Para exercitar todos os níveis e associações nas seis ordens de importação, após `npm run build` execute `node .tmp/tools/tests/infix-matrix.js --exhaustive`. A segunda prova compara 395.136 árvores com as cinco formas de agrupar quatro operandos e confirma que nenhuma implementação foi carregada.

### Hook de execução em Worker

Use este perfil quando uma operação infixa assíncrona precisa de um prazo próprio. O anfitrião aprova a implementação e fornece uma fábrica síncrona de Workers dedicados. Só o primeiro uso do símbolo durante a execução cria o Worker. A análise, a consulta do cabeçalho e o registro não iniciam código do operador.

```js
const registry = SiteMath.createRegistry([{
  name: "sensor", version: "1.0.0",
  functions: { acima: { args: ["number", "number"], returns: "boolean", async: true } },
  operators: {
    acima: { token: "@", precedence: 4, associativity: "left", workerTimeoutMs: 2000 }
  },
  load: () => ({
    version: "1.0.0",
    functions: { acima: { spawn: () => new Worker("/workers/sensor.js") } }
  })
}]);
SiteMath.mount(document, { registry, maxIterations: 100 });
```

O endereço do exemplo é do anfitrião. O arquivo `/workers/sensor.js` pode conter o seguinte código.

```js
self.onmessage = event => {
  const { phase, token, args } = JSON.parse(event.data);
  if (phase !== "execution" || token !== "@") {
    self.postMessage({ status: "decline" });
    return;
  }
  self.postMessage({ status: "accept", advance: 1, value: args[0] > args[1] });
};
```

```sitemath
import required { acima } from "sensor";
on.init(() => {
  notify.info((6 + 2 @ 5) && (10 @ 2 * 3));
});
```

O núcleo controla o agrupamento e avalia cada argumento uma vez. A primeira comparação devolve verdadeiro e o operador nativo `&&` permite a segunda. Cada transferência envia somente uma string JSON com a fase, o token e os dois escalares. O Worker não recebe o programa, o formulário, a árvore ou referências internas. A primeira resposta encerra a instância. O avanço de uma operação devolve o controle ao núcleo, que confere o tipo retornado. Uma chamada por nome usa o mesmo contrato. As guardas de importações opcionais continuam obrigatórias.

O prazo inteiro de 1 a 30000 ms inclui a criação e a resposta. Cada texto pode ter até 4096 unidades UTF-16. Cada ação admite no máximo 64 chamadas e respeita o menor orçamento de `maxIterations`. Todas as sobrecargas precisam ser assíncronas e binárias. Associações a membros são incompatíveis com este perfil. No build, use `Promise<T>` no arquivo de tipos e `workerTimeoutMs` no operador do JSON. Nunca coloque a fábrica ou o endereço no manifesto.

Uma recusa explícita gera `HOOK_DECLINED` sem chamar outra implementação. Campos extras, avanço diferente de 1 e respostas sem o protocolo geram `HOOK_RESPONSE`. O executor distingue falha na criação, reutilização, erro no Worker, prazo, tamanho e orçamento por `HOOK_START`, `HOOK_REUSED`, `HOOK_FAILED`, `HOOK_TIMEOUT`, `HOOK_SIZE` e `HOOK_LIMIT`. Um valor incompatível produz `INVALID_EXTENSION_RESULT`. O descarte ou a revogação interrompe a espera e encerra o Worker.

A fábrica pertence ao código confiável da página e precisa retornar imediatamente uma instância nova do mesmo ambiente. O temporizador não pode interromper uma fábrica síncrona bloqueada. A separação em Worker permite interromper a operação após a criação. O anfitrião deve restringir URLs, rede, armazenamento e outras permissões do Worker na origem e na política de segurança de conteúdo. A validação do protocolo não limita os recursos externos que o navegador concede ao código do anfitrião.

### Literais de extensão

Uma biblioteca pode interpretar um texto delimitado que a linguagem nativa desconhece. Neste exemplo, o SiteMath lê as aspas, os números e os operadores. A extensão de unidades reconhece quilogramas. O resultado da expressão é 28.

```ts
import required { weight as kg } from "units";
on.init(() => { notify.info(2 * #"12kg" + #"3kg" + 1); });
```

A declaração `export function weight(text: string): Promise<number>;` informa o tipo do conteúdo e o resultado final. No JSON de associação, selecione `weight` em `expose` e acrescente o campo `literals` abaixo. É possível também aprovar o mesmo perfil diretamente no registro do anfitrião.

```json
{
  "literals": {
    "weight": {
      "token": "#",
      "phases": ["lexical", "syntax", "semantic", "type", "transform"],
      "workerTimeoutMs": 2000
    }
  }
}
```

O marcador é um de `#`, `@`, `^` ou `~` e ocupa uma expressão primária. Segue-se exatamente um texto entre aspas simples ou duplas. Espaços e comentários seguem as regras do SiteMath. O alias vincula o marcador no bloco. Uma chamada direta como `kg(fields.raw)` é recusada com `LITERAL_REQUIRED`. Uma importação opcional exige a guarda de disponibilidade normal. Dois símbolos com o mesmo marcador, inclusive um operador e um literal, geram `OPERATOR_CONFLICT`. O registro recusa membros, sobrecargas, parâmetros de cancelamento e assinaturas incompatíveis nesse perfil.

O anfitrião oferece `functions.weight` como objeto com `spawn()`, seguindo as regras de isolamento, origem e prazo do Worker de execução. Use um Worker novo por fase. Cada mensagem contém somente uma string JSON, por exemplo `{"phase":"lexical","token":"#","args":["12kg"]}`. A extensão recebe o texto já decodificado, sem o restante do programa. A resposta é um objeto com `status: "accept"`, `advance: 1` e `value`, ou somente `{ status: "decline" }`. O avanço confirma um literal. O núcleo controla o cursor.

| Fase | Exemplo de responsabilidade | Valor de sucesso |
| --- | --- | --- |
| `lexical` | Verificar o alfabeto do conteúdo | `true` |
| `syntax` | Reconhecer quantidade seguida da unidade | `true` |
| `semantic` | Conferir se a unidade é permitida | `true` |
| `type` | Identificar o tipo resultante | Nome do tipo escalar declarado |
| `transform` | Produzir o valor usado na expressão | Escalar do tipo declarado |

Mantenha a ordem, sem repetir fases. Inclua apenas as fases necessárias para a notação, sempre terminando em `transform`. As fases são independentes e recebem o mesmo conteúdo. Uma implementação que já valida a entrada durante a conversão pode selecionar só `transform`. Não devolva código, AST ou objeto. Uma recusa gera `HOOK_DECLINED`, uma confirmação inválida gera `HOOK_RESPONSE` e uma transformação com tipo incorreto gera `INVALID_EXTENSION_RESULT`.

`parse`, os detectores e `inspectImports` continuam síncronos e sem carga. A análise estrutural não certifica o conteúdo especializado. A montagem prepara os literais requeridos antes de anexar o formulário. Literais opcionais disponíveis são preparados antes dos efeitos do evento correspondente. O orçamento estático conta até 64 fases por bloco e, na montagem, respeita também `maxIterations`. Cada texto admite até 4096 unidades UTF-16 e cada fase tem prazo próprio de 1 a 30000 ms. O resultado ou erro fica associado à ocorrência naquela montagem. Uma nova montagem pode tentar novamente. O diagnóstico do hook identifica o marcador por linha e coluna e informa `endLine` e `endColumn` logo após as aspas finais.

### Iteração controlada pelo formulário

Para ler números, o anfitrião pode declarar `rows: { args: [], returns: "number", iteration: "async" }` e entregar uma função geradora assíncrona. Use `iteration: "sync"` para uma função que entrega um iterável síncrono. O perfil de iteração não se combina com `async: true`.

```sitemath
import required { rows } from "table";
on.init(() => {
  for (const n of rows()) { notify.info(n); }
});
```

A função só pode aparecer como fonte direta do laço. O SiteMath pede um item por vez, valida o escalar antes de entregá-lo ao corpo e aplica o orçamento da ação. Quando chega ao limite, uma consulta adicional distingue o fim normal de um item excedente. O iterador fica privado. Na saída antecipada, no descarte e em caso de erro, o motor solicita `return()` se o protocolo o oferece. O adaptador deve liberar os recursos nesse método e cooperar com o sinal de revogação para interromper operações externas pendentes. A falha original tem prioridade sobre um erro posterior de encerramento.

### Fluxos de leitura

Para uma API que entrega um `ReadableStream<number>`, declare `rows: { args: [], returns: "number", iteration: "stream" }`. Use o mesmo laço do exemplo anterior. O anfitrião deve fornecer um fluxo novo e desbloqueado a cada chamada. Este exemplo só produz o próximo número quando o formulário pede uma leitura.

```ts
function rows(): ReadableStream<number> {
  const values = [4, 7, 9].values();
  return new ReadableStream<number>({
    pull(controller) {
      const next = values.next();
      if (next.done) controller.close();
      else controller.enqueue(next.value);
    }
  }, { highWaterMark: 0 });
}
```

O registro usa o leitor padrão do ambiente. Um fluxo bloqueado, um objeto que apenas imita `getReader` ou a ausência da API nativa gera `INVALID_ITERABLE`. A aplicação pode escolher o perfil de iterável assíncrono quando fornece essa interface. O SiteMath não faz essa troca por conta própria.

O fim natural libera o leitor. Saída antecipada, erro de item, excesso do limite, descarte e revogação solicitam o cancelamento e liberam a trava sem aguardar a conclusão externa. Se a fonte mantiver assinaturas ou recursos próprios, implemente `cancel()` e libere-os também no término natural e na falha da própria fonte. Uma falha de leitura gera `EXTENSION_FAILED`. Dados já entregues permanecem válidos. O leitor e o controlador não ficam acessíveis ao programa.

### Eventos e callbacks

O anfitrião pode converter uma fonte de eventos em um fluxo aprovado com `SiteMath.createEventStream`. No perfil anterior, exponha apenas `rows` e declare o retorno `ReadableStream<number>`. O exemplo usa um `EventTarget` privado do anfitrião. O formulário consome os valores com o mesmo `for...of`.

```ts
const source = new EventTarget();
function rows(): ReadableStream<number> {
  return SiteMath.createEventStream<number>(({ signal, next, close, fail }) => {
    source.addEventListener("sample", event => {
      const value: unknown = (event as CustomEvent).detail;
      if (typeof value === "number" && Number.isFinite(value)) next(value);
      else fail();
    }, { signal });
    source.addEventListener("end", close, { signal });
    source.addEventListener("failure", fail, { signal });
  }, 8);
}
```

Crie uma inscrição por chamada. O canal congelado entrega os callbacks `next`, `close`, `fail` e o sinal de cancelamento. Para outras APIs, ligue a remoção dos ouvintes ao evento `abort` desse sinal. O primeiro término desativa os callbacks e dispara o sinal. `close()` preserva a ordem dos itens na fila. `fail()`, uma exceção na inscrição ou uma promessa rejeitada antes do encerramento descartam a fila e produzem `EVENT_FAILED` no leitor. Resolver a promessa de inscrição não encerra a fonte. O produtor precisa sinalizar o fim.

O segundo argumento limita a fila a um inteiro de 1 a `MAX_ITERATIONS`, com padrão 1. A capacidade é independente do orçamento do laço. O leitor recebe `EVENT_OVERFLOW` se a fila encher e chegar outro item. A fonte aceita texto, booleano ou número finito. Valores fora desse conjunto produzem `INVALID_EVENT_ITEM`. No programa, uma falha de leitura segue a regra do perfil de fluxo. Um escalar que diverge da assinatura gera `INVALID_EXTENSION_RESULT`. A fonte não recebe o formulário, o escopo ou o programa.

### Métodos e propriedades do anfitrião

Para conectar um objeto, aprove cada membro separadamente. Este exemplo usa um catálogo que já oferece cotação e moeda. No build, passe o texto das declarações a `membersFromTypes` de `scripts/extension-manifest.ts`. Grave o resultado como JSON.

```ts
const manifest = membersFromTypes(`
  export declare const catalog: {
    quote(amount: number): Promise<number>;
    readonly currency: string;
    internal: unknown;
  };
`, {
  price: { owner: "catalog", member: "quote", kind: "method" },
  unit: { owner: "catalog", member: "currency", kind: "property" }
});
```

No navegador, o anfitrião fornece o manifesto e o objeto de confiança com os dois membros próprios. O método mantém seu receptor. A propriedade deve ser um dado escalar, mesmo quando o objeto muda. O registro confere seu tipo na descoberta e a cada leitura. Uma propriedade declarada com `get` ou um método herdado falha na descoberta. Ao substituir o catálogo ou a versão, troque a aprovação e monte novamente os blocos afetados.

```ts
const registry = SiteMath.createRegistry([{
  name: "rates", version: "1.0.0", ...manifest,
  load: () => ({ version: "1.0.0", functions: { catalog } })
}]);
SiteMath.mount(document, { registry });
```

O programa importa os nomes públicos. A leitura de `unit()` não aceita argumentos. O programa não recebe `catalog`, seus campos internos nem uma operação de escrita.

```sitemath
import required { price as quotePrice, unit } from "rates";
on.init(() => {
  notify.info(quotePrice(10));
  notify.info(unit());
});
```

A associação limita o que o programa pode pedir. Cabe ao anfitrião verificar o comportamento do código que aprova, inclusive permissões e efeitos do método. O extrator desse perfil aceita objetos declarados em constantes exportadas com tipo literal ou alias local, métodos com assinaturas escalares e propriedades obrigatórias `readonly`.

### Membros estáticos de classes

Passe a própria classe aprovada em `functions` no resultado de `load`. A seleção de métodos e propriedades estáticos usa categorias distintas das que selecionam membros de objetos. O exemplo começa com o contrato da classe do anfitrião.

```ts
const manifest = membersFromTypes(`
  export declare class Rates {
    static quote(amount: number): number;
    static readonly currency: string;
  }
`, {
  price: { owner: "Rates", member: "quote", kind: "staticMethod" },
  unit: { owner: "Rates", member: "currency", kind: "staticProperty" }
});
```

No exemplo anterior, substitua `functions: { catalog }` por `functions: { Rates }` e use este manifesto. As chamadas `quotePrice(10)` e `unit()` continuam iguais. O método recebe a classe como `this`. O extrator seleciona somente declarações públicas estáticas, incluindo sobrecargas. Uma propriedade precisa ser obrigatória e declarada `readonly`. O registro exige um membro de dados próprio, sem percorrer a herança ou ativar um acessor.

A aprovação não permite construir instâncias, usar o protótipo ou consultar metadados da função, como `name` e `length`. O anfitrião deve conferir a identidade da classe que oferece. Funções JavaScript que possuem os mesmos membros próprios podem satisfazer a verificação estrutural. Use um adaptador de objeto separado para operações de instância.

### Associação em JSON no build

O anfitrião escolhe quais exportações de um arquivo `.d.ts` serão públicas. O JSON identifica o arquivo pelo SHA-256 do texto UTF-8 exato, com as quebras de linha originais. Esse identificador detecta divergência. O anfitrião deve conferir a procedência das declarações e aprovar os símbolos antes de associar a implementação.

Depois de `npm run compile:tools`, execute este exemplo em Node na raiz do repositório.

```js
const { createHash } = require("node:crypto");
const { manifestFromJson } = require("./.tmp/tools/scripts/association.js");
const types = "export declare function above(x: number, y: number): boolean;";
const json = JSON.stringify({
  format: "sitemath/association/v1", name: "sensor", version: "1.0.0",
  typesSha256: createHash("sha256").update(types, "utf8").digest("hex"),
  expose: ["above"],
  operators: { above: { token: "@", precedence: 4, associativity: "left" } }
});
const manifest = manifestFromJson(types, json);
console.log(JSON.stringify(manifest));
```

O arquivo `schemas/association-v1.schema.json` descreve o formato. Combine `expose` para funções, `members` para membros aprovados e `events` para inscrições de eventos. Informe ao menos uma seleção e use nomes públicos distintos. Use os mesmos vínculos descritos nas seções anteriores. A chave pública de cada membro deve ser distinta das funções selecionadas. Só use `operators` com símbolos exportados pela seleção e assinaturas escalares binárias.

O build valida o schema com Ajv em modo estrito, recusa chaves repetidas mesmo com escapes, verifica a referência e extrai as assinaturas com Babel. Não há resolução de pacotes, arquivos de tipos externos ou URLs pelo manifesto. Redefinições de tipos, concessões de permissão e carregadores fornecidos pela associação são rejeitados. A saída contém dados serializáveis sem código executável. Depois da revisão pelo anfitrião, forneça o carregador separadamente em `SiteMath.createRegistry([{ ...manifest, load }])`. Os motores continuam conferindo versão, presença e tipos da implementação real. O validador e o extrator ficam no build.

### Fontes de eventos declaradas em TypeScript

Use `"events": ["rows"]` no JSON quando a biblioteca já declarar uma inscrição como a seguinte. O build extrai o tipo do item de `next`. O nome de cada parâmetro é livre e a ordem define sua função.

```ts
type Done = () => void;
export declare function rows(
  next: (item: number) => void,
  close: Done,
  fail: Done,
  signal: AbortSignal
): Promise<void>;
```

A inscrição também pode retornar `void`. A conclusão da promessa apenas confirma a instalação. A fonte chama `close()` para terminar ou `fail()` para comunicar uma falha. Se houver rejeição durante a instalação, o adaptador interrompe o fluxo. A fonte deve remover os ouvintes quando o sinal for abortado.

No anfitrião, faça a adaptação de uma fonte confiável já selecionada. Cada chamada de `rows()` no programa cria um fluxo independente. O exemplo usa uma fila de dois itens.

```ts
const registry = SiteMath.createRegistry([{
  ...manifest,
  load: () => ({
    version: source.version,
    functions: {
      rows: () => SiteMath.createEventStream<number>(
        ({ next, close, fail, signal }) => source.rows(next, close, fail, signal), 2
      )
    }
  })
}]);
```

Para este exemplo, use `name` igual a `feed`, a versão efetiva de `source` e o hash da declaração. A DSL recebe somente os itens. Um tipo incorreto gera `INVALID_EXTENSION_RESULT`. A falha da fonte gera `EXTENSION_FAILED`. Descarte ou revogação encerra a inscrição e impede novas entregas.

```ts
import required { rows } from "feed";
on.init(() => { for (const n of rows()) { notify.info(n); } });
```

O build rejeita sobrecargas da inscrição, parâmetros opcionais, tipos externos e colisões entre seleções. Não forneça a função de inscrição diretamente ao programa. Se a API tiver outro formato, o anfitrião pode continuar expondo um adaptador que declare o retorno `ReadableStream<T>`.

### Vínculo exato do adaptador

Para diferenciar dois adaptadores da mesma versão, inclua `"pinContract": true` na raiz do JSON antes de executar `manifestFromJson`. O build acrescenta `contractSha256` à aprovação. O valor identifica os bytes UTF-8 do JSON recebido, incluindo espaços, ordem das chaves e finais de linha. O JSON já contém o identificador conferido do arquivo de tipos. Distribua o mesmo arquivo nos dois builds.

No build do adaptador, grave o identificador do contrato para o qual ele foi preparado. Retorne esse valor em uma propriedade própria de dados chamada `contractSha256`, ao lado de `version` e `functions`. Se o carregador copiar o valor esperado da aprovação durante a descoberta, a comparação perde a utilidade. A origem do adaptador continua sob responsabilidade do anfitrião. O identificador não autentica o fornecedor nem concede acesso a recursos.

`inspectImports` mostra o identificador apenas para símbolos aprovados com essa opção. Se o identificador faltar, divergir, for herdado ou depender de um acessor, o registro marca a integração como `incompatible` antes de examinar as funções. Uma importação requerida falha com `DEPENDENCY_INCOMPATIBLE` antes de efeitos. Uma opcional pode seguir o caminho protegido de indisponibilidade. Use `registry.replace` com uma aprovação revisada para novas montagens. Omitir `pinContract` preserva a verificação anterior de versão e superfície.

O sinal recebido por `load` pertence ao registro. Use-o para interromper a operação e liberar recursos. Se a carga falhar ou a implementação for incompatível, o registro aborta esse sinal uma vez e mantém o estado `failed` ou `incompatible`. Outros blocos reutilizam o diagnóstico. Uma nova aprovação com `registry.replace` permite uma nova tentativa. Quando a carga tem sucesso, descartar um formulário preserva o sinal dos demais. A revogação ou substituição encerra a carga compartilhada.

### Requisitos e política do anfitrião

Use `requirements` quando for necessário verificar uma dependência interna, uma capacidade ou o alcance dos efeitos. O perfil vale para toda a integração selecionada. Mantenha aprovações separadas se as exposições precisarem de permissões diferentes. O formato anterior continua disponível para associações sem esses metadados.

| Campo | O que conferir antes da aprovação |
| --- | --- |
| `language` | Versão da gramática do §8, atualmente `0.1`. A versão npm do SiteMath segue outro calendário. |
| `dependencies` | Identidades lógicas distintas da própria integração e versões exatas em três componentes. Use `{}` se não houver requisitos internos relevantes. |
| `capabilities` | Lista sem repetições de `network`, `storage`, `dom` ou `worker`, conforme os recursos que o adaptador usa. Literais e operadores em Worker exigem `worker`. Uma lista vazia indica que nenhum deles é necessário. |
| `effects` | `none` para cálculo sem efeito externo, `read` para consulta externa e `write` se também puder alterar dados externos. |
| `state` | Maior duração do estado do adaptador. Use `none` sem estado, `call` durante uma chamada, `registry` para dados compartilhados até revogação ou troca e `persistent` se puderem sobreviver ao registro. |

Exemplo com uma tabela local. A declaração, a associação e a política estão em UTF-8 sem quebra de linha final. O texto da declaração é `export function fee(): number;`. A associação identifica o arquivo por seu conteúdo.

```json
{"format":"sitemath/association/v1","name":"rates","version":"1.0.0","typesSha256":"124242edaba632fbdaad85d7c1a91e25af9c43c382a082fb8b1249c9bf02f160","pinContract":true,"expose":["fee"],"requirements":{"language":"0.1","dependencies":{"tax-table":"2.0.1"},"capabilities":["storage"],"effects":"read","state":"registry"}}
```

A política abaixo pertence ao anfitrião. Confira as versões realmente instaladas, a origem do código, a mutabilidade, o descarte e as permissões da fonte. Depois de revisar a associação, fixe o SHA-256 de seus bytes. Mantenha o arquivo de política em uma origem sob seu controle. Gerar uma aprovação automaticamente a partir da entrada recebida eliminaria essa verificação.

```json
{"format":"sitemath/host/v1","contractSha256":"6102950625869fe87602e278d40ad2fef82c12ce428a2ff1f8f56a4cd1df3fac","allow":["storage"],"dependencies":{"tax-table":"2.0.1"}}
```

Após `npm run compile:tools`, use `manifestFromJson(types, json, hostJson)` em `.tmp/tools/scripts/association.js`. Os argumentos são os três textos na ordem acima. O schema da política está em `#/$defs/host` de `schemas/association-v1.schema.json`. O perfil exige `pinContract` e rejeita política ausente, chaves repetidas, versões divergentes e permissões em falta ou em excesso. A ordem de `allow` é livre. O digest vincula também efeitos, estado, símbolos e hash dos tipos. Qualquer alteração no texto da associação exige nova revisão.

A saída contém apenas o contrato de execução e seu identificador. O carregador confiável deve devolver a implementação com o identificador do adaptador que preparou. A DSL continua sem acesso direto à tabela. O build não lê pacotes nem confirma sozinho quais versões estão instaladas. A política documenta e verifica a decisão do anfitrião, que continua responsável por limitar o código externo, encerrar recursos pelo sinal de cancelamento e invalidar o registro ao trocar a aprovação. Revogar um vínculo não apaga dados persistentes nem desfaz efeitos concluídos.

### Entradas opcionais e anuláveis

O modo padrão exige parâmetros escalares obrigatórios. Use `"scalarInputs": true` na associação JSON para selecionar as chamadas que o programa pode fazer a funções e métodos com entradas opcionais ou anuláveis. O extrator continua lendo os tipos do `.d.ts`.

```ts
type Amount = number | null;
export declare function quote(n: Amount, label?: string, round?: boolean): Promise<string>;
```

Com `"expose": ["quote"]`, o build gera três assinaturas. O primeiro argumento continua obrigatório. A ausência só é permitida à direita e os argumentos omitidos não são preenchidos. Por exemplo, o adaptador recebe três argumentos na última chamada, inclusive o valor falso.

```ts
import required { quote as q } from "rates";
on.init(() => {
  notify.info(q(0));
  notify.info(q(3, ""));
  notify.info(q(5, "a", false));
});
```

O registro rejeita `q()` e `q(5, true)` antes de invocar a implementação. A DSL envia somente escalares. Uma entrada `n: number | undefined` requer um número, enquanto `n?: number` permite omissão. O modo aceita aliases locais com um único escalar e alternativas nulas ou indefinidas. Tipos como `number | string`, retornos anuláveis, sinais opcionais e inscrições com parâmetros opcionais continuam fora do perfil. Adapte o resultado no anfitrião se a biblioteca puder devolver um valor nulo.

O limite de 64 aridades por declaração admite no máximo 63 parâmetros opcionais consecutivos. Uma colisão com outra assinatura é recusada. Operadores e literais conservam as restrições de aridade dos seus perfis. Na API de build, o terceiro argumento `true` de `signaturesFromTypes` ou `membersFromTypes` seleciona a mesma regra.

### Extração das assinaturas

No build deste repositório, use `signaturesFromTypes` de `scripts/extension-manifest.ts` com o texto de um arquivo `.d.ts` e a lista de funções públicas permitidas. O resultado preenche `functions` na aprovação. Ele aceita declarações exportadas diretamente e listas de funções locais, resolve aliases escalares locais e preserva sobrecargas distinguíveis. Por exemplo, com `declare function calculate(n: number): number; export { calculate as rate };`, selecione `rate`. O nome local `calculate` continua privado. Listas exclusivas de tipos, exportação padrão e reexportações de módulos externos não concedem acesso. Nomes públicos com origens conflitantes geram `AMBIGUOUS_EXPORT`. O analisador Babel fica nas ferramentas. O extrator reconhece retornos diretos `Promise<T>`, `Iterable<T>`, `AsyncIterable<T>` e `ReadableStream<T>` com item escalar compatível quando os nomes desses tipos não foram redefinidos localmente. Outros genéricos, tipos externos e objetos ficam fora desse perfil. Para parâmetros opcionais, use o modo de entradas descrito acima.

Uma constante pode declarar uma função ou um conjunto de assinaturas de chamada. O extrator segue aliases locais também no retorno, inclusive para promessas e iteráveis. Com estas declarações, selecione apenas `rate` e forneça a implementação pelo registro do anfitrião.

```ts
type Amount = number;
type Pending = Promise<Amount>;
type Calculate = (amount: Amount) => Pending;
export declare const rate: Calculate;
```

O resultado descreve um argumento numérico e um retorno numérico assíncrono. Nenhuma chamada ocorre durante a extração. Variáveis mutáveis, construtores e tipos que misturam chamadas e propriedades ficam fora desse perfil. Um alias não habilita tipos importados nem contorna a verificação dos nomes dos protocolos.

## Conformidade de bibliotecas externas

Use a [norma SM-IC-1](../DSL-INTEGRATION-COMPLIANCE.md) e o [schema da declaração](../schemas/compliance-v1.schema.json). A referência separa [biblioteca](../examples/integration/sensor.mjs), [adaptador](../examples/integration/adapter.mjs) e [Worker](../examples/integration/unit.mjs). O pacote da biblioteca de referência funciona sem SiteMath. Somente o anfitrião inclui a camada de integração.

No checkout da versão que pretende testar, com as dependências de desenvolvimento instaladas, execute `npm run compile:tools`. O verificador local aceita os caminhos dos tipos, da associação, da declaração e, quando exigida, da política nessa ordem. A partir da raiz, execute o seguinte comando com seus arquivos.

```sh
node .tmp/tools/scripts/compliance.js sensor.d.ts full.json report.json host.json
```

O [relatório de referência](../examples/integration/report.json) registra duas verificações na base 0.0.20. Para testar outra versão, crie uma nova declaração para essa versão e renove as evidências. O exemplo a seguir executa a conferência preliminar dos metadados na versão local sem editar o registro de origem. O estado continua pendente de revalidação.

```js
const fs = require("node:fs");
const read = name => fs.readFileSync("examples/integration/" + name, "utf8");
const { reviewIntegration } = require("./.tmp/tools/scripts/compliance.js");
const report = JSON.parse(read("report.json"));
report.siteMath = require("./package.json").version;
report.tests = ["C05 · conferência de metadados em andamento"];
const result = reviewIntegration(read("sensor.d.ts"), read("full.json"), JSON.stringify(report), read("host.json"));
console.log(result.manifest.name, result.verdict);
```

O verificador falha se identidade lógica, versão da integração ou checkout divergirem, ou se faltarem perfis das assinaturas, símbolos ou permissões declaradas. Para declarar apenas tipos, use exclusivamente a modalidade build. Para uma chamada sem qualificador inclua global. Uma declaração de conformidade completa exige todas as classes de perfil e nenhuma limitação ou desvio. A saída identifica o veredito informado pelo autor. Cabe à revisão comprovar origem, versão real da biblioteca, adequação dos adaptadores e resultado dos testes.

Use `npm run build` e `node --test .tmp/tools/tests/compliance.test.js` para a referência local. A suíte `npm run check:all` também monta os dois programas da norma em navegador com JS e WASM. Verifica os resultados, a guarda de uma biblioteca ausente, o erro de unidade inválida antes de efeitos, a reutilização de uma única carga e o cancelamento na revogação. A matriz completa de regressões inclui as demais provas de contrato de extensões. Execute a suíte própria da biblioteca sem a integração para completar o relatório.

Consulte os comentários de API gerados de `src/sitemath.ts`, o [guia de uso](usage.md) e o [RCF](../RCF.md).
