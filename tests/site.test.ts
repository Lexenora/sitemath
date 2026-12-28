// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { test, expect, chromium } from "@playwright/test";
import { preview, type PreviewServer } from "vite";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { manifestFromJson } from "../scripts/association";

import { recentSelector } from "../scripts/portal-history";

test("o HTML dos três guias monta o aplicativo e oferece a fonte somente quando solicitado", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    for (const file of ["README.md", "i18n/README.en-US.md", "i18n/README.es.md"]) {
      const source = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
      const blocks = [...source.matchAll(/^```html\n([\s\S]*?)\n```$/gmu)].map(match => match[1]);
      const form = blocks.find(block => block.includes('id="order"'));
      const listing = blocks.find(block => block.includes('id="source"'));
      expect(form, file).toBeTruthy();
      expect(listing, file).toBeTruthy();
      for (const show of [false, true]) {
        // A página lê o bundle distribuído e o exemplo literal, sem depender da rede ou da demo.
        await page.route("https://guide.invalid/**", route => {
          const path = new URL(route.request().url()).pathname;
          if (path === "/dist/sitemath.js") return route.fulfill({ path: resolve("dist/sitemath.js") });
          if (path !== "/") return route.abort();
          return route.fulfill({ contentType: "text/html", body: "<!doctype html><body>" + form + (show ? listing : "") });
        });
        await page.goto("https://guide.invalid/");
        await expect(page.locator("form.sitemath")).toHaveCount(1);
        await expect(page.locator('[name="total"]')).toHaveValue("12");
        await page.locator('[name="quantidade"]').fill("4");
        await page.keyboard.press("Tab");
        await expect(page.locator('[name="total"]')).toHaveValue("48");
        await expect(page.locator("body")).not.toHaveText(/field quantidade/u, { useInnerText: true });
        const program = (await page.locator("#order").textContent())?.trim();
        expect(program).toContain("field quantidade");
        await expect(page.locator("details")).toHaveCount(show ? 1 : 0);
        if (show) {
          await page.locator("summary").press("Enter");
          await expect(page.locator("#source")).toBeVisible();
          expect(await page.locator("#source").textContent()).toBe(program);
        }
        await page.unroute("https://guide.invalid/**");
      }
      // Reutiliza o runtime e substitui somente o bloco para verificar a receita de controle de fluxo.
      const loops = [...source.matchAll(/^```sitemath\n([\s\S]*?)\n```$/gmu)]
        .map(match => match[1]).find(text => text.includes("for (const item"));
      expect(loops, file).toBeTruthy();
      await page.evaluate(program => {
        const script = document.getElementById("order")!;
        document.querySelector("form")!.remove();
        script.textContent = program;
        const api = (window as unknown as { SiteMath: typeof import("../src/sitemath") }).SiteMath;
        api.mount(document, { onNotify: ({ level, message }) => {
          document.body.dataset.result = level + "/" + message;
        } });
      }, loops!);
      await expect(page.locator("body")).toHaveAttribute("data-result", "success/17");
      await expect(page.locator('[name="total"]')).toHaveValue("17");
    }
    expect(errors).toEqual([]);
  } finally { await browser.close(); }
});

test("o seletor de dez estados funciona por teclado e permite abrir o arquivo anterior", async () => {
  const states = Array.from({ length: 11 }, (_, index) => ({ digest: "v" + (11 - index) }));
  const source = '<label>Estado documental <select id="version">' +
    states.map(({ digest }, i) => '<option value="states/' + digest + '/README.md.html"' +
      (i === 0 ? " selected" : "") + ">" + digest + "</option>").join("") +
    '</select></label> <button type="button" onclick="location.assign(document.getElementById(\'version\').value)">Abrir</button>';
  const html = recentSelector(source, { latest: "v11", releases: [...states].reverse(), states });
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.route("https://history.invalid/**", route => route.fulfill({ contentType: "text/html", body: html }));
    await page.goto("https://history.invalid/");
    const chooser = page.getByRole("combobox", { name: "Estado documental" });
    await expect(chooser.locator("option")).toHaveCount(10);
    await expect(chooser).toHaveValue("states/v11/README.md.html");
    await chooser.press("End");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("https://history.invalid/states/v2/README.md.html");
    await page.goto("https://history.invalid/");
    await page.locator("summary").press("Enter");
    await page.getByRole("link", { name: "v1", exact: true }).press("Enter");
    await expect(page).toHaveURL("https://history.invalid/states/v1/README.md.html");
  } finally { await browser.close(); }
});

test("imports nos dois motores aguardam aprovações, preservam o ramo opcional e isolam erros", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const corpus: { source: string; error: string | null; output?: string; loads?: string[] }[] = JSON.parse(readFileSync("tests/fixtures/imports.json", "utf8"));
    const results = await page.evaluate(async ({ entry, corpus }) => {
      type Api = typeof import("../src/sitemath");
      const logs = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        let reads = 0;
        let rejected = "";
        try {
          api.createRegistry([{
            name: "rates", version: "1.0.0",
            functions: { get fee() { reads++; return { args: ["number"], returns: "number" } as const; } },
            load() { throw Error("unexpected load"); }
          }]);
        } catch (error) { rejected = (error as { code: string }).code; }
        const doc = document.implementation.createHTMLDocument();
        let loads = 0;
        const notices: string[] = [];
        const failures: string[] = [];
        const diagnostics = [];
        const parsed = corpus.map(({ source }) => {
          try { api.parse(source); return null; }
          catch (error) { return api.diagnostic(error).code; }
        });
        for (const { source } of corpus) {
          const sandbox = document.implementation.createHTMLDocument();
          const program = sandbox.createElement("script");
          program.type = "text/x-sitemath";
          program.textContent = source;
          sandbox.body.append(program);
          const errors: string[] = [];
          const messages: string[] = [];
          const calls: string[] = [];
          const onError = (e: Event) => errors.push((e as CustomEvent).detail.code);
          program.addEventListener("sitemath:error", onError);
          const signature = { args: ["number"], returns: "number" } as const;
          const bindings = api.createRegistry(["rates", "ratesA", "ratesB"].map((name, index) => ({
            name, version: "1.0.0", functions: { fee: signature, tax: signature },
            load() {
              calls.push(name);
              return { version: "1.0.0", functions: {
                fee: (x: number) => x * (index + 1), tax: (x: number) => x + 1
              } };
            }
          })));
          const [block] = api.mount(sandbox, { registry: bindings, onNotify: n => messages.push(n.message) });
          block.form?.addEventListener("sitemath:error", onError);
          await new Promise<void>(done => setTimeout(done, 0));
          diagnostics.push({ errors, messages, calls, forms: sandbox.forms.length });
          block.dispose();
        }
        const types = Object.freeze(["number"] as const);
        const variants = Object.freeze([
          { args: types, returns: "number" }, { args: Object.freeze(["string"] as const), returns: "string" }
        ] as const);
        class Exchange {
          constructor() { throw Error("unexpected construction"); }
          static prefix = "USD";
          static #factor = 3;
          static convert(n: number) { return n * this.#factor; }
        }
        const registry = api.createRegistry(Object.freeze([{
          name: "rates", version: "1.0.0",
          functions: { fee: variants, unit: { args: [], returns: "string" },
            convert: { args: ["number"], returns: "number" }, code: { args: [], returns: "string" } },
          members: {
            fee: { owner: "catalog", member: "quote", kind: "method" },
            unit: { owner: "catalog", member: "currency", kind: "property" },
            convert: { owner: "Exchange", member: "convert", kind: "staticMethod" },
            code: { owner: "Exchange", member: "prefix", kind: "staticProperty" }
          },
          async load() { loads++; return { version: "1.0.0", functions: {
            Exchange, catalog: { currency: "BRL", factor: 2,
              quote(n: number | string) { return typeof n === "number" ? n * this.factor : n + n; } }
          } }; }
        }]));
        for (const code of [
          'import required { fee as cost, unit, convert as exchange, code } from "rates"; on.init(() => { notify.info(cost(3)); notify.info(cost("x")); notify.info(unit()); notify.info(exchange(5)); notify.info(code()); });',
          'import optional { fee } from "rates"; on.init(() => { if (dependency.available("rates")) { notify.info(fee(4)); } }); on.submit(() => { notify.info(100); });',
          'import optional { fee } from "absent"; on.init(() => { if (dependency.available("absent")) { notify.info(fee(4)); } else { notify.info(0); } });',
          'import required { fee } from "absent"; on.init(() => { notify.info(1000); });'
        ]) {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = code;
          script.addEventListener("sitemath:error", e => failures.push((e as CustomEvent).detail.code));
          doc.body.append(script);
        }
        const instances = api.mount(doc, { registry, onNotify: n => notices.push(n.message) });
        const before = doc.forms.length;
        await new Promise<void>(done => setTimeout(done, 0));
        registry.revoke("rates");
        instances[0].form.addEventListener("sitemath:error", e => failures.push((e as CustomEvent).detail.code));
        instances[0].run("init");
        await new Promise<void>(done => setTimeout(done, 0));
        const attached = doc.forms.length;
        const detached = instances[1];
        detached.dispose();
        detached.dispose();
        detached.run("init");
        const submit = new Event("submit", { cancelable: true });
        detached.form.dispatchEvent(submit);
        await new Promise<void>(done => setTimeout(done, 0));
        logs.push({ reads, rejected, before, loads, attached, notices: notices.sort(), failures, diagnostics, parsed,
          remaining: doc.forms.length, prevented: submit.defaultPrevented });
      }
      return logs;
    }, { entry: url + "/sitemath.wasm.mjs", corpus });
    expect(results[0]).toEqual({ reads: 0, rejected: "INVALID_SIGNATURE", before: 0, loads: 1, attached: 3, notices: ["0", "15", "6", "8", "BRL", "USD", "xx"],
      parsed: corpus.map(row => row.error),
      diagnostics: corpus.map(row => row.error
        ? { errors: [row.error], messages: [], calls: [], forms: 0 }
        : { errors: [], messages: [row.output], calls: row.loads, forms: 1 }),
      remaining: 2, prevented: false, failures: ["DEPENDENCY_ABSENT", "DEPENDENCY_REVOKED"] });
    expect(results[1]).toEqual(results[0]);
  } finally { await browser.close(); }
});

