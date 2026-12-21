"use strict";
// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md
const resolve_data_1 = require("@jeancarloem/dslens/browser/components/resolve-data");
const node_crypto_1 = require("node:crypto");
const node_child_process_1 = require("node:child_process");
const node_util_1 = require("node:util");
const node_fs_1 = require("node:fs");
const node_path_1 = require("node:path");
/** Confere os artefatos da suíte aprovada antes da montagem oficial. */
function prepare() {
    const dist = (file) => (0, node_path_1.resolve)(__dirname, "../../dist", file);
    const api = require(dist("sitemath.js"));
    const program = api.parse('import optional { fee } from "rates"; field a: hidden = {}; on.init(() => { a = select({x: 1}, ".x"); });');
    if (program.imports?.[0]?.symbol !== "fee" || program.fields[0]?.id !== "a" || program.events[0]?.name !== "init" ||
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
/** Mantém comandos de desenvolvimento e configuração da governança exclusivamente no repositório. */
function publicPackage(pkg, version) {
    const fields = ["name", "description", "license", "author", "repository", "homepage", "type", "main", "types",
        "exports", "files", "publishConfig", "engines", "sitemath", "dependencies"];
    return { ...Object.fromEntries(fields.map(key => [key, pkg[key]])), version };
}
/** Confere o conteúdo do mesmo tarball no preparo local e na retomada da CI, sem extraí-lo no disco. */
function verify({ payload }) {
    const { version, archive } = payload;
    if (!/^\d+\.\d+\.\d+$/u.test(version) || archive !== "dist/releases/v" + version + "/sitemath-" + version + ".tgz")
        throw Error("SITEMATH_RELEASE_PATH");
    const root = (0, node_path_1.resolve)(__dirname, "../..");
    const pkg = JSON.parse((0, node_fs_1.readFileSync)((0, node_path_1.resolve)(root, "package.json"), "utf8"));
    if (pkg.name !== "@jeancarloem/sitemath" || pkg.version !== version ||
        pkg.repository.url !== "git+https://github.com/Lexenora/sitemath.git")
        throw Error("SITEMATH_RELEASE_IDENTITY");
    return verifyArchive(root, archive, pkg);
}
/** Compara os nove arquivos públicos com as entradas da revisão, inclusive na projeção de versão local. */
function verifyArchive(root, archive, pkg) {
    const { version } = pkg;
    const entries = ["README.md", "package.json", ...pkg.files].map(file => "package/" + file).sort();
    const tar = (args) => (0, node_child_process_1.execFileSync)("tar", args, { cwd: root, windowsHide: true, maxBuffer: 2000000 });
    const names = tar(["-tzf", archive]).toString().trimEnd().split(/\r?\n/u).sort();
    if (!(0, node_util_1.isDeepStrictEqual)(entries, names))
        throw Error("SITEMATH_RELEASE_FILES");
    for (const name of names) {
        const bytes = tar(["-xOzf", archive, name]);
        const source = (0, node_fs_1.readFileSync)((0, node_path_1.resolve)(root, name.slice("package/".length)));
        const matches = name.endsWith(".wasm") ? bytes.equals(source)
            : name === "package/package.json" ? (0, node_util_1.isDeepStrictEqual)(JSON.parse(bytes.toString()), publicPackage(pkg, version))
                : bytes.toString() === source.toString().replace(/\r\n/g, "\n");
        if (!matches)
            throw Error("SITEMATH_RELEASE_CONTENT:" + name);
    }
    return { ok: true };
}
module.exports = { prepare, verify, publicPackage, verifyArchive };
