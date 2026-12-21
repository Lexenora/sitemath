# RCF — SiteMath

[Português (Brasil)](../RCF.md) · [English (US)](RCF.en-US.md) · **Español**

[README](README.es.md) · [Norma de integración de bibliotecas](../DSL-INTEGRATION-COMPLIANCE.md) · Revisar la norma ante cada cambio de extensibilidad, integración o contrato asociado.

## 1. Alcance y precedencia

Este RCF define el producto SiteMath. `AGENTS.md` define el proceso de la IA. SiteMath es un lenguaje declarativo que se integra en contenido gestionado, con un entorno de ejecución obligatorio en el navegador y detección opcional durante la compilación. Existen el código, la sintaxis y el adaptador de Node de la versión v0.1. No se deben inferir extensiones semánticas sin documentar. [4de1724]

## 2. Ejecución en el cliente

Todo script de SiteMath DEBE ejecutarse en el cliente. El documento base DEBE seguir siendo utilizable si falla el entorno de ejecución. Los elementos declarados deben tener una estructura HTML accesible. El procesamiento asíncrono DEBE evitar bloquear la interfaz. Se PUEDE usar un Worker para cálculos sin DOM, con resultados ordenados y posibilidad de cancelación. El entorno DEBE exponer activadores del ciclo de vida, eventos declarados, notificaciones y acceso de lectura a los campos declarados. [4de1724]

## 3. Campos

Cada campo DEBE declarar un identificador estable y un tipo. Los tipos reconocidos inicialmente incluyen `checkbox`, `radio`, `text`, `number`, `textarea`, `select`, `date` y `hidden`. Un tipo desconocido DEBE producir un error con diagnóstico, sin conversión silenciosa. La especificación futura debe definir valores predeterminados, validación, máscaras, accesibilidad y el vínculo entre campo y script sin duplicar la estructura visual del anfitrión. [4de1724]

## 4. Seguridad y límites

Cada ejecución DEBE tener un límite de iteraciones. El valor predeterminado es `500` por ejecución. La configuración explícita de la API tiene prioridad sobre la variable exportada, seguida del archivo de configuración y el valor predeterminado. Un valor no válido, cero, negativo o superior al máximo seguro declarado DEBE provocar un fallo previsible. El límite debe abarcar bucles anidados y varios bloques en el mismo artículo, con un contador independiente por ejecución y un diagnóstico que permita corregir el exceso. [4de1724]

## 5. Identificación y detección

El identificador canónico del lenguaje es `jcem.pro/sitemath`. El nombre `sitemath` es solo un alias explícito. Markdown DEBE usar un bloque delimitado con el lenguaje exacto `sitemath`. HTML DEBE usar `script[type="text/x-sitemath"]`. El manifiesto usa la clave `sitemath`. Los detectores DEBEN reconocer únicamente estos identificadores exactos y candidatos estructuralmente válidos, evitando falsos positivos en texto ordinario, ejemplos escapados y código de otros lenguajes. [4de1724]

## 6. Manifiesto y adaptadores de compilación

`package.json.sitemath` DEBE declarar el esquema, los identificadores, la estrategia de detección, los requisitos del entorno de ejecución y los adaptadores. La biblioteca PUEDE ofrecer adaptadores intercambiables para gestores de contenido. Cada adaptador DEBE declarar un entorno de compilación compatible, función de detección, entradas, salida, versión del contrato y comportamiento seguro ante fallos. El servidor DEBE poder evaluar el detector antes de incluir la biblioteca e incluirla solo en páginas con bloques SiteMath válidos. NO SE DEBE seleccionar un adaptador incompatible con el entorno de ejecución del gestor. [4de1724]

## 7. Calidad y trazabilidad

La implementación DEBE ser modular, accesible, comprobable y sin dependencias innecesarias. El código fuente del producto DEBE usar TypeScript puro con `strict` activo y TSDoc/JSDoc en cada API pública, tipo exportado, error público, adaptador y función del ciclo de vida. La compilación y la ejecución DEBEN validar los mismos marcadores canónicos. Todo cambio en la sintaxis, el manifiesto, el límite, los eventos o el modo de ejecución DEBE actualizar este RCF, las pruebas, la documentación, la memoria y los adaptadores pertinentes en el mismo ciclo. [f896815]