test("as duas máquinas retomam promessas sem repetir expressões ou reiniciar o limite", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const doc = document.implementation.createHTMLDocument();
        const transcript: string[] = [];
        const calls: number[] = [];
        let release!: (value: number) => void;
        const registry = api.createRegistry([{
          name: "rates", version: "1.0.0",
          functions: { times: { args: ["number"], returns: "number", async: true } },
          load: () => ({ version: "1.0.0", functions: { times(n: number) {
            calls.push(n);
            if (n === 10) return new Promise<number>(resolve => { release = resolve; });
            return Promise.resolve(2 * n);
          } } })
        }]);
        for (const body of [
          'notify.info(times(1) + times(10)); if (times(2) == 5) { notify.info(99); } else { notify.info(42); }',
          'for (let i: number = 0; i < 3; i++) { notify.info(times(i + 3)); }'
        ]) {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = 'import required { times } from "rates"; on.init(() => { ' + body + ' }); on.init(() => { notify.info(77); });';
          doc.body.append(script);
        }
        const instances = api.mount(doc, { registry, maxIterations: 2, onNotify: n => transcript.push(n.message) });
        for (const block of instances) block.form.addEventListener("sitemath:error", e => transcript.push((e as CustomEvent).detail.code));
        await new Promise<void>(done => setTimeout(done, 0));
        const before = transcript.slice();
        release(20);
        await new Promise<void>(done => setTimeout(done, 0));
        results.push({ before, transcript, calls: calls.sort((a, b) => a - b) });
        instances.forEach(instance => instance.dispose());
      }
      return results;
    }, url + "/sitemath.wasm.mjs");
    expect(logs[0]).toEqual({ before: ["6", "8", "ITERATION_LIMIT"],
      transcript: ["6", "8", "ITERATION_LIMIT", "22", "42", "77"], calls: [1, 2, 3, 4, 10] });
    expect(logs[1]).toEqual(logs[0]);
  } finally { await browser.close(); }
});

test("iteráveis e fluxos aprovados expõem apenas escalares e liberam recursos nos dois motores", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const cases: { rows: unknown[]; body: string; messages: string[]; error: string | null; closed: number }[] =
      JSON.parse(readFileSync("tests/fixtures/iteration.json", "utf8"));
    const results = await page.evaluate(async ({ entry, cases }) => {
      type Api = typeof import("../src/sitemath");
      const logs = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        for (const iteration of ["sync", "async", "stream"] as const) {
          const batch = [];
          for (const { body, rows } of cases) {
            let closed = 0;
            const messages: string[] = [];
            const errors: string[] = [];
            function* source() {
              let exhausted = false;
              try { yield* rows; exhausted = true; }
              finally { if (!exhausted) closed++; }
            }
            async function* stream() { yield* source(); }
            const readers: ReadableStream[] = [];
            function readable() {
              const values = rows.values();
              const data = new ReadableStream({
                pull(controller) {
                  const step = values.next();
                  if (step.done) controller.close();
                  else controller.enqueue(step.value);
                },
                cancel() { closed++; }
              }, { highWaterMark: 0 });
              readers.push(data);
              return data;
            }
            const registry = api.createRegistry([{
              name: "table", version: "1.0.0", functions: { rows: { args: [], returns: "number", iteration } },
              load: () => ({ version: "1.0.0", functions: { rows: { sync: source, async: stream, stream: readable }[iteration] } })
            }]);
            const doc = document.implementation.createHTMLDocument();
            const script = doc.createElement("script");
            script.type = "text/x-sitemath";
            script.textContent = 'import required { rows } from "table"; on.init(() => { ' + body + ' });';
            doc.body.append(script);
            const [instance] = api.mount(doc, { registry, maxIterations: 3, onNotify: n => messages.push(n.message) });
            instance.form.addEventListener("sitemath:error", e => errors.push((e as CustomEvent).detail.code));
            await new Promise<void>(done => setTimeout(done, 0));
            batch.push({ messages, errors, closed, locked: readers.some(data => data.locked) });
            instance.dispose();
          }
          logs.push(batch);
        }
      }
      return logs;
    }, { entry: url + "/sitemath.wasm.mjs", cases });
    expect(results).toHaveLength(6);
    for (const log of results) expect(log).toEqual(cases.map(({ messages, error, closed }) => ({
      messages, errors: error ? [error] : [], closed, locked: false
    })));
  } finally { await browser.close(); }
});

test("fontes de eventos mantêm inscrições separadas e removem ouvintes nos dois motores", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const results = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const logs = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const bus = new EventTarget();
        const messages: string[] = [];
        const errors: string[] = [];
        const stops: number[] = [];
        const calls: number[] = [];
        let opened = 0;
        const registry = api.createRegistry([{
          name: "feed", version: "1.0.0", functions: { rows: { args: [], returns: "number", iteration: "stream" } },
          load: () => ({ version: "1.0.0", functions: {
            rows: () => api.createEventStream<number>(({ next, signal }) => {
              const id = ++opened;
              signal.addEventListener("abort", () => stops.push(id), { once: true });
              bus.addEventListener("value", event => { calls.push(id); next((event as CustomEvent).detail); }, { signal });
            })
          } })
        }]);
        const doc = document.implementation.createHTMLDocument();
        for (const exit of ["return;", ""]) {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = 'import required { rows } from "feed"; on.init(() => { for (const n of rows()) { notify.info(n); ' + exit + ' } });';
          doc.body.append(script);
        }
        const forms = api.mount(doc, { registry, onNotify: n => messages.push(n.message) });
        for (const item of forms) item.form.addEventListener("sitemath:error", e => errors.push((e as CustomEvent).detail.code));
        const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
        await tick();
        for (const detail of [4, 6]) {
          bus.dispatchEvent(new CustomEvent("value", { detail }));
          await tick();
        }
        forms[1].dispose();
        await tick();
        bus.dispatchEvent(new CustomEvent("value", { detail: 99 }));
        registry.revoke("feed");
        await tick();
        logs.push({ opened, messages, errors, stops, calls });
      }
      return logs;
    }, url + "/sitemath.wasm.mjs");
    expect(results).toHaveLength(2);
    for (const log of results) expect(log).toEqual({
      opened: 2, messages: ["4", "4", "6"], errors: [], stops: [1, 2], calls: [1, 2, 2]
    });
  } finally { await browser.close(); }
});

test("scalarInputs preserva omissão, argumentos e aridade ao chamar extensões nos dois motores", async () => {
  const types = [
    "type Amount = number | null;",
    "export function quote(n: Amount, label?: string, round?: boolean): Promise<string>;",
    "export const desk: { rows(size?: number | undefined): Iterable<number> };"
  ].join("\n");
  const data = manifestFromJson(types, JSON.stringify({
    format: "sitemath/association/v1", name: "rates", version: "1.0.0", scalarInputs: true,
    typesSha256: createHash("sha256").update(types).digest("hex"), expose: ["quote"],
    members: { rows: { owner: "desk", member: "rows", kind: "method" } }
  }));
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async ({ entry, data }) => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const calls: unknown[][] = [], messages: string[] = [], errors: string[] = [];
        const desk = { base: 7, rows(...args: number[]) {
          calls.push(args);
          return [this.base + (args[0] ?? 1)];
        } };
        const registry = api.createRegistry([{ ...data, load: () => ({ version: "1.0.0", functions: {
          desk, quote: async (...args: unknown[]) => { calls.push(args); return args.join("/"); }
        } }) }]);
        const doc = document.implementation.createHTMLDocument();
        const header = 'import required { quote as q, rows } from "rates";';
        const arities = api.inspectImports(header, registry).map(item => item.signatures.map(s => s.args.length));
        for (const body of [
          'notify.info(q(0)); notify.info(q(3, "")); notify.info(q(5, "a", false));',
          'q();', 'q("7");', 'q(2, true);', 'q(2, "x", false, 1);', 'for (const x of rows(false)) { notify.info(x); }',
          'for (const x of rows()) { notify.info(x); } for (const y of rows(0)) { notify.info(y); }'
        ]) {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = header + " on.init(() => { " + body + " });";
          doc.body.append(script);
          const [instance] = api.mount(doc, { registry, onNotify: n => messages.push(n.message) });
          instance.form.addEventListener("sitemath:error", e => errors.push((e as CustomEvent).detail.code));
          await new Promise<void>(done => setTimeout(done, 0));
          instance.dispose();
          script.remove();
        }
        results.push({ arities, calls, messages, errors });
      }
      return results;
    }, { entry: url + "/sitemath.wasm.mjs", data });
    expect(logs).toHaveLength(2);
    for (const log of logs) expect(log).toEqual({
      arities: [[1, 2, 3], [0, 1]], calls: [[0], [3, ""], [5, "a", false], [], [0]],
      messages: ["0", "3/", "5/a/false", "8", "7"], errors: Array(5).fill("INVALID_EXTENSION_ARGUMENTS")
    });
  } finally { await browser.close(); }
});

