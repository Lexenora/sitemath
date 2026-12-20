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

test("dois blocos preservam associação, eventos, limites, diagnóstico e recuperação", async () => {
  const browser = await chromium.launch({ channel: process.platform === "win32" ? "chrome" : undefined });
  try {
    const page = await browser.newPage();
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
    await page.addScriptTag({ url: url + "/sitemath.js" });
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
    expect(requests).toEqual([url + "/sitemath.js"]);
  } finally { await browser.close(); }
});
