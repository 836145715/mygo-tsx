// Shared esbuild-bundle + Node spawn runner for package unit-test scripts.
// Bundles a test entry to a temporary ESM module, executes it with Node using
// inherited stdio, and removes the temporary artifact afterwards.
import { build } from "esbuild";
import { spawnSync } from "node:child_process";
import fs from "node:fs";

export async function bundleAndRunNodeTest({ entry, outfile, plugins = [] }) {
  try {
    await build({
      entryPoints: [entry],
      bundle: true,
      format: "esm",
      platform: "node",
      target: ["node23"],
      outfile,
      plugins,
      logLevel: "silent",
    });
    const res = spawnSync(process.execPath, [outfile], { stdio: "inherit" });
    return res.status === 0 ? 0 : res.status || 1;
  } finally {
    try {
      fs.rmSync(outfile, { force: true });
    } catch (_) {}
  }
}
