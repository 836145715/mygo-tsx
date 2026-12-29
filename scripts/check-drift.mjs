// Read-only contract/artifact drift checks for mygo-tsx.
//
// Covers:
//   1. core virtual modules: runtime/*_virtual.js match esbuild output from packages/core/src
//   2. typed bindings: cmd/mygotsx-bindings --check for examples/typed-bindings
//   3. versions: root/core/cli package.json, protocol.EngineVersion, CLI constants,
//      core __mygo_tsx_meta__, package-lock root metadata, protocol version
//   4. gallery catalog: structured catalog counts vs docs numbers (CURRENT/README)
//   5. export parity: source barrels vs hand-written .d.ts exports (core, jsx-runtime, bridge, mygoui-tsx)
//   6. markdown relative links: docs/**/*.md and README.md
//
// Check implementations live in scripts/lib/*.mjs; this module keeps the CLI
// runner and re-exports the public helper surface for self-tests/callers.
// Nothing here writes to the repository; only reads and runs read-only checks.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkPackageExportParity, PACKAGE_EXPORT_PARITY_CONFIG } from "./lib/export-parity.mjs";
import { REPO_ROOT } from "./lib/repo-root.mjs";
import {
  collectMarkdownFiles,
  findBrokenMarkdownLinks,
  maskMarkdownCode,
  pathExistsExact,
  resolveMarkdownTarget,
  scanMarkdownLinks,
} from "./lib/markdown-links.mjs";
import { collectVersionInfo, validateVersionSet } from "./lib/versions.mjs";
import { checkCountPattern, checkGalleryCatalog } from "./lib/gallery-catalog.mjs";
import { checkCoreVirtual } from "./lib/core-virtual.mjs";
import { checkTypedBindings } from "./lib/typed-bindings.mjs";

export {
  collectMarkdownFiles,
  findBrokenMarkdownLinks,
  maskMarkdownCode,
  pathExistsExact,
  resolveMarkdownTarget,
  scanMarkdownLinks,
} from "./lib/markdown-links.mjs";
export { collectVersionInfo, validateVersionSet } from "./lib/versions.mjs";
export { checkCountPattern, checkGalleryCatalog } from "./lib/gallery-catalog.mjs";
export { checkCoreVirtual } from "./lib/core-virtual.mjs";
export { checkTypedBindings } from "./lib/typed-bindings.mjs";

export async function runDriftChecks({ rootDir = REPO_ROOT, log = console.log } = {}) {
  const results = [];
  const record = (name, issues, summary) => {
    results.push({ name, ok: issues.length === 0, issues, summary });
  };

  {
    const { issues } = await checkCoreVirtual(rootDir);
    record("core-virtual", issues, issues.length ? "out of sync" : "runtime/*_virtual.js in sync");
  }

  {
    const { issues, summary } = checkTypedBindings(rootDir);
    record("typed-bindings", issues, summary || "checked");
  }

  {
    const info = collectVersionInfo(rootDir);
    const issues = [
      ...validateVersionSet(info.engine, info.protocol),
      ...info.notes.filter((n) => n.includes("not semver") || n.includes("cannot parse")),
    ];
    const engineVal = info.engine[0]?.value ?? "";
    const protocolVal = info.protocol[0]?.value ?? "";
    const independent = info.independent.map((e) => `${e.source.replace("packages/mygoui-tsx/package.json version", "mygoui-tsx")}=${e.value}`).join(", ");
    record(
      "versions",
      issues,
      issues.length
        ? "inconsistent"
        : `${engineVal} (protocol ${protocolVal}); ${independent} (independent, not compared)`
    );
  }

  {
    const { issues, summary } = await checkGalleryCatalog(rootDir);
    record("gallery-catalog", issues, summary || "checked");
  }

  {
    const { issues, summary } = checkPackageExportParity(rootDir, PACKAGE_EXPORT_PARITY_CONFIG);
    record("export-parity", issues, issues.length ? "source/.d.ts mismatch" : summary || "checked");
  }

  {
    const files = collectMarkdownFiles(rootDir);
    const broken = findBrokenMarkdownLinks(rootDir, files);
    const details = broken.map(
      (b) => `${b.file}:${b.line}: ${b.target} -> ${b.resolved} (${b.reason})`
    );
    record(
      "markdown-links",
      details,
      details.length ? `${details.length} broken` : `${files.length} markdown files, 0 broken`
    );
  }

  for (const r of results) {
    log(`${r.name.padEnd(16)} ${r.ok ? "PASS" : "FAIL"}  ${r.summary}`);
    for (const issue of r.issues) {
      for (const line of String(issue).split("\n")) {
        log(`  - ${line}`);
      }
    }
  }
  const failed = results.filter((r) => !r.ok);
  log(
    `\ndrift check: ${results.length - failed.length}/${results.length} passed` +
      (failed.length ? `, ${failed.length} failed` : "")
  );
  return { ok: failed.length === 0, results };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]).toLowerCase() === path.resolve(fileURLToPath(import.meta.url)).toLowerCase()
) {
  const { ok } = await runDriftChecks({ log: console.log });
  if (!ok) process.exitCode = 1;
}
