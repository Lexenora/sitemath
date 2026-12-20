// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
declare const SiteMath: typeof import("../src/sitemath");

/** A página isolada não aceita HTML nem lê propriedades do documento externo. */
window.addEventListener("message", event => {
  const port = event.ports[0];
  if (event.source !== parent || !port || typeof event.data !== "string") return;
  const script = document.createElement("script");
  script.type = SiteMath.SCRIPT_TYPE;
  script.textContent = event.data;
  document.body.append(script);
  let sent = false;
  let count = 0;
  function send(output: string, details: unknown) {
    sent = true;
    port.postMessage({ output: output.slice(0, 2000), details: JSON.stringify(details, null, 2).slice(0, 3000) });
  }
  function fail(event: Event) {
    const error = (event as CustomEvent).detail;
    send(error.message, error);
  }
  script.addEventListener("sitemath:error", fail);
  const [instance] = SiteMath.mount(document, { onNotify: n => send(n.message, { ...n, sequence: ++count }) });
  instance?.form?.addEventListener("sitemath:error", fail);
  window.setTimeout(() => {
    if (!sent) send(JSON.stringify(instance?.fields ?? {}), { fields: instance?.fields });
  }, 0);
}, { once: true });
