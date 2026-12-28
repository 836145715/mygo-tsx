// Bundles and runs the mygoui-tsx tests (theme tokens + component runtime
// behavior) with esbuild so TypeScript modules can be imported directly by
// Node. @mygo-tsx/core resolves to its TS source and __mygo_bridge to the
// shared test stub.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const coreEntry = path.join(root, "packages", "core", "src", "index.ts");
const stub = path.join(root, "packages", "core", "test", "bridge-stub.mjs");
const tests = [
  path.join(root, "packages", "mygoui-tsx", "test", "theme.test.mjs"),
  path.join(root, "packages", "mygoui-tsx", "test", "components.test.mjs"),
];

for (const entry of tests) {
  const outfile = path.join(
    os.tmpdir(),
    `mygoui-tsx-test-${path.basename(entry, ".mjs")}-${process.pid}.mjs`
  );
  try {
    await build({
      entryPoints: [entry],
      bundle: true,
      format: "esm",
      platform: "node",
      target: ["node23"],
      outfile,
      plugins: [
        {
          name: "mygo-tsx-resolve",
          setup(b) {
            b.onResolve({ filter: /^@mygo-tsx\/core$/ }, () => ({ path: coreEntry }));
            b.onResolve({ filter: /^__mygo_bridge$/ }, () => ({ path: stub }));
          },
        },
      ],
      logLevel: "silent",
    });
    const res = spawnSync(process.execPath, [outfile], { stdio: "inherit" });
    if (res.status !== 0) {
      process.exit(res.status || 1);
    }
  } finally {
    try {
      fs.rmSync(outfile, { force: true });
    } catch (_) {}
  }
}
