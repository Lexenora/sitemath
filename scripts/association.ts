// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §20
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseExpression } from "@babel/parser";
import { Ajv2020, type ValidateFunction } from "ajv/dist/2020.js";
import { createRegistry, type Approval } from "../src/extensions";
import { eventsFromTypes, membersFromTypes, signaturesFromTypes } from "./extension-manifest";

type Capability = "network" | "storage" | "dom" | "worker";
type HostPolicy = {
  format: "sitemath/host/v1";
  contractSha256: string;
  dependencies: Record<string, string>;
  allow: Capability[];
};
type Association = Pick<Approval, "name" | "version" | "members" | "operators" | "literals"> & {
  format: "sitemath/association/v1";
  typesSha256: string;
  pinContract?: true;
  scalarInputs?: true;
  expose?: string[];
  events?: string[];
  requirements?: {
    language: "0.1";
    dependencies: Record<string, string>;
    capabilities: Capability[];
    effects: "none" | "read" | "write";
    state: "none" | "call" | "registry" | "persistent";
  };
};

// Somente o schema versionado do projeto é compilado. O manifesto nunca fornece um schema.
const schema = JSON.parse(readFileSync("schemas/association-v1.schema.json", "utf8"));
const ajv = new Ajv2020({ strict: true, ownProperties: true }).addSchema(schema, "association");
const validateAssociation = ajv.compile<Association>({ $ref: "association" });
const validateHost = ajv.compile<HostPolicy>({ $ref: "association#/$defs/host" });

/** Lê documentos locais validados pelo schema de build, sem aceitar chaves duplicadas. */
export function readJson<T>(json: string, validate: ValidateFunction<T>, code: string): T {
  if (typeof json !== "string") throw Error(code + "_JSON");
  let data: unknown;
  try { data = JSON.parse(json); } catch { throw Error(code + "_JSON"); }
  if (!validate(data)) throw Error(code);
  // JSON.parse já descartou chaves anteriores. Comparar também as grafias escapadas no texto original.
  const tree = parseExpression(json);
  const pending = [tree];
  while (pending.length) {
    const node = pending.pop()!;
    if (node.type === "ObjectExpression") {
      const seen = new Set<string>();
      for (const field of node.properties) {
        if (field.type !== "ObjectProperty" || field.key.type !== "StringLiteral" || seen.has(field.key.value))
          throw Error("DUPLICATE_ASSOCIATION_KEY");
        seen.add(field.key.value);
        pending.push(field.value as typeof tree);
      }
    }
    // O schema só admite listas de textos, sem objetos aninhados nas listas.
  }
  return data;
}

// A política vem do anfitrião. O conteúdo da associação nunca constitui autorização.
function verifyHost(association: Association, digest: string | undefined, hostJson?: string) {
  if (!Object.hasOwn(association, "requirements")) {
    if (hostJson !== undefined) throw Error("UNEXPECTED_HOST_POLICY");
    return;
  }
  if (hostJson === undefined) throw Error("HOST_POLICY_REQUIRED");
  const policy = readJson(hostJson, validateHost, "INVALID_HOST_POLICY");
  if (policy.contractSha256 !== digest) throw Error("HOST_CONTRACT_MISMATCH");
  const { dependencies, capabilities } = association.requirements!;
  if (Object.hasOwn(dependencies, association.name)) throw Error("SELF_DEPENDENCY");
  const entries = Object.entries(dependencies);
  if (entries.length !== Object.keys(policy.dependencies).length || entries.some(([name, version]) =>
    !Object.hasOwn(policy.dependencies, name) || policy.dependencies[name] !== version))
    throw Error("HOST_DEPENDENCY_MISMATCH");
  if (capabilities.length !== policy.allow.length || capabilities.some(key => !policy.allow.includes(key)))
    throw Error("HOST_CAPABILITY_MISMATCH");
  if (!capabilities.includes("worker") && (association.literals ||
      Object.values(association.operators ?? {}).some(operator => Object.hasOwn(operator, "workerTimeoutMs"))))
    throw Error("WORKER_CAPABILITY_REQUIRED");
}

/** Extrai a aprovação local. Para requirements, hostJson contém a política revisada separadamente pelo anfitrião. */
export function manifestFromJson(declarations: string, json: string, hostJson?: string): Omit<Approval, "load"> {
  const association = readJson(json, validateAssociation, "INVALID_ASSOCIATION");
  if (typeof declarations !== "string" ||
      createHash("sha256").update(declarations, "utf8").digest("hex") !== association.typesSha256)
    throw Error("DECLARATION_MISMATCH");
  const digest = association.pinContract === true ? createHash("sha256").update(json, "utf8").digest("hex") : undefined;
  verifyHost(association, digest, hostJson);
  const { name, version, expose, events, members, operators } = association;
  const selected = [...expose ?? [], ...events ?? [], ...Object.keys(members ?? {})];
  if (new Set(selected).size !== selected.length) throw Error("AMBIGUOUS_EXPOSURE");
  const functions = expose ? signaturesFromTypes(declarations, expose, association.scalarInputs) :
    Object.create(null) as Approval["functions"];
  if (events) Object.assign(functions, eventsFromTypes(declarations, events));
  const result: Omit<Approval, "load"> = { name, version, functions };
  if (members) {
    const extracted = membersFromTypes(declarations, members, association.scalarInputs);
    Object.assign(functions, extracted.functions);
    result.members = extracted.members;
  }
  if (operators) result.operators = operators;
  if (association.literals) result.literals = association.literals;
  if (digest) result.contractSha256 = digest;
  // Reutiliza a validação semântica. Nenhum registro nem carregador entra no JSON gerado.
  createRegistry([{ ...result, load() { throw Error("BUILD_ONLY"); } }]);
  return result;
}
