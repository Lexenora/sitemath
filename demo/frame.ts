// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
declare const SiteMath: typeof import("../src/sitemath");

/** Reutiliza a biblioteca carregada. Cada programa tem novo formulário, script e porta. */
function execute(source: string, port: MessagePort) {
  const script = document.createElement("script");
  script.type = SiteMath.SCRIPT_TYPE;
  script.textContent = source;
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
  const timer = window.setTimeout(() => {
    if (!sent) send(JSON.stringify(instance?.fields ?? {}), { fields: instance?.fields });
  }, 0);
  return () => {
    window.clearTimeout(timer);
    script.removeEventListener("sitemath:error", fail);
    instance?.form?.removeEventListener("sitemath:error", fail);
    instance?.dispose();
    script.remove();
    port.close();
  };
}

/** O canal privado é criado pelo documento pai. Mensagens globais nunca contêm código. */
function connect(event: MessageEvent) {
  if (event.source !== parent || event.data !== "sitemath:connect" || event.ports.length !== 1) return;
  window.removeEventListener("message", connect);
  let dispose: (() => void) | undefined;
  event.ports[0].onmessage = request => {
    if (typeof request.data !== "string" || request.ports.length !== 1) return;
    dispose?.();
    dispose = execute(request.data, request.ports[0]);
  };
}
window.addEventListener("message", connect);
