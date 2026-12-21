// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { bind, createRegistry, describeImports, ExtensionCursor, type ImportInfo, type LiteralUse, notationIndex, isInfixToken, isRegistry, validName, type Binding, type Registry } from "./extensions.js";
export { createRegistry };
export type { Approval, Binding, Implementation, ImportInfo, InfixOperator, LiteralProfile, MemberBinding, Registry, Signature, Status, WorkerHook } from "./extensions.js";
import { runProgram, type Instruction } from "./engine";
import { add, subtract, divide, multiply, mod, sum, min, max } from "@jeancarloem/formulakit/math/basic";
import { resolveDslData } from "@jeancarloem/dslens/browser/components/resolve-data";

/**
 * Runtime e parser da linguagem declarativa SiteMath.
 *
 * @packageDocumentation
 */

/** Identificador canônico da linguagem SiteMath. */
export const LANGUAGE_ID = "jcem.pro/sitemath";
/** Tipo MIME exato usado em blocos HTML SiteMath. */
export const SCRIPT_TYPE = "text/x-sitemath";

/** Maior orçamento aceito para uma ação. */
export const MAX_ITERATIONS = 1_000_000;

const FIELD_TYPES = new Set<FieldType>(["text", "textarea", "number", "checkbox", "radio", "select", "date", "hidden"]);
const EVENT_NAMES = new Set<EventName>(["init", "change", "submit", "error"]);

/** Tipos de campo reconhecidos pela gramática v0.1. */
export type FieldType = "text" | "textarea" | "number" | "checkbox" | "radio" | "select" | "date" | "hidden";
/** Eventos declarativos reconhecidos pela gramática v0.1. */
export type EventName = "init" | "change" | "submit" | "error";
/** Valores serializáveis aceitos em propriedades de campos. */
export type LiteralValue = string | number | boolean | null | LiteralValue[] | { [key: string]: LiteralValue };

/** Configuração da execução de uma instância SiteMath. */
export interface SiteMathConfig {
  /** Registro fornecido pelo anfitrião apenas para imports explícitos. */
  registry?: Registry | null;
  /** Orçamento máximo compartilhado por ação de evento. O padrão é 500. */
  maxIterations?: number;
  /** Recebe cada notificação emitida pelo script. */
  onNotify?: ((notification: SiteMathNotification) => void) | null;
  /** Resolve um preço quando a função declarativa `price()` for usada. */
  price?: ((value: unknown) => unknown) | null;
}

/** Notificação estruturada emitida pelo runtime. */
export interface SiteMathNotification {
  level: "info" | "success" | "error" | "debug";
  message: string;
}

/** Diagnóstico serializável produzido pelo parser ou runtime. */
export interface SiteMathDiagnostic {
  code: string;
  message: string;
  line: number;
  column: number;
  /** Fim exclusivo do literal quando o hook identifica o trecho inteiro. */
  endLine?: number;
  endColumn?: number;
}

/** Resultado de validação de um bloco detectado. */
export interface DetectionResult {
  valid: boolean;
  ast?: SiteMathProgram;
  error?: SiteMathDiagnostic;
}

/** Resultado determinístico de detecção para conteúdo HTML ou Markdown. */
export interface DetectionReport {
  languageId: typeof LANGUAGE_ID;
  found: number;
  valid: number;
  results: DetectionResult[];
}

/** Adaptador de build compatível com Node/CommonJS. */
export interface NodeAdapter {
  languageId: typeof LANGUAGE_ID;
  detectMarkdown(source: string, registry: Registry | null): DetectionReport;
  detectMarkdown(source: string): DetectionReport;
  detectHtml(source: string, registry: Registry | null): DetectionReport;
  detectHtml(source: string): DetectionReport;
}

/** Campo declarado no programa SiteMath. */
export interface SiteMathField {
  id: string;
  type: FieldType;
  options: Record<string, LiteralValue>;
}

/** Programa parseado da linguagem SiteMath. */
export interface SiteMathProgram {
  /** Metadados de integrações, ausentes em programas legados. */
  imports?: Binding[];
  languageId: typeof LANGUAGE_ID;
  fields: SiteMathField[];
  events: SiteMathEvent[];
}

type TokenKind = "string" | "number" | "identifier" | "operator" | "eof";
interface Token { type: TokenKind; value: string | number; line: number; column: number; endLine?: number; endColumn?: number; }
type Expression = LiteralExpression | IdentifierExpression | UnaryExpression | BinaryExpression | MemberExpression | CallExpression;
interface LiteralExpression { kind: "literal"; value: LiteralValue; }
interface IdentifierExpression { kind: "identifier"; name: string; }
interface UnaryExpression { kind: "unary"; operator: "!" | "-"; value: Expression; }
interface BinaryExpression { kind: "binary"; operator: string; left: Expression; right: Expression; }
interface MemberExpression { kind: "member"; object: Expression; property: string; }
interface CallExpression {
  kind: "call";
  callee: Expression;
  args: Expression[];
  origin?: { line: number; column: number; token: string; endLine?: number; endColumn?: number };
}
interface AssignStatement { kind: "assign"; left: Expression; operator: "=" | "+=" | "-="; right: Expression; }
interface ExpressionStatement { kind: "expression"; expression: Expression; }
interface ReturnStatement { kind: "return"; }
interface IfStatement { kind: "if"; test: Expression; consequent: Statement[]; alternate: Statement[]; }
interface ForStatement { kind: "for"; id: string; init: Expression; test: Expression; updateId: string; update: "++" | "--" | "+=" | "-="; updateValue: Expression | null; body: Statement[]; }
interface ForOfStatement { kind: "forOf"; id: string; iterable: Expression; body: Statement[]; }
type Statement = AssignStatement | ExpressionStatement | ReturnStatement | IfStatement | ForStatement | ForOfStatement;
interface SiteMathEvent { name: EventName; dependencies: string[]; body: Statement[]; }

/** Erro controlado com posição de origem para diagnóstico do autor. */
export class SiteMathError extends Error {
  /** Código estável para automação e tratamento de erro. */
  readonly code: string;
  /** Linha do token que causou o diagnóstico, ou zero fora do parser. */
  readonly line: number;
  /** Coluna do token que causou o diagnóstico, ou zero fora do parser. */
  readonly column: number;

  /** Cria um erro SiteMath. */
  constructor(code: string, message: string, token?: Pick<Token, "line" | "column">) {
    super(message);
    this.name = "SiteMathError";
    this.code = code;
    this.line = token?.line ?? 0;
    this.column = token?.column ?? 0;
  }
}

const DEFAULT_CONFIG: Required<SiteMathConfig> = Object.freeze({ maxIterations: 500, onNotify: null, price: null, registry: null });

/** Canal exclusivo do anfitrião. O programa recebe somente os itens escalares do fluxo. */
export interface EventSink<T extends number | string | boolean> {
  /** Use este sinal para remover ouvintes inclusive ao descartar o formulário. */
  readonly signal: AbortSignal;
  readonly next: (item: T) => void;
  readonly close: () => void;
  readonly fail: () => void;
}

