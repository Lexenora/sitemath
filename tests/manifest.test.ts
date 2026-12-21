// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { signaturesFromTypes } = require(process.cwd() + "/.tmp/tools/scripts/extension-manifest.js");

test("signaturesFromTypes: INVALID_SELECTION para seleção vazia ou duplicada", () => {
  assert.throws(() => signaturesFromTypes("", []), { message: "INVALID_SELECTION" });
  assert.throws(() => signaturesFromTypes("", ["foo", "foo"]), { message: "INVALID_SELECTION" });
});

test("signaturesFromTypes: UNSUPPORTED_TYPE para alias circular", () => {
  const text = `
    type A = B;
    type B = A;
    export declare function foo(): A;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_TYPE" });
});

test("signaturesFromTypes: UNSUPPORTED_TYPE para tipo não escalar", () => {
  const text = `
    type MyType = { x: number };
    export declare function foo(): MyType;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_TYPE" });
});

test("tipos externos ficam sem resolução mesmo quando o nome é importado", () => {
  const text = `
    import type { Money } from "external";
    type Price = Money;
    export declare function foo(value: Price): number;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_TYPE" });
});

test("nomes reservados não concedem acesso ao protótipo", () => {
  for (const name of ["constructor", "prototype", "__proto__"]) {
    const text = `export declare function ${name}(): number;`;
    assert.throws(() => signaturesFromTypes(text, [name]), { message: "NOT_EXPORTED:" + name });
  }
});

test("signaturesFromTypes: NOT_EXPORTED para função não exportada", () => {
  const text = `
    declare function foo(): number;
    export declare function bar(): string;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "NOT_EXPORTED:foo" });
});

test("signaturesFromTypes: UNSUPPORTED_PARAMETER para parâmetro opcional", () => {
  const text = `
    export declare function foo(a?: number): number;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_PARAMETER" });
});

test("signaturesFromTypes: UNSUPPORTED_PARAMETER para parâmetro rest", () => {
  const text = `
    export declare function foo(...args: number[]): number;
  `;
  assert.throws(() => signaturesFromTypes(text, ["foo"]), { message: "UNSUPPORTED_PARAMETER" });
});

test("signaturesFromTypes: controle positivo — função simples", () => {
  const text = `
    export declare function add(a: number, b: number): number;
  `;
  const result = signaturesFromTypes(text, ["add"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    add: { args: ["number", "number"], returns: "number" }
  });
});

test("signaturesFromTypes: controle positivo — sobrecarga", () => {
  const text = `
    export declare function process(x: number): number;
    export declare function process(x: string): string;
  `;
  const result = signaturesFromTypes(text, ["process"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    process: [
      { args: ["number"], returns: "number" },
      { args: ["string"], returns: "string" }
    ]
  });
});

test("signaturesFromTypes: controle positivo — boolean e string", () => {
  const text = `
    export declare function isTrue(x: boolean): boolean;
    export declare function greet(name: string): string;
  `;
  const result = signaturesFromTypes(text, ["isTrue", "greet"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    isTrue: { args: ["boolean"], returns: "boolean" },
    greet: { args: ["string"], returns: "string" }
  });
});

test("signaturesFromTypes: controle positivo — seleção parcial", () => {
  const text = `
    export declare function foo(): number;
    export declare function bar(): string;
    export declare function baz(): boolean;
  `;
  const result = signaturesFromTypes(text, ["foo", "baz"]);
  assert.equal(Object.getPrototypeOf(result), null);
  assert.deepStrictEqual({ ...result }, {
    foo: { args: [], returns: "number" },
    baz: { args: [], returns: "boolean" }
  });
});
