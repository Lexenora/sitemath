// SiteMath · JeanCarloEM (https://jeancarloem.com) · https://github.com/Lexenora/sitemath
// Uso e distribuição conforme MPL-2.0 · https://www.mozilla.org/MPL/2.0/ · RCF.md

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const name = "@jeancarloem/sitemath";
export interface RegistryRecord {
  name: string;
  versions: Record<string, { dist: { integrity: string } }>;
  "dist-tags": { latest: string };
}

/** Em retomada só aceita a identidade e o digest originais. Nunca repete uma publicação em falha. */
export async function deliver(version: string, integrity: string, read: () => Promise<RegistryRecord>,
  publish: () => void, pause: (ms: number) => Promise<void> = delay,
  downloaded: () => Promise<boolean> = async () => true) {
  // O npm pode confirmar o envio antes de disponibilizar metadados e tarball.
  // Limitar a espera a dez minutos de pausas. Só a primeira leitura permite escrita.
  for (let attempt = 0; attempt <= 12; attempt++) {
    if (attempt) await pause(Math.min(60000, 12000 * attempt));
    const record = await read();
    if (record.name !== name || !record.versions || !record["dist-tags"]?.latest) throw Error("NPM_IDENTITY");
    if (Object.hasOwn(record.versions, version)) {
      if (record.versions[version].dist.integrity !== integrity) throw Error("NPM_VERSION_CONFLICT");
      if (record["dist-tags"].latest === version && await downloaded()) return;
    } else if (!attempt) {
      const latest = record["dist-tags"].latest;
      if (!/^\d+\.\d+\.\d+$/u.test(latest)) throw Error("NPM_BASE_INVALID");
      const [major, minor, patch] = latest.split(".").map(Number);
      if (![major + "." + minor + "." + (patch + 1), major + "." + (minor + 1) + ".0"].includes(version))
        throw Error("NPM_VERSION_STEP");
      publish();
    }
  }
  throw Error("NPM_CONFIRMATION_PENDING");
}

/** Consulta só a origem oficial e compara os bytes sem instalar nem descompactar o pacote. */
export async function verifyDownload(version: string, bytes: Buffer, request: typeof fetch = fetch) {
  if (!/^\d+\.\d+\.\d+$/u.test(version)) throw Error("NPM_VERSION_INVALID");
  const response = await request("https://registry.npmjs.org/" + name + "/-/sitemath-" + version + ".tgz", {
    redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000)
  });
  if (response.status === 404) return false;
  if (!response.ok) throw Error("NPM_DOWNLOAD_HTTP_" + response.status);
  const reader = response.body?.getReader();
  if (!reader) throw Error("NPM_DOWNLOAD_EMPTY");
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!bytes.subarray(offset, offset + value.length).equals(value)) throw Error("NPM_DOWNLOAD_CONFLICT");
      offset += value.length;
    }
  } finally { await reader.cancel(); }
  if (!offset || offset !== bytes.length) throw Error("NPM_DOWNLOAD_CONFLICT");
  return true;
}

async function publishFromWorkflow(version: string) {
  if (process.env.GITHUB_WORKFLOW_REF !== "Lexenora/sitemath/.github/workflows/release.yml@refs/heads/dev" ||
      process.env.GITHUB_EVENT_NAME !== "push" || !/^\d+\.\d+\.\d+$/u.test(version) ||
      readFileSync("release", "utf8").trim() !== version) throw Error("NPM_TRIGGER");
  const { releasePlan } = require(resolve(".ia.rules/core/runtime/scripts/repo-tools.js"));
  const plan = releasePlan(version);
  const file = plan.metadata?.assets[0];
  if (!file || file.name !== "sitemath-" + version + ".tgz") throw Error("NPM_ARCHIVE");
  const archive = resolve(plan.directory, file.name);
  const bytes = readFileSync(archive);
  const integrity = "sha512-" + createHash("sha512").update(bytes).digest("base64");
  await deliver(version, integrity, async () => {
    const response = await fetch("https://registry.npmjs.org/@jeancarloem%2fsitemath", {
      redirect: "error", cache: "no-store", signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw Error("NPM_HTTP_" + response.status);
    return await response.json() as RegistryRecord;
  }, () => {
    execFileSync("npm", ["publish", archive, "--access", "public", "--registry=https://registry.npmjs.org/"],
      { stdio: "inherit", windowsHide: true });
  }, delay, () => verifyDownload(version, bytes));
  console.log(JSON.stringify({ code: "NPM_CONFIRMED", name, version, integrity }));
}

if (require.main === module) void publishFromWorkflow(process.argv[2]);