test("inscrição extraída do .d.ts respeita término, falha, tipo e descarte nos dois motores", async () => {
  const types = "type Done = () => void; export declare function rows(next: (n: number) => void, close: Done, fail: Done, signal: AbortSignal): Promise<void>;";
  const data = manifestFromJson(types, JSON.stringify({
    format: "sitemath/association/v1", name: "feed", version: "1.0.0", events: ["rows"],
    typesSha256: createHash("sha256").update(types).digest("hex")
  }));
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async ({ entry, data }) => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const batch = [];
        for (const action of ["close", "fail", "reject", "type", "dispose", "revoke"]) {
          const log: string[] = [];
          let subscriptions = 0, stops = 0;
          let late = () => {};
          async function rows(next: (value: number) => void, close: () => void, fail: () => void, signal: AbortSignal) {
            subscriptions++;
            signal.addEventListener("abort", () => stops++);
            late = () => { next(33); close(); fail(); };
            await Promise.resolve();
            if (action === "reject") throw Error("erro privado");
            if (action === "fail") return fail();
            if (action === "type") next("9" as unknown as number);
            else next(9);
            if (action === "close" || action === "type") close();
          }
          const registry = api.createRegistry([{ ...data, load: () => ({ version: "1.0.0", functions: {
            rows: () => api.createEventStream<number>(({ next, close, fail, signal }) => rows(next, close, fail, signal))
          } }) }]);
          const doc = document.implementation.createHTMLDocument();
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = 'import required { rows } from "feed"; on.init(() => { for (const n of rows()) { notify.info(n); } notify.info("fim"); });';
          doc.body.append(script);
          const [instance] = api.mount(doc, { registry, onNotify: n => log.push(n.message) });
          instance.form.addEventListener("sitemath:error", e => log.push((e as CustomEvent).detail.code));
          const flush = () => new Promise<void>(done => setTimeout(done, 0));
          await flush();
          const before = log.slice();
          if (action === "revoke") registry.revoke("feed");
          if (action === "dispose") instance.dispose();
          await flush();
          const canceled = stops;
          late();
          await flush();
          instance.dispose();
          batch.push({ before, log, subscriptions, canceled, stops });
        }
        results.push(batch);
      }
      return results;
    }, { entry: url + "/sitemath.wasm.mjs", data });
    expect(logs).toHaveLength(2);
    for (const batch of logs) expect(batch).toEqual([
      ["9", "fim"], ["EXTENSION_FAILED"], ["EXTENSION_FAILED"], ["INVALID_EXTENSION_RESULT"], ["9"], ["9", "DEPENDENCY_REVOKED"]
    ].map((log, index) => ({ before: index === 5 ? ["9"] : log, log, subscriptions: 1, canceled: 1, stops: 1 })));
  } finally { await browser.close(); }
});

test("matriz de eventos entrega a fila ou o diagnóstico da extensão nos dois motores", async () => {
  const cases: Array<{ capacity: number; steps: Array<number | null | "close" | "fail">; items: number[]; error: string | null }> =
    JSON.parse(readFileSync("tests/fixtures/events.json", "utf8"));
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const results = await page.evaluate(async ({ cases, entry }) => {
      type Api = typeof import("../src/sitemath");
      const logs = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const batch = [];
        for (const { capacity, steps } of cases) {
          const messages: string[] = [];
          const errors: string[] = [];
          let stopped = 0;
          const registry = api.createRegistry([{
            name: "feed", version: "1.0.0", functions: { rows: { args: [], returns: "number", iteration: "stream" } },
            load: () => ({ version: "1.0.0", functions: {
              rows: () => api.createEventStream<number>(sink => {
                sink.signal.addEventListener("abort", () => stopped++);
                for (const step of steps) {
                  if (step === "close") sink.close();
                  else if (step === "fail") sink.fail();
                  else sink.next(step as number);
                }
              }, capacity)
            } })
          }]);
          const doc = document.implementation.createHTMLDocument();
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = 'import required { rows } from "feed"; on.init(() => { for (const n of rows()) { notify.info(n); } notify.info("fim"); });';
          doc.body.append(script);
          const [instance] = api.mount(doc, { registry, onNotify: n => messages.push(n.message) });
          instance.form.addEventListener("sitemath:error", e => errors.push((e as CustomEvent).detail.code));
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          instance.dispose();
          batch.push({ messages, errors, stopped });
        }
        logs.push(batch);
      }
      return logs;
    }, { entry: url + "/sitemath.wasm.mjs", cases });
    expect(results).toHaveLength(2);
    for (const batch of results) expect(batch).toEqual(cases.map(({ items, error }) => ({
      messages: error ? [] : [...items.map(String), "fim"], errors: error ? ["EXTENSION_FAILED"] : [], stopped: 1
    })));
  } finally { await browser.close(); }
});

test("um registro não transfere aprovações entre documentos nem versões de um formulário", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const results = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const logs = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const loads: number[] = [];
        const approval = (version: number): import("../src/sitemath").Approval => ({
          name: "rates", version: version + ".0.0", functions: { fee: { args: [], returns: "number" } },
          load() {
            loads.push(version);
            return { version: version + ".0.0", functions: { fee: () => version } };
          }
        });
        const registry = api.createRegistry([approval(1)]);
        const first = document.implementation.createHTMLDocument();
        const second = document.implementation.createHTMLDocument();
        const messages: string[] = [];
        const errors: string[] = [];
        const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
        const open = async (doc: Document, local = registry, optional = false) => {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = optional
            ? 'import optional { fee } from "rates"; on.init(() => { if (dependency.available("rates")) { notify.info(fee()); } else { notify.info(0); } });'
            : 'import required { fee } from "rates"; on.init(() => { notify.info(fee()); });';
          const report = (event: Event) => errors.push((event as CustomEvent).detail.code);
          script.addEventListener("sitemath:error", report);
          doc.body.append(script);
          const [block] = api.mount(doc, { registry: local, onNotify: n => messages.push(n.message) });
          block.form.addEventListener("sitemath:error", report);
          await tick();
          script.remove();
          return block;
        };
        const old = await open(first);
        const peer = await open(first);
        const denied = await open(second);
        const fallback = await open(second, registry, true);
        const independent = await open(second, api.createRegistry([approval(3)]));
        registry.replace(approval(2));
        const fresh = await open(first);
        old.run("init");
        await tick();
        const forms = [first.forms.length, second.forms.length];
        for (const block of [old, peer, denied, fallback, independent, fresh]) block.dispose();
        logs.push({ messages, errors, forms, loads, remaining: first.forms.length + second.forms.length });
      }
      return logs;
    }, url + "/sitemath.wasm.mjs");
    expect(results).toHaveLength(2);
    for (const log of results) expect(log).toEqual({
      messages: ["1", "1", "0", "3", "2"], errors: ["DEPENDENCY_ABSENT", "DEPENDENCY_REVOKED"],
      forms: [3, 2], loads: [1, 3, 2], remaining: 0
    });
  } finally { await browser.close(); }
});

test("duas instâncias compartilham a descoberta apenas dentro de cada processo ou Worker", async () => {
  const fixture = resolve("tests/fixtures/registry-realm.cjs");
  const expected = ["left", "right"].map(id => ({
    before: "unverified", active: "available", after: id === "left" ? "revoked" : "available",
    loads: 1, attachments: 2, transfer: "DataCloneError", messages: Array(id === "left" ? 3 : 4).fill(id),
    errors: id === "left" ? ["DEPENDENCY_REVOKED"] : []
  }));
  const children = await Promise.all(["left", "right"].map(async id => {
    const { stdout, stderr } = await promisify(execFile)(process.execPath, [fixture, id], { timeout: 10000 });
    expect(stderr).toBe("");
    return JSON.parse(stdout);
  }));
  expect(children).toEqual(expected);
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    const logs = await page.evaluate(async ({ text, base }) => {
      const source = URL.createObjectURL(new Blob([text], { type: "text/javascript" }));
      const run = (entry: string, id: string) => new Promise((resolve, reject) => {
        const worker = new Worker(source);
        const timeout = setTimeout(() => { worker.terminate(); reject(Error("REALM_TIMEOUT")); }, 10000);
        const release = () => { clearTimeout(timeout); worker.terminate(); };
        worker.onmessage = event => { release(); resolve(event.data); };
        worker.onerror = event => { release(); reject(Error(event.message)); };
        worker.postMessage({ entry: base + entry, id });
      });
      try {
        return await Promise.all(["/sitemath.js", "/sitemath.wasm.mjs"].map(path =>
          Promise.all([run(path, "left"), run(path, "right")])));
      } finally { URL.revokeObjectURL(source); }
    }, { text: readFileSync(fixture, "utf8"), base: url });
    expect(logs).toEqual([expected, expected]);
  } finally { await browser.close(); }
});

