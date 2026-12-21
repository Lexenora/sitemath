// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import { executeHook } from "./worker-hook.js";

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
export interface Signature {
  args: readonly ScalarType[];
  returns: ScalarType;
  async?: boolean;
  /** O adaptador recebe um AbortSignal privado após os escalares da chamada assíncrona. */
  signal?: "last";
  /** A DSL controla o avanço. returns descreve cada item, sem expor o iterador ao programa. */
  iteration?: "sync" | "async" | "stream";
}
/** Cursor privado do executor. Só pode ser aberto no operando direto de for-of. */
export class ExtensionCursor {
  constructor(
    readonly next: () => IteratorResult<unknown> | Promise<IteratorResult<unknown>>,
    readonly returnEarly: () => void | Promise<void>
  ) {}
}
/** Superfície fornecida pelo anfitrião após o carregamento da versão aprovada. */
export interface Implementation {
  version: string;
  /** Identificador gravado ao preparar o adaptador, obrigatório quando a aprovação o exige. */
  contractSha256?: string;
  functions: Record<string, unknown>;
}
/** Associa uma única chamada pública a um dado próprio do anfitrião. */
export interface MemberBinding {
  owner: string;
  member: string;
  kind: "method" | "property" | "staticMethod" | "staticProperty";
}
/** Operador binário que invoca o símbolo importado no escopo de um bloco. */
export interface InfixOperator {
  token: "@" | "^" | "~" | "#";
  precedence: number;
  associativity: "left" | "right";
  /** Opta por um Worker por chamada com prazo integral entre 1 e 30000 ms. */
  workerTimeoutMs?: number;
}
const phases = ["lexical", "syntax", "semantic", "type", "transform"] as const;
/** O núcleo delimita o texto. O adaptador prepara somente o conteúdo deste literal. */
export interface LiteralProfile {
  token: InfixOperator["token"];
  phases: readonly (typeof phases)[number][];
  workerTimeoutMs: number;
}

export interface LiteralUse {
  alias: string;
  text: string;
  origin: { line: number; column: number; token: string; endLine?: number; endColumn?: number };
}

/** Fábrica confiável do anfitrião, fornecida em Implementation.functions para o símbolo isolado. */
export interface WorkerHook { spawn: () => Worker }
/** Aprovação explícita de funções escalares do anfitrião. */
export interface Approval {
  name: string;
  version: string;
  /** SHA-256 do JSON de associação original quando o vínculo exige o contrato exato. */
  contractSha256?: string;
  functions: Record<string, Signature | readonly Signature[]>;
  members?: Record<string, MemberBinding>;
  operators?: Record<string, InfixOperator>;
  literals?: Record<string, LiteralProfile>;
  load: (signal: AbortSignal) => Implementation | Promise<Implementation>;
}
/** Situação observável da descoberta no contexto de um registro. */
export type Status = "unverified" | "loading" | "available" | "absent" | "incompatible" | "failed" | "revoked";
/** A instância aprovada deve pertencer a um só contexto de confiança. */
export interface Registry {
  status(name: string): Status;
  revoke(name: string): void;
  /** Valida uma nova aprovação para a mesma identidade. Só novas montagens passam a usá-la. */
  replace(approval: Approval): void;
}

type Entry = {
  version: string;
  contractSha256?: string;
  signatures: Map<string, Signature[]>;
  members: Map<string, MemberBinding>;
  operators: Map<string, InfixOperator>;
  literals: Map<string, LiteralProfile>;
  load: Approval["load"] | null;
  controller: AbortController;
  status: Status;
  waiters: Set<() => void>;
  calls: Map<string, Function>;
};
const contexts = new WeakMap<Registry, Map<string, Entry>>();
// O marcador não mantém vivo o documento que criou o vínculo.
const pages = new WeakMap<Document, object>();
const owners = new WeakMap<Registry, object>();
const identifier = /^[A-Za-z_][A-Za-z0-9_]*$/u;
const types = new Set(["string", "number", "boolean"]);
const protectedNames = new Set(["constructor", "prototype", "__proto__"]);

/** Aceita identificadores lógicos sem caminhos, esquemas ou referências globais. */
export function validName(name: string): boolean {
  return typeof name === "string" && /^[A-Za-z_][A-Za-z0-9_-]*$/u.test(name) && !protectedNames.has(name);
}

