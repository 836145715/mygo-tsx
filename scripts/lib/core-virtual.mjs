// Core virtual module sync check: compare runtime/*_virtual.js against a fresh
// in-memory esbuild bundle of packages/core/src (read-only).
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";
import { REPO_ROOT } from "./repo-root.mjs";

export async function checkCoreVirtual(rootDir = REPO_ROOT) {
  const issues = [];
  const makeOpts = (entry) => ({
    entryPoints: [path.join(rootDir, "packages", "core", "src", entry)],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: ["es2022"],
    external: ["__mygo_bridge"],
    write: false,
    logLevel: "silent",
  });
  const pairs = [
    ["index.ts", "runtime/core_virtual.js"],
    ["jsx-runtime.ts", "runtime/jsx_runtime_virtual.js"],
  ];
  for (const [entry, rel] of pairs) {
    try {
      const result = await build(makeOpts(entry));
      const generated = Buffer.from(result.outputFiles?.[0]?.text ?? "", "utf8");
      const targetPath = path.join(rootDir, rel);
      if (!fs.existsSync(targetPath)) {
        issues.push(`${rel} is missing; run npm run build:core`);
        continue;
      }
      const current = fs.readFileSync(targetPath);
      if (Buffer.compare(generated, current) !== 0) {
        issues.push(
          `${rel} is out of sync with packages/core/src/${entry} (generated ${generated.length} B, committed ${current.length} B); run npm run build:core`
        );
      }
    } catch (err) {
      issues.push(`failed to bundle packages/core/src/${entry}: ${err.message}`);
    }
  }
  return { issues };
}
