// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §22

import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";

export interface SuiteReport {
  revision: string;
  run: string;
  attempt: string;
  documents: number;
  product: number;
  browser: number;
}

/** Somente contadores e identificadores da própria revisão podem chegar à página. */
export function verifyReport(input: unknown, revision: string, run: string): SuiteReport {
  if (!input || typeof input !== "object") throw Error("SUITE_REPORT_MISSING");
  const report = input as SuiteReport;
  if (!/^[a-f0-9]{40}$/u.test(revision) || report.revision !== revision || report.run !== run ||
      ![run, report.attempt].every(id => typeof id === "string" && /^[1-9]\d{0,19}$/u.test(id)))
    throw Error("SUITE_REPORT_ORIGIN");
  const { attempt, documents, product, browser } = report;
  if (![documents, product, browser].every(n => Number.isSafeInteger(n) && n > 0))
    throw Error("SUITE_REPORT_COUNTS");
  return { revision, run, attempt, documents, product, browser };
}

/** A etapa com pipefail só chama este leitor após o código zero do check:all. */
export function summarize(log: string, revision: string, run: string, attempt: string): SuiteReport {
  const clean = stripVTControlCharacters(log).replace(/\r\n?/gu, "\n");
  const stages = ["check:all", "lint", "typecheck", "docs:check", "test", "test:targets",
    "validate:package", "agent:doctor", "agent:rcf:trace", "test:site"];
  const starts = new Map<string, number>();
  for (const match of clean.matchAll(/^> @jeancarloem\/sitemath@\S+ (\S+)\s*$/gmu)) {
    if (!stages.includes(match[1])) continue;
    if (match[1] !== stages[starts.size]) throw Error("SUITE_STAGE_ORDER");
    starts.set(match[1], match.index);
  }
  if (starts.size !== stages.length) throw Error("SUITE_STAGE_MISSING");
  function count(stage: string) {
    const block = clean.slice(starts.get(stage), starts.get(stages[stages.indexOf(stage) + 1]));
    if (stage === "test:site") {
      const results = [...block.matchAll(/^\s*(\d+) passed\s+\(/gmu)];
      if (results.length !== 1 || /\d+ (failed|flaky|skipped|interrupted|did not run)\b/u.test(block))
        throw Error("SUITE_BROWSER_INCOMPLETE");
      return Number(results[0][1]);
    }
    const stats = [...block.matchAll(/^(?:ℹ|#) (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gmu)];
    const totals = new Map(stats.map(m => [m[1], Number(m[2])]));
    if (stats.length !== 6 || totals.size !== 6 || totals.get("pass") !== totals.get("tests") ||
        ["fail", "cancelled", "skipped", "todo"].some(key => totals.get(key) !== 0))
      throw Error("SUITE_NODE_INCOMPLETE");
    return totals.get("pass")!;
  }
  return verifyReport({ revision, run, attempt, documents: count("docs:check"), product: count("test"),
    browser: count("test:site") }, revision, run);
}

if (require.main === module) {
  const result = summarize(readFileSync(process.argv[2], "utf8"), process.env.GITHUB_SHA ?? "",
    process.env.GITHUB_RUN_ID ?? "", process.env.GITHUB_RUN_ATTEMPT ?? "");
  console.log("report=" + JSON.stringify(result));
}
