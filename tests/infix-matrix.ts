// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §20
import assert = require("node:assert/strict");
import { test } from "node:test";
import { resolve } from "node:path";
import type { Approval, InfixOperator, SiteMathProgram } from "../src/sitemath";

const api: typeof import("../src/sitemath") = require(resolve("dist/sitemath.js"));
const tokens = ["@", "^", "~", "#"] as const;
const names = ["alpha", "beta", "gamma"];
const profiles = Array.from({ length: 14 }, (_, i) => ({
  precedence: 1 + Math.floor(i / 2), associativity: i % 2 ? "right" as const : "left" as const
}));
const declaration = (name: string): Approval => ({
  name, version: "1.0.0",
  functions: { [name]: { args: ["number", "number"], returns: "number" } },
  load() { throw Error("A análise da expressão tentou carregar " + name); }
});
const select = (name: string) => 'import required { ' + name + ' } from "' + name + '";';
const init = (expr: string) => "on.init(() => { notify.info(" + expr + "); });";

// Reduz a árvore a nomes e ordem dos argumentos. As posições variam com a ordem dos imports.
function shape(ast: SiteMathProgram) {
  const stmt = ast.events[0].body[0];
  assert.ok(stmt.kind === "expression" && stmt.expression.kind === "call");
  type Expr = (typeof stmt.expression.args)[number];
  function read(node: Expr): string {
    if (node.kind === "literal") return String(node.value);
    if (node.kind === "binary") return "(" + read(node.left) + node.operator + read(node.right) + ")";
    assert.ok(node.kind === "call" && node.callee.kind === "identifier" && node.args.length === 2);
    return "(" + read(node.args[0]) + node.callee.name + read(node.args[1]) + ")";
  }
  return read(stmt.expression.args[0]);
}

function register(ops: InfixOperator[]) {
  return api.createRegistry(ops.map((op, i) => ({ ...declaration(names[i]), operators: { [names[i]]: op } })));
}

test("cada operador importado respeita os seis níveis nativos em ambas as posições", () => {
  const levels = [["||"], ["&&"], ["==", "!="], ["<", "<=", ">", ">="], ["+", "-"], ["*", "/", "%"]];
  let checked = 0;
  for (const token of tokens) for (const profile of profiles) {
    const registry = register([{ token, ...profile }]);
    const parse = (expr: string) => shape(api.parse(select("alpha") + init(expr), registry));
    levels.forEach((operators, i) => {
      const native = i + 1;
      for (const op of operators) {
        const first = profile.precedence > native || (profile.precedence === native && profile.associativity === "left");
        assert.equal(parse("1 " + token + " 2 " + op + " 3"), first
          ? "((1alpha2)" + op + "3)" : "(1alpha(2" + op + "3))");
        assert.equal(parse("1 " + op + " 2 " + token + " 3"), native >= profile.precedence
          ? "((1" + op + "2)alpha3)" : "(1" + op + "(2alpha3))");
        checked += 2;
      }
    });
    assert.equal(registry.status("alpha"), "unverified");
  }
  assert.equal(checked, 1456);
});

// As cinco árvores possíveis para quatro folhas são independentes da implementação do parser.
// O menor nível define a raiz. Em empate o primeiro operador à direita captura o restante.
function expected([a, b, c]: InfixOperator[]) {
  const weaker = (x: InfixOperator, y: InfixOperator) =>
    x.precedence < y.precedence || (x.precedence === y.precedence && x.associativity === "right");
  if (weaker(a, b) && weaker(a, c))
    return weaker(b, c) ? "(1alpha(2beta(3gamma4)))" : "(1alpha((2beta3)gamma4))";
  if (weaker(b, c)) return "((1alpha2)beta(3gamma4))";
  return weaker(a, b) ? "((1alpha(2beta3))gamma4)" : "(((1alpha2)beta3)gamma4)";
}

function permutations<T>(items: readonly T[]): T[][] {
  return items.length ? items.flatMap((value, i) =>
    permutations(items.filter((_, j) => j !== i)).map(tail => [value, ...tail])) : [[]];
}

test("três operadores distintos preservam agrupamento nas seis ordens de importação", () => {
  const full = process.argv.includes("--exhaustive");
  const selected = full ? profiles : profiles.slice(8, 10);
  const headers = permutations(names).map(order => order.map(select).join("\n"));
  const seen = new Set<string>();
  let checked = 0;
  for (const [x, y, z] of permutations(tokens)) {
    const body = init("1 " + x + " 2 " + y + " 3 " + z + " 4");
    for (const a of selected) for (const b of selected) for (const c of selected) {
      const ops = [{ token: x, ...a }, { token: y, ...b }, { token: z, ...c }];
      const registry = register(ops);
      const target = expected(ops);
      for (const header of headers) {
        const actual = shape(api.parse(header + body, registry));
        if (actual !== target) assert.fail(JSON.stringify({ header, ops, actual, target }));
        seen.add(actual);
        checked++;
      }
      for (const name of names) assert.equal(registry.status(name), "unverified");
    }
  }
  assert.equal(checked, full ? 395136 : 1152);
  assert.equal(seen.size, full ? 5 : 4);
  console.log("INFIX_MATRIX_OK", checked, seen.size);
});