/** Adapta uma assinatura de eventos ao perfil stream, com fila limitada e término único. */
export function createEventStream<T extends number | string | boolean>(
  subscribe: (sink: EventSink<T>) => void | Promise<void>, capacity = 1
): ReadableStream<T> {
  if (typeof subscribe !== "function") throw new SiteMathError("INVALID_CALLBACK", "Assinatura de eventos inválida.");
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > MAX_ITERATIONS)
    throw new SiteMathError("INVALID_EVENT_CAPACITY", "Capacidade de eventos inválida.");
  const lifetime = new AbortController();
  const signal = lifetime.signal;
  return new ReadableStream<T>({
    start(controller) {
      function finish(code?: string) {
        if (signal.aborted) return;
        lifetime.abort();
        if (code) controller.error(new SiteMathError(code, "Falha na fonte de eventos."));
        else controller.close();
      }
      const sink: EventSink<T> = Object.freeze({
        signal,
        next(item: T) {
          if (signal.aborted) return;
          if (typeof item !== "string" && typeof item !== "boolean" && !Number.isFinite(item))
            return finish("INVALID_EVENT_ITEM");
          if ((controller.desiredSize ?? 0) <= 0) return finish("EVENT_OVERFLOW");
          controller.enqueue(item);
        },
        close: () => finish(),
        fail: () => finish("EVENT_FAILED")
      });
      try {
        const pending = subscribe(sink);
        if (pending !== undefined) Promise.prototype.then.call(pending, undefined, sink.fail);
      } catch { sink.fail(); }
    },
    cancel() { lifetime.abort(); }
  }, { highWaterMark: capacity });
}

const importKeyword = "import";

function tokenize(source: string, candidates: boolean, headerOnly: boolean): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  let line = 1;
  let column = 1;
  const add = (type: TokenKind, value: string | number, startLine: number, startColumn: number): void => { tokens.push({ type, value, line: startLine, column: startColumn }); };
  const step = (): string => {
    const value = source[index++] ?? "";
    if (value === "\n") { line += 1; column = 1; } else { column += 1; }
    return value;
  };
  while (index < source.length) {
    const value = source[index] ?? "";
    if (/\s/u.test(value)) { step(); continue; }
    if (value === "/" && source[index + 1] === "/") { while (index < source.length && step() !== "\n") { /* comentário */ } continue; }
    // Após os comentários e espaços entre declarações, não ler o primeiro token do corpo.
    if (headerOnly) {
      const last = tokens.at(-1);
      if ((!last || (last.type === "operator" && last.value === ";")) &&
          (!source.startsWith(importKeyword, index) || /[A-Za-z0-9_]/u.test(source[index + importKeyword.length] ?? ""))) break;
    }
    const startLine = line;
    const startColumn = column;
    if (value === '"' || value === "'") {
      const quote = step();
      let result = "";
      let closed = false;
      while (index < source.length) {
        const current = step();
        if (current === quote) { closed = true; break; }
        if (current === "\\") {
          const escaped = step();
          result += ({ n: "\n", r: "\r", t: "\t", "\\": "\\", '"': '"', "'": "'" } as Record<string, string>)[escaped] ?? escaped;
        } else { result += current; }
      }
      if (!closed) throw new SiteMathError("UNTERMINATED_STRING", "String nao terminada.", { line: startLine, column: startColumn });
      tokens.push({ type: "string", value: result, line: startLine, column: startColumn, endLine: line, endColumn: column });
      continue;
    }
    if (/[0-9]/u.test(value)) {
      let number = "";
      while (/[0-9.]/u.test(source[index] ?? "")) number += step();
      if (!/^\d+(?:\.\d+)?$/u.test(number)) throw new SiteMathError("INVALID_NUMBER", "Numero invalido.", { line: startLine, column: startColumn });
      add("number", Number(number), startLine, startColumn);
      continue;
    }
    if (/[A-Za-z_]/u.test(value)) {
      let identifier = "";
      while (/[A-Za-z0-9_]/u.test(source[index] ?? "")) identifier += step();
      add("identifier", identifier, startLine, startColumn);
      continue;
    }
    const pair = source.slice(index, index + 2);
    if (["=>", "<=", ">=", "==", "!=", "&&", "||", "++", "--", "+=", "-="].includes(pair)) {
      step(); step(); add("operator", pair, startLine, startColumn); continue;
    }
    if ("{}[]();,:.=+-*/%!<>".includes(value) || (candidates && isInfixToken(value))) { step(); add("operator", value, startLine, startColumn); continue; }
    throw new SiteMathError("INVALID_CHARACTER", `Caractere invalido: ${value}`, { line: startLine, column: startColumn });
  }
  tokens.push({ type: "eof", value: "", line, column });
  return tokens;
}

const reservedBindings = new Set([
  "field", "on", importKeyword, "if", "else", "return", "for", "let", "const", "true", "false", "null",
  "event", "error", "fields", "locals", "notify", "price", "sum", "limit", "min", "max", "dependency", "select", "submitting"
]);

const literalUses = new WeakMap<SiteMathEvent, LiteralUse[]>();
const optionalUses = new WeakMap<SiteMathEvent, string[]>();