test("o literal percorre só as fases aprovadas antes dos efeitos nos dois motores", async () => {
  test.setTimeout(90000);
  const types = "export function weight(text: string): Promise<number>;";
  const phases = ["lexical", "syntax", "semantic", "type", "transform"];
  const manifest = manifestFromJson(types, JSON.stringify({
    format: "sitemath/association/v1", name: "units", version: "1.0.0", expose: ["weight"],
    typesSha256: createHash("sha256").update(types).digest("hex"),
    literals: { weight: { token: "#", phases, workerTimeoutMs: 4000 } }
  }));
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async ({ entry, approval }) => {
      type Api = typeof import("../src/sitemath");
      const source = `
        onmessage = e => {
          const msg = JSON.parse(e.data);
          const { phase, token, args } = msg;
          if (typeof e.data !== "string" || Object.keys(msg).sort().join() !== "args,phase,token" ||
              token !== "#" || args.length !== 1 || typeof args[0] !== "string") throw Error("contexto");
          const text = args[0];
          if (text === "timeout" || text === "revoke" || text === "dispose") return;
          if (text === "decline" && phase === "semantic") return postMessage({ status: "decline" });
          if (text === "throw") throw Error("private");
          const value = phase === "transform" ? (text === "wrong" ? true : parseInt(text, 10)) :
            phase === "type" ? (text === "type" ? "string" : "number") : text !== "false";
          postMessage({ status: "accept", advance: text === "cursor" ? 2 : 1, value });
        };
      `;
      const workerUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const original = Worker.prototype.postMessage;
      const reports = [];
      try {
        for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
          const results = [];
          for (const mode of ["ok", "optional", "absent", "decline", "type", "wrong", "false", "cursor",
            "throw", "timeout", "revoke", "dispose", "budget", "retry", "short"]) {
            const doc = document.implementation.createHTMLDocument();
            const messages: string[] = [], errors: string[] = [], steps: string[] = [];
            let loads = 0, starts = 0;
            let done!: () => void;
            const completed = new Promise<void>(resolve => { done = resolve; });
            const optional = mode === "optional" || mode === "absent" || mode === "retry";
            const script = doc.createElement("script");
            script.type = "text/x-sitemath";
            const expression = mode === "ok" ? '2 * #"12kg" + #"3kg" + 1' : '#"' + (mode === "retry" ? "decline" : optional || mode === "short" ? "5kg" : mode) + '"';
            const body = optional ? 'if (dependency.available("units")) { notify.info(' + expression +
              '); } else { notify.info(0); }' : 'notify.info(99); notify.info(' + expression + ');';
            script.textContent = 'import ' + (optional ? "optional" : "required") + ' { weight as kg } from "units";\n' +
              'on.init(() => { ' + body + ' });';
            doc.body.append(script);
            let block: ReturnType<Api["mount"]>[number];
            const report = (event: Event) => {
              const detail = (event as CustomEvent).detail;
              if (mode !== "budget" && (detail.endLine !== 2 || detail.endColumn !== detail.column + expression.length))
                errors.push("BAD_RANGE");
              errors.push(detail.code + " " + detail.line + ":" + detail.column);
              if (mode === "retry" && errors.length === 1) block.run("init");
              else done();
            };
            script.addEventListener("sitemath:error", report);
            Worker.prototype.postMessage = function (value: string) {
              const msg = JSON.parse(value);
              steps.push(msg.phase + "/" + msg.args[0]);
              Reflect.apply(original, this, [value]);
            };
            const registry = api.createRegistry([{ ...approval,
              literals: { weight: { ...approval.literals!.weight, phases: mode === "short" ? ["transform"] : approval.literals!.weight.phases,
                workerTimeoutMs: mode === "timeout" ? 40 : 4000 } },
              load() {
                loads++;
                if (mode === "absent") throw Error("ausente");
                return { version: "1.0.0", functions: { weight: { spawn() {
                  starts++;
                  if (mode === "revoke") setTimeout(() => registry.revoke("units"), 0);
                  if (mode === "dispose") setTimeout(() => { block.dispose(); done(); }, 0);
                  return new Worker(workerUrl);
                } } } };
              }
            }]);
            [block] = api.mount(doc, { registry, maxIterations: mode === "budget" ? 4 : 12, onNotify(n) {
              messages.push(n.message);
              if (n.message === "99") return;
              if (mode === "ok" && messages.length === 2) block.run("init");
              else done();
            } });
            block.form?.addEventListener("sitemath:error", report);
            const safety = setTimeout(() => { errors.push("NO_RESULT"); done(); }, 10000);
            await completed;
            clearTimeout(safety);
            await new Promise<void>(resolve => setTimeout(resolve, 0));
            results.push({ mode, messages, errors, steps, loads, starts, forms: doc.forms.length,
              column: script.textContent.split("\n")[1].indexOf("#") + 1 });
            block.dispose();
          }
          reports.push(results);
        }
      } finally { Worker.prototype.postMessage = original; URL.revokeObjectURL(workerUrl); }
      return reports;
    }, { entry: url + "/sitemath.wasm.mjs", approval: JSON.parse(JSON.stringify(manifest)) as typeof manifest });
    expect(logs).toHaveLength(2);
    expect(logs[0]).toHaveLength(15);
    expect(logs[1]).toEqual(logs[0]);
    const codes: Record<string, string> = { decline: "HOOK_DECLINED", type: "HOOK_RESPONSE",
      wrong: "INVALID_EXTENSION_RESULT", false: "HOOK_RESPONSE", cursor: "HOOK_RESPONSE", throw: "HOOK_FAILED",
      timeout: "HOOK_TIMEOUT", revoke: "DEPENDENCY_REVOKED", budget: "HOOK_LIMIT" };
    for (const { mode, messages, errors, steps, starts, loads, forms, column } of logs[0]) {
      const code = codes[mode];
      expect(errors, mode).toEqual(mode === "retry" ? Array(2).fill("HOOK_DECLINED 2:" + column) :
        code ? [code + " 2:" + column] : []);
      expect(messages, mode).toEqual(mode === "ok" ? ["99", "28", "99", "28"] :
        mode === "optional" ? ["5"] : mode === "short" ? ["99", "5"] : mode === "absent" ? ["0"] : []);
      expect(forms, mode).toBe(code || mode === "dispose" ? 0 : 1);
      expect(loads, mode).toBe(mode === "budget" ? 0 : 1);
      expect(starts, mode).toBe(steps.length);
      if (mode === "ok") expect(steps).toEqual(["12kg", "3kg"].flatMap(t => phases.map(p => p + "/" + t)));
      else if (mode === "optional") expect(steps).toEqual(phases.map(p => p + "/5kg"));
      else expect(steps.length, mode).toBe(({ absent: 0, budget: 0, decline: 3, retry: 3, type: 4, wrong: 5 } as Record<string, number>)[mode] ?? 1);
    }
  } finally { await browser.close(); }
});