function failure(code: string, binding?: Binding & { endLine?: number; endColumn?: number }) {
  const message = binding ? code + " " + binding.library + "." + binding.symbol : code;
  const span = binding?.endLine ? { endLine: binding.endLine, endColumn: binding.endColumn } : {};
  return Object.assign(Error(message), { code, line: binding?.line ?? 0, column: binding?.column ?? 0 }, span);
}

function fail(code: string, binding?: Binding): never { throw failure(code, binding); }

/** Lê cada dado do contrato uma vez, sem ativar getters nem procurar uma implementação no protótipo. */
function ownData<T extends object, K extends keyof T>(object: T, key: K, code: string): T[K] {
  if (!object || typeof object !== "object") fail(code);
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) fail(code);
  return descriptor.value;
}

/** A iteração de entrada pode ser redefinida. Copiar somente índices próprios e densos. */
function dataList<T>(input: readonly T[], code: string): T[] {
  if (!Array.isArray(input)) fail(code);
  const items: T[] = [];
  for (let index = 0; index < input.length; index++) items.push(ownData(input, index, code));
  return items;
}

function* dataPairs<T>(map: Record<string, T>, code: string): Generator<[string, T]> {
  if (!map || typeof map !== "object" || Array.isArray(map)) fail(code);
  const prototype = Object.getPrototypeOf(map);
  if (prototype !== null && prototype !== Object.prototype) fail(code);
  for (const alias of Reflect.ownKeys(map)) {
    if (typeof alias !== "string" || !validName(alias) || !identifier.test(alias)) fail(code);
    yield [alias, ownData(map, alias, code)];
  }
}

/** Copia a associação sem conferir permissões a outras chaves do objeto. */
export function copyMembers(map: Approval["members"]): Map<string, MemberBinding> {
  const result = new Map<string, MemberBinding>();
  const code = "INVALID_MEMBER";
  if (!map) fail(code);
  for (const [alias, spec] of dataPairs(map, code)) {
    const owner = ownData(spec, "owner", code);
    const member = ownData(spec, "member", code);
    const kind = ownData(spec, "kind", code);
    if (Array.isArray(spec) || Reflect.ownKeys(spec).length !== 3 ||
        !validName(owner) || !identifier.test(owner) || !validName(member) || !identifier.test(member) ||
        !["method", "property", "staticMethod", "staticProperty"].includes(kind)) fail(code);
    if ((kind === "staticMethod" || kind === "staticProperty") &&
        ["name", "length", "caller", "arguments"].includes(member)) fail(code);
    result.set(alias, { owner, member, kind });
  }
  return result;
}

/** Pontuação livre do núcleo. Reconhecer um candidato ainda não lhe concede significado. */
export function isInfixToken(value: string): boolean {
  return value.length === 1 && "@^~#".includes(value);
}

function copyOperators(approval: Approval, signatures: Entry["signatures"]) {
  const result = new Map<string, InfixOperator>();
  const code = "INVALID_OPERATOR";
  if (!("operators" in approval)) return result;
  const map = ownData(approval, "operators", code);
  if (!map) fail(code);
  for (const [name, spec] of dataPairs(map, code)) {
    const token = ownData(spec, "token", code);
    const precedence = ownData(spec, "precedence", code);
    const associativity = ownData(spec, "associativity", code);
    const variants = signatures.get(name);
    const isolated = "workerTimeoutMs" in spec;
    const timeout = isolated ? ownData(spec, "workerTimeoutMs", code) : undefined;
    if (isolated && (typeof timeout !== "number" || !Number.isInteger(timeout) || timeout < 1 ||
        timeout > 30000 || !variants?.every(item => item.async && !item.signal))) fail(code);
    if (Array.isArray(spec) || Reflect.ownKeys(spec).length !== (isolated ? 4 : 3) ||
        typeof token !== "string" || !isInfixToken(token) ||
        !Number.isInteger(precedence) || precedence < 1 || precedence > 7 ||
        (associativity !== "left" && associativity !== "right") ||
        !variants?.every(item => item.args.length === 2 && !item.iteration)) fail(code);
    const op: InfixOperator = { token, precedence, associativity };
    if (isolated) op.workerTimeoutMs = timeout;
    result.set(name, op);
  }
  return result;
}