/** Propaga uma guarda positiva apenas ao ramo em que ela é verdadeira. */
function verifyBindings(imports: Binding[], fields: SiteMathField[], events: SiteMathEvent[], literals?: Set<string>) {
  const used = new Set<string>();
  let reachable = true;
  const aliases = new Map<string, Binding>();
  const protectedId = (id: string) => id === "dependency" || aliases.has(id);
  for (const b of imports) {
    if (reservedBindings.has(b.alias) || aliases.has(b.alias) || fields.some(f => f.id === b.alias || f.id === "dependency"))
      throw new SiteMathError("BINDING_CONFLICT", "Conflito de declaração: " + b.alias, b);
    aliases.set(b.alias, b);
  }
  type Proof = { yes: Set<string>; no: Set<string> };
  const common = (a: Set<string>, b: Set<string>) => new Set([...a].filter(name => b.has(name)));
  function expression(node: Expression, guards: Set<string>): Proof {
    if (node.kind === "call") {
      const target = node.callee;
      if (target.kind === "member" && target.object.kind === "identifier" && target.object.name === "dependency") {
        if (target.property !== "available" || ![1, 2].includes(node.args.length) ||
            node.args.some(arg => arg.kind !== "literal" || typeof arg.value !== "string"))
          throw new SiteMathError("INVALID_DEPENDENCY_QUERY", "Consulta de disponibilidade inválida.");
        const [name, symbol] = node.args as LiteralExpression[];
        const selected = imports.filter(b => b.library === name.value && (!symbol || b.symbol === symbol.value));
        if (!selected.length) throw new SiteMathError("UNDECLARED_DEPENDENCY", "Dependência não declarada.");
        for (const b of selected) if (reachable && !b.required) used.add(b.alias);
        return { yes: new Set([...guards, ...selected.map(b => b.alias)]), no: guards };
      }
      const b = target.kind === "identifier" && aliases.get(target.name);
      if (b && !node.origin && literals?.has(b.alias))
        throw new SiteMathError("LITERAL_REQUIRED", "Use o marcador de literal aprovado.", b);
      if (b && !b.required && !guards.has(b.alias))
        throw new SiteMathError("OPTIONAL_UNGUARDED", "Verifique a disponibilidade de " + b.alias, node.origin ?? b);
      if (!b) expression(target, guards);
      for (const arg of node.args) expression(arg, guards);
    } else if (node.kind === "identifier" && protectedId(node.name)) {
      throw new SiteMathError("INVALID_BINDING_USE", "Use o símbolo apenas em chamadas.");
    } else if (node.kind === "member") expression(node.object, guards);
    else if (node.kind === "unary") {
      const result = expression(node.value, guards);
      if (node.operator === "!") return { yes: result.no, no: result.yes };
    }
    else if (node.kind === "binary") {
      const left = expression(node.left, guards);
      const parent = reachable;
      if (node.left.kind === "literal" && (node.operator === "&&" && !node.left.value ||
          node.operator === "||" && node.left.value)) reachable = false;
      const right = expression(node.right, node.operator === "&&" ? left.yes : node.operator === "||" ? left.no : guards);
      reachable = parent;
      // A saída por curto-circuito só prova o que vale nos dois percursos.
      if (node.operator === "&&") return { yes: right.yes, no: common(left.no, right.no) };
      if (node.operator === "||") return { yes: common(left.yes, right.yes), no: right.no };
    }
    return { yes: guards, no: guards };
  }
  function block(body: Statement[], guards: Set<string>) {
    for (const s of body) {
      if (s.kind === "expression") expression(s.expression, guards);
      if (s.kind === "assign") { expression(s.left, guards); expression(s.right, guards); }
      if (s.kind === "if") {
        const proof = expression(s.test, guards);
        const parent = reachable;
        reachable = parent && (s.test.kind !== "literal" || Boolean(s.test.value));
        block(s.consequent, proof.yes);
        reachable = parent && (s.test.kind !== "literal" || !s.test.value);
        block(s.alternate, proof.no);
        reachable = parent;
      }
      if (s.kind === "for" || s.kind === "forOf") {
        if (protectedId(s.id)) throw new SiteMathError("BINDING_CONFLICT", "Contador em conflito.");
        if (s.kind === "for") {
          expression(s.init, guards);
          const proof = expression(s.test, guards);
          if (s.updateValue) expression(s.updateValue, proof.yes);
          block(s.body, proof.yes);
        } else {
          expression(s.iterable, guards);
          block(s.body, guards);
        }
      }
    }
  }
  for (const event of events) {
    used.clear();
    block(event.body, new Set());
    if (used.size) optionalUses.set(event, [...used]);
  }
}

class Parser {
  private readonly tokens: Token[];
  private index = 0;

  private infixCount = 0;
  private operators?: ReturnType<typeof notationIndex>;
  private phaseCount = 0;
  private uses: LiteralUse[] = [];

  constructor(source: string, private registry: Registry | null, private page?: Document, headerOnly = false, private maxPhases = 64) {
    if (registry && !isRegistry(registry)) this.registry = null;
    this.tokens = tokenize(source, !!this.registry, headerOnly);
  }
  private current(): Token { return this.tokens[this.index] as Token; }
  private currentValue(): string { return String(this.current().value); }
  private match(value: string): boolean { if (this.current().type !== "string" && this.currentValue() === value) { this.index += 1; return true; } return false; }
  private expect(value: string, code = "EXPECTED_TOKEN"): Token { const token = this.current(); if (!this.match(value)) throw new SiteMathError(code, `Esperado: ${value}`, token); return token; }
  private identifier(): string { const token = this.current(); if (token.type !== "identifier") throw new SiteMathError("EXPECTED_IDENTIFIER", "Identificador esperado.", token); if (["__proto__", "prototype", "constructor"].includes(String(token.value))) throw new SiteMathError("INVALID_IDENTIFIER", "Identificador reservado.", token);
    this.index += 1; return String(token.value); }

  private readImports(): Binding[] {
    const imports: Binding[] = [];
    while (this.current().type === "identifier" && this.match(importKeyword)) {
      const position = this.current();
      const mode = this.identifier();
      if (mode !== "required" && mode !== "optional") throw new SiteMathError("IMPORT_MODE", "Declare required ou optional.", position);
      this.expect("{");
      const symbols = [];
      do {
        const { line, column } = this.current();
        const symbol = this.identifier();
        const alias = this.match("as") ? this.identifier() : symbol;
        symbols.push({ symbol, alias, line, column });
      } while (this.match(","));
      this.expect("}");
      this.expect("from");
      const source = this.current();
      if (source.type !== "string" || !validName(String(source.value)))
        throw new SiteMathError("IMPORT_SOURCE", "Use um identificador lógico de biblioteca.", source);
      this.index++;
      this.expect(";");
      for (const symbol of symbols) imports.push({ ...symbol, required: mode === "required", library: String(source.value) });
    }
    return imports;
  }

  inspect(): readonly ImportInfo[] {
    const imports = this.readImports();
    verifyBindings(imports, [], []);
    if (this.registry) notationIndex(imports, this.registry);
    return describeImports(imports, this.registry);
  }

  parse(): SiteMathProgram {
    const imports = this.readImports();
    if (this.registry) {
      this.operators = notationIndex(imports, this.registry, this.page);
      for (const token of this.tokens) {
        if (token.type === "operator" && isInfixToken(String(token.value)) && !this.operators.has(String(token.value)))
          throw new SiteMathError("INVALID_CHARACTER", "Operador sem vínculo: " + token.value, token);
      }
    }
    const fields: SiteMathField[] = [];
    const events: SiteMathEvent[] = [];
    while (this.current().type !== "eof") {
      const keyword = this.identifier();
      if (keyword === "field") {
        const field = this.field();
        if (fields.some(item => item.id === field.id)) throw new SiteMathError("DUPLICATE_FIELD", "Campo duplicado.", this.current());
        fields.push(field);
      }
      else if (keyword === "on") {
        const event = this.event();
        if (this.uses.length) {
          literalUses.set(event, this.uses);
          this.uses = [];
        }
        events.push(event);
      }
      else throw new SiteMathError("INVALID_DECLARATION", `Declaracao invalida: ${keyword}`, this.current());
    }
    if (imports.length) {
      const literals = new Set<string>();
      for (const item of this.operators?.values() ?? []) if ("phases" in item) literals.add(item.alias);
      verifyBindings(imports, fields, events, literals);
      return { languageId: LANGUAGE_ID, fields, events, imports };
    }
    return { languageId: LANGUAGE_ID, fields, events };
  }

