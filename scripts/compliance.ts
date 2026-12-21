// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §§20–21
import { readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { manifestFromJson, readJson } from "./association";

/** A declaração pertence ao integrador. A conferência não executa o adaptador nem concede permissões. */
interface Declaration {
  library: string;
  integrationVersion: string;
  siteMath: string;
  symbols: string[];
  profiles: string[];
  modes: string[];
  permissions: string[];
  verdict: string;
}
const read = (file: string) => readFileSync(file, "utf8");
const validate = new Ajv2020({ strict: true, ownProperties: true })
  .compile<Declaration>(JSON.parse(read("schemas/compliance-v1.schema.json")));

/** Confere o relatório para este checkout e devolve o manifesto sem carregador. */
export function reviewIntegration(types: string, association: string, declaration: string, policy?: string) {
  const manifest = manifestFromJson(types, association, policy);
  const report = readJson(declaration, validate, "INVALID_COMPLIANCE_REPORT");
  if (manifest.name !== report.library || manifest.version !== report.integrationVersion ||
      report.siteMath !== JSON.parse(read("package.json")).version) throw Error("REPORT_IDENTITY");
  const matches = (actual: string[], stated: string[]) =>
    actual.length === stated.length && actual.every(value => stated.includes(value));
  if (!matches(Object.keys(manifest.functions), report.symbols)) throw Error("REPORT_SYMBOLS");
  const required = JSON.parse(association).requirements?.capabilities;
  const usesWorker = !!manifest.literals ||
    Object.values(manifest.operators ?? {}).some(op => op.workerTimeoutMs !== undefined);
  if (!matches(required ?? (usesWorker ? ["worker"] : []), report.permissions)) throw Error("REPORT_PERMISSIONS");

  const profiles = new Set(["tipos"]);
  const buildOnly = report.modes.length === 1 && report.modes[0] === "build";
  if (!buildOnly) {
    profiles.add("API");
    if (report.modes.includes("global")) profiles.add("global");
    for (const signature of Object.values(manifest.functions)) {
      for (const variant of Array.isArray(signature) ? signature : [signature]) {
        if (variant.async) profiles.add("assíncrono");
        if (variant.iteration) profiles.add("fluxos");
      }
    }
    if (manifest.operators || manifest.literals) {
      profiles.add("linguagem");
      if (!report.modes.includes("global") || (manifest.literals && !report.modes.includes("encapsulada")))
        throw Error("REPORT_MODES");
    }
    if (report.modes.includes("encapsulada") && !manifest.literals) throw Error("REPORT_MODES");
  }
  if (report.profiles.includes("completo") && profiles.size === 6) profiles.add("completo");
  if (!matches([...profiles], report.profiles)) throw Error("REPORT_PROFILES");
  return { manifest, verdict: report.verdict };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length !== 3 && args.length !== 4) throw Error("USO: tipos associação declaração [política]");
  const [types, association, declaration, policy] = args.map(read);
  const { manifest, verdict } = reviewIntegration(types, association, declaration, policy);
  console.log(JSON.stringify({ checked: "metadata", library: manifest.name, version: manifest.version,
    symbols: Object.keys(manifest.functions), declaredVerdict: verdict }));
}