test("o hook isolado avança uma vez, respeita a guarda e libera Workers nos dois motores", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const reports = [];
      const source = `
        onmessage = event => {
          if (typeof event.data !== "string") throw Error("mutável");
          const request = JSON.parse(event.data);
          if (Object.keys(request).sort().join() !== "args,phase,token" ||
              request.phase !== "execution" || request.token !== "@" || request.args.length !== 2)
            throw Error("contexto indevido");
          const [x, y] = request.args;
          const accept = value => postMessage({status:"accept", advance:1, value});
          if (x === 11) return postMessage({status:"decline"});
          if (x === 12) return postMessage({status:"accept",advance:0,value:1});
          if (x === 13) return postMessage({status:"accept",advance:2,value:1});
          if (x === 14) return postMessage({status:"accept",advance:1,value:1,scope:{}});
          if (x === 15) throw Error("detalhes externos");
          if (x === 16) return accept("incompatível");
          if (x === 17) return accept("z".repeat(4097));
          if (x === 18) return;
          if (x === 19) return accept({then:"não é escalar"});
          if (typeof x === "string") return accept(x + y);
          accept(Object.is(x, -0) ? 99 : x - y);
          accept(888);
        };
      `;
      const workerUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      const terminate = Worker.prototype.terminate;
      const counters = new WeakMap<Worker, () => void>();
      Worker.prototype.terminate = function () {
        counters.get(this)?.();
        terminate.call(this);
      };
      try {
        for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
          const results: [string, string, string, number, number][] = [];
          const run = async (expression: string, mode = "") => {
            const doc = document.implementation.createHTMLDocument();
            const messages: string[] = [], errors: string[] = [];
            let started = 0, terminated = 0, loads = 0;
            let complete!: () => void;
            const done = new Promise<void>(resolve => { complete = resolve; });
            let block: ReturnType<Api["mount"]>[number];
            let last: Worker | undefined;
            const factory: import("../src/sitemath").WorkerHook = { spawn() {
              if (mode === "throw") throw Error("não repassar");
              if (mode === "reuse" && last) return last;
              const worker = new Worker(workerUrl);
              last = worker;
              started++;
              counters.set(worker, () => { terminated++; });
              if (mode === "shadow") {
                worker.postMessage = worker.terminate = worker.addEventListener = worker.removeEventListener =
                  () => { throw Error("método substituído"); };
              }
              if (mode === "dispose") queueMicrotask(() => { block.dispose(); complete(); });
              if (mode === "revoke") queueMicrotask(() => registry.revoke("math"));
              return worker;
            } };
            const registry = api.createRegistry([{
              name: "math", version: "1.0.0",
              functions: { gap: [
                { args: ["number", "number"], returns: "number", async: true },
                { args: ["string", "string"], returns: "string", async: true }
              ] },
              operators: { gap: { token: "@", precedence: 7, associativity: "left",
                workerTimeoutMs: mode === "timeout" ? 30 : 4000 } },
              load() { loads++; return { version: "1.0.0", functions: { gap: mode === "invalid" ? () => 7 : factory } }; }
            }]);
            const script = doc.createElement("script");
            script.type = "text/x-sitemath";
            const call = "notify.info(" + expression + ");";
            const optional = mode === "optional" || mode === "unguarded";
            script.textContent = 'import ' + (optional ? 'optional' : 'required') + ' { gap } from "math";\n' +
              'on.init(() => { ' + (mode === "optional" ? 'if (dependency.available("math")) { ' + call + ' }' : call) + ' });';
            const report = (event: Event) => {
              const detail = (event as CustomEvent).detail;
              errors.push(detail.code + " " + detail.line + ":" + detail.column);
              complete();
            };
            script.addEventListener("sitemath:error", report);
            doc.body.append(script);
            [block] = api.mount(doc, { registry, maxIterations: mode === "limit" ? 1 : 8,
              onNotify: n => { messages.push(n.message); complete(); } });
            block.form?.addEventListener("sitemath:error", report);
            const safety = setTimeout(() => { errors.push("NO_RESULT"); complete(); }, 6000);
            await done;
            clearTimeout(safety);
            await new Promise<void>(resolve => setTimeout(resolve, 0));
            const beforeDispose = terminated;
            block.dispose();
            if (started !== terminated || beforeDispose !== started || doc.forms.length) throw Error("Worker ou formulário ainda ativo");
            results.push([mode || expression.slice(0, 6), messages.join(), errors.join(), started, loads]);
          };
          await run("2 + (9 @ 3) * (7 @ 5)");
          await run("-0 @ 1");
          await run("gap(8, 3)");
          await run("4 @ 1", "optional");
          await run("4 @ 1", "unguarded");
          for (const x of [11, 12, 13, 14, 15, 16, 17, 19]) await run(x + " @ 1");
          await run("18 @ 1", "timeout");
          await run("18 @ 1", "dispose");
          await run("18 @ 1", "revoke");
          await run("10 @ 2 @ 1", "limit");
          await run("10 @ 2 @ 1", "reuse");
          await run("10 @ 2", "throw");
          await run("10 @ 2", "invalid");
          await run('"' + "z".repeat(4097) + '" @ ""', "large");
          await run('"' + "z".repeat(4096) + '" @ ""', "boundary");
          await run("10 @ 1", "shadow");
          await run("10 @ 1", "recovery");
          reports.push(results);
        }
      } finally {
        Worker.prototype.terminate = terminate;
        URL.revokeObjectURL(workerUrl);
      }
      return reports;
    }, url + "/sitemath.wasm.mjs");
    expect(logs).toHaveLength(2);
    for (const results of logs) {
      expect(results.map(row => row.slice(1))).toEqual([
        ["14", "", 2, 1], ["99", "", 1, 1], ["5", "", 1, 1], ["3", "", 1, 1], ["", "OPTIONAL_UNGUARDED 2:31", 0, 0],
        ...["HOOK_DECLINED", "HOOK_RESPONSE", "HOOK_RESPONSE", "HOOK_RESPONSE", "HOOK_FAILED", "INVALID_EXTENSION_RESULT",
          "HOOK_SIZE", "INVALID_EXTENSION_RESULT", "HOOK_TIMEOUT"].map(code => ["", code + " 2:32", 1, 1]),
        ["", "", 1, 1], ["", "DEPENDENCY_REVOKED 2:32", 1, 1],
        ["", "HOOK_LIMIT 2:36", 1, 1], ["", "HOOK_REUSED 2:36", 1, 1],
        ["", "HOOK_START 2:32", 0, 1], ["", "DEPENDENCY_INCOMPATIBLE 1:19", 0, 1],
        ["", "HOOK_SIZE 2:4129", 0, 1], ["z".repeat(4096), "", 1, 1], ["9", "", 1, 1], ["9", "", 1, 1]
      ]);
    }
  } finally { await browser.close(); }
});

test("os dois motores consomem a seleção gerada pelo build e verificam a versão real", async () => {
  const types = "export declare function compare(a: number, b: number): boolean; export declare const info: { readonly unit: string };";
  const manifest = manifestFromJson(types, JSON.stringify({
    format: "sitemath/association/v1", name: "sensor", version: "1.0.0",
    typesSha256: createHash("sha256").update(types).digest("hex"),
    expose: ["compare"],
    members: { unit: { owner: "info", member: "unit", kind: "property" } },
    operators: { compare: { token: "@", precedence: 4, associativity: "left" } }
  }));
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async ({ entry, data }) => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const logs: string[] = [];
        for (const version of ["2.0.0", "1.0.0"]) {
          const registry = api.createRegistry([{ ...data, load() {
            return { version, functions: { compare: (a: number, b: number) => a > b, info: { unit: "mm" } } };
          } }]);
          const doc = document.implementation.createHTMLDocument();
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = 'import required { compare, unit } from "sensor"; on.init(() => { notify.info(unit()); notify.info(2 + 6 @ 5); });';
          const report = (e: Event) => logs.push((e as CustomEvent).detail.code);
          script.addEventListener("sitemath:error", report);
          doc.body.append(script);
          const [form] = api.mount(doc, { registry, onNotify: n => logs.push(n.message) });
          form.form.addEventListener("sitemath:error", report);
          await new Promise<void>(done => setTimeout(done, 0));
          logs.push("forms=" + doc.forms.length, registry.status("sensor"));
          form.dispose();
        }
        results.push(logs);
      }
      return results;
    }, { entry: url + "/sitemath.wasm.mjs", data: JSON.parse(JSON.stringify(manifest)) as typeof manifest });
    expect(logs).toHaveLength(2);
    for (const log of logs) expect(log).toEqual(["DEPENDENCY_INCOMPATIBLE", "forms=0", "incompatible", "mm", "true", "forms=1", "available"]);
  } finally { await browser.close(); }
});

test("C06–C11 · a referência da norma executa, recusa e libera o vínculo nos dois motores", async () => {
  const read = (file: string) => readFileSync("examples/integration/" + file, "utf8");
  const manifest = manifestFromJson(read("sensor.d.ts"), read("full.json"), read("host.json"));
  const text = readFileSync("DSL-INTEGRATION-COMPLIANCE.md", "utf8");
  const programs = [...text.matchAll(/^`{3}sitemath\r?\n([\s\S]*?)^`{3}/gmu)].map(match => match[1]);
  expect(programs).toHaveLength(2);
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const context = await browser.newContext();
    for (const file of ["adapter.mjs", "sensor.mjs", "unit.mjs"])
      await context.route(url + "/integration/" + file, route => route.fulfill({
        status: 200, contentType: "text/javascript", body: read(file)
      }));
    const page = await context.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const results = await page.evaluate(async ({ base, data, programs }) => {
      type Api = typeof import("../src/sitemath");
      const { load } = await import(base + "/integration/adapter.mjs");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(base + "/sitemath.wasm.mjs") as Api]) {
        const doc = document.implementation.createHTMLDocument();
        let loads = 0;
        let loading: AbortSignal | undefined;
        const registry = api.createRegistry([{ ...data, load(signal) {
          loads++;
          loading = signal;
          return load(api, signal);
        } }]);
        const run = async (code: string, count: number, approved = true) => {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = code;
          const events: string[] = [];
          let done!: () => void;
          const complete = new Promise<void>(resolve => { done = resolve; });
          const fail = (event: Event) => { events.push((event as CustomEvent).detail.code); done(); };
          script.addEventListener("sitemath:error", fail);
          doc.body.append(script);
          const [instance] = api.mount(doc, { registry: approved ? registry : api.createRegistry([]),
            onNotify(n) { events.push(n.message); if (events.length === count) done(); } });
          instance.form?.addEventListener("sitemath:error", fail);
          await complete;
          await new Promise<void>(resolve => setTimeout(resolve, 0));
          instance.dispose();
          script.remove();
          return events;
        };
        const all = await run(programs[0], 7);
        const found = await run(programs[1], 1);
        const missing = await run(programs[1], 1, false);
        const invalid = await run(programs[0].replace("12kg", "12lb"), 1);
        const before = loading?.aborted;
        registry.revoke("sensor");
        results.push({ all, found, missing, invalid, loads, before, after: loading?.aborted, forms: doc.forms.length });
      }
      return results;
    }, { base: url, programs, data: JSON.parse(JSON.stringify(manifest)) as typeof manifest });
    expect(results).toHaveLength(2);
    for (const result of results) expect(result).toEqual({
      all: ["true", "kg", "12", "28", "3", "12", "12"], found: ["true"], missing: ["0"],
      invalid: ["HOOK_DECLINED"], loads: 1, before: false, after: true, forms: 0
    });
  } finally { await browser.close(); }
});

