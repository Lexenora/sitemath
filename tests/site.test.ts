// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
import { test, expect, chromium } from "@playwright/test";
import { preview, type PreviewServer } from "vite";
import { resolve } from "node:path";

let server: PreviewServer;
let url: string;
test.beforeAll(async () => {
  server = await preview({ configFile: false, build: { outDir: resolve(".tmp/pages") }, preview: { host: "127.0.0.1", port: 0 } });
  const address = server.httpServer.address();
  if (!address || typeof address === "string") throw new Error("ENDERECO_DE_TESTE_AUSENTE");
  url = "http://127.0.0.1:" + address.port;
});
test.afterAll(async () => { await server?.close(); });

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
