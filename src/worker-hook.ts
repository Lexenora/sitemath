// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §20

const used = new WeakSet<Worker>();

/** Entrega só a operação atual ao Worker do anfitrião e encerra a instância em todo caminho terminal. */
export function executeHook(
  spawn: () => Worker, token: string, args: unknown[], timeout: number,
  signals: AbortSignal[], error: (code: string) => Error, phase = "execution"
): Promise<unknown> {
  const large = (value: unknown) => typeof value === "string" && value.length > 4096;
  if (args.some(large)) throw error("HOOK_SIZE");
  if (signals.some(signal => signal.aborted)) throw error("DEPENDENCY_REVOKED");
  const start = performance.now();
  let worker: Worker;
  try {
    worker = spawn();
    if (!(worker instanceof Worker)) {
      // Uma fábrica assíncrona é inválida. Tratar também uma rejeição tardia, sem consultar then.
      try { Promise.prototype.then.call(worker, undefined, () => {}); } catch { /* não era uma Promise */ }
      throw Error();
    }
  } catch { throw error("HOOK_START"); }
  if (used.has(worker)) throw error("HOOK_REUSED");
  used.add(worker);

  return new Promise((resolve, reject) => {
    let finished = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (code?: string, value?: unknown) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      for (const signal of signals) signal.removeEventListener("abort", cancel);
      try {
        EventTarget.prototype.removeEventListener.call(worker, "message", reply as EventListener);
        EventTarget.prototype.removeEventListener.call(worker, "messageerror", invalid);
        EventTarget.prototype.removeEventListener.call(worker, "error", failed as EventListener);
      } catch { code = "HOOK_FAILED"; }
      try { Worker.prototype.terminate.call(worker); } catch { code = "HOOK_FAILED"; }
      if (code) reject(error(code));
      else resolve(value);
    };
    const cancel = () => finish("DEPENDENCY_REVOKED");
    const invalid = () => finish("HOOK_RESPONSE");
    const failed = (event: ErrorEvent) => { event.preventDefault(); finish("HOOK_FAILED"); };
    const reply = (event: MessageEvent) => {
      for (const port of event.ports) port.close();
      if (performance.now() - start >= timeout) return finish("HOOK_TIMEOUT");
      const data = event.data;
      if (!event.isTrusted || event.ports.length || !data || Object.getPrototypeOf(data) !== Object.prototype) return invalid();
      const keys = Object.keys(data);
      if (keys.length === 1 && keys[0] === "status" && data.status === "decline") return finish("HOOK_DECLINED");
      if (keys.length !== 3 || !keys.includes("status") || !keys.includes("advance") ||
          !keys.includes("value") || data.status !== "accept" || data.advance !== 1) return invalid();
      if (large(data.value)) return finish("HOOK_SIZE");
      finish(undefined, data.value);
    };
    if (signals.some(signal => signal.aborted)) return cancel();
    const remaining = timeout - (performance.now() - start);
    if (remaining <= 0) return finish("HOOK_TIMEOUT");
    timer = setTimeout(() => finish("HOOK_TIMEOUT"), Math.ceil(remaining));
    for (const signal of signals) signal.addEventListener("abort", cancel, { once: true });
    try {
      EventTarget.prototype.addEventListener.call(worker, "message", reply as EventListener);
      EventTarget.prototype.addEventListener.call(worker, "messageerror", invalid);
      EventTarget.prototype.addEventListener.call(worker, "error", failed as EventListener);
      // Texto imutável. A serialização de cada escalar conserva inclusive o sinal do zero.
      const values = args.map(value => Object.is(value, -0) ? "-0" : JSON.stringify(value));
      Worker.prototype.postMessage.call(worker, '{"phase":' + JSON.stringify(phase) + ',"token":' + JSON.stringify(token) + ',"args":[' + values.join(",") + ']}');
    } catch { finish("HOOK_FAILED"); }
  });
}
