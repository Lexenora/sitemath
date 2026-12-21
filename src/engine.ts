// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

/** Instruções privadas entre a linguagem e os dois executores. */
export type Instruction =
  | { op: 0; effect(): void }
  | { op: 1; test(): boolean; target: number }
  | { op: 2; target: number }
  | { op: 3 | 4 };

/** Executa desvios, término e orçamento de uma única ação. */
export function runProgram(code: Instruction[], left: number): boolean {
  let pc = 0;
  while (pc < code.length) {
    const instruction = code[pc++];
    switch (instruction.op) {
      case 0: instruction.effect(); break;
      case 1: if (!instruction.test()) pc = instruction.target; break;
      case 2: pc = instruction.target; break;
      case 3: if (left-- === 0) return false; break;
      case 4: return true;
    }
  }
  return true;
}
