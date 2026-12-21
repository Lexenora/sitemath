// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { useState } from "preact/hooks";
import type { SuiteReport } from "../scripts/suite-report";

declare const __SITEMATH_SUITE__: SuiteReport | null;

/** O resultado publicado pertence ao build desta página. Novos runs não o substituem. */
function PublishedSuite({ report }: { report: SuiteReport }) {
  const base = "https://github.com/Lexenora/sitemath";
  const entries = [["Documentation", report.documents], ["Product", report.product], ["Browser", report.browser]] as const;
  return <div class="checks">
    <p class="eyebrow">PUBLISHED BUILD · <a href={base + "/commit/" + report.revision}>{report.revision.slice(0, 7)}</a></p>
    <h3>{report.documents + report.product + report.browser} tests passed</h3>
    <dl>{entries.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    <p><code>npm run check:all</code> · <a href={base + "/actions/runs/" + report.run + "/attempts/" + report.attempt}>
      View steps and logs ↗</a></p>
  </div>;
}

/** Exibe apenas saídas do executor real e exige seu código final. */
export function Suite() {
  const [state, update] = useState("Ready");
  const [log, append] = useState("");
  async function run() {
    update("Running"); append("");
    try {
      const response = await fetch("/__suite", { method: "POST", headers: { "X-SiteMath-Suite": "run" } });
      if (!response.ok || !response.body || !response.headers.get("content-type")?.startsWith("application/x-ndjson"))
        throw Error(response.status === 409 ? "Already running" : "Local runner unavailable");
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
          if (Number.isInteger(item.status) && item.status >= 0 && item.status <= 255) {
            update(item.status === 0 ? "Passed" : "Failed · exit " + item.status);
            return;
          }
          if (typeof item.output !== "string") throw Error("Invalid runner response");
          append(previous => previous + item.output + "\n");
        }
      }
    } catch (error) { update(error instanceof Error ? error.message : "Runner unavailable"); }
  }
  return <section class="suite"><h2>Verification</h2>
    {__SITEMATH_SUITE__ && <PublishedSuite report={__SITEMATH_SUITE__} />}
    <p><a href="https://github.com/Lexenora/sitemath/actions/workflows/pages.yml">View all runs and failures ↗</a></p>
    {!__SITEMATH_SUITE__ && location.hostname === "127.0.0.1" ? <>
      <button disabled={state === "Running"} onClick={run}>Run full suite</button>
      <span role="status"> {state}</span><pre role="log" aria-label="Suite output">{log}</pre>
    </> : <p>This static page cannot start a build. Run the full suite locally with <code>npm run site:preview</code>.</p>}
  </section>;
}
