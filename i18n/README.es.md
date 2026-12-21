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

En HTML, este formulario vuelve a calcular el total cuando cambia la cantidad.

```html
<script src="dist/sitemath.js"></script>
<script type="text/x-sitemath">
field quantidade: number = { label: "Quantidade", value: 1, min: 1 };
field total: number = { label: "Total", readonly: true };
on.change([quantidade], () => { total = quantidade * 12; });
</script>
<script>SiteMath.mount(document);</script>
```

## Lenguaje y API

Los tipos disponibles son `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` y `hidden`. Los campos visibles requieren `label`. Use `placeholder` solo en campos de texto. La ayuda accesible `tip` complementa la etiqueta y el mensaje de error.

La sintaxis se parece a TypeScript. Use `on.init`, `on.change`, `on.submit` y `on.error`, condiciones, `for` al estilo de C++ y `for...of limit()`. El lenguaje impide JavaScript arbitrario, `eval`, la conexión a la red y el acceso libre al DOM. Cada instancia pone en cola las acciones. El límite predeterminado de 500 iteraciones detiene solo la acción que lo excede y emite un diagnóstico estructurado.

```js
SiteMath.configure({
  maxIterations: 500,
  onNotify: ({ level, message }) => console.info(level, message)
});
```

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