test("a promessa recebe cancelamento por formulário nos dois motores", async () => {
  const types = "export const desk: { quote(n: number, stop: AbortSignal): Promise<number> };";
  const manifest = manifestFromJson(types, JSON.stringify({
    format: "sitemath/association/v1", name: "rates", version: "1.0.0",
    typesSha256: createHash("sha256").update(types).digest("hex"),
    members: { fee: { owner: "desk", member: "quote", kind: "method" } }
  }));
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const reports = await page.evaluate(async ({ entry, approval }) => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const doc = document.implementation.createHTMLDocument();
        const calls: AbortSignal[] = [], stops: number[] = [], messages: string[] = [], errors: string[] = [];
        let shared!: AbortSignal;
        let loads = 0;
        const pending: (() => void)[] = [];
        const desk = { factor: 5, quote(n: number, stop: AbortSignal) {
          calls.push(stop);
          return new Promise<number>((resolve, reject) => {
            stop.addEventListener("abort", () => { stops.push(n); reject(Error("cancelled")); });
            pending.push(() => resolve(n * this.factor));
          });
        } };
        const registry = api.createRegistry([{ ...approval, load(signal) {
          loads++;
          shared = signal;
          return { version: "1.0.0", functions: { desk } };
        } }]);
        for (const n of [1, 2, 3]) {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = 'import required { fee } from "rates"; on.init(() => { notify.info(fee(' + n + ')); });';
          doc.body.append(script);
        }
        const blocks = api.mount(doc, { registry, onNotify: n => messages.push(n.message) });
        for (const block of blocks) block.form.addEventListener("sitemath:error", e => errors.push((e as CustomEvent).detail.code));
        const tick = () => new Promise<void>(done => setTimeout(done, 0));
        await tick();
        blocks[0].dispose();
        blocks[0].dispose();
        const state = [shared, ...calls].map(s => s.aborted);
        pending[1]();
        await tick();
        registry.revoke("rates");
        await tick();
        for (const block of blocks) block.dispose();
        results.push({ loads, distinct: new Set([shared, ...calls]).size, state, stops, errors, messages,
          final: [shared, ...calls].map(s => s.aborted), forms: doc.forms.length });
      }
      return results;
    }, { entry: url + "/sitemath.wasm.mjs", approval: JSON.parse(JSON.stringify(manifest)) as typeof manifest });
    expect(reports).toHaveLength(2);
    for (const report of reports) expect(report).toEqual({ loads: 1, distinct: 4,
      state: [false, true, false, false], final: [true, true, false, true],
      stops: [1, 3], errors: ["DEPENDENCY_REVOKED"], messages: ["10"], forms: 0 });
  } finally { await browser.close(); }
});

for (const withPolicy of [false, true]) test(withPolicy
  ? "a política do anfitrião separa dependências internas nos dois motores"
  : "o contrato exato separa adaptadores da mesma versão nos dois motores", async () => {
  const types = "export declare function fee(): number;";
  const data = { format: "sitemath/association/v1", name: "rates", version: "1.0.0", pinContract: true,
    typesSha256: createHash("sha256").update(types).digest("hex"), expose: ["fee"] };
  function approved(dependency: string) {
    const dependencies = { "tax-table": dependency };
    const json = JSON.stringify({ ...data, requirements: {
      language: "0.1", dependencies, capabilities: [], effects: "none", state: "none"
    } });
    const policy = JSON.stringify({ format: "sitemath/host/v1", dependencies, allow: [],
      contractSha256: createHash("sha256").update(json).digest("hex") });
    return manifestFromJson(types, json, policy);
  }
  const manifest = withPolicy ? approved("2.0.1") : manifestFromJson(types, JSON.stringify(data));
  const other = withPolicy ? approved("2.0.0") : manifestFromJson(types, JSON.stringify(data, null, 2));
  expect(manifest.contractSha256).not.toBe(other.contractSha256);
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async ({ entry, approval, stale }) => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const header = 'import required { fee } from "rates";';
        const doc = document.implementation.createHTMLDocument();
        const script = doc.createElement("script");
        script.type = "text/x-sitemath";
        script.textContent = header + "on.init(() => { notify.info(1); notify.info(fee()); });";
        doc.body.append(script);
        const log: string[] = [];
        const report = (e: Event) => log.push((e as CustomEvent).detail.code);
        script.addEventListener("sitemath:error", report);
        for (const id of [undefined, stale, approval.contractSha256]) {
          let stops = 0;
          const registry = api.createRegistry([{ ...approval, load(signal) {
            signal.addEventListener("abort", () => stops++);
            return { version: "1.0.0", contractSha256: id, functions: { fee: () => 19 } };
          } }]);
          log.push(api.inspectImports(header, registry)[0].contractSha256 ?? "missing");
          const [block] = api.mount(doc, { registry, onNotify: n => log.push(n.message) });
          block.form?.addEventListener("sitemath:error", report);
          await new Promise<void>(done => setTimeout(done, 0));
          log.push(registry.status("rates"), String(doc.forms.length), "abort=" + stops);
          block.dispose();
          registry.revoke("rates");
          log.push("final=" + stops);
        }
        results.push(log);
      }
      return results;
    }, { entry: url + "/sitemath.wasm.mjs", approval: JSON.parse(JSON.stringify(manifest)) as typeof manifest,
      stale: other.contractSha256 });
    expect(logs).toHaveLength(2);
    const rejected = [manifest.contractSha256, "DEPENDENCY_INCOMPATIBLE", "incompatible", "0", "abort=1", "final=1"];
    for (const log of logs) expect(log).toEqual([...rejected, ...rejected, manifest.contractSha256, "1", "19", "available", "1", "abort=0", "final=1"]);
  } finally { await browser.close(); }
});

test("o cabeçalho pode ser consultado antes, durante e depois da carga nos dois motores", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const logs = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const results = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const doc = document.implementation.createHTMLDocument();
        const messages: string[] = [];
        const loads: string[] = [];
        let release!: () => void;
        const gate = new Promise<void>(resolve => { release = resolve; });
        const registry = api.createRegistry([{
          name: "rates", version: "1.0.0",
          functions: { fee: { args: [], returns: "number" } },
          async load() {
            loads.push("rates");
            await gate;
            return { version: "1.0.0", functions: { fee: () => 17 } };
          }
        }]);
        const header = 'import required { fee as tax } from "rates";';
        const inspect = () => api.inspectImports(header + "on.init(???", registry)[0];
        const initial = inspect();
        const before = loads.length;
        const script = doc.createElement("script");
        script.type = "text/x-sitemath";
        script.textContent = header + "on.init(() => { notify.info(tax()); });";
        doc.body.append(script);
        const [block] = api.mount(doc, { registry, onNotify: n => messages.push(n.message) });
        await new Promise<void>(done => setTimeout(done, 0));
        const pending = inspect();
        const effects = messages.length;
        release();
        await new Promise<void>(done => setTimeout(done, 0));
        const current = inspect();
        block.dispose();
        results.push({ states: [initial.status, pending.status, current.status], before, effects, loads, messages,
          alias: pending.alias, frozen: Object.isFrozen(pending.signatures[0].args), forms: doc.forms.length });
      }
      return results;
    }, url + "/sitemath.wasm.mjs");
    expect(logs).toHaveLength(2);
    for (const log of logs) expect(log).toEqual({
      states: ["unverified", "loading", "available"], before: 0, effects: 0, loads: ["rates"],
      messages: ["17"], alias: "tax", frozen: true, forms: 0
    });
  } finally { await browser.close(); }
});

test("operadores aprovados alternam com o núcleo nos dois motores sem escapar do bloco", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const results = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const logs = [];
      for (const api of [(window as unknown as { SiteMath: Api }).SiteMath, await import(entry) as Api]) {
        const messages: string[] = [], errors: string[] = [];
        const doc = document.implementation.createHTMLDocument();
        let loads = 0;
        const registry = api.createRegistry([{
          name: "rules", version: "1.0.0",
          functions: {
            gap: { args: ["number", "number"], returns: "number" },
            nested: { args: ["number", "number"], returns: "number", async: true }
          },
          operators: {
            gap: { token: "@", precedence: 7, associativity: "left" },
            nested: { token: "^", precedence: 7, associativity: "right" }
          },
          load() {
            loads++;
            return { version: "1.0.0", functions: {
              gap: (x: number, y: number) => x - y, nested: async (x: number, y: number) => x - y
            } };
          }
        }]);
        const prefix = 'import optional { gap as diff, nested } from "rules"; ';
        const open = async (imports: string, body: string) => {
          const script = doc.createElement("script");
          script.type = "text/x-sitemath";
          script.textContent = imports + "on.init(() => { " + body + " });";
          script.addEventListener("sitemath:error", e => errors.push((e as CustomEvent).detail.code));
          doc.body.append(script);
          const [block] = api.mount(doc, { registry, onNotify: n => messages.push(n.message) });
          await new Promise<void>(done => setTimeout(done, 0));
          script.remove();
          block?.dispose?.();
        };
        await open("", "notify.info(3 @ 1);");
        await open(prefix, "notify.info(999); notify.info(3 @ 1);");
        const before = loads;
        await open(prefix, 'if (dependency.available("rules")) { notify.info(10 @ 3 @ 2); notify.info(10 ^ 3 ^ 2); notify.info(2 + 10 @ 3 * 2); notify.info(10 @ (3 * 2)); }');
        await open("", "notify.info(10 @ 3);");
        await open("", "notify.info(3 * 4);");
        logs.push({ messages, errors, before, loads, forms: doc.forms.length });
      }
      return logs;
    }, url + "/sitemath.wasm.mjs");
    expect(results).toHaveLength(2);
    for (const log of results) expect(log).toEqual({
      messages: ["5", "9", "16", "4", "12"], before: 0, loads: 1, forms: 0,
      errors: ["INVALID_CHARACTER", "OPTIONAL_UNGUARDED", "INVALID_CHARACTER"]
    });
  } finally { await browser.close(); }
});

let server: PreviewServer;
let url: string;
test.beforeAll(async () => {
  server = await preview({ configFile: false, build: { outDir: resolve(".tmp/pages") }, preview: { host: "127.0.0.1", port: 0 } });
  const address = server.httpServer.address();
  if (!address || typeof address === "string") throw new Error("ENDERECO_DE_TESTE_AUSENTE");
  url = "http://127.0.0.1:" + address.port;
});