  private field(): SiteMathField {
    const id = this.identifier();
    this.expect(":");
    const candidate = this.identifier();
    if (!FIELD_TYPES.has(candidate as FieldType)) throw new SiteMathError("INVALID_FIELD_TYPE", `Tipo de campo invalido: ${candidate}`, this.current());
    const type = candidate as FieldType;
    this.expect("=");
    const literal = this.literal();
    this.expect(";");
    if (!isRecord(literal) || Array.isArray(literal)) throw new SiteMathError("INVALID_FIELD_OPTIONS", "Campo exige objeto de propriedades.", this.current());
    const options = literal as Record<string, LiteralValue>;
    if (type !== "hidden" && typeof options.label !== "string") throw new SiteMathError("MISSING_FIELD_LABEL", `Campo ${id} exige label.`, this.current());
    if (options.placeholder !== undefined && !["text", "textarea"].includes(type)) throw new SiteMathError("INVALID_PLACEHOLDER", "placeholder so e valido em text e textarea.", this.current());
    return { id, type, options };
  }

  private event(): SiteMathEvent {
    this.expect(".");
    const candidate = this.identifier();
    if (!EVENT_NAMES.has(candidate as EventName)) throw new SiteMathError("INVALID_EVENT", `Evento invalido: ${candidate}`, this.current());
    const name = candidate as EventName;
    this.expect("(");
    const dependencies: string[] = [];
    if (name === "change") {
      this.expect("[");
      if (!this.match("]")) { while (true) { dependencies.push(this.identifier()); if (this.match("]")) break; this.expect(","); } }
      this.expect(",");
    }
    this.expect("(");
    if (!this.match(")")) { this.identifier(); this.expect(")"); }
    this.expect("=>");
    const body = this.block();
    this.expect(")");
    this.expect(";");
    return { name, dependencies, body };
  }

  private block(): Statement[] { this.expect("{"); const statements: Statement[] = []; while (!this.match("}")) statements.push(this.statement()); return statements; }
  private statement(): Statement {
    const value = this.current().type === "identifier" ? this.currentValue() : undefined;
    if (value === "if") {
      this.index += 1; this.expect("("); const test = this.expression(); this.expect(")"); const consequent = this.block(); const alternate = this.match("else") ? this.block() : [];
      return { kind: "if", test, consequent, alternate };
    }
    if (value === "return") { this.index += 1; this.expect(";"); return { kind: "return" }; }
    if (value === "for") return this.forStatement();
    const left = this.expression();
    const operator = this.currentValue();
    if (operator === "=" || operator === "+=" || operator === "-=") { this.index += 1; const right = this.expression(); this.expect(";"); return { kind: "assign", left, operator, right }; }
    this.expect(";");
    return { kind: "expression", expression: left };
  }

  private forStatement(): Statement {
    this.expect("for"); this.expect("(");
    if (this.match("let")) {
      const id = this.identifier(); this.expect(":"); this.expect("number"); this.expect("="); const init = this.expression(); this.expect(";"); const test = this.expression(); this.expect(";");
      const updateId = this.identifier(); const candidate = this.currentValue();
      if (!["++", "--", "+=", "-="].includes(candidate)) throw new SiteMathError("INVALID_FOR_UPDATE", "Incremento invalido.", this.current());
      this.index += 1;
      const update = candidate as ForStatement["update"];
      const updateValue = update === "+=" || update === "-=" ? this.expression() : null;
      this.expect(")");
      return { kind: "for", id, init, test, updateId, update, updateValue, body: this.block() };
    }
    this.expect("const"); const id = this.identifier(); this.expect("of"); const iterable = this.expression(); this.expect(")");
    return { kind: "forOf", id, iterable, body: this.block() };
  }

  private literal(): LiteralValue {
    const token = this.current();
    if (token.type === "string" || token.type === "number") { this.index += 1; return token.value; }
    const value = this.currentValue();
    if (value === "true" || value === "false" || value === "null") { this.index += 1; return value === "true" ? true : value === "false" ? false : null; }
    if (this.match("[")) { const values: LiteralValue[] = []; if (this.match("]")) return values; while (true) { values.push(this.literal()); if (this.match("]")) return values; this.expect(","); if (this.match("]")) return values; } }
    if (this.match("{")) { const object: Record<string, LiteralValue> = {}; if (this.match("}")) return object; while (true) { const key = this.identifier(); this.expect(":"); object[key] = this.literal(); if (this.match("}")) return object; this.expect(","); if (this.match("}")) return object; } }
    throw new SiteMathError("INVALID_LITERAL", "Literal invalido.", token);
  }

  private expression(minimum = 0): Expression {
    let left = this.primary();
    const precedence: Record<string, number> = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
    while (this.current().type === "operator") {
      const at = this.current();
      const operator = this.currentValue();
      const native = precedence[operator];
      const extension = native === undefined ? this.operators?.get(operator) : undefined;
      if (extension && "phases" in extension) break;
      const level = native ?? extension?.precedence;
      if (level === undefined || level < minimum) break;
      this.index++;
      if (extension) {
        if (++this.infixCount > 64) throw new SiteMathError("OPERATOR_LIMIT", "Limite de operadores de extensão excedido.", at);
        const right = this.expression(extension.associativity === "left" ? level + 1 : level);
        left = { kind: "call", callee: { kind: "identifier", name: extension.alias }, args: [left, right],
          origin: { line: at.line, column: at.column, token: operator } };
      } else {
        left = { kind: "binary", operator, left, right: this.expression(level + 1) };
      }
    }
    return left;
  }

  private primary(): Expression {
    const token = this.current();
    let node: Expression;
    const value = this.currentValue();
    if (token.type === "operator" && (value === "!" || value === "-")) { this.index += 1; node = { kind: "unary", operator: value, value: this.primary() }; }
    else if (token.type === "operator" && value === "(") { this.index += 1; node = this.expression(); this.expect(")"); }
    else if (value === "[" || value === "{" || token.type === "string" || token.type === "number" || ["true", "false", "null"].includes(value)) node = { kind: "literal", value: this.literal() };
    else if (token.type === "identifier") { this.index += 1; node = { kind: "identifier", name: String(token.value) }; }
    else {
      const profile = this.operators?.get(value);
      if (!profile || !("phases" in profile)) throw new SiteMathError("INVALID_EXPRESSION", "Expressao invalida.", token);
      const text = this.tokens[this.index + 1];
      if (text?.type !== "string") throw new SiteMathError("LITERAL_REQUIRED", "Esperado texto entre aspas.", token);
      if (String(text.value).length > 4096) throw new SiteMathError("HOOK_SIZE", "Literal muito longo.", token);
      this.phaseCount += profile.phases.length;
      if (this.phaseCount > Math.min(64, this.maxPhases)) throw new SiteMathError("HOOK_LIMIT", "Limite de fases excedido.", token);
      const origin = Object.freeze({ line: token.line, column: token.column, token: value,
        endLine: text.endLine, endColumn: text.endColumn });
      this.uses.push({ alias: profile.alias, text: String(text.value), origin });
      this.index += 2;
      node = { kind: "call", callee: { kind: "identifier", name: profile.alias },
        args: [{ kind: "literal", value: text.value }], origin };
    }
    while (true) {
      if (this.match(".")) node = { kind: "member", object: node, property: this.identifier() };
      else if (this.match("(")) { const args: Expression[] = []; if (!this.match(")")) { while (true) { args.push(this.expression()); if (this.match(")")) break; this.expect(","); } } node = { kind: "call", callee: node, args }; }
      else break;
    }
    return node;
  }
}

