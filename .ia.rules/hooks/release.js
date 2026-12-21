"use strict";
// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
const resolve_data_1 = require("@jeancarloem/dslens/browser/components/resolve-data");
const node_crypto_1 = require("node:crypto");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** Confere os artefatos da suíte aprovada antes da montagem oficial. */
function prepare() {
    const dist = (file) => (0, node_path_1.resolve)(__dirname, "../../dist", file);
    const api = require(dist("sitemath.js"));
    const program = api.parse('field a: hidden = {}; on.init(() => { a = select({x: 1}, ".x"); });');
    if (program.fields[0]?.id !== "a" || program.events[0]?.name !== "init" ||
        (0, resolve_data_1.resolveDslData)({ x: 1 }, ".x") !== "1")
        throw Error("SITEMATH_LANGUAGE");
    const { engines } = JSON.parse((0, node_fs_1.readFileSync)(dist("sitemath.manifest.json"), "utf8"));
    const wasm = (0, node_fs_1.readFileSync)(dist("sitemath.wasm"));
    const hash = (0, node_crypto_1.createHash)("sha256").update(wasm).digest("hex");
    const facade = (0, node_fs_1.readFileSync)(dist("sitemath.wasm.mjs"), "utf8");
    if (engines?.typescript !== "sitemath.js" || engines?.wasm?.module !== "sitemath.wasm" ||
        engines.wasm.facade !== "sitemath.wasm.mjs" || engines.wasm.sha256 !== hash || !facade.includes(hash) ||
        !WebAssembly.validate(new Uint8Array(wasm)) || /WebAssembly|\.wasm\b/u.test((0, node_fs_1.readFileSync)(dist("sitemath.js"), "utf8")) ||
        !(0, node_fs_1.readFileSync)(dist("sitemath.d.mts")).equals((0, node_fs_1.readFileSync)(dist("sitemath.d.ts"))))
        throw Error("SITEMATH_ENGINE_INTEGRITY");
    return { ok: true };
}
module.exports = { prepare };