function copyLiterals(approval: Approval, signatures: Entry["signatures"], members: Entry["members"], operators: Entry["operators"]) {
  const result = new Map<string, LiteralProfile>();
  if (!("literals" in approval)) return result;
  const code = "INVALID_LITERAL_PROFILE";
  const map = ownData(approval, "literals", code);
  if (!map) fail(code);
  for (const [name, spec] of dataPairs(map, code)) {
    const token = ownData(spec, "token", code);
    const workerTimeoutMs = ownData(spec, "workerTimeoutMs", code);
    const list = ownData(spec, "phases", code);
    if (!Array.isArray(list) || list.length > phases.length) fail(code);
    const selected = dataList<LiteralProfile["phases"][number]>(list, code);
    const variants = signatures.get(name);
    if (Array.isArray(spec) || Reflect.ownKeys(spec).length !== 3 || typeof token !== "string" || !isInfixToken(token) ||
        !Number.isInteger(workerTimeoutMs) || workerTimeoutMs < 1 || workerTimeoutMs > 30000 ||
        selected.at(-1) !== "transform" ||
        selected.some((phase, i) => phases.indexOf(phase) <= (i ? phases.indexOf(selected[i - 1]) : -1)) ||
        members.has(name) || operators.has(name) || variants?.length !== 1 || !variants[0].async ||
        variants[0].signal || variants[0].args.length !== 1 || variants[0].args[0] !== "string") fail(code);
    result.set(name, { token, workerTimeoutMs, phases: Object.freeze(selected) });
  }
  return result;
}

/** Indexa apenas as declarações deste bloco, antes de qualquer descoberta ou efeito. */
export function notationIndex(imports: Binding[], registry: Registry | null, page?: Document) {
  const index = new Map<string, (InfixOperator | LiteralProfile) & { alias: string }>();
  if (!registry || (page && owners.has(registry) && owners.get(registry) !== pages.get(page))) return index;
  const entries = contexts.get(registry);
  for (const binding of imports) {
    const entry = entries?.get(binding.library);
    const op = entry?.status === "revoked" ? undefined : entry?.operators.get(binding.symbol) ?? entry?.literals.get(binding.symbol);
    if (!op) continue;
    if (index.has(op.token)) fail("OPERATOR_CONFLICT", binding);
    index.set(op.token, { ...op, alias: binding.alias });
  }
  return index;
}

/** Uma declaração do cabeçalho e sua aprovação no instante da consulta. */
export interface ImportInfo extends Readonly<Binding> {
  /** Estado da biblioteca. Sem registro fornecido permanece não verificado. */
  readonly status: Status;
  /** Versão aprovada para o símbolo, mesmo que a implementação ainda esteja carregando. */
  readonly version: string | null;
  /** Identificador da associação somente para o símbolo aprovado com vínculo exato. */
  readonly contractSha256?: string;
  /** Sobrecargas declaradas, sem funções executáveis nem acesso à implementação. */
  readonly signatures: readonly Readonly<Signature>[];
  /** Notação infixa vinculada ao símbolo, quando houver. */
  readonly operator: Readonly<InfixOperator> | null;
  readonly literal?: Readonly<LiteralProfile>;
}

/** Copia só os metadados declarativos selecionados sem iniciar ou aguardar uma carga. */
export function describeImports(imports: Binding[], registry: Registry | null): readonly ImportInfo[] {
  const entries = registry ? contexts.get(registry) : undefined;
  return Object.freeze(imports.map(binding => {
    const entry = entries?.get(binding.library);
    const status = entry?.status ?? (entries ? "absent" : "unverified");
    const variants = status !== "revoked" && entry?.signatures.get(binding.symbol);
    const operator = variants && entry?.operators.get(binding.symbol);
    const literal = variants && entry?.literals.get(binding.symbol);
    return Object.freeze({
      ...binding, status, version: variants ? entry!.version : null,
      ...(variants && entry?.contractSha256 ? { contractSha256: entry.contractSha256 } : {}),
      signatures: Object.freeze((variants || []).map(sig => Object.freeze({
        ...sig, args: Object.freeze([...sig.args])
      }))),
      ...(literal ? { literal: Object.freeze({ ...literal }) } : {}),
      operator: operator ? Object.freeze({ ...operator }) : null
    });
  }));
}