const extensions = Symbol("extensions");
const hookBudget = Symbol("hookBudget");
interface RuntimeScope { [hookBudget]: { left: number }; [extensions]?: Awaited<ReturnType<typeof bind>>; locals: Set<string>; fields: Record<string, unknown>; [key: string]: unknown; }
interface Reference { target: Record<string, unknown>; key: string; }

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null; }
type Evaluation<T> = Generator<Promise<unknown>, T, unknown>;

function* getReference(node: Expression, scope: RuntimeScope): Evaluation<Reference> {
  if (node.kind === "identifier") return { target: Object.hasOwn(scope.fields, node.name) ? scope.fields : scope, key: node.name };
  if (node.kind === "member") { const object = yield* evaluate(node.object, scope); if (!isRecord(object) || !Object.hasOwn(object, node.property)) throw new SiteMathError("INVALID_REFERENCE", "Referencia invalida."); return { target: object, key: node.property }; }
  throw new SiteMathError("INVALID_REFERENCE", "Referencia invalida.");
}

/** Converte os operandos legados. Fora do domínio finito, conserva a semântica numérica do §8. */
function arithmetic(op: string, a: number, b: number): number {
  const finite = Number.isFinite(a) && Number.isFinite(b);
  switch (op) {
    case "+": return finite ? add(a, b) : a + b;
    case "-": return finite ? subtract(a, b) : a - b;
    case "*": return finite ? multiply(a, b) : a * b;
    case "/": return finite && b !== 0 ? divide(a, b) : a / b;
    case "%":
      // FormulaKit normaliza módulo positivo. O resto JS conserva sinal e zero negativo.
      if (Number.isSafeInteger(a) && Number.isSafeInteger(b) && b !== 0 && Math.abs(b) <= Number.MAX_SAFE_INTEGER / 2) {
        const remainder = mod(Math.abs(a), Math.abs(b));
        return a < 0 || Object.is(a, -0) ? -remainder : remainder;
      }
      return a % b;
    default: throw new SiteMathError("INVALID_OPERATOR", "Operador desconhecido.");
  }
}

/** Normaliza a chamada variádica mantendo os extremos vazios e valores não finitos. */
function extreme(fn: typeof min, inputs: unknown[]): number {
  const values = inputs.map(Number);
  if (values.length && values.every(Number.isFinite)) return fn(values);
  return (fn === min ? Math.min : Math.max)(...values);
}

/** Consome no máximo o limite informado, mesmo em iteradores infinitos. */
function bounded(input: unknown, count: number): unknown[] {
  const values: unknown[] = [];
  if (!(count >= 1)) return values;
  for (const value of input as Iterable<unknown>) {
    values.push(value);
    if (values.length >= Math.floor(count)) break;
  }
  return values;
}

/** Avalia somente referências próprias e chamadas da superfície pública da DSL. */
function* evaluateArgs(args: Expression[], scope: RuntimeScope): Evaluation<unknown[]> {
  const values = [];
  for (const argument of args) values.push(yield* evaluate(argument, scope));
  return values;
}

function* evaluate(node: Expression, scope: RuntimeScope, forLoop = false): Evaluation<unknown> {
  if (node.kind === "literal") return node.value;
  if (node.kind === "identifier") { if (Object.hasOwn(scope.fields, node.name)) return scope.fields[node.name]; if (!Object.hasOwn(scope, node.name)) throw new SiteMathError("UNKNOWN_IDENTIFIER", `Identificador desconhecido: ${node.name}`); return scope[node.name]; }
  if (node.kind === "member") { const reference = yield* getReference(node, scope); return reference.target[reference.key]; }
  if (node.kind === "unary") { const value = yield* evaluate(node.value, scope); return node.operator === "!" ? !value : -Number(value); }
  if (node.kind === "binary") {
    const a = yield* evaluate(node.left, scope);
    if (node.operator === "&&") return a && (yield* evaluate(node.right, scope));
    if (node.operator === "||") return a || (yield* evaluate(node.right, scope));
    const b = yield* evaluate(node.right, scope);
    switch (node.operator) {
      case "==": return a === b;
      case "!=": return a !== b;
      case "<": return Number(a) < Number(b);
      case ">": return Number(a) > Number(b);
      case "<=": return Number(a) <= Number(b);
      case ">=": return Number(a) >= Number(b);
    }
    if (node.operator === "+" && (typeof a === "string" || typeof b === "string")) return String(a) + String(b);
    return arithmetic(node.operator, Number(a), Number(b));
  }
  if (node.kind === "call") {
    const linked = scope[extensions];
    if (linked && node.callee.kind === "identifier" && linked.has(node.callee.name)) {
      const result = linked.call(node.callee.name, yield* evaluateArgs(node.args, scope), forLoop, scope[hookBudget], node.origin);
      return result instanceof Promise ? yield result : result;
    }
    if (linked && node.callee.kind === "member" && node.callee.object.kind === "identifier" &&
        node.callee.object.name === "dependency" && node.callee.property === "available") {
      const [name, symbol] = node.args as LiteralExpression[];
      return linked.query(name.value as string, symbol?.value as string | undefined);
    }
    const reference = yield* getReference(node.callee, scope); const callable = reference.target[reference.key];
    const approved = (reference.target === scope && ["price", "sum", "min", "max", "limit", "select"].includes(reference.key))
      || (reference.target === scope.notify && ["info", "debug", "success", "error"].includes(reference.key))
      || (reference.target === scope.event && reference.key === "preventDefault" && scope.submitting === true);
    if (!approved || typeof callable !== "function") throw new SiteMathError("INVALID_CALL", "Chamada invalida.");
    return (callable as (...args: unknown[]) => unknown)(...(yield* evaluateArgs(node.args, scope)));
  }
  throw new SiteMathError("INVALID_EXPRESSION", "Expressao nao avaliavel.");
}

