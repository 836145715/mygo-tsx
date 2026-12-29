// Bundles and runs the mygoui-tsx tests (theme tokens + component runtime
// behavior) with esbuild so TypeScript modules can be imported directly by
// Node. @mygo-tsx/core resolves to its TS source and __mygo_bridge to the
// shared test stub.
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundleAndRunNodeTest } from "./lib/bundle-run-test.mjs";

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
  const status = await bundleAndRunNodeTest({
    entry,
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
  });
  if (status !== 0) {
    process.exit(status || 1);
  }
}