for (const engine of ["sitemath.js", "sitemath.wasm.mjs"]) test(engine + " executa as receitas do guia de uso", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 812 } });
    await page.goto(url + "/docs/usage.html");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    const examples = await page.locator("pre code.language-sitemath").allTextContents();
    expect(examples).toHaveLength(3);
    // Sem reescrever as receitas, monta os três blocos no mesmo documento.
    await page.evaluate(blocks => {
      document.body.replaceChildren();
      for (const source of blocks) {
        const script = document.createElement("script");
        script.type = "text/x-sitemath";
        script.textContent = source;
        document.body.append(script);
      }
    }, examples);
    if (engine.endsWith(".mjs")) {
      await page.evaluate(async entry => { Object.assign(window, { SiteMath: await import(entry) }); }, url + "/" + engine);
    } else await page.addScriptTag({ url: url + "/" + engine });
    await page.evaluate(() => {
      const api = (window as unknown as { SiteMath: typeof import("../src/sitemath") }).SiteMath;
      api.mount(document);
    });
    const forms = page.locator("form.sitemath");
    await expect(forms).toHaveCount(3);
    const units = forms.first().getByLabel("Unidades");
    await expect(forms.first().getByLabel("Total")).toHaveValue("36");
    await units.fill("4");
    await units.blur();
    await expect(forms.first().getByLabel("Total")).toHaveValue("48");
    const order = forms.nth(1);
    const amount = order.getByLabel("A pagar");
    const items = order.getByLabel("Itens");
    await expect(amount).toHaveValue("30");
    await expect(amount).not.toBeEditable();
    await expect(items).toHaveAccessibleDescription("De 1 a 10");
    await expect(items).toHaveAttribute("required", "");
    await expect(order.locator('[name="unitCost"]')).toBeHidden();
    await expect(order.locator('[name="unitCost"]')).toHaveValue("15");
    await order.getByLabel("Entrega").selectOption({ label: "Expressa" });
    await expect(amount).toHaveValue("38");
    await order.getByLabel("Embalagem").check();
    await expect(amount).toHaveValue("42");
    for (const input of ["11", "1.5", "0", ""]) {
      await items.fill(input);
      await items.blur();
      await expect(amount).toHaveValue("0");
      await expect(order.getByLabel("Situação")).toHaveValue("Informe de 1 a 10 itens inteiros");
      await items.fill("3");
      await items.blur();
      await expect(amount).toHaveValue("57");
      await expect(order.getByLabel("Situação")).toHaveValue("Pronto");
    }
    const contact = forms.last();
    const name = contact.getByPlaceholder("Ana");
    await expect(name).toHaveValue("");
    await name.fill("Ana");
    await name.blur();
    await contact.getByRole("combobox", { name: "Turno" }).selectOption({ label: "Tarde" });
    await contact.getByLabel("Observações").fill("Porta 2");
    await contact.getByLabel("Observações").blur();
    await expect(contact.getByLabel("Resumo")).toHaveValue("Ana / 2027-05-10 / pm");
    await expect(page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  } finally { await browser.close(); }
});

test("guias atuais funcionam sem scripts e a receita de preço trata edição, envio e falha", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const plain = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
    await plain.goto(url + "/");
    await plain.locator('a[href="./docs/usage.html"]').press("Enter");
    await expect(plain.locator("h1")).toContainText("Uso");
    await expect(plain.locator("article")).toContainText("units * 12");
    await plain.locator('article a[href="technical.html"]').first().press("Enter");
    await expect(plain.locator("h1")).toHaveText("Referência técnica");
    for (const width of [375, 1280]) {
      await plain.setViewportSize({ width, height: 800 });
      await expect(plain.locator("article")).toContainText("PRICE_RESOLVER_MISSING");
      expect(await plain.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    await plain.getByRole("link", { name: "Eventos e ciclo de vida", exact: true }).press("Enter");
    await expect(plain).toHaveURL(/#eventos-e-ciclo-de-vida$/);

    // Executa os exemplos lidos da página gerada. O preço e a quantidade vêm do guia.
    const snippets = await plain.locator("article pre code").allTextContents();
    const program = snippets.find(text => text.startsWith("field qty:"));
    const setup = snippets.find(text => text.startsWith("const options = SiteMath.configure"));
    const change = snippets.find(text => text.startsWith("const input = order.form"));
    if (!program || !setup || !change) throw Error("EXEMPLO_DE_PRECO_AUSENTE");
    const page = await browser.newPage();
    const messages: string[] = [];
    page.on("console", message => { if (message.type() === "log") messages.push(message.text()); });
    for (const missing of [false, true]) {
      await page.goto(url + "/docs/");
      await page.addScriptTag({ url: url + "/sitemath.js" });
      await page.evaluate(source => {
        const script = document.createElement("script");
        script.type = "text/x-sitemath";
        script.textContent = source;
        document.body.append(script);
      }, program);
      await page.addScriptTag({ content: missing ? setup.replace(/^\s*price:.*$/mu, "") : setup });
      if (missing) {
        await expect.poll(() => messages.at(-1)).toBe("error PRICE_RESOLVER_MISSING");
        await expect(page.getByRole("alert")).not.toBeEmpty();
        continue;
      }
      const qty = page.locator('[name="qty"]');
      const total = page.locator('[name="total"]');
      const confirm = page.getByRole("button", { name: "Confirmar" });
      await expect(total).toHaveValue("24");
      await qty.fill("3");
      await qty.blur();
      await expect(total).toHaveValue("36");
      await confirm.click();
      await expect.poll(() => messages).toEqual(["info qty", "success 36"]);
      await qty.fill("0");
      await confirm.click();
      await expect.poll(() => messages.at(-1)).toBe("error Informe ao menos um item");
      await page.addScriptTag({ content: change });
      await expect(total).toHaveValue("48");
    }
  } finally { await browser.close(); }
});

test("paridade de AST, diagnósticos, seletores, laços, retorno e isolamento dos motores", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/");
    await page.addScriptTag({ url: url + "/sitemath.js" });
    const reports = await page.evaluate(async entry => {
      type Api = typeof import("../src/sitemath");
      const native = (window as unknown as { SiteMath: Api }).SiteMath;
      const wasm: Api = await import(entry);
      const program = `
        field result: hidden = {};
        on.init(() => {
          result = select({items: [{price: 3}, {price: 7}]}, ".items[1].price") * 2;
          for (const n of limit([1, 2, 3], 2)) {
            if (n == 1) { result += 1; } else { result += 2; }
          }
        });
        on.init(() => {
          for (let i: number = 0; i < 2; i++) { result += 1; }
          notify.info(result);
          return;
          result = 0;
        });`;
      const results = [];
      for (const api of [native, wasm, await import(entry) as Api]) {
        const html = '<script type="text/x-sitemath">' + program + '</script>';
        const doc = new DOMParser().parseFromString(html, "text/html");
        const trace: string[] = [];
        const [block] = api.mount(doc, { maxIterations: 2, onNotify: n => trace.push(n.message) });
        await Promise.resolve();
        results.push({
          keys: Object.keys(api).sort(), ast: api.parse(program), html: api.detectHtml(html),
          markdown: api.detectMarkdown(["```sitemath", "field a: wrong = {};", "```"].join("\n")),
          limit: api.configure().maxIterations, result: block.fields.result, trace
        });
      }
      return results;
    }, url + "/sitemath.wasm.mjs");
    expect(reports[0]).toMatchObject({ limit: 500, result: 19, trace: ["19"], html: { valid: 1 }, markdown: { valid: 0, found: 1 } });
    expect(reports[0].markdown.results[0].error?.code).toBe("INVALID_FIELD_TYPE");
    expect(reports[1]).toEqual(reports[0]);
    expect(reports[2]).toEqual(reports[0]);
  } finally { await browser.close(); }
});

test("WASM ausente, corrompido ou de outra versão falha sem fallback nem formulário", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    for (const body of [null, Buffer.from("invalid"), Buffer.from([0,97,115,109,1,0,0,0])]) {
      const page = await browser.newPage();
      try {
        await page.goto(url + "/docs/", { waitUntil: "networkidle" }); // O favicon pode ser solicitado depois de load.
        const requests: string[] = [];
        page.on("request", req => requests.push(req.url()));
        await page.route("**/sitemath.wasm", route => route.fulfill({ status: body ? 200 : 404, body: body ?? "" }));
        const result = await page.evaluate(async entry => {
          try { await import(entry); return "loaded"; }
          catch (e) { return (e as { code: string }).code; }
        }, url + "/sitemath.wasm.mjs");
        expect(result).toBe("WASM_LOAD");
        expect(requests).toEqual([url + "/sitemath.wasm.mjs", url + "/sitemath.wasm"]);
        await expect(page.locator("form.sitemath")).toHaveCount(0);
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
});

test.afterAll(async () => { await server?.close(); });

test("a interface local distingue saída parcial, falha, concorrência e conclusão da suíte", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    const replies = [
      { status: 409, body: "" },
      { status: 200, body: '{"output":"started"}\n' },
      { status: 200, body: '{"output":"step failed"}\n{"status":1}\n' },
      { status: 200, body: '{"status":-1}\n' },
      { status: 200, body: '{"output":"complete"}\n{"status":0}\n' }
    ];
    await page.route("**/__suite", route => {
      const request = route.request();
      expect(request.method()).toBe("POST");
      expect(request.headers()["x-sitemath-suite"]).toBe("run");
      expect(request.postData()).toBeNull();
      return route.fulfill({ contentType: "application/x-ndjson", ...replies.shift()! });
    });
    await page.goto(url);
    const section = page.locator(".suite");
    for (const state of ["Already running", "Connection lost", "Failed · exit 1", "Invalid runner response", "Passed"]) {
      await section.getByRole("button").click();
      await expect(section.getByRole("status")).toHaveText(state);
    }
    await expect(section.getByRole("log")).toHaveText("complete");
    expect(replies.length).toBe(0);
  } finally { await browser.close(); }
});

