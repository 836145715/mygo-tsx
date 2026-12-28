// Bundles and runs the mygoui-tsx theme tests with esbuild so the TypeScript
// token/color module can be imported directly by Node.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const testEntry = path.join(root, "packages", "mygoui-tsx", "test", "theme.test.mjs");
const outfile = path.join(os.tmpdir(), `mygoui-tsx-theme-test-${process.pid}.mjs`);

try {
  await build({
    entryPoints: [testEntry],
    bundle: true,
    format: "esm",
    platform: "node",
    target: ["node23"],
    outfile,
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
