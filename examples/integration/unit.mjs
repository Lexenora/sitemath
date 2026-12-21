// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§20–21
import { kilograms } from "./sensor.mjs";

/** O protocolo envia o mesmo texto a cada fase. A transformação revalida o domínio. */
self.onmessage = async event => {
  try {
    const { phase, token, args } = JSON.parse(event.data);
    if (token !== "#" || !Array.isArray(args) || args.length !== 1 || typeof args[0] !== "string")
      throw Error("INPUT");
    const [text] = args;
    let value = true;
    switch (phase) {
      case "lexical": if (!/^[0-9kg]+$/u.test(text)) throw Error("TOKEN"); break;
      case "syntax": if (!/^[0-9]+kg$/u.test(text)) throw Error("SYNTAX"); break;
      case "semantic": await kilograms(text); break;
      case "type": value = "number"; break;
      case "transform": value = await kilograms(text); break;
      default: throw Error("PHASE");
    }
    self.postMessage({ status: "accept", advance: 1, value });
  } catch { self.postMessage({ status: "decline" }); }
};
