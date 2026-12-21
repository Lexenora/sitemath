// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

/** Distingue registros criados nesta instância de objetos de mesma forma. */
export function isRegistry(value: Registry): boolean { return contexts.has(value); }

/** Declaração lógica extraída sem resolver ou carregar a implementação. */
export interface Binding {
  library: string;
  required: boolean;
  symbol: string;
  alias: string;
  line: number;
  column: number;
}

/** Tipos primitivos que podem cruzar a fronteira de uma função pura. */
export type ScalarType = "string" | "boolean" | "number";
/** Contrato de chamada com aridade exata, sem acesso a objetos da linguagem. */
export interface Signature { args: readonly ScalarType[]; returns: ScalarType }
/** Superfície fornecida pelo anfitrião após o carregamento da versão aprovada. */
export interface Implementation { version: string; functions: Record<string, unknown> }
/** Aprovação explícita de um conjunto de funções síncronas do anfitrião. */
export interface Approval {
  name: string;
  version: string;
  functions: Record<string, Signature | readonly Signature[]>;
  load: (signal: AbortSignal) => Implementation | Promise<Implementation>;
}
/** Situação observável da descoberta no contexto de um registro. */
export type Status = "unverified" | "loading" | "available" | "absent" | "incompatible" | "failed" | "revoked";
/** A instância aprovada deve pertencer a um só contexto de confiança. */
export interface Registry {
  status(name: string): Status;
  revoke(name: string): void;
}

type Entry = {
  version: string;
  signatures: Map<string, Signature[]>;
  load: Approval["load"];
  controller: AbortController;
  status: Status;
  pending?: Promise<void>;
  calls: Map<string, Function>;
};
const contexts = new WeakMap<Registry, Map<string, Entry>>();
const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const types = new Set(["string", "number", "boolean"]);
const protectedNames = new Set(["constructor", "prototype", "__proto__"]);

/** Aceita identificadores lógicos sem caminhos, esquemas ou referências globais. */
export function validName(name: string): boolean {
  return typeof name === "string" && /^[A-Za-z_][A-Za-z0-9_-]*$/u.test(name) && !protectedNames.has(name);
}

function fail(code: string, binding?: Binding): never {
  const message = binding ? code + " " + binding.library + "." + binding.symbol : code;
  throw Object.assign(Error(message), { code, line: binding?.line ?? 0, column: binding?.column ?? 0 });
}

/** Copia somente o manifesto aprovado. A descoberta ocorre no primeiro vínculo. */
export function createRegistry(approvals: readonly Approval[]): Registry {
  const entries = new Map<string, Entry>();
  for (const approval of approvals) {
    if (!validName(approval?.name) || entries.has(approval.name) || typeof approval.version !== "string" ||
        !/^\d+\.\d+\.\d+$/u.test(approval.version) || typeof approval.load !== "function" ||
        !approval.functions || typeof approval.functions !== "object") fail("INVALID_APPROVAL");
    const signatures = new Map<string, Signature[]>();
    for (const [name, spec] of Object.entries(approval.functions)) {
      const variants: readonly Signature[] = Array.isArray(spec) ? spec : [spec as Signature];
      if (!identifier.test(name) || !validName(name) || !variants.length) fail("INVALID_SIGNATURE");
      const unique = new Set<string>();
      const copies: Signature[] = [];
      for (const variant of variants) {
        if (!Array.isArray(variant?.args) || !Array.from(variant.args).every(t => types.has(t)) ||
            !types.has(variant.returns)) fail("INVALID_SIGNATURE");
        const key = variant.args.join(",");
        if (unique.has(key)) fail("AMBIGUOUS_SIGNATURE");
        unique.add(key);
        copies.push({ args: [...variant.args], returns: variant.returns });
      }
      signatures.set(name, copies);
    }
    if (!signatures.size) fail("INVALID_APPROVAL");
    entries.set(approval.name, { signatures, version: approval.version, status: "unverified",
      load: approval.load, controller: new AbortController(), calls: new Map() });
  }
  const registry: Registry = Object.freeze({
    status(name: string) { return entries.get(name)?.status ?? "absent"; },
    revoke(name: string) {
      const entry = entries.get(name);
      if (!entry || entry.status === "revoked") return;
      entry.status = "revoked";
      entry.calls.clear();
      entry.controller.abort();
    }
  });
  contexts.set(registry, entries);
  return registry;
}

