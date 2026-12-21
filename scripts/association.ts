// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §20
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { parseExpression } from "@babel/parser";
import { Ajv2020 } from "ajv/dist/2020.js";
import { createRegistry, type Approval } from "../src/extensions";
import { membersFromTypes, signaturesFromTypes } from "./extension-manifest";

type Association = Pick<Approval, "name" | "version" | "members" | "operators" | "literals"> & {
  format: "sitemath/association/v1";
  typesSha256: string;
  pinContract?: true;
  expose?: string[];
};

// Somente o schema versionado do projeto é compilado. O manifesto nunca fornece um schema.
const schema = JSON.parse(readFileSync("schemas/association-v1.schema.json", "utf8"));
const validate = new Ajv2020({ strict: true, ownProperties: true }).compile<Association>(schema);

function readAssociation(json: string): Association {
  if (typeof json !== "string") throw Error("INVALID_ASSOCIATION_JSON");
  let data: unknown;
  try { data = JSON.parse(json); } catch { throw Error("INVALID_ASSOCIATION_JSON"); }
  if (!validate(data)) throw Error("INVALID_ASSOCIATION");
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

/** Constrói dados de aprovação a partir de texto local. O anfitrião decide se fornece um carregador. */
export function manifestFromJson(declarations: string, json: string): Omit<Approval, "load"> {
  const association = readAssociation(json);
  if (typeof declarations !== "string" ||
      createHash("sha256").update(declarations, "utf8").digest("hex") !== association.typesSha256)
    throw Error("DECLARATION_MISMATCH");
  const { name, version, expose, members, operators } = association;
  const functions = expose ? signaturesFromTypes(declarations, expose) : Object.create(null) as Approval["functions"];
  const result: Omit<Approval, "load"> = { name, version, functions };
  if (members) {
    for (const symbol of Object.keys(members)) if (Object.hasOwn(functions, symbol)) throw Error("AMBIGUOUS_EXPOSURE");
    const extracted = membersFromTypes(declarations, members);
    Object.assign(functions, extracted.functions);
    result.members = extracted.members;
  }
  if (operators) result.operators = operators;
  if (association.literals) result.literals = association.literals;
  if (association.pinContract === true)
    result.contractSha256 = createHash("sha256").update(json, "utf8").digest("hex");
  // Reutiliza a validação semântica. Nenhum registro nem carregador entra no JSON gerado.
  createRegistry([{ ...result, load() { throw Error("BUILD_ONLY"); } }]);
  return result;
}
