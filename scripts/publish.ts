// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { execFileSync } from "node:child_process";

/** Despacha somente o workflow Pages na revisão íntegra da primária. */
function execute({ args }: { args: string[] }) {
  const git = (...argv: string[]): string => execFileSync("git", argv, { encoding: "utf8" }).trim();
  if (args.length === 1 && args[0] === "--dry-run") {
    return { ok: true, revision: git("rev-parse", "HEAD"), effect: "preview" };
  }
  if (args.length || git("branch", "--show-current") !== "main" || git("status", "--porcelain") ||
      git("rev-parse", "HEAD") !== git("ls-remote", "origin", "refs/heads/main").split(/\s/)[0]) {
    throw new Error("PUBLISH_REQUER_MAIN_LIMPA_E_SINCRONIZADA");
  }
  execFileSync("gh", ["workflow", "run", "pages.yml", "--ref", "main"], { stdio: "inherit", timeout: 60000 });
  return { ok: true, effect: "dispatched" };
}
export = execute;
