// esbuild bundling, workspace resolution, virtual entry wrapper and the
// `mygo-tsx build` command.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { parseArgs, usage } from "./args.mjs";
import { MIN_ENGINE_VERSION, PROTOCOL_VERSION } from "./constants.mjs";
import { buildHMROnce } from "./hmr-build.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const coreDir = path.resolve(__dirname, "../../core/src");
const coreIndex = path.join(coreDir, "index.ts");
const coreJsxRuntime = path.join(coreDir, "jsx-runtime.ts");
const mygouiIndex = path.resolve(__dirname, "../../mygoui-tsx/src/index.ts");

function makePlugin(entryPath, release) {
  const devExposure = release
    ? ""
    : `export function __mygo_devtools_set_enabled(enabled) { return __core.__mygo_devtools_set_enabled(enabled); }
export function __mygo_devtools_snapshot() { return JSON.stringify({ core: JSON.parse(__core.__mygo_core_metrics()), hmr: null }); }
`;
  return {
    name: "mygo-tsx-cli",
    setup(b) {
      b.onResolve({ filter: /^mygo-entry$/ }, () => ({ path: "mygo-entry", namespace: "mygo-entry" }));
      b.onResolve({ filter: /^mygo-tsx-entry$/ }, () => ({ path: entryPath }));
      b.onResolve({ filter: /^@mygo-tsx\/core$/ }, () => ({ path: coreIndex }));
      b.onResolve({ filter: /^@mygo-tsx\/core\/jsx-runtime$/ }, () => ({
        path: coreJsxRuntime,
      }));
      b.onResolve({ filter: /^@mygo-tsx\/core\/hmr$/ }, () => ({
        path: path.join(coreDir, "hmr", "api.ts"),
      }));
      b.onResolve({ filter: /^mygoui-tsx$/ }, () => ({ path: mygouiIndex }));
      b.onLoad({ filter: /.*/, namespace: "mygo-entry" }, () => ({
        contents: `
import * as __core from "@mygo-tsx/core";
import __App from "mygo-tsx-entry";
export const __mygo_tsx_meta__ = __core.__mygo_tsx_meta__;
export function __mygo_mount(props) { return __core.__mountComponent(__App, props); }
export function __mygo_dispatch(cbId, payloadJson) { return __core.__dispatchEvent(cbId, payloadJson); }
export function __mygo_export_dev_state() { return __core.__mygo_export_dev_state(); }
export function __mygo_restore_dev_state(state) { return __core.__mygo_restore_dev_state(state); }
export function __mygo_store_apply(key, entryJson) { return __core.__mygo_store_apply(key, entryJson); }
export function __mygo_store_reset(key) { return __core.__mygo_store_reset(key); }
${devExposure}export default __App;
`,
        resolveDir: path.dirname(entryPath),
        loader: "js",
      }));
      // Host modules registered with Engine.RegisterModule (e.g. "host:add",
      // "launcher:host") are resolved by the Go runtime's virtual module
      // resolver at Load time, so leave bare specifiers external. Relative and
      // absolute imports still bundle from disk.
      b.onResolve({ filter: /^[^./]/ }, (args) => {
        if (args.path === "__mygo_bridge") {
          return { path: args.path, external: true };
        }
        if (args.path === "@mygo-tsx/core" || args.path === "@mygo-tsx/core/jsx-runtime" || args.path === "@mygo-tsx/core/hmr" || args.path === "mygoui-tsx") {
          return null;
        }
        return { path: args.path, external: true };
      });
    },
  };
}

function formatBuildError(err) {
  if (err && Array.isArray(err.errors)) {
    return err.errors
      .map((e) => {
        const loc = e.location
          ? `${e.location.file}:${e.location.line}:${e.location.column}: `
          : "";
        return `${loc}${e.text}`;
      })
      .join("\n");
  }
  return err && err.message ? err.message : String(err);
}

export async function buildOnce({ entry, outfile, moduleId, hmr, release }) {
  if (hmr && release) {
    throw new Error("--hmr and --release are mutually exclusive (HMR artifacts are development-only)");
  }
  if (hmr) {
    return buildHMROnce({ entry, outfile, moduleId });
  }
  if (!fs.existsSync(entry)) {
    throw new Error(`entry file not found: ${entry}`);
  }
  const meta = {
    protocolVersion: PROTOCOL_VERSION,
    minEngineVersion: MIN_ENGINE_VERSION,
  };
  if (moduleId) meta.moduleId = moduleId;

  let result;
  try {
    result = await build({
      entryPoints: ["mygo-entry"],
      absWorkingDir: process.cwd(),
      bundle: true,
      write: false,
      format: "esm",
      platform: "neutral",
      target: ["es2022"],
      jsx: "automatic",
      jsxImportSource: "@mygo-tsx/core",
      external: ["__mygo_bridge"],
      plugins: [makePlugin(entry, Boolean(release))],
      logLevel: "silent",
      charset: "utf8",
    });
  } catch (err) {
    const e = new Error(formatBuildError(err));
    e.buildErrors = err && err.errors;
    throw e;
  }
  const out = result.outputFiles && result.outputFiles[0];
  if (!out) throw new Error("build produced no output");
  const header = `/* __MYGO_TSX_META__ ${JSON.stringify(meta)} */\n`;
  const code = header + out.text;
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, code, "utf8");
  return { code, bytes: Buffer.byteLength(code) };
}

export async function runBuild(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage());
    return 0;
  }
  const entry = path.resolve(process.cwd(), args.entry || "src/ui.tsx");
  const outfile = path.resolve(process.cwd(), args.outfile || "dist/ui.js");
  try {
    const { bytes } = await buildOnce({
      entry,
      outfile,
      moduleId: args.moduleId,
      hmr: args.hmr,
      release: args.release,
    });
    const mode = args.hmr ? ", HMR schema 1 (development)" : args.release ? ", release" : "";
    process.stdout.write(
      `mygo-tsx: built ${path.relative(process.cwd(), outfile)} (${bytes} bytes, protocol ${PROTOCOL_VERSION}${mode})\n`
    );
    return 0;
  } catch (err) {
    console.error(`mygo-tsx: compile error: ${err.message}`);
    return 1;
  }
}
