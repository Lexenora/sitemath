// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { useState } from "preact/hooks";

/** Exibe apenas saídas do executor real e exige seu código final. */
export function Suite() {
  const [state, update] = useState("Ready");
  const [log, append] = useState("");
  async function run() {
    update("Running"); append("");
    try {
      const response = await fetch("/__suite", { method: "POST", headers: { "X-SiteMath-Suite": "run" } });
      if (!response.ok || !response.body) throw Error(response.status === 409 ? "Already running" : "Local runner unavailable");
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) throw Error("Connection lost");
        pending += value;
        const rows = pending.split("\n");
        pending = rows.pop()!;
        for (const row of rows) {
          const item = JSON.parse(row);
          if (typeof item.status === "number") {
            update(item.status === 0 ? "Passed" : "Failed · exit " + item.status);
            return;
          }
          append(previous => previous + item.output + "\n");
        }
      }
    } catch (error) { update(error instanceof Error ? error.message : "Runner unavailable"); }
  }
  return <section class="suite"><h2>Verification</h2>
    <p><a href="https://github.com/Lexenora/sitemath/actions/workflows/pages.yml">View runs on GitHub ↗</a></p>
    {location.hostname === "127.0.0.1" ? <>
      <button disabled={state === "Running"} onClick={run}>Run full suite</button>
      <span role="status"> {state}</span><pre>{log}</pre>
    </> : <p>Full execution requires the local runner. Start it with <code>npm run site:preview</code>.</p>}
  </section>;
}
