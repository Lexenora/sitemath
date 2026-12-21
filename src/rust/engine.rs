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
    fn test(pc: u32) -> bool;
    fn effect(pc: u32);
}

/// Versão do protocolo entre o módulo e a fachada.
#[unsafe(no_mangle)]
pub extern "C" fn abi() -> u32 { 1 }

/// 0 indica término normal, 1 indica limite e 2 indica programa incompatível.
#[unsafe(no_mangle)]
pub extern "C" fn execute(length: u32, mut budget: u32) -> u32 {
    let mut pc = 0;
    while pc < length {
        let current = pc;
        pc += 1;
        // SAFETY: índice validado pelo tamanho do programa ativo. Os imports
        // não recebem endereços nem acesso à memória ou a outros programas.
        unsafe {
            match opcode(current) {
                0 => effect(current),
                1 => if !test(current) { pc = target(current); },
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