/** Valida e copia o manifesto inteiro antes de tocar nos vínculos existentes. */
function snapshot(approvals: readonly Approval[]): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const approval of dataList(approvals, "INVALID_APPROVAL")) {
    const library = ownData(approval, "name", "INVALID_APPROVAL");
    const version = ownData(approval, "version", "INVALID_APPROVAL");
    const load = ownData(approval, "load", "INVALID_APPROVAL");
    const functions = ownData(approval, "functions", "INVALID_APPROVAL");
    if (!validName(library) || entries.has(library) || typeof version !== "string" ||
        !/^\d+\.\d+\.\d+$/u.test(version) || typeof load !== "function" ||
        !functions || typeof functions !== "object" || Array.isArray(functions)) fail("INVALID_APPROVAL");
    let contractSha256: string | undefined;
    if ("contractSha256" in approval) {
      contractSha256 = ownData(approval, "contractSha256", "INVALID_APPROVAL");
      if (typeof contractSha256 !== "string" || !/^[a-f0-9]{64}$/u.test(contractSha256)) fail("INVALID_APPROVAL");
    }
    const signatures = new Map<string, Signature[]>();
    for (const name of Object.keys(functions)) {
      const spec = ownData(functions, name, "INVALID_SIGNATURE");
      const variants = Array.isArray(spec) ? dataList<Signature>(spec, "INVALID_SIGNATURE") : [spec as Signature];
      if (!identifier.test(name) || !validName(name) || !variants.length) fail("INVALID_SIGNATURE");
      const unique = new Set<string>();
      const copies: Signature[] = [];
      for (const variant of variants) {
        const args = dataList(ownData(variant, "args", "INVALID_SIGNATURE"), "INVALID_SIGNATURE");
        const returns = ownData(variant, "returns", "INVALID_SIGNATURE");
        const async = "async" in variant ? ownData(variant, "async", "INVALID_SIGNATURE") : undefined;
        const iteration = "iteration" in variant ? ownData(variant, "iteration", "INVALID_SIGNATURE") : undefined;
        if (!args.every(t => types.has(t)) || !types.has(returns) ||
            (async !== undefined && typeof async !== "boolean") ||
            (iteration !== undefined && (async || !["sync", "async", "stream"].includes(iteration))))
          fail("INVALID_SIGNATURE");
        const cancellable = "signal" in variant;
        if (cancellable && (async !== true || ownData(variant, "signal", "INVALID_SIGNATURE") !== "last"))
          fail("INVALID_SIGNATURE");
        const key = args.join(",");
        if (unique.has(key)) fail("AMBIGUOUS_SIGNATURE");
        unique.add(key);
        const signature: Signature = { args, returns, async: async === true, iteration };
        if (cancellable) signature.signal = "last";
        copies.push(signature);
      }
      signatures.set(name, copies);
    }
    if (!signatures.size) fail("INVALID_APPROVAL");
    const members = "members" in approval ? copyMembers(ownData(approval, "members", "INVALID_MEMBER")) : new Map<string, MemberBinding>();
    for (const [name, link] of members) {
      const variants = signatures.get(name);
      const property = link.kind === "property" || link.kind === "staticProperty";
      if (!variants || (property && (variants.length !== 1 || variants[0].args.length ||
          variants[0].async || variants[0].iteration))) fail("INVALID_MEMBER");
    }
    const operators = copyOperators(approval, signatures);
    for (const [name, op] of operators) if (op.workerTimeoutMs && members.has(name)) fail("INVALID_OPERATOR");
    const literals = copyLiterals(approval, signatures, members, operators);
    entries.set(library, { signatures, members, operators, literals, version, contractSha256, status: "unverified",
      load, controller: new AbortController(), calls: new Map(), waiters: new Set() });
  }
  return entries;
}

/** Encerra a carga e acorda todos os formulários que ainda aguardam esta aprovação. */
function invalidate(entry?: Entry) {
  if (!entry || entry.status === "revoked") return;
  entry.status = "revoked";
  entry.load = null;
  entry.calls.clear();
  entry.controller.abort();
  for (const wake of [...entry.waiters]) wake();
}

/** Copia somente o manifesto aprovado. A descoberta ocorre no primeiro vínculo. */
export function createRegistry(approvals: readonly Approval[]): Registry {
  const entries = snapshot(approvals);
  const registry: Registry = Object.freeze({
    status(name: string) { return entries.get(name)?.status ?? "absent"; },
    revoke(name: string) { invalidate(entries.get(name)); },
    replace(approval: Approval) {
      const [[name, next]] = snapshot([approval]);
      const previous = entries.get(name);
      if (!previous) fail("UNKNOWN_APPROVAL");
      // Um observador de abort pode montar outro bloco antes de invalidate retornar.
      entries.set(name, next);
      invalidate(previous);
    }
  });
  contexts.set(registry, entries);
  return registry;
}

