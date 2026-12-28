// Builds @mygo-tsx/core reactive tests with esbuild (resolving the virtual
// __mygo_bridge to the test stub) and runs them with Node.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const stub = path.join(root, "packages", "core", "test", "bridge-stub.mjs");
const testEntry = path.join(root, "packages", "core", "test", "core.test.mjs");
const outfile = path.join(os.tmpdir(), `mygo-tsx-core-test-${process.pid}.mjs`);

try {
  await build({
    entryPoints: [testEntry],
    bundle: true,
    format: "esm",
    platform: "node",
    target: ["node23"],
    outfile,
    plugins: [
      {
        name: "bridge-stub",
        setup(b) {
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
