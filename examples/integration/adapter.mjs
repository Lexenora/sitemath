// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§20–21
/** Vínculo preparado para a associação revisada. O carregador não lê a política. */
export async function load(api, signal) {
  const sensor = await import("./sensor.mjs");
  signal.throwIfAborted();
  return {
    version: "1.0.0",
    contractSha256: "e0d8a792eee2bf0b1e3c7a02c3ae68eb4f2eda3caa8f5907ec45efddc37d4070",
    functions: {
      above: sensor.above, sample: sensor.sample, rows: sensor.rows, scale: sensor.scale,
      readings: () => api.createEventStream(({ next, close, fail, signal }) =>
        sensor.readings(next, close, fail, signal), 2),
      kilograms: { spawn: () => new Worker(new URL("./unit.mjs", import.meta.url), { type: "module" }) }
    }
  };
}