## 8. Gramática de SiteMath v0.1

SiteMath usa una sintaxis similar a TypeScript, un analizador propio y ejecución restringida. NO interpreta JavaScript ni TypeScript arbitrarios. Los espacios y saltos de línea carecen de significado sintáctico. Toda declaración o instrucción DEBE terminar en `;`, salvo los bloques cerrados con `}`. Los bloques usan `{` y `}`. [4de1724]

Los campos se declaran con `field <id>: <tipo> = { <propriedades> };`. Los tipos de v0.1 son `text`, `textarea`, `number`, `checkbox`, `radio`, `select`, `date` y `hidden`. Las propiedades usan un objeto similar a los de TypeScript con `label`, `required`, `readonly`, `placeholder`, `tip`, `options`, `min`, `max` y `value` según corresponda. La propiedad `label` es obligatoria salvo en `hidden`. La propiedad `placeholder` solo es válida en `text` y `textarea`. La ayuda `tip` es texto plano y no sustituye la etiqueta ni el error. Los tipos `radio` y `select` usan `options: [{ label: string, value: string }]`. [4de1724]

Los eventos de v0.1 son `on.init(() => { ... });`, `on.change([campo, ...], () => { ... });`, `on.submit((event) => { ... });` y `on.error((error) => { ... });`. Las condiciones usan `if`/`else`. El lenguaje NO incluye `when`. La llamada `event.preventDefault()` solo es válida en `on.submit`. [4de1724]

Se permiten la asignación a un campo mutable, `if`/`else`, `return`, llamadas a funciones permitidas, `for (let <id>: number = <expr>; <expr>; <incremento>) { ... }` y `for (const <id> of limit(<coleção>, <limite>)) { ... }`. Las expresiones admiten literales, matrices, objetos, operadores matemáticos, comparaciones, booleanos, acceso a miembros y funciones permitidas. Se rechazan `import`, `new`, `eval`, el acceso libre al DOM, la red, la reflexión y la ejecución de código externo. [4de1724]

## 9. Entorno de ejecución y estado

El entorno DEBE ejecutar las acciones de los eventos de forma asíncrona, conservando el orden por instancia. El estado de ejecución se aísla por bloque. Cada campo declarado se expone mediante su identificador y la lectura de un campo desconocido falla. Las funciones `notify.info`, `notify.success`, `notify.error` y `notify.debug` emiten un evento estructurado y PUEDEN llamar a un notificador configurado. Las funciones puras iniciales son `min`, `max`, `sum` y `price`. La llamada a `price` sin un proveedor de precios configurado falla de manera explícita. [f896815]

Cada acción tiene su propio presupuesto de iteraciones. La expresión `limit(coleção, N)` restringe ese bucle a `N` iteraciones. El entorno también aplica `maxIterations`, cuyo valor predeterminado es 500. El exceso interrumpe solo la acción actual, emite un diagnóstico y NO bloquea otros bloques. El Worker es OPCIONAL para cálculos puros serializables y NO PUEDE acceder al DOM. Su ausencia NO altera eventos, campos ni diagnósticos. [4de1724]

## 10. Accesibilidad e interfaz

Un campo visible DEBE generar una etiqueta `label` asociada. La propiedad `placeholder` sugiere un formato. La información esencial debe estar en `label`, `tip` o el mensaje de error. La ayuda `tip` DEBE estar disponible al recibir el foco, al tocar y al usar el puntero, mediante texto asociado con `aria-describedby`. Los errores deben usar una región accesible y conservar el valor introducido. Ninguna propiedad textual admite HTML ejecutable. [3347eb8]

## 11. Detección y adaptador de Node

El detector de Markdown reconoce solo bloques delimitados con el lenguaje exacto `sitemath`. El detector de HTML reconoce solo `script[type="text/x-sitemath"]`. Ambos DEBEN validar la estructura antes de indicar la inclusión del entorno de ejecución. El adaptador de Node DEBE ofrecer detección programática para la compilación del CMS, devolver un resultado determinista por archivo y evitar ejecutar el script durante la detección. [4de1724]