/** Traduz o programa validado uma vez por ação. Os motores não analisam texto. */
function execute(statements: Statement[], scope: RuntimeScope, budget: number, signal: AbortSignal): void | Promise<void> {
  const code: Instruction[] = [];
  const iterators = new Set<Iterator<unknown> | ExtensionCursor>();
  // Uma continuação por instrução. Somente uma promessa autorizada interrompe o caminho síncrono.
  function advance<T>(task: Evaluation<T>, value?: unknown): T | Promise<T> {
    signal.throwIfAborted();
    scope[extensions]?.check();
    const state = task.next(value);
    if (state.done) return state.value;
    return state.value.then(result => advance(task, result));
  }
  const effect = (fn: () => Evaluation<void>) => code.push({ op: 0, effect: () => advance(fn()) });
  const branch = (test: () => Evaluation<boolean>) => {
    const instruction = { op: 1 as const, test: () => advance(test()), target: 0 };
    code.push(instruction);
    return instruction;
  };
  function local(id: string): void {
    if (Object.hasOwn(scope, id) && !scope.locals.has(id)) throw new SiteMathError("INVALID_IDENTIFIER", "Contador reservado.");
    scope.locals.add(id);
  }
  function emitBlock(block: Statement[]): void {
    for (const statement of block) {
      switch (statement.kind) {
        case "return": code.push({ op: 4 }); break;
        case "expression": effect(function* () { yield* evaluate(statement.expression, scope); }); break;
        case "assign": effect(function* () {
          const { target, key } = yield* getReference(statement.left, scope);
          if (!(target === scope.fields && Object.hasOwn(target, key)) && !(target === scope && scope.locals.has(key)))
            throw new SiteMathError("INVALID_ASSIGNMENT", "Atribuicao nao permitida.");
          const value = yield* evaluate(statement.right, scope);
          target[key] = statement.operator === "=" ? value : arithmetic(statement.operator[0], Number(target[key]), Number(value));
        }); break;
        case "if": {
          const alternate = branch(function* () { return Boolean(yield* evaluate(statement.test, scope)); });
          emitBlock(statement.consequent);
          const end = { op: 2 as const, target: 0 };
          code.push(end);
          alternate.target = code.length;
          emitBlock(statement.alternate);
          end.target = code.length;
          break;
        }
        case "for": {
          const { id } = statement;
          effect(function* () {
            if (statement.updateId !== id) throw new SiteMathError("INVALID_FOR_UPDATE", "Contador divergente.");
            local(id);
            scope[id] = yield* evaluate(statement.init, scope);
          });
          const top = code.length;
          const done = branch(function* () { return Boolean(yield* evaluate(statement.test, scope)); });
          code.push({ op: 3 });
          emitBlock(statement.body);
          effect(function* () {
            const current = Number(scope[id]);
            const delta = statement.updateValue === null ? 1 : Number(yield* evaluate(statement.updateValue, scope));
            scope[id] = arithmetic(statement.update[0], current, delta);
          });
          code.push({ op: 2, target: top });
          done.target = code.length;
          break;
        }
        case "forOf": {
          let iterator: Iterator<unknown> | ExtensionCursor;
          effect(function* () {
            local(statement.id);
            const values = (yield* evaluate(statement.iterable, scope, true)) as Iterable<unknown> | ExtensionCursor;
            if (values instanceof ExtensionCursor) iterator = values;
            else {
              if (!values || typeof values[Symbol.iterator] !== "function") throw new SiteMathError("INVALID_ITERABLE", "Colecao invalida.");
              iterator = values[Symbol.iterator]();
            }
            iterators.add(iterator);
          });
          const top = code.length;
          const done = branch(function* () {
            const step = iterator.next();
            const item = step instanceof Promise ? (yield step) as IteratorResult<unknown> : step;
            if (item.done) { iterators.delete(iterator); return false; }
            scope[statement.id] = item.value;
            return true;
          });
          code.push({ op: 3 });
          emitBlock(statement.body);
          code.push({ op: 2, target: top });
          done.target = code.length;
          break;
        }
      }
    }
  }
  emitBlock(statements);
  function finish(error?: unknown): void | Promise<void> {
    const pending: Promise<void>[] = [];
    for (const iterator of [...iterators].reverse()) {
      try {
        if (iterator instanceof ExtensionCursor) {
          const closing = iterator.returnEarly();
          if (closing) pending.push(closing.catch(reason => { error ??= reason; }));
        } else iterator.return?.();
      } catch (reason) { error ??= reason; }
    }
    const complete = () => { if (error !== undefined) throw error; };
    return pending.length ? Promise.all(pending).then(complete) : complete();
  }
  function validate(ok: boolean) {
    return finish(ok ? undefined : new SiteMathError("ITERATION_LIMIT", "Limite de iterações excedido."));
  }
  let result: boolean | Promise<boolean>;
  try { result = runProgram(code, budget); }
  catch (error) { return finish(error); }
  return result instanceof Promise ? result.then(validate, finish) : validate(result);
}

