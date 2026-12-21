// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import { parse } from "@babel/parser";
import { copyMembers, type Approval, type MemberBinding, type ScalarType, type Signature } from "../src/extensions";

/** Extrai funções escalares de texto .d.ts sem resolver módulos ou executar a biblioteca. */
export function signaturesFromTypes(text: string, selection: readonly string[], scalarInputs = false): Approval["functions"] {
  return extract(text, selection, { scalarInputs });
}

/** Relaciona nomes da DSL apenas aos membros selecionados de constantes e classes exportadas. */
export function membersFromTypes(text: string, selection: Record<string, MemberBinding>, scalarInputs = false) {
  const links = copyMembers(selection);
  const owners = [...new Set([...links.values()].map(link => link.owner))];
  return { functions: extract(text, owners, { links, scalarInputs }), members: Object.fromEntries(links) };
}

/** Seleciona inscrições cujo adaptador do anfitrião produz um fluxo escalar. */
export function eventsFromTypes(text: string, selection: readonly string[]): Approval["functions"] {
  return extract(text, selection, { events: true });
}

function extract(text: string, selection: readonly string[], options: {
  links?: Map<string, MemberBinding>; events?: boolean; scalarInputs?: boolean;
}): Approval["functions"] {
  const { links, events, scalarInputs } = options;
  if (!selection.length || new Set(selection).size !== selection.length) throw Error("INVALID_SELECTION");
  const statements = parse(text, { sourceType: "module", plugins: [["typescript", { dts: true }]] }).program.body;
  type Declaration = NonNullable<Extract<typeof statements[number], { type: "ExportNamedDeclaration" }>["declaration"]>;
  type ClassNode = Extract<Declaration, { type: "ClassDeclaration" }>;
  type TypeNode = Extract<Declaration, { type: "TSTypeAliasDeclaration" }>["typeAnnotation"];
  const aliases = new Map<string, TypeNode>();
  const functions = new Map<string, Signature[]>();
  const names = new Map<string, string>();
  function expose(name: string, local: string) {
    if (!selection.includes(name) || name === "default") return;
    if (names.has(name) && names.get(name) !== local) throw Error("AMBIGUOUS_EXPORT:" + name);
    names.set(name, local);
  }
  const localTypes = new Set<string>();
  for (const statement of statements) {
    const decl = statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration"
      ? statement.declaration : statement;
    if (statement.type === "ExportNamedDeclaration" && !statement.source) {
      // Babel também marca "export declare function" como type. O filtro vale só para listas.
      if ((decl?.type === "TSDeclareFunction" || (links && decl?.type === "ClassDeclaration")) && decl.id)
        expose(decl.id.name, decl.id.name);
      if (decl?.type === "VariableDeclaration" && decl.kind === "const") {
        for (const { id } of decl.declarations) if (id.type === "Identifier") expose(id.name, id.name);
      }
      for (const spec of statement.specifiers) {
        if (statement.exportKind === "type" || spec.type !== "ExportSpecifier" || spec.exportKind === "type") continue;
        expose(spec.exported.type === "Identifier" ? spec.exported.name : spec.exported.value, spec.local.name);
      }
    }
    if (decl?.type === "ImportDeclaration") for (const s of decl.specifiers) localTypes.add(s.local.name);
    if (decl && "id" in decl && decl.id?.type === "Identifier") localTypes.add(decl.id.name);
    if (decl?.type === "TSTypeAliasDeclaration" && !decl.typeParameters) {
      if (aliases.has(decl.id.name)) throw Error("AMBIGUOUS_ALIAS");
      aliases.set(decl.id.name, decl.typeAnnotation);
    }
  }
  function resolveType(type: TypeNode, allowSignal = false): TypeNode {
    const seen = new Set<string>();
    while (true) {
      if (type.type === "TSParenthesizedType") { type = type.typeAnnotation; continue; }
      if (type.type !== "TSTypeReference" || type.typeName.type !== "Identifier" || type.typeParameters) return type;
      const name = type.typeName.name;
      if (allowSignal && name === "AbortSignal" && !localTypes.has(name)) return type;
      const next = aliases.get(name);
      if (!next || seen.has(name)) throw Error("UNSUPPORTED_TYPE");
      seen.add(name);
      type = next;
    }
  }
  function scalar(input: TypeNode): ScalarType {
    const type = resolveType(input);
    if (type.type === "TSNumberKeyword") return "number";
    if (type.type === "TSStringKeyword") return "string";
    if (type.type === "TSBooleanKeyword") return "boolean";
    throw Error("UNSUPPORTED_TYPE");
  }
  // A projeção só restringe entradas. O contrato de saída continua exato.
  function scalarInput(type: TypeNode): ScalarType {
    if (scalarInputs !== true || type.type !== "TSUnionType") return scalar(type);
    const pending: TypeNode[] = [type];
    const expanded = new Set<TypeNode>();
    let item: ScalarType | undefined;
    while (pending.length) {
      const current = resolveType(pending.pop()!);
      if (current.type === "TSUnionType") {
        if (expanded.has(current)) throw Error("UNSUPPORTED_TYPE");
        expanded.add(current);
        for (const child of current.types) pending.push(child);
      } else if (current.type !== "TSNullKeyword" && current.type !== "TSUndefinedKeyword") {
        if (item) throw Error("UNSUPPORTED_TYPE");
        item = scalar(current);
      }
    }
    if (!item) throw Error("UNSUPPORTED_TYPE");
    return item;
  }
  type Callable = Extract<ClassNode["body"]["body"][number], { type: "TSDeclareMethod" }>
    | Extract<Declaration, { type: "TSDeclareFunction" }> | Extract<TypeNode, { type: "TSFunctionType" }>
    | Extract<Extract<TypeNode, { type: "TSTypeLiteral" }>["members"][number], { type: "TSCallSignatureDeclaration" | "TSMethodSignature" }>;
  function eventItem(parameters: TypeNode[], result: TypeNode): ScalarType {
    const [emit, close, fail, signal] = parameters;
    if (parameters.length !== 4 || signal.type !== "TSTypeReference" || signal.typeName.type !== "Identifier" ||
        signal.typeName.name !== "AbortSignal" || signal.typeParameters) throw Error("UNSUPPORTED_EVENT");
    if (result.type !== "TSVoidKeyword" && !(result.type === "TSTypeReference" &&
        result.typeName.type === "Identifier" && result.typeName.name === "Promise" && !localTypes.has("Promise") &&
        result.typeParameters?.params.length === 1 && resolveType(result.typeParameters.params[0]).type === "TSVoidKeyword"))
      throw Error("UNSUPPORTED_EVENT");
    for (const [index, callback] of [emit, close, fail].entries()) {
      if (callback.type !== "TSFunctionType" || callback.typeParameters || callback.parameters.length !== (index ? 0 : 1) ||
          callback.typeAnnotation?.type !== "TSTypeAnnotation" ||
          resolveType(callback.typeAnnotation.typeAnnotation).type !== "TSVoidKeyword") throw Error("UNSUPPORTED_CALLBACK");
    }
    const item = emit.type === "TSFunctionType" && emit.parameters[0];
    if (!item || item.type !== "Identifier" || item.optional || item.name === "this" ||
        item.typeAnnotation?.type !== "TSTypeAnnotation") throw Error("UNSUPPORTED_CALLBACK");
    return scalar(item.typeAnnotation.typeAnnotation);
  }
  function addSignature(name: string, fn: Callable) {
    const declaration = fn.type === "TSDeclareFunction" || fn.type === "TSDeclareMethod";
    const annotation = declaration ? fn.returnType : fn.typeAnnotation;
    if (fn.typeParameters || annotation?.type !== "TSTypeAnnotation") throw Error("UNSUPPORTED_SIGNATURE");
    const parameters = declaration ? fn.params : fn.parameters;
    let optional = 0;
    const inputs = parameters.map((parameter, index) => {
      if (parameter.type !== "Identifier" || parameter.name === "this" ||
          parameter.typeAnnotation?.type !== "TSTypeAnnotation") throw Error("UNSUPPORTED_PARAMETER");
      if (parameter.optional) {
        if (scalarInputs !== true) throw Error("UNSUPPORTED_PARAMETER");
        if (++optional >= 64) throw Error("OPTIONAL_ARITY_LIMIT");
      } else if (optional) throw Error("UNSUPPORTED_PARAMETER");
      return resolveType(parameter.typeAnnotation.typeAnnotation, !optional && index === parameters.length - 1);
    });
    const result = resolveType(annotation.typeAnnotation);
    if (events) {
      if (functions.has(name)) throw Error("AMBIGUOUS_EVENT");
      functions.set(name, [{ args: [], returns: eventItem(inputs, result), iteration: "stream" }]);
      return;
    }
    const args: ScalarType[] = [];
    let signal = false;
    for (const type of inputs) {
      if (type.type === "TSTypeReference" && type.typeName.type === "Identifier" &&
          type.typeName.name === "AbortSignal" && !type.typeParameters) signal = true;
      else args.push(scalarInput(type));
    }
    const variants = functions.get(name) ?? [];
    if (signal && !(result.type === "TSTypeReference" && result.typeName.type === "Identifier" &&
        result.typeName.name === "Promise")) throw Error("UNSUPPORTED_SIGNATURE");
    if (result.type === "TSTypeReference" && result.typeName.type === "Identifier" &&
        !localTypes.has(result.typeName.name) && result.typeParameters?.params.length === 1) {
      const returns = scalar(result.typeParameters.params[0]);
      switch (result.typeName.name) {
        case "Promise": variants.push(signal ? { args, returns, async: true, signal: "last" } : { args, returns, async: true }); break;
        case "Iterable": variants.push({ args, returns, iteration: "sync" }); break;
        case "ReadableStream": variants.push({ args, returns, iteration: "stream" }); break;
        case "AsyncIterable": variants.push({ args, returns, iteration: "async" }); break;
        default: throw Error("UNSUPPORTED_TYPE");
      }
    } else variants.push({ args, returns: scalar(result) });
    if (optional) {
      const complete = variants.pop()!;
      for (let count = args.length - optional; count < args.length; count++)
        variants.push({ ...complete, args: args.slice(0, count) });
      variants.push(complete);
    }
    functions.set(name, variants);
  }
  const selected = new Set(names.values());
  const objects = new Map<string, ClassNode | Extract<TypeNode, { type: "TSTypeLiteral" }>>();
  for (const statement of statements) {
    const decl = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
    if (links && decl?.type === "ClassDeclaration" && decl.id && selected.has(decl.id.name)) {
      if (objects.has(decl.id.name)) throw Error("UNSUPPORTED_OWNER");
      objects.set(decl.id.name, decl);
    }
    if (decl?.type === "TSDeclareFunction" && decl.id && selected.has(decl.id.name)) {
      if (links) throw Error("UNSUPPORTED_OWNER");
      addSignature(decl.id.name, decl);
    }
    if (decl?.type !== "VariableDeclaration" || decl.kind !== "const") continue;
    for (const { id, init } of decl.declarations) {
      if (id.type !== "Identifier" || !selected.has(id.name)) continue;
      if (init || id.typeAnnotation?.type !== "TSTypeAnnotation") throw Error("UNSUPPORTED_SIGNATURE");
      const type = resolveType(id.typeAnnotation.typeAnnotation);
      if (links) {
        if (type.type !== "TSTypeLiteral" || objects.has(id.name)) throw Error("UNSUPPORTED_OWNER");
        objects.set(id.name, type);
      } else if (type.type === "TSFunctionType") addSignature(id.name, type);
      else if (type.type === "TSTypeLiteral" && type.members.length) {
        for (const member of type.members) {
          if (member.type !== "TSCallSignatureDeclaration") throw Error("UNSUPPORTED_SIGNATURE");
          addSignature(id.name, member);
        }
      } else throw Error("UNSUPPORTED_SIGNATURE");
    }
  }
  const manifest: Approval["functions"] = Object.create(null);
  if (links) for (const [alias, link] of links) {
    const local = names.get(link.owner);
    const object = local && objects.get(local);
    if (!object) throw Error("NOT_EXPORTED:" + link.owner);
    const isStatic = link.kind === "staticMethod" || link.kind === "staticProperty";
    if (isStatic !== (object.type === "ClassDeclaration")) throw Error("UNSUPPORTED_OWNER");
    const fields = object.type === "ClassDeclaration" ? object.body.body : object.members;
    for (const field of fields) {
      if (field.type !== "TSMethodSignature" && field.type !== "TSPropertySignature" &&
          field.type !== "TSDeclareMethod" && field.type !== "ClassProperty") continue;
      if ((field.type === "TSDeclareMethod" || field.type === "ClassProperty") && !field.static) continue;
      const key = field.key;
      const name = key.type === "Identifier" ? key.name : key.type === "StringLiteral" ? key.value : undefined;
      if (name !== link.member) continue;
      if (field.computed || field.optional || ("accessibility" in field && field.accessibility &&
          field.accessibility !== "public")) throw Error("UNSUPPORTED_MEMBER");
      if ((field.type === "TSMethodSignature" || field.type === "TSDeclareMethod") && field.kind === "method" &&
          (link.kind === "method" || link.kind === "staticMethod")) {
        addSignature(alias, field);
      } else if ((field.type === "TSPropertySignature" || field.type === "ClassProperty") && field.readonly &&
          field.typeAnnotation?.type === "TSTypeAnnotation" &&
          (link.kind === "property" || link.kind === "staticProperty") && !functions.has(alias)) {
        functions.set(alias, [{ args: [], returns: scalar(field.typeAnnotation.typeAnnotation) }]);
      } else throw Error("UNSUPPORTED_MEMBER");
    }
  }
  for (const name of links ? links.keys() : selection) {
    const local = links ? name : names.get(name);
    const variants = local && functions.get(local);
    if (!variants || ["__proto__", "constructor", "prototype"].includes(name)) throw Error("NOT_EXPORTED:" + name);
    manifest[name] = variants.length === 1 ? variants[0] : variants;
  }
  return manifest;
}
