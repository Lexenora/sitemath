# SiteMath

[Português (Brasil)](../README.md) · [English (US)](README.en-US.md) · **Español**

[![SiteMath CI](https://github.com/Lexenora/sitemath/actions/workflows/pages.yml/badge.svg?branch=dev)](https://github.com/Lexenora/sitemath/actions/workflows/pages.yml?query=branch%3Adev)

SiteMath es una biblioteca TypeScript para crear formularios y cálculos en el navegador. El gestor de contenidos puede detectar bloques válidos durante la compilación y cargar el entorno de ejecución solo en las páginas que lo necesitan. El contenido sigue siendo legible incluso si el entorno falla.

El [RCF](RCF.es.md) define el contrato del lenguaje. [AGENTS.md](../AGENTS.md) rige la operación de la IA y [handoff.md](../handoff.md) resume el trabajo en curso. El paquete UMD/CommonJS incorpora los módulos de producción necesarios.

SiteMath analiza el lenguaje de formularios. DSLens interpreta los selectores de datos y FormulaKit proporciona los cálculos. Consulte el §19 para los requisitos de distribución de ambos motores.

## Primeros pasos

Incluya `dist/sitemath.js` y declare un bloque con lenguaje exacto `sitemath` en Markdown, o un elemento HTML `script[type="text/x-sitemath"]`. El entorno de ejecución se inicia con `SiteMath.mount(document)`.

```sitemath
field nome: text = { label: "Nome", placeholder: "Informe o nome" };
field aceite: checkbox = { label: "Aceito os termos", required: true };
on.change([nome], () => { if (nome != "") { notify.info(nome); } });
```

### Publicar solo el formulario

Instale con `npm install @jeancarloem/sitemath`. Copie `node_modules/@jeancarloem/sitemath/dist/sitemath.js` en `dist/sitemath.js` junto a `index.html`. Guarde este ejemplo en el cuerpo de la página. Al abrirla aparece 12. Cambie la cantidad a 4 y salga del campo para obtener 48. En la [demo](https://sitemath.jcem.pro/#play), pegue solo las líneas del segundo elemento script.

```html
<script src="dist/sitemath.js"></script>
<script id="order" type="text/x-sitemath">
field quantidade: number = { label: "Quantidade", value: 1, min: 1 };
field total: number = { label: "Total", readonly: true };
on.init(() => { total = quantidade * 12; });
on.change([quantidade], () => { total = quantidade * 12; });
</script>
<script>SiteMath.mount(document);</script>
```

### ¿Cuándo debe ver el lector el programa?

**Solo la aplicación.** El navegador trata el bloque `text/x-sitemath` como datos. El montaje inserta un formulario después del bloque en el cuerpo de la página. No aparece ningún editor ni botón de código. Un bloque Markdown representado como `pre` muestra el texto. El detector de compilación solo identifica bloques. Para ejecutar sin mostrar el programa, el generador de la página debe emitir el bloque HTML anterior en lugar del listado.

**Aplicación con código opcional.** Añada el siguiente fragmento después del ejemplo. El elemento HTML `details` comienza cerrado. Con `open` comienza abierto. La copia mediante `textContent` muestra el programa literalmente desde la misma fuente sin duplicar la fórmula.

```html
<details>
  <summary>Ver código</summary>
  <pre><code id="source"></code></pre>
</details>
<script>
  document.getElementById("source").textContent =
    document.getElementById("order").textContent.trim();
</script>
```

**Límite de privacidad.** El código entregado al navegador sigue accesible en el HTML o las herramientas de desarrollo. Ni `hidden`, CSS, la minificación o WebAssembly garantizan el secreto. No existe una opción `showCode` en `configure`. Para proteger una regla de negocio o clave, ejecute esa parte en un servidor controlado por el autor y envíe solo los datos necesarios a la página.

## Lenguaje y API

Los tipos disponibles son `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` y `hidden`. Los campos visibles requieren `label`. Use `placeholder` solo en campos de texto. La ayuda accesible `tip` complementa la etiqueta y el mensaje de error.

La sintaxis se parece a TypeScript. Use `on.init`, `on.change`, `on.submit` y `on.error`, condiciones, `for` al estilo de C++ y `for...of limit()`. El lenguaje impide JavaScript arbitrario, `eval`, la conexión a la red y el acceso libre al DOM. Cada instancia pone en cola las acciones. El límite predeterminado de 500 iteraciones detiene solo la acción que lo excede y emite un diagnóstico estructurado.

### ¿Qué se admite en el bloque?

SiteMath usa llaves, expresiones, comentarios `//` y manejadores de eventos con flecha familiares para quien lee TypeScript. El navegador entrega el texto al analizador de SiteMath. No hay compilador TypeScript, tipos genéricos, clases, funciones libres, módulos por URL ni acceso directo a `window`, `fetch` o `document`. El JavaScript de la página queda fuera del bloque.

En `field nome: tipo = { ... };`, el tipo selecciona el control del formulario. Las opciones son literales. Coloque los cálculos en los eventos. `if` y `else` requieren llaves. `return;` termina la acción. `=`, `+=` y `-=` modifican un destino permitido. `let` y `const` aparecen en los bucles siguientes. Los operadores de actualización `++` y `--` se usan en el paso del primer bucle.

```sitemath
field total: number = { label: "Total", value: 0, readonly: true };
on.init(() => {
  for (let i: number = 0; i < 2; i++) { total += 2; }
  for (const item of limit([5, 8, 13], 2)) { total += item; }
  if (total > 10) { notify.success(total); } else { notify.info(total); }
});
```

El resultado es 17. El primer bucle suma 2 dos veces. El segundo usa solo 5 y 8. `limit` recorta la colección antes de iterar. Los paréntesis agrupan expresiones. `!` niega, `&&` y `||` usan cortocircuito. Las comparaciones `<`, `<=`, `>` y `>=` convierten a número. `==` y `!=` comparan sin conversión, por lo que `"7" == 7` es falso. La grafía `===` no se admite.

### Operaciones y procedencia

SiteMath llama a [FormulaKit 0.1.0](https://github.com/Lexenora/FormulaKit/blob/v0.1.0/README.md#escopos-e-níveis) en el dominio numérico compatible para `+`, `-`, `*`, `/`, `%`, `min`, `max` y `sum`. Con texto, `+` concatena. El resto conserva el signo del dividendo. `min(9, 2, 5)` da 2 y `max(9, 2, 5)` da 9. Pase valores separados para los extremos y una colección para `sum([9, 2, 5])`, que da 16. Una colección que supera el presupuesto falla en vez de devolver una suma parcial.

`select(dados, caminho)` usa los [selectores de DSLens 0.1.1](https://github.com/Lexenora/DSLens/blob/v0.1.1/README.md#seletores-estruturais). Exige exactamente un objeto o array y una ruta de texto. `select({items: [{price: 7}]}, ".items[0].price")` devuelve `"7"`. Sin coincidencia devuelve `null`. Multiplicar el resultado por 2 da 14. Sumar 2 directamente da `"72"`.

`limit(colecao, n)` pertenece a SiteMath y respeta también el presupuesto de la acción. `price(valor)` depende de la página. `notify.info`, `notify.success`, `notify.debug` y `notify.error` reciben un mensaje y lo convierten en texto. `notify.error` indica un nivel de mensaje sin lanzar una excepción. Las demás API de las bibliotecas no quedan disponibles automáticamente.

### Configurar el montaje

Sustituya la última llamada de montaje del ejemplo por el código siguiente dentro del script JavaScript. Volver a llamar a `mount` crea otro formulario por bloque. `configure(options, sources)` devuelve un objeto congelado en el primer nivel. La llamada por sí sola deja intacta la página. Ambos argumentos son opcionales.

```js
const options = SiteMath.configure({
  maxIterations: 500,
  onNotify: ({ level, message }) => console.info(level, message)
});
SiteMath.mount(document, options);
```

| Entrada de `options` | Si se omite | Efecto práctico |
| --- | --- | --- |
| `maxIterations` | `500` | Entero de 1 a 1000000. Los bucles anidados de la acción comparten el presupuesto. Superarlo produce `ITERATION_LIMIT`. |
| `onNotify` | `null` | Función que recibe `{ level, message }` en cada notificación. Sin ella, el formulario sigue emitiendo `sitemath:notify`. No aparece un aviso visual automáticamente. |
| `price` | `null` | Función del anfitrión. La llamada `price("A")` pasa el argumento al resolvedor. Ejecutarla sin resolvedor produce `PRICE_RESOLVER_MISSING`. No hay servicio de precios integrado. |
| `registry` | `null` | Registro creado por `SiteMath.createRegistry(approvals)` para extensiones aprobadas. Sin registro, una importación obligatoria no consigue cargar la biblioteca. |

Solo el presupuesto consulta `sources`. Se usa el primer valor definido en este orden `options.maxIterations` → `sources.exported.maxIterations` → `sources.file.sitemath.runtime.defaultMaxIterations` → 500. El anfitrión aporta el JSON ya cargado. Un valor inválido como `0` produce `INVALID_ITERATION_LIMIT` sin probar la siguiente fuente. Una función inválida produce `INVALID_CALLBACK` y un registro inválido produce `INVALID_REGISTRY`.

Por ejemplo, para incluir un precio fijo por producto sin red, añada `price: id => id === "A" ? 12 : 0` a las opciones y cambie `12` por `price("A")` en ambas fórmulas. Para ver el total en la consola, añada `notify.info(total);` después de la asignación en cada evento.

## Integración en la compilación

La [norma de integración de bibliotecas](../DSL-INTEGRATION-COMPLIANCE.md) rige la exposición de API, adaptadores y extensiones externas. Consulte los perfiles, modelos y pruebas antes de integrar.

Para la integración en la compilación, `require("@jeancarloem/sitemath").createNodeAdapter()` expone los detectores Markdown y HTML sin ejecutar el script encontrado. El paquete incluye `dist/sitemath.d.ts` para consumo tipado. El CMS proporciona `markdown` e `includeRuntime`.

```js
const adapter = require("@jeancarloem/sitemath").createNodeAdapter();
const result = adapter.detectMarkdown(markdown);
if (result.valid > 0) includeRuntime();
```

## Desarrollo local

Use Node.js 24 o superior e instale las dependencias con `npm ci`. La compilación usa TypeScript estricto y Rust 1.91.1 con el destino `wasm32-unknown-unknown`. Para preparar el compilador con rustup, use `rustup target add wasm32-unknown-unknown`.

Ejecute `npm run check:all` para validar el producto, el paquete, los seis entornos y el sitio. La prueba visual requiere Chrome en Windows o Chromium de Playwright en otros sistemas. Use `npm run site:preview` para abrir el editor y seguir la suite local. La versión pública enlaza a las ejecuciones de CI.

- `npm run build`
- `npm test`
- `npm run check`
- `npm run dev`
- `npm run test:targets:web`
- `npm run test:targets:jekyll`
- `npm run test:targets`
- `npm run validate:package`
- `npm run agent:setup`
- `npm run update:agents -- check` comprueba la versión de la gobernanza. `npm run update:agents` aplica la actualización y publica el commit en la rama actual.
- `npm run agent:doctor`
- `npm run agent:handoff`
- `npm run agent:status`

Para la versión de ejemplo 0.0.2, ejecute `npm run release:asset -- 0.0.2` para generar el tarball local y después `npm run release -- 0.0.2 --dry-run` para verificar la selección sin publicar. La compilación conserva los adjuntos en `dist/releases` y los excluye del paquete. Antes de publicar, valide los §§19 y 23 y el vínculo OIDC del flujo con el repositorio efectivo.

El desarrollo se realiza en `dev`. El comando de lanzamiento crea el único activador predeterminado `release`. El flujo de trabajo valida, publica el tarball en NPM y solo después crea la GitHub Release. Los lanzamientos automatizados usan Trusted Publishing con OIDC sin `NPM_TOKEN`. Un responsable autenticado publica el primer paquete localmente con `npm publish --access public`. npm puede abrir el navegador para completar la autenticación por clave pública. El manifiesto fija el registro NPM público y el acceso `public`. Después del éxito confirmado en el registro, el paquete se vincula al repositorio y al flujo de trabajo `release.yml` en NPM.

## Matriz de desarrollo

Los casos de prueba de `tests/targets/` verifican el artefacto `dist/sitemath.js` en HTML estático, Vite JavaScript, Vite TypeScript, Vite React, Vite Preact y Jekyll con Markdown. Cada entorno tiene una página que declara SiteMath y una página de control sin declaración. Vite, TypeScript, React, Preact y sus complementos quedan en `devDependencies`. Jekyll y las gemas compatibles con Ruby local quedan solo en el `Gemfile` del caso de prueba.

## Compatibilidad del navegador

El paquete resuelve la consulta Browserslist `baseline widely available with downstream` en cada compilación y usa ES2022 como mínimo sintáctico, sin polyfills automáticos. La política corresponde a la ventana de 30 meses de recursos interoperables de la Baseline Web Platform.

## Documentación pública

El portugués de Brasil es el idioma principal. Solo el README y el RCF requieren versiones en los tres idiomas. GitHub Pages se abre en inglés de Estados Unidos. Use los enlaces de idioma de la parte superior para cambiar de versión. La gobernanza sigue en portugués.

Con cada adición, modificación o eliminación, actualice las tres versiones y compruebe los pasajes relacionados del otro documento. Revise el significado, las reglas, los ejemplos y los enlaces antes de ejecutar `npm run docs:sync` para registrar la revisión y generar `docs/index.html` y las demás páginas. Ejecute `npm run docs:check` para verificar la paridad. El flujo `pages.yml` valida `dev` y `main`. Solo `main` publica el sitio, la demo y el portal en conjunto. El archivo `dist/sitemath.manifest.json` identifica las dependencias por origen, versión, licencia e integridad SHA-512. El hook de preparación del lanzamiento comprueba `field`, `on.init` e `import` con el analizador oficial antes de crear el paquete.

[Repositorio GitHub](https://github.com/Lexenora/sitemath) · [JeanCarloEM](https://jeancarloem.com) · [Paquete NPM](https://www.npmjs.com/package/@jeancarloem/sitemath) · [MPL-2.0](https://www.mozilla.org/MPL/2.0/)
