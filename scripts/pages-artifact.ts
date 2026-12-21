// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§14, 18 e 22
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

type Upload = { name: string; id: string; sha: string };
type Index = { total_count: number; artifacts: Array<{
  id: number; name: string; expired: boolean; size_in_bytes: number; workflow_run: { head_sha: string };
}> };

/** A listagem por nome pode demorar após o envio. Somente ausência transitória permite nova consulta. */
export async function confirmUpload(upload: Upload, read: () => Index, pause: (ms: number) => Promise<void> = delay) {
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await pause(attempt * 2000);
    const { total_count, artifacts } = read();
    if (!Array.isArray(artifacts) || total_count !== artifacts.length || total_count > 1)
      throw Error("PAGES_ARTIFACT_INDEX");
    if (!total_count) continue;
    const item = artifacts[0];
    if (item?.name !== upload.name || !Number.isSafeInteger(item.id) || String(item.id) !== upload.id ||
        item.workflow_run?.head_sha !== upload.sha || item.expired !== false ||
        !Number.isSafeInteger(item.size_in_bytes) || item.size_in_bytes < 1) throw Error("PAGES_ARTIFACT_MISMATCH");
    return;
  }
  throw Error("PAGES_ARTIFACT_PENDING");
}

if (require.main === module) {
  const { GITHUB_RUN_ID: run, GITHUB_RUN_ATTEMPT: attempt, GITHUB_SHA: sha, PAGES_ARCHIVE: name,
    PAGES_UPLOAD_ID: id } = process.env;
  if (!run || !attempt || !id || ![run, attempt, id].every(value => /^[1-9]\d*$/u.test(value)) ||
      !sha || !/^[a-f0-9]{40}$/u.test(sha) || name !== "github-pages-" + attempt) throw Error("PAGES_ARTIFACT_CONTEXT");
  const endpoint = "repos/{owner}/{repo}/actions/runs/" + run + "/artifacts?name=" + name;
  void confirmUpload({ id, sha, name }, () => JSON.parse(execFileSync("gh", ["api", endpoint], {
    encoding: "utf8", timeout: 15000, windowsHide: true
  }))).then(() => console.log("PAGES_ARTIFACT_OK", name, id, sha)).catch(error => {
    console.error(error instanceof Error ? error.message : "PAGES_ARTIFACT_FAILED");
    process.exitCode = 1;
  });
}
