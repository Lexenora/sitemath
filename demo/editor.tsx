// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { useEffect, useRef, useState } from "preact/hooks";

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
  const [revision, refresh] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const port = useRef<MessagePort | null>(null);
  const timer = useRef<number | undefined>(undefined);
  function stop() {
    clearTimeout(timer.current);
    port.current?.close();
    port.current = null;
  }
  useEffect(() => stop, []);
  function run() {
    stop();
    show({ output: "Running…", details: "" });
    refresh(n => n + 1);
  }
  function connect() {
    const channel = new MessageChannel();
    port.current = channel.port1;
    channel.port1.onmessage = event => {
      clearTimeout(timer.current);
      show(event.data);
    };
    timer.current = window.setTimeout(() => {
      stop();
      show({ output: "No response", details: "The runtime did not respond within 5 seconds." });
    }, 5000);
    frame.current?.contentWindow?.postMessage(code, "*", [channel.port2]);
  }
  return <div class="workspace">
    <div class="source">
      <div class="bar"><label>Example <select value={example} onChange={event => {
        const key = event.currentTarget.value as keyof typeof examples;
        select(key); edit(examples[key]); run();
      }}>{Object.keys(examples).map(key => <option key={key}>{key}</option>)}</select></label>
      <button onClick={run}>▶ &nbsp; Run</button></div>
      <textarea aria-label="SiteMath code" spellcheck={false} maxLength={16000} value={code}
        onInput={event => edit(event.currentTarget.value)}
        onKeyDown={event => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) run(); }} />
      <small>Ctrl / ⌘ + Enter to run</small>
    </div>
    <div class="preview">
      <div class="bar"><strong>Output</strong><label><input type="checkbox" checked={debug} onChange={() => toggle(!debug)}/> Diagnostics</label></div>
      <iframe key={revision} ref={frame} title="SiteMath form" sandbox="allow-scripts" src="./frame.html" onLoad={connect}/>
      <output aria-live="polite">{result.output}</output>
      {debug && <pre>{result.details}</pre>}
    </div>
  </div>;
}