test("o editor preserva o comando enviado, reutiliza só o ambiente e cancela a sessão", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    const failures: string[] = [];
    page.on("pageerror", error => failures.push(error.message));
    let release!: () => void;
    const pending = new Promise<void>(done => { release = done; });
    let downloads = 0;
    await page.route("**/sitemath.js", async route => {
      downloads++;
      if (downloads === 1) await pending;
      await route.continue();
    });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const editor = page.getByLabel("SiteMath code");
    const run = page.locator("#editor").getByRole("button", { name: /Run/ });
    const cancel = page.getByRole("button", { name: "Cancel" });
    const output = page.locator("output");
    await editor.fill("on.init(() => { notify.info(71); });");
    await run.click();
    await editor.fill("on.init(() => { notify.info(91); });");
    release();
    await expect(output).toHaveText("71");
    await editor.press("Control+Enter");
    await expect(output).toHaveText("91");
    const frame = page.frameLocator("iframe");
    await page.getByRole("combobox").selectOption("Loop");
    await expect(output).toHaveText("15");
    await page.getByRole("combobox").selectOption("Invoice");
    await expect(output).toHaveText("36");
    await frame.getByLabel("Units").fill("7");
    await frame.getByLabel("Units").blur();
    await expect(output).toHaveText("84");
    await run.click();
    await expect(output).toHaveText("36");
    await expect(frame.getByLabel("Units")).toHaveValue("3");
    await expect(frame.locator("form")).toHaveCount(1);
    await expect(frame.locator('script[type="text/x-sitemath"]')).toHaveCount(1);
    expect(downloads).toBe(1);
    await cancel.click();
    await expect(output).toHaveText("Cancelled");
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(cancel).toBeDisabled();
    await page.getByRole("combobox").selectOption("Sum");
    await expect(output).toHaveText("42");
    expect(downloads).toBe(2);
    await expect(frame.getByLabel("Units")).toHaveCount(0);
    await expect(page.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
    expect(failures).toEqual([]);
  } finally { await browser.close(); }
});

test("o prazo de carregamento encerra uma navegação pendente sem executar o texto editado", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.clock.install();
    let release!: () => void;
    const pending = new Promise<void>(done => { release = done; });
    await page.route("**/frame.html", async route => {
      await pending;
      await route.abort();
    }, { times: 1 });
    try {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await expect(page.locator("iframe")).toBeAttached();
      await page.clock.fastForward(21000);
      await expect(page.locator("output")).toHaveText("No response");
      await expect(page.locator("iframe")).toHaveCount(0);
    } finally { release(); }
    await page.getByRole("combobox").selectOption("Sum");
    await expect(page.locator("output")).toHaveText("42");
  } finally { await browser.close(); }
});

test("o editor descarta o ambiente sem resposta e permite nova execução", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.clock.install();
    await page.route("**/frame.js", route => route.fulfill({ contentType: "text/javascript", body: "" }), { times: 1 });
    await page.goto(url);
    await page.clock.fastForward(6000);
    await expect(page.locator("output")).toHaveText("No response");
    await expect(page.locator("iframe")).toHaveCount(0);
    await page.getByRole("combobox").selectOption("Sum");
    await expect(page.locator("output")).toHaveText("42");
  } finally { await browser.close(); }
});

for (const width of [375, 1280]) {
  test("editor real e portal em " + width, async () => {
    const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
    try {
      const page = await browser.newPage({ viewport: { width, height: 870 } });
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("response", response => {
        if (response.url().startsWith(url + "/") && response.status() >= 400) errors.push(response.url());
      });
      const response = await page.goto(url);
      expect(response?.ok()).toBe(true);
      await expect(page.locator("output")).toHaveText("36");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const frame = page.frameLocator("iframe");
      await frame.getByLabel("Units").fill("4");
      await frame.getByLabel("Units").blur();
      await expect(page.locator("output")).toHaveText("48");
      await page.screenshot({ path: ".tmp/site-" + width + ".png", fullPage: true });
      await page.getByLabel("Diagnostics").check();
      const editor = page.getByLabel("SiteMath code");
      await editor.fill("notValid;");
      await page.locator("#editor").getByRole("button", { name: /Run/ }).click();
      await expect(page.locator("#editor pre")).toContainText("INVALID_DECLARATION");
      await page.getByRole("combobox").selectOption("Sum");
      await expect(page.locator("output")).toHaveText("42");
      expect(await page.locator("iframe").getAttribute("sandbox")).toEqual("allow-scripts");
      await page.getByRole("link", { name: "Versions", exact: true }).click();
      await expect(page.locator("#version option").first()).toBeAttached();
      await page.getByRole("button", {name:"Abrir"}).click();
      await expect(page).toHaveURL(/history\/states\//);
      expect(errors).toEqual([]);
      const plain = await browser.newPage({ javaScriptEnabled: false });
      await plain.goto(url + "/docs/");
      await expect(plain.locator("html")).toHaveAttribute("lang","en-US");
      await plain.locator('a[lang="pt-BR"]').first().click();
      await expect(plain.locator("html")).toHaveAttribute("lang","pt-BR");
    } finally { await browser.close(); }
  });
}

for (const engine of ["sitemath.js", "sitemath.wasm.mjs"]) test(engine + " preserva associação, eventos, limites, diagnóstico e recuperação", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
    await page.goto(url + "/docs/", { waitUntil: "networkidle" }); // O favicon pode ser solicitado depois de load.
    const requests: string[] = [];
    page.on("request", request => requests.push(request.url()));
    const source = `
      field priceInput: number = { label: "Price", value: 2, tip: "Per unit" };
      field other: text = { label: "<b>Other</b>" };
      field total: number = { label: "Total", readonly: true, value: 0 };
      on.init(() => { total = priceInput * 3; });
      on.change([priceInput], () => {
        if (priceInput < 0) { for (let i: number = 0; i < 4; i++) {} }
        total = priceInput * 3;
        notify.success(total);
      });
      on.error((error) => { notify.error(error.code); });
      on.submit((event) => { event.preventDefault(); notify.info(total); });`;
    await page.setContent(('<script type="text/x-sitemath">' + source + '</script>').repeat(2));
    if (engine.endsWith(".mjs")) {
      await page.evaluate(async entry => { Object.assign(window, { SiteMath: await import(entry) }); }, url + "/" + engine);
    } else await page.addScriptTag({ url: url + "/" + engine });
    await page.evaluate(() => {
      const api = (window as unknown as { SiteMath: typeof import("../src/sitemath") }).SiteMath;
      api.mount(document, {
        maxIterations: 3,
        onNotify: notice => { document.body.dataset.trace = (document.body.dataset.trace ?? "") + notice.level + "/" + notice.message + " "; }
      });
    });
    const forms = page.locator("form");
    await expect(forms).toHaveCount(2);
    for (const form of [forms.first(), forms.last()]) {
      await expect(form.getByLabel("Total")).toHaveValue("6");
      await expect(form.getByLabel("Price")).toHaveAccessibleDescription("Per unit");
      await expect(form.locator("b")).toHaveCount(0);
    }
    const other = forms.last().getByLabel("<b>Other</b>");
    await other.fill("x");
    await other.blur();
    const price = forms.last().getByLabel("Price");
    await price.fill("-1");
    await price.blur();
    await expect(forms.last().getByRole("alert")).not.toBeEmpty();
    await expect(price).toHaveValue("-1");
    await expect(forms.first().getByRole("alert")).toBeEmpty();
    await price.fill("7");
    await price.blur();
    await expect(forms.last().getByLabel("Total")).toHaveValue("21");
    await expect(forms.first().getByLabel("Total")).toHaveValue("6");
    await expect(forms.last().getByRole("alert")).toBeEmpty();
    expect(await forms.last().evaluate(form => form.dispatchEvent(new Event("submit", { cancelable: true })))).toBe(false);
    await expect(page.locator("body")).toHaveAttribute("data-trace", "error/ITERATION_LIMIT success/21 info/21 ");
    expect(requests).toEqual(engine.endsWith(".mjs")
      ? [url + "/" + engine, url + "/sitemath.wasm"] : [url + "/sitemath.js"]);
  } finally { await browser.close(); }
});

test("marca e manual funcionam sem JavaScript em telas pequenas", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
    await page.goto(url + "/");
    const data = JSON.parse(await page.locator('script[type="application/ld+json"]').innerText());
    expect(data.brand.logo).toBe("https://sitemath.jcem.pro/brand/symbol-light-1024.png");
    expect(data.image).toContain("https://sitemath.jcem.pro/brand/horizontal-light-4096.png");
    await expect(page.locator("header img[alt=SiteMath]")).toHaveJSProperty("naturalWidth", 1110);
    await page.getByRole("link", { name: "Brand kit" }).click();
    await expect(page.locator("h1")).toHaveText("Manual da marca");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
    expect(await page.evaluate(() => Array.from(document.images).every(i => i.naturalWidth > 0))).toBe(true);
    for (const [path, signature] of [["/brand/manual.pdf", "%PDF"], ["/sitemath-brand.zip", "PK"]]) {
      const response = await page.request.get(url + path);
      expect(response.ok()).toBe(true);
      expect((await response.body()).toString("ascii", 0, signature.length)).toBe(signature);
    }
  } finally { await browser.close(); }
});