/** Lê somente as importações iniciais. Não valida o corpo nem carrega implementações. */
export function inspectImports(source: string, registry: Registry | null = null): readonly ImportInfo[] {
  return new Parser(String(source ?? ""), registry, undefined, true).inspect();
}
/** Converte código SiteMath em uma árvore sintática validada. */
export function parse(source: string, registry: Registry | null): SiteMathProgram;
export function parse(source: string): SiteMathProgram;
export function parse(source: string, registry: Registry | null = null): SiteMathProgram {
  return new Parser(String(source ?? ""), registry).parse();
}
/** Consome também cercas de exemplos para não ativar código contido nelas. */
function fencedBlocks(markdown: string): string[] {
  const lines = String(markdown ?? "").split(/\r\n?|\n/u);
  const blocks: string[] = [];
  let open: { fence: string; start: number; active: boolean } | undefined;
  for (const [index, line] of lines.entries()) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/u.exec(line);
    if (!marker) continue;
    const [, fence, info] = marker;
    if (!open) {
      if (fence[0] === "`" && info.includes("`")) continue;
      open = { fence, start: index + 1, active: info.trim() === "sitemath" };
    } else if (fence.startsWith(open.fence) && !info.trim()) {
      if (open.active) blocks.push(lines.slice(open.start, index).join("\n") + "\n");
      open = undefined;
    }
  }
  return blocks;
}
/** Ignora comentários, conteúdo cru e atributos citados que apenas parecem scripts. */
function htmlBlocks(html: string): string[] {
  const source = String(html ?? "");
  const blocks: string[] = [];
  let templates = 0;
  const tags = /<\/template\s*>|<!--[\s\S]*?(?:-->|$)|<([a-z][a-z0-9:-]*)(?=[\s/>])((?:[^<>"']|"[^"]*"|'[^']*')*)>/giu;
  for (let match; (match = tags.exec(source));) {
    if (match[0].startsWith("</")) { templates = Math.max(0, templates - 1); continue; }
    const name = match[1]?.toLowerCase();
    if (name === "template") { templates++; continue; }
    if (!name || !["script", "style", "textarea", "title"].includes(name)) continue;
    const close = new RegExp("</" + name + "\\s*>", "giu");
    close.lastIndex = tags.lastIndex;
    const end = close.exec(source);
    if (!end) break;
    const start = tags.lastIndex;
    tags.lastIndex = close.lastIndex;
    if (templates || name !== "script") continue;
    const attributes = match[2].matchAll(/\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/gu);
    for (const [, key, quoted, single, bare] of attributes) {
      if (key.toLowerCase() !== "type") continue;
      if ((quoted ?? single ?? bare)?.toLowerCase() === SCRIPT_TYPE) blocks.push(source.slice(start, end.index));
      break;
    }
  }
  return blocks;
}
function detect(source: string, kind: "html" | "markdown", registry: Registry | null): DetectionReport {
  const blocks = kind === "html" ? htmlBlocks(source) : fencedBlocks(source);
  const results = blocks.map((code): DetectionResult => { try { return { valid: true, ast: parse(code, registry) }; } catch (error) { return { valid: false, error: diagnostic(error) }; } });
  return { languageId: LANGUAGE_ID, found: blocks.length, valid: results.filter((result) => result.valid).length, results };
}
/** Detecta blocos válidos SiteMath em HTML sem executá-los. */
export function detectHtml(source: string, registry: Registry | null): DetectionReport;
export function detectHtml(source: string): DetectionReport;
export function detectHtml(source: string, registry: Registry | null = null): DetectionReport { return detect(source, "html", registry); }
/** Detecta blocos válidos SiteMath em Markdown sem executá-los. */
export function detectMarkdown(source: string, registry: Registry | null): DetectionReport;
export function detectMarkdown(source: string): DetectionReport;
export function detectMarkdown(source: string, registry: Registry | null = null): DetectionReport { return detect(source, "markdown", registry); }
/** Cria um adaptador Node de detecção compatível com gerenciadores de conteúdo. */
export function createNodeAdapter(): NodeAdapter & { inspectImports: typeof inspectImports } {
  return Object.freeze({ languageId: LANGUAGE_ID, detectMarkdown, detectHtml, inspectImports });
}
/** Normaliza uma exceção para o contrato de diagnóstico público. */
export function diagnostic(error: unknown): SiteMathDiagnostic {
  const value = (error ?? {}) as Partial<SiteMathDiagnostic>;
  const result = { code: value.code ?? "RUNTIME_ERROR", message: value.message ?? "Erro de runtime.",
    line: value.line ?? 0, column: value.column ?? 0 };
  return Number.isSafeInteger(value.endLine) && Number.isSafeInteger(value.endColumn)
    ? { ...result, endLine: value.endLine, endColumn: value.endColumn } : result;
}
/** Opções do anfitrião já carregadas, sem leitura de arquivo nem de globais pelo script. */
export interface ConfigurationSources {
  /** Variável exportada pelo anfitrião. */
  exported?: Pick<SiteMathConfig, "maxIterations">;
  /** Conteúdo JSON do arquivo com a seção sitemath.runtime. */
  file?: unknown;
}

/** Resolve a primeira origem definida sem mascarar valores inválidos. */
export function configure(config: SiteMathConfig = {}, sources: ConfigurationSources = {}): Readonly<Required<SiteMathConfig>> {
  const options = { ...DEFAULT_CONFIG, ...config };
  let limit = config.maxIterations;
  if (limit === undefined) limit = sources.exported?.maxIterations;
  if (limit === undefined && sources.file !== undefined) {
    // O seletor retorna texto e pode colapsar null e ausência. Valide o tipo JSON antes da conversão.
    const file = sources.file;
    const section = isRecord(file) && Object.hasOwn(file, "sitemath") ? file.sitemath : undefined;
    const runtime = isRecord(section) && Object.hasOwn(section, "runtime") ? section.runtime : undefined;
    if (isRecord(runtime) && Object.hasOwn(runtime, "defaultMaxIterations")) {
      if (typeof runtime.defaultMaxIterations !== "number") throw new SiteMathError("INVALID_ITERATION_LIMIT", "Orçamento de iterações inválido.");
      limit = Number(resolveDslData(file, ".sitemath.runtime.defaultMaxIterations"));
    }
  }
  if (options.registry !== null && options.registry !== undefined && !isRegistry(options.registry))
    throw new SiteMathError("INVALID_REGISTRY", "Registro externo inválido.");
  if (limit === undefined) limit = DEFAULT_CONFIG.maxIterations;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_ITERATIONS) throw new SiteMathError("INVALID_ITERATION_LIMIT", "Orçamento de iterações inválido.");
  for (const name of ["price", "onNotify"] as const) {
    if (options[name] === undefined) options[name] = null;
    if (options[name] !== null && typeof options[name] !== "function") throw new SiteMathError("INVALID_CALLBACK", "Função inválida: " + name);
  }
  return Object.freeze({ ...options, maxIterations: limit });
}

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
/** Instância montada, exposta para integração e testes controlados. */
export interface MountedSiteMath {
  ast: SiteMathProgram;
  fields: Record<string, unknown>;
  form: HTMLFormElement;
  run(name: EventName, event?: unknown): void;
  /** Cancela eventos pendentes e remove o formulário, preservando o registro do anfitrião. */
  dispose(): void;
}

/** Monta todos os blocos HTML SiteMath do documento no cliente. */
export function mount(document: Document, config?: SiteMathConfig): MountedSiteMath[] {
  const merged = configure(config);
  return [...document.querySelectorAll<HTMLScriptElement>(`script[type="${SCRIPT_TYPE}"]`)].map((script) => mountBlock(script, document, merged));
}

function mountBlock(script: HTMLScriptElement, document: Document, config: Readonly<Required<SiteMathConfig>>): MountedSiteMath {
  let ast: SiteMathProgram;
  try { ast = new Parser(script.textContent ?? "", config.registry, script.ownerDocument, false, config.maxIterations).parse(); } catch (error) { emit(script, "sitemath:error", diagnostic(error)); return { error: diagnostic(error), dispose() {} } as unknown as MountedSiteMath; }
  const form = document.createElement("form"); form.className = "sitemath"; form.noValidate = true;
  const attach = () => {
    if (document.head?.contains(script) && document.body) document.body.append(form);
    else script.insertAdjacentElement("afterend", form);
  };
  if (!ast.imports) attach();
  const errorRegion = document.createElement("div"); errorRegion.className = "sitemath-error"; errorRegion.setAttribute("role", "alert"); errorRegion.setAttribute("aria-live", "assertive"); form.append(errorRegion);
  const fields: Record<string, unknown> = Object.create(null); const controls: Record<string, Control> = Object.create(null);
  for (const field of ast.fields) renderField(document, form, field, fields, controls);
  const handlers = new Map<EventName, SiteMathEvent[]>();
  for (const handler of ast.events) {
    const group = handlers.get(handler.name) ?? [];
    group.push(handler);
    handlers.set(handler.name, group);
  }
  const notify = Object.fromEntries((["info", "success", "error", "debug"] as const).map((level) => [level, (message: unknown): void => { const payload: SiteMathNotification = { level, message: String(message) }; emit(form, "sitemath:notify", payload); config.onNotify?.(payload); }]));
  let linked: Awaited<ReturnType<typeof bind>> | undefined;
  const lifetime = new (document.defaultView?.AbortController ?? AbortController)();
  const signal = lifetime.signal;
  let blocked = false;
  let queue: Promise<void> = ast.imports ? bind(ast.imports, config.registry, signal, script.ownerDocument).then(async result => {
    if (signal.aborted) return;
    result.check();
    const uses = ast.events.flatMap(event => literalUses.get(event) ?? []);
    if (uses.length) {
      await result.compile(uses, true);
      if (signal.aborted) return;
      result.check();
    }
    linked = result;
    attach();
  }).catch((error: unknown) => {
    if (signal.aborted) return;
    blocked = true;
    emit(script, "sitemath:error", diagnostic(error));
  }) : Promise.resolve();
  const run = (name: EventName, event?: unknown): void => {
    if (signal.aborted) return;
    queue = queue.then(() => {
      if (blocked || signal.aborted) return;
      linked?.check();
      const changed = name === "change" && isRecord(event) ? event.field : undefined;
      const actions = handlers.get(name)?.filter(handler =>
        typeof changed !== "string" || !handler.dependencies.length || handler.dependencies.includes(changed));
      if (!actions?.length) return;
      const dispatch = () => {
        if (signal.aborted) return;
        linked?.check();
        const scope: RuntimeScope = {
          [hookBudget]: { left: Math.min(64, config.maxIterations) },
          [extensions]: linked, locals: new Set(), fields, event: event ?? {}, error: name === "error" ? event : undefined, submitting: name === "submit", notify,
          select: (...args: unknown[]) => {
            const [data, path] = args;
            if (args.length !== 2 || typeof path !== "string" || !isRecord(data)) throw new SiteMathError("INVALID_SELECTOR", "Informe dados estruturados e um caminho textual.");
            return resolveDslData(data, path);
          },
          min: (...values: unknown[]) => extreme(min, values),
          max: (...values: unknown[]) => extreme(max, values),
          sum: (input: unknown): number => {
            const values = bounded(input, config.maxIterations + 1).map(Number);
            if (values.length > config.maxIterations) throw new SiteMathError("ITERATION_LIMIT", "Coleção excede o limite.");
            return values.every(Number.isFinite) ? sum(values) : values.reduce((total, value) => arithmetic("+", total, value), 0);
          },
          price: (value: unknown): unknown => { if (!config.price) throw new SiteMathError("PRICE_RESOLVER_MISSING", "Resolvedor price ausente."); return config.price(value); },
          limit: (values: unknown, limit: unknown): unknown[] => bounded(values, Math.min(Number(limit), config.maxIterations))
        };
        const resume = (start: number): void | Promise<void> => {
          for (let i = start; i < actions.length; i++) {
            const wait = execute(actions[i].body, { ...scope, locals: new Set() }, config.maxIterations, signal);
            if (wait) return wait.then(() => resume(i + 1));
          }
          if (signal.aborted) return;
          syncControls(ast.fields, fields, controls);
          if (name !== "error") errorRegion.textContent = "";
        };
        return resume(0);
      };
      const pending = linked?.prepare(actions.flatMap(action => optionalUses.get(action) ?? []));
      const ready = () => {
        const uses = linked && actions.flatMap(action => literalUses.get(action) ?? []);
        return uses?.length && linked ? linked.compile(uses, false).then(dispatch) : dispatch();
      };
      return pending ? pending.then(ready) : ready();
    }).catch((error: unknown) => {
      if (signal.aborted) return;
      const payload = diagnostic(error); errorRegion.textContent = payload.message; emit(form, "sitemath:error", payload);
      if (handlers.has("error") && name !== "error") run("error", payload);
    });
  };
  for (const [id, control] of Object.entries(controls)) control.addEventListener("change", () => { fields[id] = readControl(control); run("change", { type: "change", field: id }); }, { signal });
  form.addEventListener("submit", (event) => { if (handlers.has("submit")) event.preventDefault(); run("submit", { preventDefault: (): void => event.preventDefault() }); }, { signal });
  const dispose = () => {
    if (signal.aborted) return;
    lifetime.abort();
    handlers.clear();
    linked = undefined;
    form.remove?.();
  };
  run("init", { type: "init" });
  return { ast, fields, form, run, dispose };
}

function renderField(document: Document, form: HTMLFormElement, field: SiteMathField, values: Record<string, unknown>, controls: Record<string, Control>): void {
  const options = field.options;
  const base = `sitemath-${field.id}`;
  let id = base;
  let ordinal = 1;
  while (document.getElementById?.(id) || document.getElementById?.(id + "-tip")) id = base + "-" + ++ordinal;
  values[field.id] = options.value ?? (field.type === "checkbox" ? false : "");
  if (field.type === "hidden") { const input = document.createElement("input"); input.type = "hidden"; input.name = field.id; input.value = String(values[field.id]); form.append(input); controls[field.id] = input; return; }
  const wrapper = document.createElement("div"); wrapper.className = `sitemath-field sitemath-${field.type}`; const label = document.createElement("label"); label.htmlFor = id; label.textContent = String(options.label); wrapper.append(label);
  const tip = typeof options.tip === "string" ? document.createElement("small") : null;
  if (tip) { tip.id = `${id}-tip`; tip.textContent = String(options.tip); wrapper.append(tip); }
  let control: Control;
  if (field.type === "textarea") control = document.createElement("textarea");
  else if (field.type === "radio" || field.type === "select") { const select = document.createElement("select"); for (const option of Array.isArray(options.options) ? options.options : []) { if (!isRecord(option)) continue; const element = document.createElement("option"); element.value = String(option.value ?? ""); element.textContent = String(option.label ?? ""); select.append(element); } control = select; }
  else { const input = document.createElement("input"); input.type = field.type === "checkbox" ? "checkbox" : field.type; control = input; }
  control.id = id; control.name = field.id; control.required = options.required === true; if ("readOnly" in control) control.readOnly = options.readonly === true; if (tip) control.setAttribute("aria-describedby", tip.id); if (typeof options.placeholder === "string" && "placeholder" in control) control.placeholder = options.placeholder; if (options.min !== undefined && "min" in control) control.min = String(options.min); if (options.max !== undefined && "max" in control) control.max = String(options.max); writeControl(control, values[field.id]); wrapper.append(control); form.append(wrapper); controls[field.id] = control;
}

function readControl(control: Control): unknown { const type = (control as HTMLInputElement).type; return type === "checkbox" ? (control as HTMLInputElement).checked : type === "number" ? Number(control.value || 0) : control.value; }
function writeControl(control: Control, value: unknown): void { if ((control as HTMLInputElement).type === "checkbox") (control as HTMLInputElement).checked = Boolean(value); else control.value = value == null ? "" : String(value); }
function syncControls(definitions: SiteMathField[], fields: Record<string, unknown>, controls: Record<string, Control>): void { for (const field of definitions) { const control = controls[field.id]; if (control) writeControl(control, fields[field.id]); } }
function emit(element: EventTarget, name: string, detail: unknown): void { if (typeof CustomEvent !== "undefined") element.dispatchEvent(new CustomEvent(name, { detail })); }
