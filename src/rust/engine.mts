// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import type { Instruction } from "../engine.js";

declare const __SITEMATH_WASM_HASH__: string;
let active: Instruction[] = [];
const host = {
  opcode: (pc: number) => active[pc].op,
  target(pc: number) {
    const i = active[pc];
    if (i.op !== 1 && i.op !== 2) throw Error("WASM_TARGET");
    return i.target;
  },
  test(pc: number) {
    const i = active[pc];
    if (i.op !== 1) throw Error("WASM_TEST");
    return i.test();
  },
  effect(pc: number) {
    const i = active[pc];
    if (i.op !== 0) throw Error("WASM_EFFECT");
    i.effect();
  }
};

/** A importação só disponibiliza a API após validar o módulo adjacente. */
async function initialize() {
  const url = new URL(/* @vite-ignore */ "./sitemath.wasm", import.meta.url);
  const response = await fetch(url, { credentials: "omit", redirect: "error" });
  if (!response.ok) throw Error("WASM_HTTP_" + response.status);
  const bytes = await response.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("") !== __SITEMATH_WASM_HASH__)
    throw Error("WASM_INTEGRITY");
  const { instance } = await WebAssembly.instantiate(bytes, { sitemath: host });
  const { abi, execute } = instance.exports;
  if (typeof abi !== "function" || abi() !== 1 || typeof execute !== "function") throw Error("WASM_ABI");
  return execute;
}

const execute = await initialize().catch((cause: unknown) => {
  throw Object.assign(new Error("Falha ao inicializar o motor Rust/WASM.", { cause }), { code: "WASM_LOAD" });
});

/** Restaura o escopo anterior mesmo em caso de falha ou reentrada. */
export function runProgram(code: Instruction[], budget: number): boolean {
  const previous = active;
  try {
    active = code;
    const result = execute(code.length, budget);
    if (result !== 0 && result !== 1) throw Error("WASM_PROGRAM");
    return result === 0;
  } finally { active = previous; }
}
