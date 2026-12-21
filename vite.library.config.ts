/** Configuração de bundle UMD com baseline Web Platform resolvida em cada build. */
import browserslistToEsbuild from "browserslist-to-esbuild";

const baselineQuery = "baseline widely available with downstream";

import { resolve } from "node:path";

const wasm = process.env.SITEMATH_WASM_SHA256;
export default {
  resolve: { alias: wasm ? [{ find: /^\.\/engine$/u, replacement: resolve("src/rust/engine.mts") }] : [] },
  define: wasm ? { __SITEMATH_WASM_HASH__: JSON.stringify(wasm) } : {},
  build: {
    emptyOutDir: false,
    outDir: "dist",
    target: wasm ? 'es2022' : browserslistToEsbuild(baselineQuery),
    lib: { entry: "src/sitemath.ts", formats: wasm ? ["es"] : ["umd"], name: "SiteMath", fileName: () => wasm ? "sitemath.wasm.mjs" : "sitemath.js" },
    rollupOptions: { output: { exports: "named" } }
  }
};
