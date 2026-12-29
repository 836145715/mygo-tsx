// Builds @mygo-tsx/core reactive tests with esbuild (resolving the virtual
// __mygo_bridge to the test stub) and runs them with Node.
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundleAndRunNodeTest } from "./lib/bundle-run-test.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const stub = path.join(root, "packages", "core", "test", "bridge-stub.mjs");
const testEntry = path.join(root, "packages", "core", "test", "core.test.mjs");
const outfile = path.join(os.tmpdir(), `mygo-tsx-core-test-${process.pid}.mjs`);

const status = await bundleAndRunNodeTest({
  entry: testEntry,
  outfile,
  plugins: [
    {
      name: "bridge-stub",
      setup(b) {
        b.onResolve({ filter: /^__mygo_bridge$/ }, () => ({ path: stub }));
      },
    },
  ],
});
if (status !== 0) {
  process.exit(status || 1);
}
