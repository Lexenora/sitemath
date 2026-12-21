// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

/** Instruções privadas entre a linguagem e os dois executores. */
export type Instruction =
  | { op: 0; effect(): void | Promise<void> }
  | { op: 1; test(): boolean | Promise<boolean>; target: number }
  | { op: 2; target: number }
  | { op: 3 | 4 };

/** Executa desvios, término e orçamento de uma única ação. */
export function runProgram(code: Instruction[], left: number, pc = 0): boolean | Promise<boolean> {
  while (pc < code.length) {
    const instruction = code[pc++];
    switch (instruction.op) {
      case 0: {
        const pending = instruction.effect();
        if (pending) return pending.then(() => runProgram(code, left, pc));
        break;
      }
      case 1: {
        const result = instruction.test();
        if (result instanceof Promise) return result.then(ok => runProgram(code, left, ok ? pc : instruction.target));
        if (!result) pc = instruction.target;
        break;
      }
      case 2: pc = instruction.target; break;
      case 3: if (left-- === 0) return false; break;
      case 4: return true;
    }
  }
  return true;
}
