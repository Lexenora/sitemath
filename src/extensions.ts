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
export interface Signature { args: readonly ScalarType[]; returns: ScalarType; async?: boolean }
/** Superfície fornecida pelo anfitrião após o carregamento da versão aprovada. */
export interface Implementation { version: string; functions: Record<string, unknown> }
/** Aprovação explícita de funções escalares do anfitrião. */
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
  waiters: Set<() => void>;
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
            !types.has(variant.returns) || (variant.async !== undefined && typeof variant.async !== "boolean"))
          fail("INVALID_SIGNATURE");
        const key = variant.args.join(",");
        if (unique.has(key)) fail("AMBIGUOUS_SIGNATURE");
        unique.add(key);
        copies.push({ args: [...variant.args], returns: variant.returns, async: variant.async === true });
      }
      signatures.set(name, copies);
    }
    if (!signatures.size) fail("INVALID_APPROVAL");
    entries.set(approval.name, { signatures, version: approval.version, status: "unverified",
      load: approval.load, controller: new AbortController(), calls: new Map(), waiters: new Set() });
  }
  const registry: Registry = Object.freeze({
    status(name: string) { return entries.get(name)?.status ?? "absent"; },
    revoke(name: string) {
      const entry = entries.get(name);
      if (!entry || entry.status === "revoked") return;
      entry.status = "revoked";
      entry.calls.clear();
      entry.controller.abort();
      for (const wake of [...entry.waiters]) wake();
    }
  });
  contexts.set(registry, entries);
  return registry;
}

function discover(entry: Entry): void {
  if (entry.status !== "unverified") return;
  entry.status = "loading";
  const signal = entry.controller.signal;
  // O registro possui a carga. Cada formulário pode retirar sua espera separadamente.
  const done = () => { for (const wake of [...entry.waiters]) wake(); };
  const load = entry.load;
  Promise.resolve().then(() => signal.aborted ? null : load(signal)).then(implementation => {
    if (signal.aborted) return;
    const version = implementation && Object.getOwnPropertyDescriptor(implementation, "version")?.value;
    const surface = implementation && Object.getOwnPropertyDescriptor(implementation, "functions")?.value;
    const calls = new Map<string, Function>();
    if (version === entry.version && surface && typeof surface === "object") {
      for (const name of entry.signatures.keys()) {
        const fn = Object.getOwnPropertyDescriptor(surface, name)?.value;
        if (typeof fn === "function") calls.set(name, fn);
      }
    }
    if (signal.aborted) return;
    if (calls.size !== entry.signatures.size) { entry.status = "incompatible"; return; }
    entry.calls = calls;
    entry.status = "available";
  }).catch(() => { if (!signal.aborted) entry.status = "failed"; }).finally(done);
}

function matches(value: unknown, type: ScalarType): boolean {
  return typeof value === type && (type !== "number" || Number.isFinite(value));
}

/** Estabelece uma vista privada para as declarações do bloco. */
export async function bind(imports: readonly Binding[], registry: Registry | null, signal: AbortSignal) {
  const entries = registry ? contexts.get(registry) : undefined;
  const declarations = imports.map(binding => ({ ...binding }));
  function available(binding: Binding): boolean {
    const entry = entries?.get(binding.library);
    return entry?.status === "available" && entry.calls.has(binding.symbol);
  }
  function check(allowPending = false) {
    for (const binding of declarations) if (binding.required && !available(binding)) {
      const entry = entries?.get(binding.library);
      if (!entry) fail("DEPENDENCY_ABSENT", binding);
      if (!entry.signatures.has(binding.symbol)) fail("DEPENDENCY_UNEXPOSED", binding);
      if (allowPending && (entry.status === "unverified" || entry.status === "loading")) continue;
      fail("DEPENDENCY_" + entry.status.toUpperCase(), binding);
    }
  }
  function prepare(aliases: readonly string[]) {
    check(true);
    const selected = new Set<Entry>();
    for (const b of declarations) if (b.required || aliases.includes(b.alias)) {
      const entry = entries?.get(b.library);
      if (entry?.signatures.has(b.symbol)) selected.add(entry);
    }
    for (const entry of selected) discover(entry);
    if (![...selected].some(entry => entry.status === "loading")) return;
    return new Promise<void>((resolve, reject) => {
      const finish = () => {
        signal.removeEventListener("abort", finish);
        for (const entry of selected) entry.waiters.delete(wake);
        resolve();
      };
      const wake = () => {
        try { check(true); } catch (error) { reject(error); finish(); return; }
        if (![...selected].some(entry => entry.status === "loading")) finish();
      };
      signal.addEventListener("abort", finish, { once: true });
      for (const entry of selected) entry.waiters.add(wake);
    });
  }
  await prepare([]);
  if (signal.aborted) throw Error("DISPOSED");
  check();
  const required = new Set(declarations.filter(b => b.required).map(b => entries!.get(b.library)!));
  return {
    check, prepare,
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
      if (spec.async) {
        const owners = new Set([...required, entry]);
        return new Promise<unknown>((resolve, reject) => {
          let done = false;
          const finish = (value: unknown, failed = false) => {
            if (done) return;
            done = true;
            signal.removeEventListener("abort", cancel);
            for (const owner of owners) owner.controller.signal.removeEventListener("abort", cancel);
            try {
              signal.throwIfAborted();
              check();
              if (!available(binding)) fail("DEPENDENCY_REVOKED", binding);
              if (failed) fail("EXTENSION_FAILED", binding);
              if (!matches(value, spec.returns)) fail("INVALID_EXTENSION_RESULT", binding);
              resolve(value);
            } catch (error) { reject(error); }
          };
          const cancel = () => finish(undefined, true);
          // Reconhece Promise inclusive de outro contexto, sem chamar then de objetos arbitrários.
          try { Promise.prototype.then.call(result, (value: unknown) => finish(value), cancel); }
          catch { finish(undefined); return; }
          if (signal.aborted || [...owners].some(owner => owner.controller.signal.aborted)) { cancel(); return; }
          signal.addEventListener("abort", cancel, { once: true });
          for (const owner of owners) owner.controller.signal.addEventListener("abort", cancel, { once: true });
        });
      }
      if (result instanceof Promise) { void result.catch(() => {}); fail("INVALID_EXTENSION_RESULT", binding); }
      if (!available(binding) || !matches(result, spec.returns)) fail("INVALID_EXTENSION_RESULT", binding);
      return result;
    }
  };
}
