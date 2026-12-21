// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { useLayoutEffect, useRef, useState } from "preact/hooks";

const examples = {
  Invoice: 'field units: number = { label: "Units", value: 3 };\nfield total: number = { label: "Total", readonly: true };\n\non.init(() => {\n  total = units * 12;\n  notify.info(total);\n});\non.change([units], () => {\n  total = units * 12;\n  notify.info(total);\n});',
  Sum: 'on.init(() => {\n  notify.success(sum([8, 13, 21]));\n});',
  Loop: 'field total: hidden = { value: 0 };\non.init(() => {\n  for (let i: number = 1; i <= 5; i++) {\n    total += i;\n  }\n  notify.info(total);\n});'
};

/** Isola uma montagem por execução. A origem opaca recebe só texto por uma porta privada. */
export function Playground() {
  const [example, select] = useState("Invoice");
  const [code, edit] = useState(examples.Invoice);
  const [debug, toggle] = useState(false);
  const [result, show] = useState({ output: "", details: "" });
  const [active, activate] = useState(true);
  const frame = useRef<HTMLIFrameElement>(null);
  const source = useRef(examples.Invoice);
  const commands = useRef<MessagePort | null>(null);
  const response = useRef<MessagePort | null>(null);
  const timer = useRef<number | undefined>(undefined);
  function closeResponse() {
    clearTimeout(timer.current);
    response.current?.close();
    response.current = null;
  }
  function disconnect() {
    closeResponse();
    commands.current?.close();
    commands.current = null;
  }
  function cancel(output = "Cancelled", details = "") {
    disconnect();
    activate(false);
    show({ output, details });
  }
  useLayoutEffect(() => {
    if (active && !commands.current) {
      timer.current = window.setTimeout(() => cancel("No response", "The editor could not load within 20 seconds."), 20000);
    }
    return disconnect;
  }, [active]);

  // Uma porta de resposta por execução impede que um resultado atrasado substitua a saída atual.
  function submit() {
    if (!commands.current) return;
    closeResponse();
    const channel = new MessageChannel();
    response.current = channel.port1;
    channel.port1.onmessage = event => {
      if (response.current !== channel.port1) return;
      clearTimeout(timer.current);
      show(event.data);
    };
    timer.current = window.setTimeout(() => cancel("No response", "The runtime did not respond within 5 seconds."), 5000);
    commands.current.postMessage(source.current, [channel.port2]);
  }
  function run(text = code) {
    source.current = text;
    show({ output: "Running…", details: "" });
    activate(true);
    submit();
  }
  function connect(event: Event) {
    const target = frame.current;
    if (!target?.contentWindow || event.currentTarget !== target) return;
    disconnect();
    const channel = new MessageChannel();
    commands.current = channel.port1;
    target.contentWindow.postMessage("sitemath:connect", "*", [channel.port2]);
    submit();
  }
  return <div class="workspace">
    <div class="source">
      <div class="bar"><label>Example <select value={example} onChange={event => {
        const key = event.currentTarget.value as keyof typeof examples;
        select(key); edit(examples[key]); run(examples[key]);
      }}>{Object.keys(examples).map(key => <option key={key}>{key}</option>)}</select></label>
      <div class="actions"><button onClick={() => run()}>▶ Run</button>
        <button disabled={!active} onClick={() => cancel()}>Cancel</button></div></div>
      <textarea aria-label="SiteMath code" spellcheck={false} maxLength={16000} value={code}
        onInput={event => edit(event.currentTarget.value)}
        onKeyDown={event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) run(); }} />
      <small>Ctrl / ⌘ + Enter to run</small>
    </div>
    <div class="preview">
      <div class="bar"><strong>Output</strong><label><input type="checkbox" checked={debug} onChange={() => toggle(!debug)}/> Diagnostics</label></div>
      {active && <iframe ref={frame} title="SiteMath form" sandbox="allow-scripts" src="./frame.html" onLoad={connect}/>}
      <output aria-live="polite">{result.output}</output>
      {debug && <pre>{result.details}</pre>}
    </div>
  </div>;
}
