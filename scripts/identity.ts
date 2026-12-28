// SiteMath · JeanCarloEM · https://github.com/Lexenora/sitemath · MPL-2.0 · RCF §22
export const origin = "https://sitemath.jcem.pro";
const brand = origin + "/brand/";
const summary: Record<string,string> = {
  "en-US":"Build interactive forms and calculators with SiteMath. Declare fields, handle events and compute results directly in the browser.",
  "pt-BR":"Crie formulários e calculadoras com SiteMath. Declare campos, trate eventos e calcule resultados diretamente no navegador.",
  es:"Crea formularios y calculadoras con SiteMath. Declara campos, gestiona eventos y calcula resultados en el navegador."
};
const contracts: Record<string,string> = {
  "en-US":"SiteMath language specification, runtime behavior, integration rules and browser support.",
  "pt-BR":"Contrato da linguagem SiteMath, comportamento em execução, regras de integração e suporte no navegador.",
  es:"Especificación del lenguaje SiteMath, comportamiento en ejecución, reglas de integración y compatibilidad en el navegador."
};
export function metadata(title: string, path: string, lang: string, doc: string) {
  const url = origin + path;
  const prefix = path === "/" ? "./brand/" : "../brand/";
  const description = doc === "RCF" ? contracts[lang] :
    doc === "Guia de uso" ? "Monte e publique um formulário SiteMath com exemplos de campos, cálculos e opções de exibição do código." :
    doc === "Referência técnica" ? "Consulte sintaxe, tipos, operadores, eventos, funções e API do SiteMath com exemplos de integração." : summary[lang];
  return `<title>${title}</title>
<meta name="description" content="${description}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#08111F">
<link rel="icon" href="${prefix}favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" href="${prefix}favicon-32.png" sizes="32x32" type="image/png">
<link rel="icon" href="${prefix}favicon.svg" sizes="any" type="image/svg+xml">
<link rel="apple-touch-icon" href="${prefix}icon-180.png" sizes="180x180">
<link rel="manifest" href="${prefix}site.webmanifest">
<meta property="og:type" content="${path === "/" ? "website" : "article"}">
<meta property="og:site_name" content="SiteMath">
<meta property="og:locale" content="${lang === "es" ? "es_ES" : lang.replace("-", "_")}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url}">
${[1200,2400].map(w=>`<meta property="og:image" content="${brand}share-${w}.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="${w}">
<meta property="og:image:height" content="${w*0.525}">
<meta property="og:image:alt" content="SiteMath">`).join("\n")}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${title}">
<meta name="twitter:description" content="${description}">
<meta name="twitter:image" content="${brand}share-1200.png">
<meta name="twitter:image:alt" content="SiteMath">`;
}

export function homeHead() {
  const data = {
    "@context":"https://schema.org", "@type":"SoftwareSourceCode", name:"SiteMath",
    url:origin + "/", description:summary["en-US"], programmingLanguage:"TypeScript",
    codeRepository:"https://github.com/Lexenora/sitemath",
    license:"https://www.mozilla.org/MPL/2.0/",
    author:{"@type":"Person", name:"JeanCarloEM", url:"https://jeancarloem.com/"},
    image:["symbol-light.svg","horizontal-light.svg", ...[512,1024,2048,4096].flatMap(w =>
      ["symbol","horizontal"].map(layout => layout+"-light-"+w+".png"))].map(file=>brand+file),
    brand:{"@type":"Brand",name:"SiteMath",logo:brand+"symbol-light-1024.png"}
  };
  return metadata("SiteMath — Interactive forms and calculators for the browser","/","en-US","Home") +
    '\n<script type="application/ld+json">'+JSON.stringify(data)+'</script>';
}
