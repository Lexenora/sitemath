// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §22
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

type History = {
  latest: string;
  states: { digest: string }[];
  releases: { digest: string }[];
};

/** Adapta apenas o cabeçalho gerado pelo portal oficial. Preserva as URLs relativas de cada documento. */
export function recentSelector(html: string, history: History): string {
  const { latest, states, releases } = history;
  if (states.length <= 10) return html;
  const selector = /<select id="version">([\s\S]*?)<\/select><\/label>(\s*<button [^>]+>[^<]+<\/button>)/u.exec(html);
  if (!selector) throw Error("PORTAL_SELECTOR_MISSING");
  const options = [...selector[1].matchAll(/<option value="([./a-zA-Z0-9_-]+)"( selected)?>([^<]*)<\/option>/gu)];
  const byDigest = new Map(states.map(({ digest }, i) => [digest, options[i]]));
  const order = [...new Set(releases.map(r => r.digest).reverse())];
  if (order[0] !== latest || order.length !== states.length || byDigest.size !== states.length ||
      order.some(key => !byDigest.has(key)) || options.length !== states.length ||
      options.some((item, i) => !item[2] && !item[1].split("/").includes(states[i].digest)) ||
      options.map(item => item[0]).join("") !== selector[1] || options.filter(item => item[2]).length !== 1)
    throw Error("PORTAL_SELECTOR_MISMATCH");

  const choices = order.map(key => byDigest.get(key)!);
  const recent = choices.slice(0, 10);
  const selected = choices.find(item => item[2])!;
  const current = recent.includes(selected) ? selected : recent[0];
  const listing = recent.map(item => '<option value="' + item[1] + '"' +
    (item === current ? " selected" : "") + ">" + item[3] + "</option>").join("");
  const older = choices.slice(10).map(item => '<li><a href="' + item[1] + '"' +
    (item === selected ? ' aria-current="true"' : "") + ">" + item[3] + "</a></li>").join("");
  const note = selected === current ? "" : "<p>Estado arquivado · " + selected[3] + "</p>";
  const header = '<select id="version">' + listing + "</select></label>" + selector[2] + note +
    "<details><summary>Estados anteriores</summary><ul>" + older + "</ul></details>";
  return html.slice(0, selector.index) + header + html.slice(selector.index + selector[0].length);
}

/** Opera na cópia estática do SiteMath, sem alterar inventário, fontes ou cache do gerador. */
export function prepareSelectors(directory: string, history: History) {
  for (const path of readdirSync(directory, { recursive: true, encoding: "utf8" })) {
    if (path !== "index.html" && !path.endsWith(".md.html")) continue;
    const target = resolve(directory, path);
    const root = relative(dirname(target), dirname(directory)).replaceAll("\\", "/");
    const html = recentSelector(readFileSync(target, "utf8"), history);
    writeFileSync(target, html
      .replace("</title>", '</title><link rel="icon" href="' + root + '/brand/favicon.svg" type="image/svg+xml">')
      .replace("<header>", '<header><p><a href="' + root + '/"><img src="' + root +
        '/brand/horizontal-light.svg" alt="SiteMath" width="156" height="36"></a></p>'));
  }
}