function discover(entry: Entry): Promise<void> {
  if (entry.pending) return entry.pending;
  if (entry.status === "revoked") return Promise.resolve();
  entry.status = "loading";
  const signal = entry.controller.signal;
  // Uma única promessa por aprovação. A revogação solta consumidores mesmo se o loader não cooperar.
  entry.pending = new Promise<void>(resolve => {
    const done = () => { signal.removeEventListener("abort", done); resolve(); };
    signal.addEventListener("abort", done, { once: true });
    const load = entry.load;
    Promise.resolve().then(() => signal.aborted ? null : load(signal)).then(implementation => {
      if (signal.aborted) return;
      if (!implementation || implementation.version !== entry.version) { entry.status = "incompatible"; return; }
      const calls = new Map<string, Function>();
      for (const name of entry.signatures.keys()) {
        const fn = Object.getOwnPropertyDescriptor(implementation.functions, name)?.value;
        if (typeof fn !== "function") { entry.status = "incompatible"; return; }
        calls.set(name, fn);
      }
      if (!signal.aborted) { entry.calls = calls; entry.status = "available"; }
    }).catch(() => { if (!signal.aborted) entry.status = "failed"; }).finally(done);
  });
  return entry.pending;
}

function matches(value: unknown, type: ScalarType): boolean {
  return typeof value === type && (type !== "number" || Number.isFinite(value));
}

/** Estabelece uma vista privada para as declarações do bloco. */
export async function bind(imports: readonly Binding[], registry: Registry | null) {
  const entries = registry ? contexts.get(registry) : undefined;
  const declarations = imports.map(binding => ({ ...binding }));
  await Promise.all(declarations.map(({ library, symbol }) => {
    const entry = entries?.get(library);
    if (entry?.signatures.has(symbol)) return discover(entry);
  }));
  function available(binding: Binding): boolean {
    const entry = entries?.get(binding.library);
    return entry?.status === "available" && entry.calls.has(binding.symbol);
  }
  function check() {
    for (const binding of declarations) if (binding.required && !available(binding)) {
      const state = entries?.get(binding.library)?.status;
      fail("DEPENDENCY_" + (state === "available" || state === "unverified" ? "UNEXPOSED" : (state ?? "absent").toUpperCase()), binding);
    }
  }
  check();
  return {
    check,
    has(alias: string) { return declarations.some(b => b.alias === alias); },
    query(library: string, symbol?: string) {
      const selected = declarations.filter(b => b.library === library && (symbol === undefined || b.symbol === symbol));
      if (!selected.length) fail("UNDECLARED_DEPENDENCY");
      return selected.every(available);
    },
    call(alias: string, args: unknown[]) {
      const binding = declarations.find(b => b.alias === alias);
      if (!binding || !available(binding)) fail("DEPENDENCY_UNAVAILABLE", binding);
      const entry = entries!.get(binding.library)!;
      const spec = entry.signatures.get(binding.symbol)!.find(s =>
        args.length === s.args.length && args.every((value, i) => matches(value, s.args[i])));
      if (!spec) fail("INVALID_EXTENSION_ARGUMENTS", binding);
      const fn = entry.calls.get(binding.symbol)!;
      let result: unknown;
      try { result = fn(...args); } catch { fail("EXTENSION_FAILED", binding); }
      if (result instanceof Promise) { void result.catch(() => {}); fail("INVALID_EXTENSION_RESULT", binding); }
      if (!available(binding) || !matches(result, spec.returns)) fail("INVALID_EXTENSION_RESULT", binding);
      return result;
    }
  };
}