## 12. Distribución y compatibilidad

El código fuente de la biblioteca reside en `src/**/*.ts`, la automatización local en `scripts/**/*.ts`, las pruebas del producto en `tests/**/*.ts` y los artefactos de la biblioteca en `dist/`. JavaScript solo se admite como artefacto generado, como recurso de prueba que representa explícitamente un entorno JavaScript o como dependencia de terceros. La compilación local DEBE compilar TypeScript estricto, generar un paquete UMD autónomo para navegadores y CommonJS, emitir declaraciones, validar la sintaxis y evitar que el artefacto exponga la estructura del código fuente. [f896815]

El objetivo de navegador es la consulta exacta de Browserslist `baseline widely available with downstream`, definida por una ventana móvil de 30 meses. El 2026-07-14 correspondía aproximadamente a las funciones interoperables hasta el 2024-01-14. Cada compilación DEBE resolver la consulta para los destinos del compilador y del empaquetador. TypeScript usa `target: ES2022` como mínimo sintáctico y NO inyecta polyfills. Toda función fuera de la línea base requiere una alternativa local o una nueva decisión registrada en este RCF. El entorno v0.1 no tiene dependencias externas. El compilador, el empaquetador, los tipos, las pruebas y las herramientas de documentación pertenecen exclusivamente a `devDependencies` y quedan fuera de la distribución. [f896815]

## 13. Matriz de entornos de prueba

Cada entorno compatible DEBE tener un caso de prueba de desarrollo verificable. La matriz mínima incluye HTML estático con JavaScript, Vite JavaScript, Vite TypeScript, Vite React, Vite Preact y Jekyll con Markdown. Vite, TypeScript, React, Preact y sus complementos pertenecen exclusivamente a `devDependencies` del repositorio. Jekyll y los complementos de Ruby pertenecen solo al `Gemfile` del caso de prueba. El paquete publicado excluye los casos, las herramientas y las dependencias de prueba. [2dc6b69]

Cada caso DEBE incluir una página que declare SiteMath y otra sin declaración. La validación DEBE demostrar la compilación del entorno, la detección exacta, la inclusión del entorno de ejecución solo en la página que lo declara, la ausencia de falsos positivos y el funcionamiento del artefacto `dist/` sin importar `src/`. La matriz PUEDE reutilizar plantillas de prueba cuando solo varíen CSS, SCSS, WASM o la configuración del empaquetador, siempre que el orquestador registre cada perfil cubierto y se ejecute el entorno representativo. [2dc6b69]

## 14. Sitio de documentación

El repositorio DEBE mantener una página estática de documentación en `docs/`, derivada del README y la especificación pública, sin dependencias de ejecución en producción. La página DEBE ser adaptable, semántica, accesible por teclado y legible sin JavaScript, y presentar la sintaxis, la API, la integración y los comandos de desarrollo. DEBE contener enlaces visibles y directos al repositorio de GitHub, al perfil o sitio del autor y a la página del paquete en NPM mediante las URL declaradas en `package.json`. [fbebaae]

El flujo de documentación DEBE usar GitHub Pages, realizar solo compilación y validación estáticas y publicar el directorio `docs/`. Su ejecución en `main` y su activación manual son independientes de versiones, etiquetas, GitHub Release y NPM. Este flujo publica la documentación de forma independiente del lanzamiento del paquete. [fbebaae]

## 15. Lanzamiento y publicación del paquete

El único activador del lanzamiento es el archivo raíz `release`, creado por `agent:release:trigger <versao>` y consumido por el flujo `.github/workflows/release.yml`. El flujo DEBE validar el árbol de trabajo y la versión explícita, instalar las dependencias fijadas, ejecutar todas las pruebas, generar el paquete, validar su contenido con `npm pack --dry-run`, publicar el archivo comprimido en NPM y solo entonces crear la GitHub Release vinculada a la etiqueta `v<versao>`. Todo fallo DEBE impedir el paso dependiente. El orden NPM → GitHub Release evita un lanzamiento público sin un paquete efectivamente publicado. [fbebaae]

