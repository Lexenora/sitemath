// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF §22
import { chromium } from "@playwright/test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { setTimeout as sleep } from "node:timers/promises";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpus } from "node:os";

/** Mede o mesmo fluxo da demo local sem acesso externo. A fila de transferência inclui todos os frames. */
async function measure() {
  const restricted = process.argv.includes("--restricted");
  const origin = "https://demo.invalid/";
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined,
    args: restricted ? ["--js-flags=--max-old-space-size=64"] : [] });
  try {
    const system = await browser.newBrowserCDPSession();
    const version = browser.version();
    const observations = [];
    for (let i = 0; i < 3; i++) {
      const page = await browser.newPage({ viewport: { width: 375, height: 812 }, serviceWorkers: "block" });
      const perf = await page.context().newCDPSession(page);
      await perf.send("Performance.enable");
      let requests = 0, bytes = 0, ready = 0;
      const digest = createHash("sha256");
      const unexpected: string[] = [];
      await page.route("**/*", async route => {
        const req = route.request();
        const file = req.url().slice(origin.length) || "index.html";
        if (!req.url().startsWith(origin) || req.method() !== "GET" ||
            !/^(?:index\.html|frame\.html|sitemath\.js|frame\.js|assets\/[\w-]+\.(?:js|css))$/u.test(file)) {
          unexpected.push(req.url());
          return route.abort();
        }
        const body = readFileSync(".tmp/pages/" + file);
        const compressed = gzipSync(body).length;
        requests++;
        bytes += compressed;
        digest.update(file).update(body);
        if (restricted) {
          const now = performance.now();
          ready = Math.max(ready, now + 500) + compressed / 32;
          await sleep(Math.ceil(ready - now));
        }
        await route.fulfill({ body, contentType: file.endsWith(".js") ? "text/javascript" :
          file.endsWith(".css") ? "text/css" : "text/html", headers: { "Cache-Control": "no-store" } });
      });
      const wait = (value: string) => page.waitForFunction(expected =>
        document.querySelector("output")?.textContent === expected, value, { timeout: 20000 });
      const start = performance.now();
      await page.goto(origin);
      await wait("36");
      const initial = performance.now() - start;
      const firstBytes = bytes;
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 375));
      await page.getByLabel("Diagnostics").check();
      await page.getByLabel("SiteMath code").fill("notValid;");
      await page.locator("#editor").getByRole("button", { name: /Run/ }).click();
      await page.locator("#editor pre").filter({ hasText: "INVALID_DECLARATION" }).waitFor();
      const reset = performance.now();
      await page.getByRole("combobox").selectOption("Sum");
      await wait("42");
      const recovery = performance.now() - reset;
      const { metrics } = await perf.send("Performance.getMetrics");
      const metric = (name: string) => metrics.find(m => m.name === name)!.value;
      const { processInfo } = await system.send("SystemInfo.getProcessInfo");
      const renderers = processInfo.filter(p => p.type === "renderer");
      assert.ok(renderers.length);
      let affinity = "unmeasured";
      if (restricted && process.platform === "win32") {
        const ids = renderers.map(p => Number(p.id));
        assert.ok(ids.every(Number.isSafeInteger));
        affinity = execFileSync("powershell.exe", ["-NoProfile", "-Command",
          "(Get-Process -Id " + ids.join(",") + " | ForEach-Object { $_.ProcessorAffinity.ToInt64() }) -join ','"],
          { encoding: "utf8", windowsHide: true }).trim();
        assert.ok(affinity.split(",").every(n => n === "1"), affinity);
      }
      assert.deepEqual(unexpected, []);
      observations.push({ initial: Math.round(initial), recovery: Math.round(recovery), firstBytes, bytes, requests,
        taskMs: Math.round(metric("TaskDuration") * 1000), heap: metric("JSHeapUsedSize"), affinity,
        digest: digest.digest("hex") });
      await page.context().close();
    }
    console.log(JSON.stringify({ version, cpu: cpus()[0].model, restricted, observations }));
  } finally { await browser.close(); }
}
void measure();
