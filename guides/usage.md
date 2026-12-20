# Uso · cálculo em um formulário

Use uma página com o bundle do projeto e um bloco do tipo `text/x-sitemath`. Monte os formulários após carregar o documento com `SiteMath.mount(document)`. No editor da demo, basta colar o conteúdo do bloco.

```sitemath
field units: number = { label: "Unidades", value: 3 };
field total: number = { label: "Total", readonly: true };
on.init(() => { total = units * 12; notify.info(total); });
on.change([units], () => { total = units * 12; notify.info(total); });
```

O total inicial é 36. Alterar a quantidade para 4 produz 48. O modo de diagnóstico da demo mostra os erros e a posição de origem quando disponível.

Consulte [a referência técnica](technical.md) e o [contrato](../RCF.md).