El flujo autentica la publicación habitual mediante Trusted Publishing con OIDC, con `id-token: write`, el repositorio `jcempro/sitemath` y el flujo `.github/workflows/release.yml` autorizados en NPM. NO SE DEBE guardar `NPM_TOKEN` como secreto del repositorio. Como OIDC exige que el paquete exista en el registro, la publicación inicial es la única excepción. Un responsable autenticado la realiza y valida localmente con `npm publish --access public`. El cliente npm puede abrir el navegador para completar la autenticación con clave pública. No se debe incluir ningún OTP en el comando, el repositorio ni la CI. Tras confirmar el éxito en el registro, se configura explícitamente el vínculo OIDC. La rutina gestionada elimina el activador en el commit `release: v<versao>`, conserva la trazabilidad de la etiqueta y evita reutilizar `publish` para lanzamientos. El paquete NPM DEBE contener únicamente los archivos declarados en `package.json.files`, limitados al entorno compilado, el manifiesto del lenguaje y las declaraciones de tipos en `dist/`, además de los metadatos obligatorios de NPM. Se excluyen el código fuente, las pruebas, sus recursos, la documentación del sitio, los archivos de entorno, los flujos de trabajo, la gobernanza y las herramientas de desarrollo. [e5004a9]

## 16. FT-003 — TypeScript, documentación y entrega

### Arquitectura aprobada

1. Convertir el entorno de ejecución, el adaptador de Node, los scripts locales y las pruebas del producto a TypeScript estricto. Conservar JavaScript solo en recursos de prueba deliberadamente multiplataforma y artefactos generados. [f896815]
2. Resolver `baseline widely available with downstream` durante la compilación y generar `dist/sitemath.js` en formato UMD, conservando `window.SiteMath` en el navegador y `require()` en el adaptador de Node. [f896815]
3. Emitir `dist/sitemath.d.ts` y el manifiesto desde una única fuente de verdad en `package.json`. [f896815]
4. Crear `docs/index.html` y recursos locales mínimos. Publicar exclusivamente mediante GitHub Pages. [fbebaae]
5. Crear flujos separados para documentación estática en Pages y lanzamiento atómico NPM → GitHub Release mediante el activador `release`. [fbebaae]

### Pruebas funcionales

| FT | Criterio de aceptación |
| --- | --- |
| FT-003.1 | La comprobación estricta de tipos aprueba el entorno, los scripts y las pruebas. El paquete UMD conserva la API del cliente y el adaptador de Node. |
| FT-003.2 | La compilación resuelve la consulta de Browserslist para la línea base. No hay polyfills automáticos, código fuente JavaScript ni dependencias de producción. |
| FT-003.3 | El sitio de documentación se muestra sin JavaScript, incluye los enlaces externos exigidos y supera la validación estática. |
| FT-003.4 | El flujo de Pages es independiente del flujo `release`. El lanzamiento solo consume `release`, publica en NPM antes de crear la GitHub Release y verifica el contenido del archivo comprimido. |
| FT-003.5 | Las pruebas unitarias, la matriz de entornos, la inspección visual, `npm pack --dry-run` y la validación YAML se aprueban antes de concluir. |

## 17. FT-004 — Publicación inicial en NPM y Trusted Publishing

El paquete inicial `@jeancarloem/sitemath@0.0.1` se publicará localmente tras la validación completa con el único fin de crear el recurso en el registro. El campo `package.json.publishConfig` DEBE fijar el registro público y el acceso `public`. El comando inicial mantiene `npm publish --access public` como confirmación explícita. A continuación, el responsable configura la relación OIDC con GitHub Actions para el repositorio `jcempro/sitemath`, el flujo `release.yml` y el permiso de publicación. La CI usa `id-token: write` sin el secreto `NPM_TOKEN`. Esta FT valida la identidad en el registro, la relación de confianza y la ausencia de credenciales almacenadas en el repositorio. [40d63ac]

## 18. FT-007 y FT-008 — Idiomas de la documentación

