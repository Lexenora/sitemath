// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

#![no_std]

#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

// O programa imutável e os valores dinâmicos pertencem à fachada desta ação.
// A máquina controla o contador de programa, desvios, retorno e orçamento.
#[link(wasm_import_module = "sitemath")]
unsafe extern "C" {
    fn opcode(pc: u32) -> u32;
    fn target(pc: u32) -> u32;
    fn step(pc: u32, budget: u32) -> u32;
}

/// Versão do protocolo entre o módulo e a fachada.
#[unsafe(no_mangle)]
pub extern "C" fn abi() -> u32 { 2 }

/// 0 indica término, 1 limite, 2 programa incompatível e 3 espera assíncrona.
#[unsafe(no_mangle)]
pub extern "C" fn execute(length: u32, mut budget: u32, mut pc: u32) -> u32 {
    if pc > length { return 2; }
    while pc < length {
        let current = pc;
        pc += 1;
        // SAFETY: índice validado pelo tamanho do programa ativo. Os imports
        // não recebem endereços nem acesso à memória ou a outros programas.
        unsafe {
            match opcode(current) {
                op @ (0 | 1) => match step(current, budget) {
                    0 if op == 1 => pc = target(current),
                    1 => (),
                    2 => return 3,
                    _ => return 2,
                },
                2 => pc = target(current),
                3 => {
                    if budget == 0 { return 1; }
                    budget -= 1;
                }
                4 => return 0,
                _ => return 2,
            }
        }
        if pc > length { return 2; }
    }
    0
}