function dataValue(object: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

/** Preserva o receptor do método. A propriedade é relida sem ativar acessores. */
function adapt(surface: object, name: string, entry: Entry): Function | undefined {
  const link = entry.members.get(name);
  if (!link) {
    const fn = dataValue(surface, name);
    if (entry.operators.get(name)?.workerTimeoutMs || entry.literals.has(name)) {
      if (typeof Worker === "undefined" || !fn || typeof fn !== "object") return;
      const spawn = dataValue(fn, "spawn");
      return typeof spawn === "function" ? spawn : undefined;
    }
    return typeof fn === "function" ? fn : undefined;
  }
  const owner = dataValue(surface, link.owner);
  const isStatic = link.kind === "staticMethod" || link.kind === "staticProperty";
  if (isStatic) {
    if (typeof owner !== "function") return;
  } else if (!owner || typeof owner !== "object" || Array.isArray(owner)) return;
  const value = dataValue(owner, link.member);
  if (link.kind === "method" || link.kind === "staticMethod") {
    if (typeof value === "function") return (...args: unknown[]) => Reflect.apply(value, owner, args);
    return;
  }
  const type = entry.signatures.get(name)![0].returns;
  if (matches(value, type)) return () => {
    const current = dataValue(owner, link.member);
    return matches(current, type) ? current : undefined;
  };
}

function discover(entry: Entry): void {
  if (entry.status !== "unverified") return;
  entry.status = "loading";
  const signal = entry.controller.signal;
  // O registro possui a carga. Cada formulário pode retirar sua espera separadamente.
  const done = () => {
    // Uma carga recusada não tem consumidores. Liberar recursos sem apagar a causa da recusa.
    if (entry.status === "failed" || entry.status === "incompatible") entry.controller.abort();
    for (const wake of [...entry.waiters]) wake();
  };
  const load = entry.load!;
  entry.load = null;
  Promise.resolve().then(() => signal.aborted ? null : load(signal)).then(implementation => {
    if (signal.aborted) return;
    if (!implementation || dataValue(implementation, "version") !== entry.version ||
        (entry.contractSha256 && dataValue(implementation, "contractSha256") !== entry.contractSha256)) {
      if (!signal.aborted) entry.status = "incompatible";
      return;
    }
    if (signal.aborted) return;
    const surface = dataValue(implementation, "functions");
    const calls = new Map<string, Function>();
    if (surface && typeof surface === "object") {
      for (const name of entry.signatures.keys()) {
        const fn = adapt(surface, name, entry);
        if (fn) calls.set(name, fn);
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

/** Um leitor por laço. Cancelar antes de soltar a trava interrompe uma leitura pendente. */
function streamIterator(value: unknown, binding: Binding): AsyncIterator<unknown> {
  let reader: ReadableStreamDefaultReader<unknown>;
  try {
    // A operação nativa confere a identidade do fluxo sem chamar métodos de um impostor.
    const getReader: () => ReadableStreamDefaultReader<unknown> = ReadableStream.prototype.getReader;
    reader = getReader.call(value);
  } catch { fail("INVALID_ITERABLE", binding); }
  let released = false;
  function release() {
    if (released) return;
    released = true;
    reader.releaseLock();
  }
  return {
    async next() {
      try {
        const step = await reader.read();
        if (!step.done) return { done: false, value: step.value };
        release();
        return { done: true, value: undefined };
      } catch (error) { release(); throw error; }
    },
    async return() {
      if (!released) {
        let pending: Promise<void>;
        try { pending = reader.cancel(); } finally { release(); }
        await pending;
      }
      return { done: true, value: undefined };
    }
  };
}

/** Cada registro pertence a uma página. Os demais documentos não recebem suas permissões. */
function forPage(registry: Registry, page: Document): boolean {
  let token = pages.get(page);
  if (!token) { token = {}; pages.set(page, token); }
  const owner = owners.get(registry);
  if (!owner) owners.set(registry, token);
  return !owner || owner === token;
}

/** Fixa as aprovações selecionadas na montagem. Uma troca jamais migra um bloco antigo. */
export async function bind(imports: readonly Binding[], registry: Registry | null, signal: AbortSignal, page?: Document) {
  const declarations = imports.map(binding => ({ ...binding }));
  const entries = new Map<string, Entry>();
  if (registry) {
    const approved = contexts.get(registry);
    for (const binding of declarations) {
      const entry = approved?.get(binding.library);
      if (entry) entries.set(binding.library, entry);
    }
    if (entries.size && page && !forPage(registry, page)) entries.clear();
  }
  function available(binding: Binding): boolean {
    const entry = entries.get(binding.library);
    return entry?.status === "available" && entry.calls.has(binding.symbol);
  }
  function check(allowPending = false) {
    for (const binding of declarations) if (binding.required && !available(binding)) {
      const entry = entries.get(binding.library);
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
      const entry = entries.get(b.library);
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
  const required = new Set(declarations.filter(b => b.required).map(b => entries.get(b.library)!));
  const prepared = new WeakMap<object, { alias: string; text: string; value: unknown }>();
  const rejected = new WeakMap<object, unknown>();
  const signalsFor = (entry: Entry) => [signal, ...[...new Set([...required, entry])].map(item => item.controller.signal)];
  // A preparação não altera a AST observável. Só um resultado completo pode ser consumido.
  async function compile(uses: LiteralUse[], initial: boolean) {
    for (const use of uses) {
      const declaration = declarations.find(b => b.alias === use.alias)!;
      if (declaration.required !== initial || prepared.has(use.origin) || !available(declaration)) continue;
      if (rejected.has(use.origin)) throw rejected.get(use.origin);
      try { await compileOne(use, declaration); }
      catch (error) { rejected.set(use.origin, error); throw error; }
    }
  }
  async function compileOne(use: LiteralUse, declaration: Binding) {
    const entry = entries.get(declaration.library)!;
    const profile = entry.literals.get(declaration.symbol);
    const binding = { ...declaration, ...use.origin };
    if (!profile || profile.token !== use.origin.token) fail("DEPENDENCY_INCOMPATIBLE", binding);
    const spawn = entry.calls.get(declaration.symbol) as WorkerHook["spawn"];
    const type = entry.signatures.get(declaration.symbol)![0].returns;
    const signals = signalsFor(entry);
    for (const phase of profile.phases) {
      const value = await executeHook(spawn, profile.token, [use.text], profile.workerTimeoutMs,
        signals, code => failure(code, binding), phase);
      signal.throwIfAborted();
      check();
      if (!available(declaration)) fail("DEPENDENCY_REVOKED", binding);
      if (phase === "transform") {
        if (!matches(value, type)) fail("INVALID_EXTENSION_RESULT", binding);
        prepared.set(use.origin, { alias: use.alias, text: use.text, value });
      } else if (value !== (phase === "type" ? type : true)) fail("HOOK_RESPONSE", binding);
    }
  }
  return {
    check, prepare, compile,
    has(alias: string) { return declarations.some(b => b.alias === alias); },
    query(library: string, symbol?: string) {
      const selected = declarations.filter(b => b.library === library && (symbol === undefined || b.symbol === symbol));
      if (!selected.length) fail("UNDECLARED_DEPENDENCY");
      return selected.every(available);
    },
    call(alias: string, args: unknown[], forLoop: boolean, budget: { left: number }, at?: { line: number; column: number }) {
      const declaration = declarations.find(b => b.alias === alias);
      if (!declaration || !available(declaration)) fail("DEPENDENCY_UNAVAILABLE", declaration);
      const binding = at ? { ...declaration, line: at.line, column: at.column } : declaration;
      const entry = entries.get(binding.library)!;
      const spec = entry.signatures.get(binding.symbol)!.find(s =>
        args.length === s.args.length && args.every((value, i) => matches(value, s.args[i])));
      if (!spec) fail("INVALID_EXTENSION_ARGUMENTS", binding);
      if (spec.iteration && !forLoop) fail("ITERATION_REQUIRED", binding);
      if (entry.literals.has(binding.symbol)) {
        const literal = at && prepared.get(at);
        if (!literal || literal.alias !== alias || literal.text !== args[0]) fail("LITERAL_REQUIRED", binding);
        return literal.value;
      }
      const fn = entry.calls.get(binding.symbol)!;
      const validate = (value: unknown) => {
        if (!matches(value, spec.returns)) fail("INVALID_EXTENSION_RESULT", binding);
        return value;
      };
      const operator = entry.operators.get(binding.symbol);
      if (operator?.workerTimeoutMs) {
        if (budget.left-- <= 0) fail("HOOK_LIMIT", binding);
        const signals = signalsFor(entry);
        return executeHook(fn as WorkerHook["spawn"], operator.token, args, operator.workerTimeoutMs,
          signals, code => failure(code, binding)).then(value => {
            signal.throwIfAborted();
            check();
            if (!available(binding)) fail("DEPENDENCY_REVOKED", binding);
            return validate(value);
          });
      }
      // Um bloco não pode receber o controlador do registro nem cancelar outra chamada.
      const operation = Object.hasOwn(spec, "signal") ? new AbortController() : undefined;
      let result: unknown;
      try { result = operation ? fn(...args, operation.signal) : fn(...args); }
      catch { operation?.abort(); fail("EXTENSION_FAILED", binding); }
      const wait = <T>(promise: unknown, accept: (value: unknown) => T) => {
        const owners = new Set([...required, entry]);
        return new Promise<T>((resolve, reject) => {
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
              resolve(accept(value));
            } catch (error) { reject(error); }
          };
          function cancel() {
            if (done) return;
            finish(undefined, true);
            operation?.abort();
          }
          // Reconhece Promise inclusive de outro contexto, sem chamar then de objetos arbitrários.
          try { Promise.prototype.then.call(promise, (value: unknown) => finish(value), () => finish(undefined, true)); }
          catch { operation?.abort(); fail("INVALID_EXTENSION_RESULT", binding); }
          if (signal.aborted || [...owners].some(owner => owner.controller.signal.aborted)) { cancel(); return; }
          signal.addEventListener("abort", cancel, { once: true });
          for (const owner of owners) owner.controller.signal.addEventListener("abort", cancel, { once: true });
        });
      };
      if (spec.async) return wait(result, validate);
      if (result instanceof Promise) { void result.catch(() => {}); fail("INVALID_EXTENSION_RESULT", binding); }
      if (spec.iteration) {
        const asyncMode = spec.iteration !== "sync";
        const invoke = <T>(operation: () => T): T => {
          try { return operation(); } catch { fail("EXTENSION_FAILED", binding); }
        };
        const key = asyncMode ? Symbol.asyncIterator : Symbol.iterator;
        const collection = result as Record<symbol, () => Iterator<unknown> | AsyncIterator<unknown>>;
        const iterator = spec.iteration === "stream" ? streamIterator(result, binding) : (() => {
          const open = collection && invoke(() => collection[key]);
          if (typeof open !== "function") fail("INVALID_ITERABLE", binding);
          return invoke(() => Reflect.apply(open, collection, []));
        })();
        if (!iterator || !invoke(() => typeof iterator.next === "function")) fail("INVALID_ITERABLE", binding);
        const item = (step: unknown): IteratorResult<unknown> => {
          if (!available(binding)) fail("DEPENDENCY_REVOKED", binding);
          if (!step || typeof step !== "object") fail("INVALID_EXTENSION_RESULT", binding);
          const done = invoke(() => Object.getOwnPropertyDescriptor(step, "done"));
          if (done && typeof done.value !== "boolean") fail("INVALID_EXTENSION_RESULT", binding);
          if (done?.value) return { done: true, value: undefined };
          return { done: false, value: validate(invoke(() => Object.getOwnPropertyDescriptor(step, "value")?.value)) };
        };
        return new ExtensionCursor(() => {
          if (!available(binding)) fail("DEPENDENCY_REVOKED", binding);
          const step = invoke(() => iterator.next());
          if (asyncMode) return wait(step, item);
          if (step instanceof Promise) { void step.catch(() => {}); fail("INVALID_EXTENSION_RESULT", binding); }
          return item(step);
        }, () => {
          const closed = invoke(() => iterator.return?.());
          if (closed !== undefined && asyncMode) return wait(closed, () => undefined);
          if (closed instanceof Promise) { void closed.catch(() => {}); fail("INVALID_EXTENSION_RESULT", binding); }
        });
      }
      if (!available(binding) || !matches(result, spec.returns)) fail("INVALID_EXTENSION_RESULT", binding);
      return result;
    }
  };
}