Solo el README y el RCF DEBEN tener versiones completas en portugués de Brasil (`pt-BR`), inglés de Estados Unidos (`en-US`) y español (`es`). El portugués de Brasil sigue siendo el idioma principal del proyecto. En caso de discrepancia, prevalecen `README.md` y `RCF.md` de la raíz. Las traducciones de `i18n/` conservan la autoridad del original. La gobernanza queda fuera de este requisito. [7579ebb]

Cada versión DEBE enlazar directamente al mismo documento en los otros idiomas y al documento complementario en el idioma actual. GitHub Pages DEBE abrirse en `en-US`, generar HTML estático a partir de estas fuentes y permitir cambiar de idioma con el teclado, sin JavaScript. [7579ebb]

Toda adición, modificación o eliminación DEBE reflejarse en la misma revisión en los tres idiomas y en las partes correspondientes del otro documento. La revisión DEBE comprobar la equivalencia de significado, obligaciones, excepciones, ejemplos, identificadores y enlaces. La validación local y la CI DEBEN bloquear la publicación si faltan traducciones, están desactualizadas o son estructuralmente incompatibles. La comprobación automática no sustituye la revisión del significado. [7579ebb]

## 19. Motores para navegador y fuentes oficiales

Este contrato de evolución DEBE regir la próxima distribución. Los apartados 7, 8 y 12 describen la base entregada en cuanto a TypeScript exclusivo, analizador propio y ausencia de dependencias. Se conservan la superficie del lenguaje y la API. Solo el navegador es destino de ejecución. Node y Jekyll siguen como herramientas de detección y compilación, sin runtime de servidor ni binarios nativos. [PENDENTE-CODIGO]

