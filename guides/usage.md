# Uso · cálculo em um formulário

Para experimentar sem instalar, abra a [demo](https://sitemath.jcem.pro/#play), cole o conteúdo de um exemplo no editor e escolha **Run**. Execute um exemplo por vez. Para publicar na própria página, siga a [instalação em HTML](../README.md). Use uma página com o bundle do projeto e um bloco do tipo `text/x-sitemath`. Monte os formulários após carregar o documento com `SiteMath.mount(document)`.

## Primeiro cálculo

```sitemath
field units: number = { label: "Unidades", value: 3 };
field total: number = { label: "Total", readonly: true };
on.init(() => { total = units * 12; notify.info(total); });
on.change([units], () => { total = units * 12; notify.info(total); });
```

O total inicial é 36. Alterar a quantidade para 4 produz 48. O modo de diagnóstico da demo mostra os erros e a posição de origem quando disponível.

O primeiro campo guarda a quantidade. O segundo mostra o resultado. `on.init` faz a conta ao abrir, inclusive antes da primeira edição. `on.change([units], ...)` repete a conta quando a mudança é confirmada, por exemplo ao sair do campo. Sem a primeira ação, o total começa vazio. Sem a segunda, o total inicial fica desatualizado.

## Mostrar só o aplicativo ou também o programa

Na página publicada, o bloco `script` com `type="text/x-sitemath"` guarda dados. O navegador exibe o formulário criado por `mount`. Para mostrar apenas o aplicativo, basta omitir o editor e a listagem do código. Uma cerca Markdown exibida como texto não cria o formulário. O gerador da página precisa produzir o elemento `script`.

Para oferecer o código a quem quiser ler, identifique o bloco com `id="order"` e use o exemplo **Ver código** da [página de instalação](../README.md). Ele copia a fonte como texto para uma seção HTML `details`. O atributo `open` deixa a seção aberta de início. Esse controle pertence ao HTML da página. A opção `showCode` não existe no SiteMath.

**Visibilidade e sigilo são decisões diferentes.** A inspeção do HTML revela o programa mesmo com a seção fechada ou ausente. Um campo `hidden` também pode ser lido e alterado. Mantenha chaves e regras confidenciais no servidor e valide ali os valores usados em pedidos ou cobranças.

## Como declarar um campo

Cada declaração segue `field identificador: tipo = { opções };`. O identificador é um nome sem aspas, único no bloco. É o nome usado nas fórmulas. O rótulo é o texto lido pela pessoa. Uma mudança de `label` não exige reescrever o cálculo. Use valores literais nas opções e faça as contas dentro dos eventos. O objeto de opções e o ponto e vírgula são obrigatórios, mesmo em `field taxa: hidden = {};`.

### Escolha do controle

| Tipo | Para que serve | Valor e comportamento |
| --- | --- | --- |
| `text` | Nome ou código com zeros à esquerda | Texto de uma linha. `"001"` mantém os zeros. |
| `textarea` | Observações | Texto com várias linhas. |
| `number` | Quantidade ou total | Prefira um valor inicial numérico. Ao confirmar uma edição, o controle vazio é lido como 0. |
| `checkbox` | Aceitar ou recusar uma opção | Booleano. Use `false` sem aspas para começar desmarcado. |
| `select` | Seleção de uma opção | Mostra o rótulo e devolve o valor textual após a escolha. |
| `radio` | Escolha única | Nesta versão também cria uma lista HTML `select`. Não desenha um grupo de botões. |
| `date` | Data de entrega | Valor textual no formato `AAAA-MM-DD`. O navegador controla a apresentação local. |
| `hidden` | Dado auxiliar sem controle visível | Dispensa rótulo. O valor continua disponível ao programa e no HTML. |

### Opções obrigatórias e opcionais

| Opção | Quando usar | O que acontece ao omitir |
| --- | --- | --- |
| `label` | Texto obrigatório em todos os campos visíveis. Descreva a unidade, por exemplo “Peso em kg”. | Um campo visível sem rótulo gera `MISSING_FIELD_LABEL`. Em `hidden` o rótulo não é exibido. |
| `value` | Opcional. Valor inicial, como `3`, `true` ou `"normal"`. | `false` para checkbox e texto vazio para os demais, inclusive number antes da edição. `null` também usa esse padrão. |
| `tip` | Texto opcional de ajuda associado ao controle visível por `aria-describedby`. | Sem dica complementar. |
| `placeholder` | Exemplo de preenchimento opcional, só em text ou textarea. | Sem exemplo dentro do campo. Em outro tipo, gera `INVALID_PLACEHOLDER`. |
| `options` | Lista de objetos com `label` visível e `value` para o cálculo, usada por select e radio. Defina o valor inicial igual ao de uma opção. | A lista fica vazia. Se o valor inicial não corresponder a nenhuma opção, não conte com a primeira selecionada. |
| `required` | `true` marca o controle como obrigatório no HTML. | Padrão `false`. Não há verificação automática da regra de negócio. |
| `readonly` | `true` impede digitação em text, textarea, number e date. A fórmula continua podendo escrever. | Padrão `false`. Não bloqueia checkbox nem listas de escolha. |
| `min` e `max` | Limites opcionais em number e date. Use números para quantidades e datas no formato do controle. | Sem limites declarados. Valores fora da faixa não são corrigidos pelo cálculo. |

O formulário é montado com `noValidate` ativo. Os atributos HTML ajudam a preencher os campos. Para rejeitar um pedido inválido, confira as condições no evento antes de calcular ou confirmar. O exemplo seguinte usa `return;` para interromper a ação.

## Exemplo de pedido com frete

Dois itens a 15 cada, entrega normal gratuita e embalagem opcional de 4. A entrega expressa acrescenta 8. O campo oculto contém o preço usado pela fórmula.

```sitemath
field items: number = { label: "Itens", value: 2, min: 1, max: 10, required: true, tip: "De 1 a 10" };
field unitCost: hidden = { value: 15 };
field delivery: select = {
  label: "Entrega", value: "normal",
  options: [
    { label: "Normal", value: "normal" },
    { label: "Expressa", value: "express" }
  ]
};
field gift: checkbox = { label: "Embalagem", value: false };
field amount: number = { label: "A pagar", readonly: true };
field statusText: text = { label: "Situação", readonly: true };
on.init(() => { amount = items * unitCost; statusText = "Pronto"; });
on.change([items, delivery, gift], () => {
  if (items < 1 || items > 10 || items % 1 != 0) {
    amount = 0;
    statusText = "Informe de 1 a 10 itens inteiros";
    return;
  }
  amount = items * unitCost;
  if (delivery == "express") { amount += 8; }
  if (gift) { amount += 4; }
  statusText = "Pronto";
  notify.info(amount);
});
```

O total começa em 30. Selecione Expressa para ver 38. Marque Embalagem para ver 42. Com a quantidade 11 o total volta a 0 e aparece uma instrução. Corrija para 3 e saia do campo. Com ambas as opções mantidas, o total passa a 57. O cálculo recomeça pelo subtotal para evitar cobrar o mesmo adicional duas vezes.

### Escolhas, datas e texto livre

```sitemath
field name: text = { label: "Nome", placeholder: "Ana" };
field note: textarea = { label: "Observações", placeholder: "Referência de entrega" };
field day: date = { label: "Data", value: "2027-05-10", min: "2027-05-01", max: "2027-05-31" };
field shift: radio = {
  label: "Turno", value: "am",
  options: [{ label: "Manhã", value: "am" }, { label: "Tarde", value: "pm" }]
};
field summary: text = { label: "Resumo", readonly: true };
on.change([name, day, shift], () => { summary = name + " / " + day + " / " + shift; });
```

Digite Ana, confirme a edição e escolha Tarde. O resumo passa a `Ana / 2027-05-10 / pm`. O texto de exemplo não preenche o nome por conta própria. Como `note` ficou fora da lista de dependências, editar as observações não refaz o resumo. Para reagir a qualquer controle, use `on.change([], () => { ... });`.

## Diagnóstico rápido

| Sintoma | Conferência |
| --- | --- |
| O programa aparece como texto | Verifique se o HTML final contém uma listagem `pre` em vez do bloco executável. |
| O formulário não aparece | Confira o caminho de `sitemath.js`, o atributo `type`, a ordem de montagem e os erros no script. |
| Um campo se repete | Nomes duplicados no programa geram `DUPLICATE_FIELD`. Formulários duplicados na página indicam que vale conferir quantas vezes `mount` foi chamado. |
| A conta concatena texto | `"7" + 2` resulta em `"72"`. Use number para quantidades e compare valores de listas como texto. |
| O programa não executa no editor | Cole apenas o programa, sem as cercas Markdown nem as tags HTML. Ative **Diagnostics** para localizar a falha. |

Consulte [a referência técnica](technical.md) e o [contrato](../RCF.md).
