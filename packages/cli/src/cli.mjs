// @mygo-tsx/cli Phase 1 build command.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const coreDir = path.resolve(__dirname, "../../core/src");
const coreIndex = path.join(coreDir, "index.ts");
const coreJsxRuntime = path.join(coreDir, "jsx-runtime.ts");

const PROTOCOL_VERSION = 1;
const MIN_ENGINE_VERSION = "0.1.0";

function usage() {
  return `mygo-tsx build - compile TSX to a single-file ESM artifact for mygo-tsx

Usage:
  mygo-tsx build [entry] [--outfile <path>] [--module-id <id>]
  mygo-tsx --help

Defaults:
  entry    src/ui.tsx
  outfile  dist/ui.js

The output is a single ESM module (jsx automatic, jsxImportSource
"@mygo-tsx/core") with a static protocol metadata header:
  /* __MYGO_TSX_META__ {"protocolVersion":1,"minEngineVersion":"0.1.0"} */
and exports __mygo_mount / __mygo_dispatch / __mygo_tsx_meta__.
It imports only the virtual __mygo_bridge module resolved by the Go runtime.
`;
}

function parseArgs(argv) {
  const args = { entry: null, outfile: null, moduleId: null, help: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") args.help = true;
    else if (a === "--outfile" || a === "-o") {
      args.outfile = argv[++i];
      if (!args.outfile) throw new Error("--outfile requires a path");
    } else if (a.startsWith("--outfile=")) args.outfile = a.slice("--outfile=".length);
    else if (a === "--module-id") {
      args.moduleId = argv[++i];
    } else if (a.startsWith("--module-id=")) {
      args.moduleId = a.slice("--module-id=".length);
    } else if (a.startsWith("-")) {
      throw new Error(`unknown option ${a}`);
    } else if (!args.entry) {
      args.entry = a;
    } else {
      throw new Error(`unexpected argument ${a}`);
    }
  }
  return args;
}

function makePlugin(entryPath) {
  return {
    name: "mygo-tsx-cli",
    setup(b) {
      b.onResolve({ filter: /^mygo-entry$/ }, () => ({ path: "mygo-entry", namespace: "mygo-entry" }));
      b.onResolve({ filter: /^mygo-tsx-entry$/ }, () => ({ path: entryPath }));
      b.onResolve({ filter: /^@mygo-tsx\/core$/ }, () => ({ path: coreIndex }));
      b.onResolve({ filter: /^@mygo-tsx\/core\/jsx-runtime$/ }, () => ({
        path: coreJsxRuntime,
      }));
      b.onLoad({ filter: /.*/, namespace: "mygo-entry" }, () => ({
        contents: `
import * as __core from "@mygo-tsx/core";
import __App from "mygo-tsx-entry";
export const __mygo_tsx_meta__ = __core.__mygo_tsx_meta__;
export function __mygo_mount() { return __core.__mountComponent(__App); }
export function __mygo_dispatch(cbId, payloadJson) { return __core.__dispatchEvent(cbId, payloadJson); }
export default __App;
`,
        resolveDir: path.dirname(entryPath),
        loader: "js",
      }));
    },
  };
}

async function runBuild(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(usage());
    return 0;
  }
  const entry = path.resolve(process.cwd(), args.entry || "src/ui.tsx");
  if (!fs.existsSync(entry)) {
    console.error(`mygo-tsx: entry file not found: ${entry}`);
    return 1;
  }
  const outfile = path.resolve(process.cwd(), args.outfile || "dist/ui.js");
  const meta = {
    protocolVersion: PROTOCOL_VERSION,
    minEngineVersion: MIN_ENGINE_VERSION,
  };
  if (args.moduleId) meta.moduleId = args.moduleId;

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
      plugins: [makePlugin(entry)],
      logLevel: "silent",
      charset: "utf8",
    });
  } catch (err) {
    // esbuild throws with .errors/.warnings when logLevel is silent and
    // BuildFailure occurs; print readable diagnostics.
    if (err && Array.isArray(err.errors)) {
      for (const e of err.errors) {
        const loc = e.location
          ? `${e.location.file}:${e.location.line}:${e.location.column}: `
          : "";
        console.error(`mygo-tsx: compile error: ${loc}${e.text}`);
      }
      return 1;
    }
    console.error(`mygo-tsx: build failed: ${err && err.message ? err.message : err}`);
    return 1;
  }
  const out = result.outputFiles && result.outputFiles[0];
  if (!out) {
    console.error("mygo-tsx: build produced no output");
    return 1;
  }
  const header = `/* __MYGO_TSX_META__ ${JSON.stringify(meta)} */\n`;
  const code = header + out.text;
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, code, "utf8");
  process.stdout.write(
    `mygo-tsx: built ${path.relative(process.cwd(), outfile)} (${Buffer.byteLength(code)} bytes, protocol ${PROTOCOL_VERSION})\n`
  );
  return 0;
}

export async function main(argv) {
  const cmd = argv[0];
  if (!cmd || cmd === "--help" || cmd === "-h" || cmd === "help") {
    process.stdout.write(usage());
    return 0;
  }
  if (cmd === "--version" || cmd === "-v") {
    process.stdout.write("0.1.0\n");
    return 0;
  }
  if (cmd === "build") {
    return runBuild(argv.slice(1));
  }
  if (cmd === "dev") {
    console.error(
      "mygo-tsx: dev (watch mode) is planned for Phase 2; use `mygo-tsx build` for now."
    );
    return 1;
  }
  console.error(`mygo-tsx: unknown command ${cmd}\n\n${usage()}`);
  return 1;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (invokedPath && path.resolve(__filename) === invokedPath) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((err) => {
      console.error(`mygo-tsx: ${err && err.stack ? err.stack : err}`);
      process.exit(1);
    });
}
