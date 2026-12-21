// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §20
"use strict";

// A mesma sonda usa o pacote real no processo e nos Workers de navegador, sem DOM compartilhado.
async function probe(api, id) {
  class Host extends EventTarget {
    setAttribute() {}
    append() {}
  }
  const source = 'import required { identity } from "context"; on.init(() => { notify.info(identity()); });';
  let loads = 0, attachments = 0, transfer = "";
  const registry = api.createRegistry([{
    name: "context", version: "1.0.0", functions: { identity: { args: [], returns: "string" } },
    async load() { loads++; return { version: "1.0.0", functions: { identity: () => id } }; }
  }]);
  const before = api.inspectImports(source, registry)[0].status;
  try { structuredClone(registry); } catch (error) { transfer = error.name; }
  const messages = [], errors = [];
  const listen = event => errors.push(event.detail.code);
  const scripts = [1, 2].map(() => {
    const script = Object.assign(new Host(), { textContent: source, insertAdjacentElement() { attachments++; } });
    script.addEventListener("sitemath:error", listen);
    return script;
  });
  const blocks = api.mount({ querySelectorAll: () => scripts, createElement: () => new Host() },
    { registry, onNotify: event => messages.push(event.message) });
  for (const block of blocks) block.form.addEventListener("sitemath:error", listen);
  const flush = () => new Promise(resolve => setTimeout(resolve, 0));
  await flush();
  const active = registry.status("context");
  blocks[0].dispose();
  blocks[1].run("init");
  await flush();
  if (id === "left") registry.revoke("context");
  blocks[1].run("init");
  await flush();
  blocks[1].dispose();
  return { before, active, after: registry.status("context"), loads, attachments, transfer, messages, errors };
}

if (typeof module === "object") {
  probe(require("../../dist/sitemath.js"), process.argv[2]).then(result => console.log(JSON.stringify(result)));
} else {
  self.onmessage = async ({ data: { entry, id } }) => {
    try {
      if (entry.endsWith(".js")) importScripts(entry);
      const api = entry.endsWith(".js") ? self.SiteMath : await import(entry);
      self.postMessage(await probe(api, id));
    } catch (error) { self.postMessage({ failure: String(error) }); }
  };
}