SiteMath DEBE definir el lenguaje de formularios y compartir un único analizador de los §§8 y 20 entre motores, con programa estable, posiciones, diagnósticos y hooks acotados. [DSLens](https://github.com/Lexenora/DSLens) posee en exclusiva la gramática de selectores de datos y su analizador. La función `select(dados, caminho)` delega la selección local a `resolveDslData` y devuelve texto o nulo, sin red ni analizador alternativo. Conservar los scripts existentes y bloquear la nueva distribución hasta demostrar la paridad. [PENDENTE-CODIGO]

Ambos motores DEBEN consumir [FormulaKit](https://github.com/Lexenora/FormulaKit) y DSLens como dependencias constitutivas. Fijar origen, versión, licencia e integridad en el lock y el inventario de distribución. Incluir una sola vez por artefacto autónomo únicamente los módulos de navegador necesarios, sin descargas durante la ejecución. Cada actualización exige comparar ambos motores de nuevo. Las extensiones opcionales del §20 quedan fuera de estos artefactos. [PENDENTE-CODIGO]

Cada operación cubierta DEBE delegarse por completo a FormulaKit, incluidas `add`, `subtract`, `multiply`, `divide`, `mod`, `min`, `max` y `sum` en el dominio equivalente. El adaptador solo convierte argumentos, resultados y errores. Comparar coerción, concatenación, signos, precisión, argumentos variables, colecciones vacías, valores no finitos y división por cero con la base. Las diferencias sin adaptación fiel bloquean el cambio afectado. No duplicar cálculos. Conservar el resolvedor externo de `price`. [PENDENTE-CODIGO]

La compilación DEBE entregar dos entradas tipadas independientes. TypeScript estricto genera JavaScript autónomo sin incluir, consultar ni cargar WASM. La otra entrada reúne fachada TS/JS y módulo Rust compilado a WASM, localizado en relación con la fachada. Tras iniciar internamente, Rust ejecuta el programa validado por el analizador compartido de SiteMath mediante la fachada, que intermedia DSLens, FormulaKit y DOM. Los fallos de carga generan diagnósticos sin cambiar de motor ni producir efectos parciales. [PENDENTE-CODIGO]

Cada entrada DEBE mantener las firmas y el sincronismo de `parse`, `configure`, `detectHtml`, `detectMarkdown`, `diagnostic` y `mount`. Comparar programas, opciones, informes, posición y código de errores, campos, orden de eventos, valores, notificaciones, aislamiento, cancelación y límites en navegadores reales. Probar cada salida sola y frente a la otra, con y sin caché, incluso ante recursos ausentes, inválidos o incompatibles. El consumidor nunca gestiona memoria ni instanciación WASM. [PENDENTE-CODIGO]

## 20. Extensiones opcionales

El analizador de SiteMath DEBE reconocer antes de las instrucciones `import required { x as y } from "lib";` e `import optional { x } from "lib";`. Aceptar listas selectivas y tipos admitidos. Esta excepción al §8 declara vínculos lógicos. Nunca resolver paquetes, rutas ni URL. Extraer declaraciones y metadatos incrustados sin ejecutar código, otorgar permisos ni exigir implementaciones aún en carga. Vincular previamente cada sintaxis y símbolo al manifiesto aprobado. `inspectImports` lee solo el encabezado y devuelve una copia inmutable de las declaraciones y los metadatos autorizados sin validar el cuerpo. [f683713]

El anfitrión DEBE proporcionar solo integraciones aprobadas previamente. Resolver al primer uso necesario o ante señal fiable de finalización. Distinguir sin verificar, en carga, disponible, ausente, incompatible y fallida. Antes de cualquier efecto del script, validar todas las requeridas y detenerse ante fallos con identidad, posición, causa y recurso faltante. La carga en curso no prueba ausencia. Sin instalación, sondeo periódico ni alternativa silenciosa. [53f990e]

La comprobación `dependency.available("lib", "x")` DEBE aceptar solo declaraciones del bloque y confirmar vínculo, versión y capacidad. Omitir el segundo argumento comprueba la selección completa. Exigir guarda positiva o prueba estática y refinar tipos solo en la ruta válida. La ausencia opcional permite ramas independientes seguras. Los errores tras la confirmación siguen el §9. Una sintaxis indispensable no disponible falla localmente antes de interpretar el fragmento. [d1d9ba1]

El registro DEBE compartir descubrimiento, validación, manifiesto, promesa, resultado y error definitivo por entorno, identidad, versión y permisos compatibles. Un solo vínculo y una señal de carga desechable por dependencia y contexto, incluso con concurrencia. Aislar páginas, Workers, instancias incompatibles y datos mutables. Invalidar al sustituir, descargar, revocar o cambiar de versión. Ignorar resultados tardíos de vínculos descartados. Si la carga falla o la implementación es incompatible, abortar la señal del cargador y conservar el diagnóstico. Una carga disponible mantiene su señal hasta la invalidación. [53f990e]

El registro DEBE filtrar declaraciones `.d.ts` existentes con tipos transitivos, nombres relevantes, sobrecargas y eventos. Completar en JSON solo lagunas de asociación, identidad, versiones, referencias, exposición, argumentos, retornos, efectos, permisos, errores y ciclo de vida. Validar esquema, semántica e implementación real antes de activar. Los tipos no autorizan acceso. Denegar por defecto miembros, prototipos, estado interno, DOM, red y almacenamiento. Aislar fallos por vínculo. En la compilación, `sitemath/association/v1` selecciona exportaciones del `.d.ts` identificado por SHA-256. Rechazar claves repetidas o desconocidas y redefiniciones de firma. Con `pinContract` igual a `true`, generar `contractSha256` del JSON exacto en UTF-8 y exigir el mismo dato propio en la implementación antes de vincular funciones. Una discrepancia invalida la integración aunque coincidan las versiones. En `events`, seleccionar suscripciones exportadas con cuatro parámetros obligatorios, en orden de emisión de un escalar, cierre, fallo y `AbortSignal`. Los tres callbacks devuelven `void`. Cierre y fallo no reciben argumentos. La suscripción devuelve `void` o `Promise<void>`. Extraer el tipo del elemento del primer callback. El anfitrión DEBE adaptar la suscripción con `createEventStream` y retirar los oyentes al abortar. Exponer solo la función sin argumentos que crea el flujo. Con `scalarInputs` igual a `true`, admitir en entradas de funciones y métodos un único tipo escalar con `null` o `undefined`, exponiendo solo el escalar. Generar hasta 64 aridades exactas por declaración omitiendo únicamente el sufijo marcado con `?`. Rechazar ambigüedades. Mantener estrictos los retornos, señales y suscripciones. Con `requirements`, exigir `pinContract`, gramática `0.1`, versiones internas exactas, capacidades, efectos y duración del estado. Al compilar, contrastar el digest y los conjuntos exactos de dependencias y capacidades con la política separada `sitemath/host/v1`. Exigir `worker` para hooks en Worker. La asociación no concede permisos. [53f990e]

El manifiesto lingüístico DEBE indexar tokens, operadores, delimitadores, contexto, prioridad, precedencia, asociatividad, intervalos, fases, tipos, resultado, retorno y conflictos. Los globales solo existen en el ámbito vinculado. El núcleo siempre prevalece. Rechazar colisiones nativas y desactivar todas las extensiones mutuamente ambiguas sin depender del orden. Resolver declarativamente antes de delegar, sin probar cada biblioteca por token. Perfil infijo `operators` por símbolo importado. Admitir `@`, `^`, `~` o `#` para llamadas escalares binarias, precedencia entera 1–7 creciente, asociación `left` o `right` y hasta 64 usos por bloque. En `literals`, reservar uno de estos marcadores para texto entre comillas en una expresión primaria. Aceptar una firma asíncrona de texto a escalar. Usar `phases` en el orden `lexical`, `syntax`, `semantic`, `type`, `transform`, solo las necesarias y siempre la última. Limitar a `min(maxIterations, 64)` fases por bloque. [2542a92]

Cada hook DEBE recibir solo una vista inmutable del fragmento delegado y contexto mínimo de la fase léxica, sintáctica, semántica, de tipos, transformación o ejecución. Permitir alternancia repetida con el núcleo. El éxito exige avance limitado y retorno válido, conservando origen, ámbito, tipos, precedencia y diagnósticos. El rechazo explícito devuelve el control sin mutaciones. Contener excepciones, respuestas inválidas, retrocesos, reentrada cíclica y excesos de tamaño, tiempo, profundidad o iteraciones con error localizado. Nunca entregar el script completo ni referencias internas. Para operadores asíncronos con `workerTimeoutMs` de 1 a 30000 ms, exigir un Worker exclusivo por llamada, hasta 4096 unidades UTF-16 por texto y hasta `min(maxIterations, 64)` llamadas por acción. Aceptar solo un resultado escalar con avance 1. Terminar siempre. Para literales aplicar `workerTimeoutMs` por fase con las mismas protecciones. Exigir `true` para validar, el nombre del tipo para tipar y el escalar declarado para transformar. Preparar una vez por aparición antes de los efectos del bloque requerido o del evento opcional disponible. [2542a92]

El adaptador DEBE limitar funciones, métodos, objetos, clases, propiedades, eventos, callbacks y promesas al subconjunto aprobado. Declarar propietario, orden, estados, fin, error, cancelación y descarte. Preferir iteración limitada por la DSL, después iterables síncronos o asíncronos o flujos estándar. Admitir resultado final de la biblioteca o mediación mediante inicio, avance, consulta y cierre cuando sea necesaria. Retirar oyentes y liberar recursos incluso ante fallos. Las herramientas abiertas y auditables de manifiesto quedan solo en la compilación. Medir tamaño y probar el funcionamiento sin extensiones. Para promesas escalares con `signal` igual a `last`, proporcionar un `AbortSignal` privado como último argumento externo. Cancelar la llamada pendiente al descartar o revocar sin afectar a otros bloques activos. No exponer la señal a la DSL ni a Workers. [393ee83]

## 21. Conformidad de bibliotecas

Solo tras implementar, probar y estabilizar el §20 el proyecto DEBE publicar `DSL-INTEGRATION-COMPLIANCE.md` con enlaces directos en el RCF y README. La norma versionada debe guiar a personas e IA desde la lectura de las reglas locales hasta el informe. El RCF rige la DSL y cada biblioteca su lógica de negocio. Aceptar solo la intersección compatible. Priorizar manifiesto, generación de metadatos, adaptador separado y módulo opcional, en ese orden. Omitir o rechazar capacidades incompatibles. Conservar el uso independiente de ambas partes. [PENDENTE-CODIGO]

La norma DEBE definir términos, responsabilidades, versiones, entradas, salidas y aprobación por perfil de tipos, API, asincronía, eventos y flujos, lenguaje, ámbito global o conformidad completa. Distinguir exposición directa, declarativa, adaptada, encapsulada, global, de compilación e híbrida. Para cada modalidad identificar requisitos, permisos, riesgos, limitaciones, artefactos y pruebas. Cubrir todo el §20 con ejemplos mínimos y completos, contraejemplos y criterios verificables. No exigir perfiles ajenos a la exposición declarada. [PENDENTE-CODIGO]

La suite reutilizable DEBE verificar esquemas versionados, modelos mínimo y completo, matriz, lista de control e integración de referencia, incluidos aislamiento, fallos y uso independiente. El informe identifica revisión, versiones, estabilidad, perfil, capacidades, permisos, pruebas, limitaciones, desviaciones y obsolescencias. Todo cambio de RCF, implementación o contrato público exige registrar su impacto, incluso nulo. Sincronizar norma, ejemplos, enlaces, esquemas, pruebas y migraciones antes de la entrega afectada. Revalidar declaraciones por capacidad y versión, sin atribuir conformidad total a un subconjunto. [PENDENTE-CODIGO]

## 22. Verificación y presencia pública

La suite local y GitHub Actions DEBEN compartir casos deterministas, aserciones y códigos de salida sin red, secretos ni IA de pago en la ejecución estándar. Validar §§2–13 y §§19–20, incluidos uso indebido, recuperación, errores y efectos observables. Separar fallos del producto, entorno y servicios externos. Conservar varias muestras reales locales con origen, URL, fecha, licencia, finalidad y transformaciones. Simular API con reloj controlado, esquemas distintos, datos inválidos, vacíos, parciales, duplicados o desordenados, retrasos, indisponibilidad, límites y caducidad. Documentar comandos y vincular el indicador del README al resultado real de la rama. Retirar indicadores obsoletos. [PENDENTE-CODIGO]

Sitio y demo DEBEN tener fuentes separadas entre sí y fuera de `src/`, configuración común, TypeScript, TSX, SCSS y HTML. Publicar en un dominio con identidad compartida, lectura adaptable y accesible, autoría, repositorio, portal sin versión y un botón de descarga para releases existentes. Conservar §§14 y 18. Comparar antes y después CPU, memoria, bytes, latencia y recuperación en equipo limitado y red equivalente a 2G, registrando entorno y resultados. [PENDENTE-CODIGO]

La demo DEBE ejecutar comandos reales en tiempo real en un entorno aislado y cancelable sin acceso a secretos, datos de terceros ni efectos externos no autorizados. Ofrecer resultado y diagnóstico. Mostrar la suite oficial completa con revisión, progreso, salida, fallos y conclusión reales. Las etapas de compilación exigen un ejecutor aislado restringido a la suite fija. Sin ejecutor, indicar indisponibilidad e identificar cualquier subconjunto. Nunca simular éxito. [PENDENTE-CODIGO]

El portal DEBE generar por separado uso, documentación técnica y RCF desde las fuentes y referencias de código pertinentes. Abrir `latest` en el último estado publicado y ofrecer un selector accesible de los diez estados distintos más recientes o todos si hay menos. Asociar cada estado a su release de origen por contenido, incluidos cambios exclusivos del RCF. Las versiones con contenido idéntico comparten opción. Usar `main` solo sin releases. [PENDENTE-CODIGO]

## 23. Publicación coordinada

En este ciclo cada recurso funcional validado DEBE incrementar el parche en una unidad. Solo tras concluir todas las demandas incrementar la versión menor y poner el parche a cero. Componer los hooks oficiales de `release` y `publish` sin duplicar disparadores. Antes del §15 validar origen, OIDC del repositorio efectivo, suite, paquete, sitio, demo, portal y ZIP exclusivo de documentación y RCF de la revisión. Adjuntar ZIP propio con hash a cada release incluso sin cambios documentales. Publicar las tres superficies públicas en la misma versión y verificar URL, etiqueta, paquete y anexos. Los fallos detienen los pasos dependientes. Reanudar por revisión y hash sin duplicar ni sobrescribir entregas. [PENDENTE-CODIGO]
