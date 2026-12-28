// Builds @mygo-tsx/core ESM bundles and syncs the embedded virtual module
// sources used by Go runtime (runtime/core_virtual.js, jsx_runtime_virtual.js).
// The packages/core/dist output is a local build artifact (gitignored); the
// two runtime/*_virtual.js files are embedded via go:embed and kept in sync
// by this script.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");

async function bundle(entry, outfile) {
  await build({
    entryPoints: [path.join(root, "packages", "core", "src", entry)],
    bundle: true,
    format: "esm",
    platform: "neutral",
    target: ["es2022"],
    external: ["__mygo_bridge"],
    outfile,
    logLevel: "info",
  });
}

const coreOut = path.join(root, "packages", "core", "dist", "index.js");
const jsxOut = path.join(root, "packages", "core", "dist", "jsx-runtime.js");
await bundle("index.ts", coreOut);
await bundle("jsx-runtime.ts", jsxOut);

fs.copyFileSync(coreOut, path.join(root, "runtime", "core_virtual.js"));
fs.copyFileSync(jsxOut, path.join(root, "runtime", "jsx_runtime_virtual.js"));
console.log("synced runtime/core_virtual.js and runtime/jsx_runtime_virtual.js");
